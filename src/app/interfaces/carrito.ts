export interface ItemCarrito {
  id: string; // ej: butaca.id o producto/combo.id
  nombre: string;
  precio: number;
  cantidad: number;
  tipo: 'entrada' | 'candy';
  detalle?: string; 
}

export interface ResumenFuncionCarrito {
  funcionId: string;
  peliculaId: string;
  salaId: string;
  peliculaNombre: string;
  salaNombre: string;
  horario: string;
}