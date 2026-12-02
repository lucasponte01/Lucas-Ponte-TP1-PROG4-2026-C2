export interface ResultadoValidacionQr {
  ok: boolean;
  yaValidado?: boolean;
  compraId?: string;
  entradasActualizadas: number;
  candyActualizados: number;
  mensaje: string;
}

export interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string }>>;
}

export interface BarcodeDetectorConstructorLike {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}