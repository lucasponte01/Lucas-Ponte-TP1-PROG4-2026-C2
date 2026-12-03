export interface ItemCanjeHistorial {
  id: string;
  fecha: string | null;
  tipoItem: 'entrada' | 'candy' | string;
  tipoLabel: string;
  refId: string;
  nombreReferencia: string;
  puntosUsados: number;
}

export interface ResumenPuntosPerfil {
  saldoActual: number;
  totalCanjeado: number;
  cantidadCanjes: number;
  canjes: ItemCanjeHistorial[];
}