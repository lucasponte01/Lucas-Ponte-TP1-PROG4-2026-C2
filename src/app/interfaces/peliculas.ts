import { Timestamp } from 'rxjs';

export default interface Pelicula {
  id: string;
  nombre: string;
  sinopsis: string;
  imagen_url: string;
  duracion_min: number;
  restriccion_edad: number | null;
  fecha_estreno: string;
  preventa_pct_descuento : number;
  created_at: Timestamp<any>;
  generos: string[];
  
}

export interface PeliculaPorCrear {
  nombre: string;
  sinopsis: string;
  duracion_min: number;
  restriccion_edad: number | null;
  fecha_estreno: string;
  preventa_pct_descuento: number;
  generos: string[];
  imagen_url: string; 
}

export  interface PeliculaPorModificar {
  id: string;
  nombre: string;
  sinopsis: string;
  duracion_min: number;
  restriccion_edad: number | null;
  fecha_estreno: string;
  preventa_pct_descuento : number;
  generos: string[];
  imagen_url:string;
}

export interface PeliculaHistorial {
  peliculaId: string;
  titulo: string;
  posterUrl: string;
  fechaVista: string;
  cantidadCompras: number;
  calificacion: number | null;
  comentario: string | null;
}

export interface EntradaHistorialItem extends PeliculaHistorial {
  compraId: string;
  funcionId: string | null;
  fechaInicioFuncion: string | null;
  totalPagado: number;
  estadoPago: string;
  puedeCancelar: boolean;
  motivoBloqueoCancelacion: string | null;
}

export type EstadoPropuesta = 'pendiente' | 'aceptada' | 'rechazada';

export interface PropuestaPelicula {
  id: string;
  usuario_id: string;
  titulo: string;
  descripción: string;
  justificacion: string;
  estado: EstadoPropuesta;
  created_at: string;
  usuarios?: {
    nombre?: string;
    apellido?: string;
    email?: string;
  } | null;
}

export interface CrearPropuestaInput {
  usuario_id: string;
  titulo: string;
  descripción: string;
  justificacion: string;
}