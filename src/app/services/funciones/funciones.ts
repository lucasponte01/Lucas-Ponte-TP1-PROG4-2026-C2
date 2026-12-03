import { inject, Injectable } from '@angular/core';
import { StorageService } from '../storage/storage-service';
import {Funcion, FuncionPorCrear, FuncionPorModificar} from '../../interfaces/funcion'
import { SupabaseService } from '../supabase.service';
import { Logactividad } from '../admin/log_act';

@Injectable({ providedIn: 'root' })
export class FuncionService {
    stg = inject(StorageService);
    sup = inject(SupabaseService)
    private log_service = inject(Logactividad);
    
    funciones = this.sup.client.from('funciones');

    async mostrar_funcion(): Promise<any[]> {
        const { data, error } = await this.funciones.select('*')

        if (error) {
            throw error;
        }
        return data as Funcion[];

    }


    async mostrar_funcion_por_id(peliculaId: string): Promise<Funcion[]> {
        const { data, error } = await this.funciones.select('*, salas:sala_id ( nombre )').eq('pelicula_id', peliculaId);
         if (error) throw error;
        return data as Funcion[];
    }
    
    async crear_funcion(funcion: FuncionPorCrear): Promise<void> {
        const { data: funcionCreada, error } = await this.funciones.insert(funcion).select().single();

        if (error) {
        throw error;
        }

        await this.log_service.registrar({
        accion: 'crear_funcion',
        entidad: 'funciones',
        entidadId: funcionCreada?.id ?? null,
        });
    }


    async eliminar_funcion(id:string):Promise<void>{
        const {data, error} = await this.funciones.delete().eq('id' , id);
    
        if(error){
            throw error;
        };
        console.log(data,error);
    }

    async modificar_funcion(funcion: FuncionPorModificar) {
        const { data: funcionActualizada, error } = await this.funciones.update(funcion).eq('id', funcion.id).select().maybeSingle();

        if (error) {
        throw error;
        }

        await this.log_service.registrar({
        accion: 'modificar_funcion',
        entidad: 'funciones',
        entidadId: funcion.id,
        });
    }

}