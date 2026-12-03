import { inject, Injectable } from "@angular/core";
import { Auth } from "../auth";
import { SupabaseService } from "../supabase.service";
import { LogActividadVista, RegistrarLogInput, RegistroLogActividad } from "../../interfaces/log_act";

@Injectable({ providedIn: 'root' })
export class Logactividad {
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
      });

      if (error) {
        console.error('Error al insertar en log_actividad:', error);
      }
    } catch (err) {
      console.error('Excepción al registrar log_actividad:', err);
    }
  }

  async obtenerHistorialLogs(limite = 200): Promise<LogActividadVista[]> {
    const { data: logs, error } = await this.sup.client.from('log_actividad').select('id, staff_id, accion, entidad, entidad_id, creado_en').order('creado_en', { ascending: false }).limit(limite);

    if (error) {
      console.error('Error al obtener log_actividad:', error);
      return [];
    }

    const rows = logs ?? [];
    const staffIds = Array.from(
      new Set(rows.map((r) => r.staff_id).filter((id): id is string => Boolean(id)))
    );

    let mapaUsuarios = new Map<string, { nombre: string; mail: string }>();

    if (staffIds.length > 0) {
      const { data: usuarios, error: errUsers } = await this.sup.client.from('usuarios').select('id, nombre, apellido, mail').in('id', staffIds);

      if (!errUsers && usuarios) {
        for (const u of usuarios as any[]) {
          const nombreCompleto = [u.nombre, u.apellido].filter(Boolean).join(' ').trim();
          mapaUsuarios.set(u.id, {
            nombre: nombreCompleto || u.mail || u.id,
            mail: u.mail ?? '',
          });
        }
      }
    }

    return rows.map((r) => {
      const info = r.staff_id ? mapaUsuarios.get(r.staff_id) : undefined;
      return {
        ...r,
        usuario_nombre: info?.nombre ?? (r.staff_id ? `ID: ${r.staff_id}` : 'Sistema / Sin usuario'),
        usuario_mail: info?.mail ?? '',
      };
    });
  }
}