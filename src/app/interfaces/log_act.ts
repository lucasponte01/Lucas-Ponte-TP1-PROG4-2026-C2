export type AccionLog =
  | 'crear_funcion'
  | 'modificar_precio'
  | 'validar_qr'
  | string;

export interface RegistrarLogInput {
  accion: AccionLog;
  entidad: string;
  entidadId?: string | null;
  detalle?: Record<string, unknown>;
}

export interface RegistroLogActividad {
  id: string;
  staff_id: string | null;
  accion: string;
  entidad: string;
  entidad_id: string | null;
  detalle: Record<string, unknown> | null;
  creado_en: string;
}