import { inject, Injectable, signal } from '@angular/core';
import { StorageService } from '../storage/storage-service';
import Pelicula, { PeliculaPorCrear, PeliculaPorModificar } from '../../interfaces/peliculas';
import { SupabaseService } from '../supabase.service';

@Injectable({ providedIn: 'root' })
export class PeliculaService {
    stg = inject(StorageService);
    sup = inject(SupabaseService)
    

    peliculas = this.sup.client.from('peliculas');

    async mostrarpeliculas(): Promise<any[]> {
        const { data, error } = await this.peliculas.select('*')

        if (error) {
            throw error;
        }
        return data as Pelicula[];
    
    }

    async mostrar_pelicula_id(peliculaId: string): Promise<{ pelicula: any; funciones: any[]; resenas: any[] }> {
            const {data:pelicula, error:errorpelicula} = await this.peliculas.select('*').eq('id' , peliculaId).single();

            if(errorpelicula){
                throw errorpelicula;
            }

            if (!pelicula) {
                    throw new Error('No se encontró la película');
                }

            if (pelicula.imagen) {
                const { data: urlData } = this.sup.client.storage.from('Peliculas').getPublicUrl(pelicula.imagen);

                if (urlData) {
                pelicula.imagen = urlData.publicUrl;
                }
            }    
            
            const {data:funciones, error:errorfuncion} = await this.sup.client.from('funciones').select('* , salas (*)').eq('pelicula_id' , peliculaId);

            if(errorfuncion){
                throw errorfuncion;
            }

            const {data:resenas , error:errorresenas} = await this.sup.client.from('resenas').select('*').eq('pelicula_id' , peliculaId);

            if(errorresenas){
                throw errorresenas;
            }

            return { pelicula, funciones: funciones || [], resenas: resenas || [] };
        }

    async subirArchivo(file: File): Promise<string | null> {
        const ruta = `${Date.now()}.${file.type.split('/')[1]}`;
        const { error } = await this.sup.Stg.from('Peliculas').upload(ruta, file);

        if (error) {
            console.error(error);
            return null;
        }

        const { data: urlData } = this.sup.Stg.from('Peliculas').getPublicUrl(ruta);
        return urlData.publicUrl;
    }

    async crear_pelicula(pelicula: PeliculaPorCrear): Promise<void> {

        const {data, error } = await this.sup.client.from('peliculas').insert(pelicula);

        if (error) throw error;
        console.log(data,error);
    }

    async eliminar_pelicula(nombre: string):Promise<void>{
        const {data,error} = await this.peliculas.delete().eq('nombre', nombre);
    
        if(error){
            throw error;
        };
        console.log(data,error);
    }
    
    async modificar_pelicula(pelicula: PeliculaPorModificar): Promise<void> {

        const { data, error } = await this.peliculas.update(pelicula).eq('id', pelicula.id);

        if (error) throw error;

        console.log(data,error);
    }

    //seccion de proximamente 
    async obtenerPeliculasConAlerta(usuarioId: string): Promise<string[]> {
    const { data, error } = await this.sup.client
      .from('alertas_estreno')
      .select('pelicula_id')
      .eq('usuario_id', usuarioId);

    if (error) throw error;
    return (data ?? []).map((r) => String(r.pelicula_id));
  }

  async pelicula_activa(): Promise<string[]> {
    const { data, error } = await this.sup.client
            .from('alertas_estreno')
            .select('pelicula_id')
            .eq('notificado', true); 

        if (error) throw error;

        return Array.from(new Set((data ?? []).map((r) => String(r.pelicula_id))));
    }

  async cambiarEstadoAlerta(peliculaId: string, activar: boolean): Promise<boolean> {
    const { data, error } = await this.sup.client.functions.invoke('notify_estreno', {
      body: {
        accion: activar ? 'activar' : 'desactivar',
        pelicula_id: peliculaId,
      },
    });

    if (error) throw error;
    return Boolean(data?.activa);
  }

  async notificarVentaHabilitada(peliculaId: string): Promise<number> {
    const { data, error } = await this.sup.client.functions.invoke('notify_estreno', {
      body: {
        accion: 'notificar_estreno',
        pelicula_id: peliculaId,
      },
    });

    if (error) throw error;
    return Number(data?.notificados ?? 0);
  }

  async obtenerEstadoNotificadoPorPelicula(): Promise<Record<string, boolean>> {
    const { data, error } = await this.sup.client
        .from('alertas_estreno')
        .select('pelicula_id, notificado');

    if (error) throw error;

    const estadoPorPelicula: Record<string, boolean> = {};
    for (const fila of data ?? []) {
        const id = String(fila.pelicula_id);
        // Si alguna alerta ya fue notificada, queda en true
        estadoPorPelicula[id] = Boolean(estadoPorPelicula[id]) || Boolean(fila.notificado);
    }

    return estadoPorPelicula;
    }

  
}    

