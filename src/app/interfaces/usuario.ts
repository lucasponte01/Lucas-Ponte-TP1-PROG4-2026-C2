import { Timestamp } from "rxjs";

export default interface Usuario {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  contrasena: string;
  fecha_nacimiento: string;
  tipo_sangre: string;
  color_ojos: string;
  dias_vacaciones: number;
  foto: string;
  tipo:string;
  created_at: Timestamp<unknown>;
}

export default interface UsuarioPorCrear{
  nombre: string;
  apellido: string;
  email: string;
  contrasena: string;
  fecha_nacimiento: string;
  tipo_sangre: string;
  color_ojos: string;
  dias_vacaciones: number;
  foto: string;
  tipo:string;
}
