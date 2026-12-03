import { Injectable, inject } from "@angular/core";
import { Auth } from "../auth";
import { SupabaseService } from "../supabase.service";

@Injectable({ providedIn: 'root' })
export class Rolservises {
  private sup = inject(SupabaseService);

  async obtener_rol() {
    return await this.sup.client.from('roles').select('name');
  }

  async cargar_usuarios() {
    return await this.sup.client
      .from('usuarios')
      .select('*')
      .order('nombre', { ascending: true });
  }

  async guardar_rol(usuarioId: string | number, nuevoTipo: string) {
    return await this.sup.client
      .from('usuarios')
      .update({ tipo: nuevoTipo })
      .eq('id', usuarioId);
  }
}
