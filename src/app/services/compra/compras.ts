import { inject, Injectable } from "@angular/core";
import { SupabaseService } from "../supabase.service";
import { CarritoService } from "../carrito/carrito";
import { Compra } from "../../interfaces/compras";
import { jsPDF } from 'jspdf';
import * as QRCode from 'qrcode';

@Injectable({ providedIn: 'root' })
export class CompraService {
  private sup = inject(SupabaseService);
  private carrito = inject(CarritoService);

  async finalizarCompra(payload: Compra) {
    const subtotalEntradas = this.carrito.subtotalEntradas();
    const subtotalCandy = this.carrito.subtotalCandy();
    const total = this.carrito.totalGeneral();
    const qrCodigo = crypto.randomUUID();


    const { data: compra, error: errorCompra } = await this.sup.client
      .from('compras')
      .insert({
        usuario_id: payload.usuarioId,
        pelicula_id: payload.peliculaId,
        funcion_id: payload.funcionId,
        sala_id: payload.salaId,
        subtotal_entradas: subtotalEntradas,
        subtotal_candy: subtotalCandy,
        total,
        total_pagado_dinero: payload.totalPagadoDinero,
        total_pagado_puntos: payload.totalPagadoPuntos ?? 0,
        estado_pago: payload.estadoPago ?? 'aprobado',
        qr_codigo: qrCodigo,
      })
      .select()
      .single();

    if (errorCompra) throw errorCompra;

    const entradas = this.carrito.entradas();
    if (entradas.length > 0) {
      const filasEntradas = entradas.map((item) => ({
        compra_id: compra.id,
        funcion_id: payload.funcionId,
        butaca_id: item.id,
        precio: item.precio,
        estado: 'pendiente',
        fecha_validacion: null,
      }));

      const { error: errorEntradas } = await this.sup.client
        .from('compra_entradas')
        .insert(filasEntradas);

      if (errorEntradas) throw errorEntradas;
    }

    const candies = this.carrito.productosCandy();
    if (candies.length > 0) {
      const filasCandy = candies.map((item) => ({
        compra_id: compra.id,
        producto_id: item.id,
        nombre_producto: item.nombre,
        cantidad: item.cantidad,
        precio_unitario: item.precio,
        subtotal: item.precio * item.cantidad,
        estado: 'pendiente',
        fecha_entrega: null,
      }));

      const { error: errorCandy } = await this.sup.client
        .from('compra_items_candy')
        .insert(filasCandy);

      if (errorCandy) throw errorCandy;
    }

    await this.generarPdfCompra({
      compraId: compra.id,
      qrCodigo,
      emailContacto: payload.emailContacto,
      peliculaNombre: payload.peliculaNombre,
      salaNombre: payload.salaNombre,
      horarioTexto: payload.horarioTexto,
      entradas: entradas.map((e) => ({
        nombre: e.nombre,
        detalle: e.detalle,
        cantidad: e.cantidad,
        precio: e.precio,
      })),
      candies: candies.map((c) => ({
        nombre: c.nombre,
        cantidad: c.cantidad,
        precio: c.precio,
      })),
      total,
    });

    return compra;
  }

  async generarPdfCompra(datos: {
    compraId: string;
    qrCodigo: string;
    emailContacto: string;
    peliculaNombre: string;
    salaNombre: string;
    horarioTexto: string;
    entradas: { nombre: string; detalle?: string; cantidad: number; precio: number }[];
    candies: { nombre: string; cantidad: number; precio: number }[];
    total: number;
  }): Promise<void> {
    const qrDataUrl = await QRCode.toDataURL(datos.qrCodigo, {
      width: 240,
      margin: 1,
    });

    const doc = new jsPDF();
    let y = 20;

    doc.setFontSize(18);
    doc.text('Comprobante de Compra - Cine', 14, y);
    y += 10;

    doc.setFontSize(11);
    doc.text(`Compra ID: ${datos.compraId}`, 14, y);
    y += 7;
    doc.text(`Correo: ${datos.emailContacto}`, 14, y);
    y += 7;
    doc.text(`Película: ${datos.peliculaNombre}`, 14, y);
    y += 7;
    doc.text(`Sala: ${datos.salaNombre} | Función: ${datos.horarioTexto}`, 14, y);
    y += 10;

    if (datos.entradas.length > 0) {
      doc.setFontSize(13);
      doc.text('Entradas', 14, y);
      y += 7;
      doc.setFontSize(10);
      for (const item of datos.entradas) {
        doc.text(
          `- ${item.nombre}${item.detalle ? ` (${item.detalle})` : ''} x${item.cantidad} ($${item.precio * item.cantidad})`,
          16,
          y
        );
        y += 6;
      }
      y += 4;
    }

    if (datos.candies.length > 0) {
      doc.setFontSize(13);
      doc.text('Candy Bar (mismo QR)', 14, y);
      y += 7;
      doc.setFontSize(10);
      for (const item of datos.candies) {
        doc.text(
          `- ${item.nombre} x${item.cantidad} ($${item.precio * item.cantidad})`,
          16,
          y
        );
        y += 6;
      }
      y += 4;
    }

    doc.setFontSize(12);
    doc.text(`Total abonado: $${datos.total}`, 14, y);
    y += 12;

    doc.addImage(qrDataUrl, 'PNG', 14, y, 55, 55);
    doc.setFontSize(9);
    doc.text(`Código de validación: ${datos.qrCodigo}`, 14, y + 62);

    doc.save(`entrada-${datos.compraId}.pdf`);
  }
}