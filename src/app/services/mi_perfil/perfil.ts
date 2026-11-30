import { inject, Injectable } from "@angular/core";
import { SupabaseService } from "../supabase.service";
import { PeliculaHistorial } from "../../interfaces/peliculas";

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
}