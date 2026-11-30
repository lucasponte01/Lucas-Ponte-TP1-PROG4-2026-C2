import { inject, Injectable } from '@angular/core';
import { SupabaseService } from '../supabase.service';
import { CarritoService } from '../carrito/carrito';
import { Compra } from '../../interfaces/compras';
import { jsPDF } from 'jspdf';
import * as QRCode from 'qrcode';
import { ButacaService } from '../butacas/butacas';
import { pdfcompra } from '../../interfaces/pdf';

@Injectable({ providedIn: 'root' })
export class CompraService {
  private sup = inject(SupabaseService);
  private carrito = inject(CarritoService);
  private butacaService = inject(ButacaService);

  async finalizarCompra(payload: Compra) {
    const subtotalEntradas = this.carrito.subtotalEntradas();
    const subtotalCandy = this.carrito.subtotalCandy();
    const total = this.carrito.totalGeneral();
    const qrCodigo = crypto.randomUUID();
    const resumenFn = this.carrito.resumenFuncion();

    const funcionId = resumenFn?.funcionId || null;
    const peliculaId = resumenFn?.peliculaId || null;
    const salaId = resumenFn?.salaId || null;

    const { data: compra, error: errorCompra } = await this.sup.client
      .from('compras')
      .insert({
        usuario_id: payload.usuarioId,
        pelicula_id: peliculaId,
        funcion_id: funcionId,
        sala_id: salaId,
        subtotal_entradas: subtotalEntradas,
        subtotal_candy: subtotalCandy,
        total,
        total_pagado_dinero: payload.totalPagadoDinero ?? total,
        total_pagado_puntos: payload.totalPagadoPuntos ?? 0,
        estado_pago: payload.estadoPago ?? 'pagado',
        qr_codigo: qrCodigo,
      })
      .select()
      .single();

    if (errorCompra) throw errorCompra;

    const entradas = this.carrito.entradas();
    const candies = this.carrito.productosCandy();

    try {
      if (entradas.length > 0) {
        const filasEntradas = entradas.map((item) => ({
          compra_id: compra.id,
          funcion_id: funcionId,
          butaca_id: item.id,
          precio_pagado: item.precio,
          estado: 'pendiente',
          qr_code: crypto.randomUUID(),
          validada_en: null,
          validada_por: null,
        }));

        const { error: errorEntradas } = await this.sup.client
          .from('entradas')
          .insert(filasEntradas);

        if (errorEntradas) throw errorEntradas;

        if (funcionId) {
          const butacaIds = entradas.map((e) => e.id);
          await this.butacaService.reservar_butacas(funcionId, butacaIds);
          const ocupadas = await this.butacaService.mostrar_ocupadas(funcionId);
          this.butacaService.butacasOcupadasIds.set(ocupadas);
        }
      }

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
    } catch (errorDetalle) {
      await this.sup.client.from('compras').delete().eq('id', compra.id);
      throw errorDetalle;
    }

    const datosPdf: pdfcompra = {
      compraId: compra.id,
      qrCodigo,
      emailContacto: this.carrito.emailFlujo() || '',
      peliculaNombre: resumenFn?.peliculaNombre || 'Película',
      salaNombre: resumenFn?.salaNombre || 'Sala',
      horarioTexto: resumenFn?.horario || 'Horario a confirmar',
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
    };

    await this.generarPdfCompra(datosPdf);

    return compra;
  }

  private limpiarDetalleEntrada(detalle?: string): string {
    if (!detalle) return '';

    return detalle
      .replace(/\(\s*Sala\s+[^)]+\)/gi, '')
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '')
      .replace(/\(\s*\)/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  async generarPdfCompra(datos: pdfcompra): Promise<void> {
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
        const nombreLimpio = this.limpiarDetalleEntrada(item.nombre);
        const detalleLimpio = this.limpiarDetalleEntrada(item.detalle);
        const textoDetalle = detalleLimpio ? ` (${detalleLimpio})` : '';

        doc.text(
          `- ${nombreLimpio}${textoDetalle} x${item.cantidad} ($${item.precio * item.cantidad})`,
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

    if (y > 215) {
      doc.addPage();
      y = 20;
    }

    doc.addImage(qrDataUrl, 'PNG', 14, y, 55, 55);
    doc.setFontSize(9);
    doc.text(`Código de validación: ${datos.qrCodigo}`, 14, y + 62);

    doc.save(`entrada-${datos.compraId}.pdf`);
  }
}