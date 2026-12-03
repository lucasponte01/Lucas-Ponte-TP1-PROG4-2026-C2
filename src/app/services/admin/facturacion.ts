import { Injectable, inject } from "@angular/core";
import jsPDF from "jspdf";
import * as XLSX from "xlsx";
import { FilaFacturacionDiaria } from "../../interfaces/facturacion";
import { SupabaseService } from "../supabase.service";

@Injectable({ providedIn: 'root' })
export class ReporteFacturacionService {
  private sup = inject(SupabaseService);

  async obtenerFacturacionDiaria(params?: {
    desde?: string; // 'YYYY-MM-DD'
    hasta?: string; // 'YYYY-MM-DD'
  }): Promise<FilaFacturacionDiaria[]> {
    let queryCompras = this.sup.client.from('compras').select('id, fecha_compra, total, total_pagado_dinero, total_pagado_puntos, estado_pago').neq('estado_pago', 'cancelado').order('fecha_compra', { ascending: false });

    if (params?.desde) {
      queryCompras = queryCompras.gte('fecha_compra', `${params.desde}T00:00:00`);
    }
    if (params?.hasta) {
      queryCompras = queryCompras.lte('fecha_compra', `${params.hasta}T23:59:59.999`);
    }

    const { data: compras, error: errCompras } = await queryCompras;
    if (errCompras) throw errCompras;

    const listaCompras = compras ?? [];
    if (listaCompras.length === 0) return [];

    const compraIds = listaCompras.map((c) => String(c.id));

    const { data: entradas, error: errEntradas } = await this.sup.client.from('entradas').select('id, compra_id, estado').in('compra_id', compraIds);

    if (errEntradas) throw errEntradas;

    // Contar entradas válidas (no canceladas) por compra_id
    const entradasPorCompra = new Map<string, number>();
    for (const e of entradas ?? []) {
      if (e.estado === 'cancelada') continue;
      const cid = String(e.compra_id);
      entradasPorCompra.set(cid, (entradasPorCompra.get(cid) ?? 0) + 1);
    }

    // Agrupar por día (hora local)
    const mapaDias = new Map<string, FilaFacturacionDiaria>();

    for (const c of listaCompras) {
      const fechaObj = c.fecha_compra ? new Date(c.fecha_compra) : new Date();
      const yyyy = fechaObj.getFullYear();
      const mm = String(fechaObj.getMonth() + 1).padStart(2, '0');
      const dd = String(fechaObj.getDate()).padStart(2, '0');
      const claveDia = `${yyyy}-${mm}-${dd}`;
      const fechaFormateada = `${dd}/${mm}/${yyyy}`;

      const dinero = Number(c.total_pagado_dinero ?? c.total ?? 0);
      const puntos = Number(c.total_pagado_puntos ?? 0);
      const cantEntradas = entradasPorCompra.get(String(c.id)) ?? 0;

      const actual = mapaDias.get(claveDia);
      if (!actual) {
        mapaDias.set(claveDia, {
          fecha: claveDia,
          fechaFormateada,
          cantidadCompras: 1,
          entradasVendidas: cantEntradas,
          facturacionDinero: dinero,
          puntosCanjeados: puntos,
        });
      } else {
        actual.cantidadCompras += 1;
        actual.entradasVendidas += cantEntradas;
        actual.facturacionDinero += dinero;
        actual.puntosCanjeados += puntos;
      }
    }

    return Array.from(mapaDias.values()).sort((a, b) => b.fecha.localeCompare(a.fecha));
  }

  exportarExcel(filas: FilaFacturacionDiaria[], nombreArchivo = 'reporte-facturacion-diaria') {
    const totales = this.calcularTotales(filas);

    const rows = filas.map((f) => ({
      Fecha: f.fechaFormateada,
      Compras: f.cantidadCompras,
      'Entradas Vendidas': f.entradasVendidas,
      'Facturación (ARS)': f.facturacionDinero,
      'Puntos Canjeados': f.puntosCanjeados,
    }));

    rows.push({
      Fecha: 'TOTAL',
      Compras: totales.cantidadCompras,
      'Entradas Vendidas': totales.entradasVendidas,
      'Facturación (ARS)': totales.facturacionDinero,
      'Puntos Canjeados': totales.puntosCanjeados,
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Facturación Diaria');
    XLSX.writeFile(wb, `${nombreArchivo}.xlsx`);
  }

  exportarPDF(filas: FilaFacturacionDiaria[], nombreArchivo = 'reporte-facturacion-diaria') {
    const doc = new jsPDF();
    const totales = this.calcularTotales(filas);

    doc.setFontSize(16);
    doc.text('Reporte de Facturación Diaria y Entradas', 14, 18);

    doc.setFontSize(10);
    doc.text(`Generado: ${new Date().toLocaleString('es-AR')}`, 14, 25);

    let y = 36;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Fecha', 14, y);
    doc.text('Compras', 52, y);
    doc.text('Entradas', 82, y);
    doc.text('Facturación', 115, y);
    doc.text('Pts Canjeados', 160, y);

    y += 4;
    doc.line(14, y, 196, y);
    y += 7;

    doc.setFont('helvetica', 'normal');
    for (const f of filas) {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.text(f.fechaFormateada, 14, y);
      doc.text(String(f.cantidadCompras), 52, y);
      doc.text(String(f.entradasVendidas), 82, y);
      doc.text(`$${f.facturacionDinero.toLocaleString('es-AR')}`, 115, y);
      doc.text(`${f.puntosCanjeados} pts`, 160, y);
      y += 7;
    }

    y += 3;
    doc.line(14, y, 196, y);
    y += 8;

    doc.setFont('helvetica', 'bold');
    doc.text('TOTAL', 14, y);
    doc.text(String(totales.cantidadCompras), 52, y);
    doc.text(String(totales.entradasVendidas), 82, y);
    doc.text(`$${totales.facturacionDinero.toLocaleString('es-AR')}`, 115, y);
    doc.text(`${totales.puntosCanjeados} pts`, 160, y);

    doc.save(`${nombreArchivo}.pdf`);
  }

  calcularTotales(filas: FilaFacturacionDiaria[]) {
    return filas.reduce(
      (acc, f) => ({
        cantidadCompras: acc.cantidadCompras + f.cantidadCompras,
        entradasVendidas: acc.entradasVendidas + f.entradasVendidas,
        facturacionDinero: acc.facturacionDinero + f.facturacionDinero,
        puntosCanjeados: acc.puntosCanjeados + f.puntosCanjeados,
      }),
      { cantidadCompras: 0, entradasVendidas: 0, facturacionDinero: 0, puntosCanjeados: 0 }
    );
  }
}