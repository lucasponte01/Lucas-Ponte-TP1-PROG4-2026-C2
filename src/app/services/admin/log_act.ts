import { inject, Injectable } from "@angular/core";
import { Auth } from "../auth";
import { SupabaseService } from "../supabase.service";
import { RegistrarLogInput, RegistroLogActividad } from "../../interfaces/log_act";

@Injectable({ providedIn: 'root' })
export class LogActividadService {
  private sup = inject(SupabaseService);
  private auth = inject(Auth);

  async registrar(input: RegistrarLogInput): Promise<void> {
    try {
      const userActual: any = this.auth.usuarioActual?.();
      let staffId: string | null = userActual?.id ?? null;

      if (!staffId) {
        const { data } = await this.sup.client.auth.getSession();
        staffId = data.session?.user?.id ?? null;
      }

      const { error } = await this.sup.client.from('log_actividad').insert({
        staff_id: staffId,
        accion: input.accion,
        entidad: input.entidad,
        entidad_id: input.entidadId ?? null,
        detalle: input.detalle ?? {},
      });

      if (error) {
        console.error('Error al insertar en log_actividad:', error);
      }
    } catch (err) {
      console.error('Excepción al registrar log_actividad:', err);
    }
  }

  async listarLogs(limite = 100): Promise<RegistroLogActividad[]> {
    const { data, error } = await this.sup.client.from('log_actividad').select('id, staff_id, accion, entidad, entidad_id, detalle, creado_en').order('creado_en', { ascending: false }).limit(limite);

    if (error) {
      console.error('Error al consultar log_actividad:', error);
      return [];
    }

    return (data ?? []) as RegistroLogActividad[];
  }
}