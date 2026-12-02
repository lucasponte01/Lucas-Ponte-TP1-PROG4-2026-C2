export interface ResultadoValidacionQr {
  ok: boolean;
  yaValidado?: boolean;
  compraId?: string;
  entradasActualizadas: number;
  candyActualizados: number;
  mensaje: string;
}