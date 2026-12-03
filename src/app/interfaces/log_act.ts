export type AccionLog =
  | 'crear_funcion'
  | 'modificar_precio'
  | 'validar_qr'
  | string;

export interface RegistrarLogInput {
  accion: AccionLog;
  entidad: string;
  entidadId?: string | null;
}

export interface RegistroLogActividad {
  id: string;
  staff_id: string | null;
  accion: string;
  entidad: string;
  entidad_id: string | null;
  creado_en: string;
}

export interface LogActividadVista {
  id: string;
  staff_id: string | null;
  usuario_nombre: string;
  usuario_mail: string;
  accion: string;
  entidad: string;
  entidad_id: string | null;
  creado_en: string;
}