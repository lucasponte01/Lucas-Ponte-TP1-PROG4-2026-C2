import { Injectable, inject } from '@angular/core';
import { SupabaseService } from '../supabase.service';
import { PropuestaPelicula, EstadoPropuesta, CrearPropuestaInput } from '../../interfaces/peliculas';


@Injectable({
  providedIn: 'root',
})
export class PropuestasService {
  private sup = inject(SupabaseService);
  private readonly tabla = 'propuesta_peliculas';


  async obtenerMisPropuestas(usuarioId: string): Promise<PropuestaPelicula[]> {
    const { data, error } = await this.sup.client.from(this.tabla).select('*').eq('usuario_id', usuarioId).order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map((item) => item);
  }

  async tienePropuestaPendiente(usuarioId: string): Promise<boolean> {
    const { data, error } = await this.sup.client.from(this.tabla).select('id').eq('usuario_id', usuarioId).eq('estado', 'pendiente').limit(1);

    if (error) throw error;
    return (data?.length ?? 0) > 0;
  }

  async crearPropuesta(input: CrearPropuestaInput): Promise<PropuestaPelicula> {
    const yaTienePendiente = await this.tienePropuestaPendiente(input.usuario_id);
    if (yaTienePendiente) {
      throw new Error(
        'Ya tenés una propuesta pendiente. Esperá a que sea revisada para enviar otra.'
      );
    }

    const payload = {
      usuario_id: input.usuario_id,
      titulo: input.titulo.trim(),
      descripción: input.descripción.trim(),
      justificacion: input.justificacion.trim(),
      estado: 'pendiente' as EstadoPropuesta,
    };

    const { data, error } = await this.sup.client.from(this.tabla).insert(payload).select('*').single();

    if (error) {
      if (error.code === '23505') {
        throw new Error('Ya tenés una propuesta pendiente activa.');
      }
      throw error;
    }

    return data;
  }
async listarTodasPropuestas(filtroEstado: EstadoPropuesta | 'todas' = 'todas'): Promise<PropuestaPelicula[]> {
    let query = this.sup.client.from(this.tabla).select('*').order('created_at', { ascending: false });

    if (filtroEstado !== 'todas') {
      query = query.eq('estado', filtroEstado);
    }

    const { data, error } = await query;
    if (error) throw error;

    const propuestas = (data ?? []).map((item) => item);
    const userIds = Array.from(new Set(propuestas.map((p) => p.usuario_id).filter(Boolean)));

    if (userIds.length === 0) {
      return propuestas;
    }

    const { data: usuariosData } = await this.sup.client
      .from('usuarios')
      .select('id, nombre, apellido, mail')
      .in('id', userIds);

    const mapaUsuarios = new Map(
      (usuariosData ?? []).map((u: any) => [String(u.id), u])
    );

    return propuestas.map((p) => ({
      ...p,
      usuarios: mapaUsuarios.get(String(p.usuario_id)) ?? null,
    }));
  }

  async cambiarEstadoPropuesta(propuestaId: string,nuevoEstado: 'aceptada' | 'rechazada'): Promise<void> {
    const { error } = await this.sup.client.from(this.tabla).update({ estado: nuevoEstado }).eq('id', propuestaId);

    if (error) throw error;
  }
}