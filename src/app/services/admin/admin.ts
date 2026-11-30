import { inject, Injectable } from "@angular/core";
import { SupabaseService } from "../supabase.service";
import { RankingCandy, RankingPelicula } from "../../interfaces/estadisticas";

export type PeriodoEstadistica = 'semana' | 'mes';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private sup = inject(SupabaseService);

private obtenerFechaDesde(periodo: PeriodoEstadistica): string {
    const desde = new Date();
    if (periodo === 'semana') {
      desde.setDate(desde.getDate() - 7);
    } else {
      desde.setDate(desde.getDate() - 30);
    }
    return desde.toISOString();
  }

  async obtenerPeliculasMasVistas(periodo: PeriodoEstadistica): Promise<RankingPelicula[]> {
    const fechaDesde = this.obtenerFechaDesde(periodo);

    const { data: compras, error: errCompras } = await this.sup.client
      .from('compras')
      .select('id, pelicula_id, fecha_compra, estado_pago')
      .neq('estado_pago', 'cancelado')
      .not('pelicula_id', 'is', null)
      .gte('fecha_compra', fechaDesde);

    if (errCompras) throw errCompras;

    const conteoPorPelicula = new Map<string, number>();
    for (const c of compras ?? []) {
      const pelId = String(c.pelicula_id);
      conteoPorPelicula.set(pelId, (conteoPorPelicula.get(pelId) ?? 0) + 1);
    }

    const ids = Array.from(conteoPorPelicula.keys());
    const nombresPorId = new Map<string, string>();

    if (ids.length > 0) {
      const { data: peliculas, error: errPel } = await this.sup.client
        .from('peliculas')
        .select('id, nombre')
        .in('id', ids);

      if (errPel) throw errPel;

      for (const p of peliculas ?? []) {
        nombresPorId.set(String(p.id), p.nombre ?? 'Película');
      }
    }

    return Array.from(conteoPorPelicula.entries())
      .map(([peliculaId, totalCompras]) => ({
        peliculaId,
        nombre: nombresPorId.get(peliculaId) ?? 'Película',
        totalCompras,
      }))
      .sort((a, b) => b.totalCompras - a.totalCompras);
  }

  async obtenerCandyMasVendido(periodo: PeriodoEstadistica): Promise<RankingCandy[]> {
    const fechaDesde = this.obtenerFechaDesde(periodo);

    const { data: comprasValidas, error: errCompras } = await this.sup.client
      .from('compras')
      .select('id')
      .neq('estado_pago', 'cancelado')
      .gte('fecha_compra', fechaDesde);

    if (errCompras) throw errCompras;

    const compraIds = (comprasValidas ?? []).map((c) => c.id);
    if (compraIds.length === 0) return [];

    const { data: items, error: errItems } = await this.sup.client
      .from('compra_items_candy')
      .select('nombre_producto, cantidad, subtotal, estado')
      .in('compra_id', compraIds)
      .neq('estado', 'cancelado');

    if (errItems) throw errItems;

    const acumulado = new Map<string, { cantidadVendida: number; recaudacion: number }>();

    for (const item of items ?? []) {
      const nombre = item.nombre_producto ?? 'Producto Candy';
      const cant = Number(item.cantidad ?? 0);
      const sub = Number(item.subtotal ?? 0);
      const actual = acumulado.get(nombre) ?? { cantidadVendida: 0, recaudacion: 0 };

      acumulado.set(nombre, {
        cantidadVendida: actual.cantidadVendida + cant,
        recaudacion: actual.recaudacion + sub,
      });
    }

    return Array.from(acumulado.entries())
      .map(([nombreProducto, datos]) => ({
        nombreProducto,
        cantidadVendida: datos.cantidadVendida,
        recaudacion: datos.recaudacion,
      }))
      .sort((a, b) => b.cantidadVendida - a.cantidadVendida);
  }
}