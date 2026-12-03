export interface Compra {
  usuarioId: string | null;
  emailContacto: string;
  funcionId: string;
  peliculaId: string;
  salaId: string;
  peliculaNombre: string;
  salaNombre: string;
  horarioTexto: string;
  totalPagadoDinero: number;
  totalPagadoPuntos?: number;
  estadoPago?: string;
}

export interface EstadoResumenCompra {
  email: string;
  esAnonimo: boolean;
  valido: boolean;
}

