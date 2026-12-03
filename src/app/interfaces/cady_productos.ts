export default interface CandyProducto {
  id: string;
  nombre: string;
  precio:number;
  activo:boolean;
  categorias:string[];
  foto:string
  costo_puntos?: number | null;
}

export interface CandyPorCrear {
  nombre: string;
  precio:number;
  categorias:string[];
  foto:string
  costo_puntos?: number | null;
}

export interface CandyPorModificar {
  id:string;
  nombre: string;
  precio:number;
  categorias:string[];
  foto:string
  costo_puntos?: number | null;
}

export interface ItemCarritoCandy {
  id: string;
  nombre: string;
  precio: number;
  tipo: 'producto' | 'combo';
  cantidad: number;
}