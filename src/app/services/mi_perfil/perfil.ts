import { inject, Injectable } from "@angular/core";
import { SupabaseService } from "../supabase.service";
import { PeliculaHistorial } from "../../interfaces/peliculas";
import { ResumenPuntosPerfil, ItemCanjeHistorial } from "../../interfaces/canjes";

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private sup = inject(SupabaseService);

  async obtenerHistorialPeliculas(usuarioId: string): Promise<PeliculaHistorial[]> {
    const [{ data: compras, error: errCompras }, { data: resenas, error: errResenas }] =
        await Promise.all([
        this.sup.client
            .from('compras')
            .select('id, fecha_compra, pelicula_id, funcion_id, estado_pago')
            .eq('usuario_id', usuarioId)
            .neq('estado_pago', 'cancelado')
            .order('fecha_compra', { ascending: false }),
        this.sup.client
            .from('resenas')
            .select('pelicula_id, estrellas, comentario, creada_en')
            .eq('usuario_id', usuarioId)
            .order('creada_en', { ascending: false }),
        ]);

    if (errCompras) throw errCompras;
    if (errResenas) throw errResenas;

    const peliculaIds = Array.from(
        new Set(
        (compras ?? [])
            .map((c) => c.pelicula_id)
            .filter((id): id is string => Boolean(id))
        )
    );

    const mapaPeliculas = new Map<string, { nombre: string; posterUrl: string }>();

        if (peliculaIds.length > 0) {
            const { data: peliculasData, error: errPeliculas } = await this.sup.client
            .from('peliculas')
            .select('id, nombre, imagen_url')
            .in('id', peliculaIds);

            if (errPeliculas) throw errPeliculas;

            for (const p of peliculasData ?? []) {
            mapaPeliculas.set(String(p.id), {
                nombre: p.nombre ?? 'Película',
                posterUrl: p.imagen_url ?? '',
            });
            }
        }

        const mapaResenas = new Map<string, { estrellas: number; comentario: string | null }>();
        for (const r of resenas ?? []) {
            const pelId = String(r.pelicula_id);
            if (!mapaResenas.has(pelId)) {
            mapaResenas.set(pelId, {
                estrellas: Number(r.estrellas),
                comentario: r.comentario ?? null,
            });
            }
        }

        const agrupado = new Map<string, PeliculaHistorial>();

        for (const row of compras ?? []) {
            const pelId = String(row.pelicula_id ?? '');
            if (!pelId) continue;

            const pel = mapaPeliculas.get(pelId);
            const resena = mapaResenas.get(pelId);
            const existente = agrupado.get(pelId);

            if (!existente) {
            agrupado.set(pelId, {
                peliculaId: pelId,
                titulo: pel?.nombre ?? 'Película',
                posterUrl: pel?.posterUrl ?? '',
                fechaVista: row.fecha_compra,
                cantidadCompras: 1,
                calificacion: resena ? resena.estrellas : null,
                comentario: resena ? resena.comentario : null,
            });
            } else {
            existente.cantidadCompras += 1;
            }
        }

        return Array.from(agrupado.values());
        }
    
    async obtenerResumenYCanjes(usuarioId: string): Promise<ResumenPuntosPerfil> {
    const [
      { data: credito, error: errCredito },
      { data: movimientosCanje, error: errMovs },
      { data: canjesData, error: errCanjes },
    ] = await Promise.all([
      this.sup.client.from('creditos').select('saldo').eq('usuario_id', usuarioId).maybeSingle(),
      this.sup.client.from('movimientos_credito').select('id, monto, creado_en, tipo').eq('usuario_id', usuarioId).eq('tipo', 'canje').order('creado_en', { ascending: false }),
      this.sup.client.from('canje_credito').select('id, movimiento_id, tipo_item, ref_id, puntos_usados').eq('usuario_id', usuarioId),
    ]);

    if (errCredito) throw errCredito;
    if (errMovs) throw errMovs;
    if (errCanjes) throw errCanjes;

    const saldoActual = Number(credito?.saldo ?? 0);

    const mapaMovimientos = new Map<string, string | null>();
    let totalDesdeMovs = 0;

    for (const m of movimientosCanje ?? []) {
      mapaMovimientos.set(String(m.id), m.creado_en ?? null);
      totalDesdeMovs += Math.abs(Number(m.monto ?? 0));
    }

    const candyIds = Array.from(
      new Set(
        (canjesData ?? [])
          .filter((c) => c.tipo_item === 'candy' && c.ref_id)
          .map((c) => String(c.ref_id))
      )
    );

    const mapaCandy = new Map<string, string>();
    if (candyIds.length > 0) {
      const { data: candies } = await this.sup.client.from('candy_productos').select('id, nombre').in('id', candyIds);

      for (const p of candies ?? []) {
        mapaCandy.set(String(p.id), p.nombre ?? 'Producto Candy');
      }
    }

    const canjes: ItemCanjeHistorial[] = (canjesData ?? []).map((c) => {
      const tipoItem = String(c.tipo_item ?? '');
      const refId = String(c.ref_id ?? '');
      const esEntrada = tipoItem === 'entrada';
      const esCandy = tipoItem === 'candy';

      const nombreReferencia = esCandy
        ? (mapaCandy.get(refId) ?? `Producto #${refId.slice(0, 8)}`)
        : esEntrada
          ? `Entrada / Butaca #${refId.slice(0, 8)}`
          : `Ítem #${refId.slice(0, 8)}`;

      return {
        id: String(c.id),
        fecha: c.movimiento_id ? (mapaMovimientos.get(String(c.movimiento_id)) ?? null) : null,
        tipoItem,
        tipoLabel: esEntrada ? 'Entrada' : esCandy ? 'Candy Bar' : tipoItem || 'Canje',
        refId,
        nombreReferencia,
        puntosUsados: Number(c.puntos_usados ?? 0),
      };
    });

    canjes.sort((a, b) => {
      const ta = a.fecha ? new Date(a.fecha).getTime() : 0;
      const tb = b.fecha ? new Date(b.fecha).getTime() : 0;
      return tb - ta;
    });

    const totalDesdeCanjes = canjes.reduce((acc, item) => acc + item.puntosUsados, 0);
    const totalCanjeado = totalDesdeCanjes > 0 ? totalDesdeCanjes : totalDesdeMovs;

    return {
      saldoActual,
      totalCanjeado,
      cantidadCanjes: canjes.length,
      canjes,
    };
  }
}