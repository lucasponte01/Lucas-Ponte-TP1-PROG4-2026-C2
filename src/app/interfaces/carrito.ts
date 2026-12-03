export interface ItemCarrito {
  id: string; // ej: butaca.id o producto/combo.id
  nombre: string;
  precio: number;
  cantidad: number;
  tipo: 'entrada' | 'candy';
  detalle?: string; 
  costoPuntos?: number | null;
  canjeado?: boolean;
}

export interface ResumenFuncionCarrito {
  funcionId: string;
  peliculaId: string;
  salaId: string;
  peliculaNombre: string;
  salaNombre: string;
  horario: string;
  costoPuntos?: number | null;
  canjeado?: boolean;
}