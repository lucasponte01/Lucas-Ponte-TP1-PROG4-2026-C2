import { computed, inject, Injectable, signal, WritableSignal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { User } from '@supabase/supabase-js';
import { Router } from '@angular/router';
import UsuarioPorCrear from '../interfaces/usuario';
import { parseDate, toISODateOnly } from '../utils/parse_date';
import { CarritoService } from './carrito/carrito';
import { StorageService } from './storage/storage-service';

@Injectable({ providedIn: 'root' })
export class Auth {
    private _supabaseService = inject(SupabaseService);
    private carritoService = inject(CarritoService);
    stg = inject(StorageService);
    private router = inject(Router);
    usuarioActual = signal<User | null>(null);
    nombre_invi = signal<string>('');
    email_invi = signal<string>('');

 
  emailCliente = computed(() => {
    return this.usuarioActual()?.email ?? this.email_invi().trim();
  });

  esCompraAnonima = computed(() => !this.usuarioActual());

 
  constructor() {
    void this.cargarUsuarioActual();

    this._supabaseService.Auth.onAuthStateChange((_event, session) => {
      this.usuarioActual.set(session?.user ?? null);
    });
  }

  verificarAccesoPelicula(restriccionEdad: number | null): boolean {
    if (!restriccionEdad || restriccionEdad === 0) {
      return true;
    }

    const user = this.usuarioActual();
    const fechaNacimiento = user?.user_metadata?.['fecha_nacimiento'];

    if (!fechaNacimiento) {
      return restriccionEdad < 18;
    }

    const fecha = new Date(fechaNacimiento);
    const hoy = new Date();
    let edad = hoy.getFullYear() - fecha.getFullYear();
    const noCumplio =
      hoy.getMonth() < fecha.getMonth() ||
      (hoy.getMonth() === fecha.getMonth() && hoy.getDate() < fecha.getDate());
    if (noCumplio) edad--;

    console.log('Edad del usuario:', edad, 'Edad mínima requerida:', restriccionEdad);

    return edad >= restriccionEdad;
  }



    public async registrar(usuario : UsuarioPorCrear){
      const fecha = parseDate(usuario.fecha_nacimiento);
      if (!fecha) throw new Error('Fecha de nacimiento inválida');


    const {data,error} = await this._supabaseService.Auth.signUp({
            email: usuario.email,
            password: usuario.contrasena,
            options: {
            data: {
                nombre: usuario.nombre,
                apellido: usuario.apellido,
                fecha_nacimiento: toISODateOnly(fecha),
                tipo_sangre: usuario.tipo_sangre,
                color_ojos: usuario.color_ojos,
                dias_vacaciones: usuario.dias_vacaciones,
                avatar_url: usuario.foto,
                tipo: 'cliente'
                }
            }
          
        });
        
            if(error) {
                throw error
            };

        this.router.navigate(['/']);
        return data
        
    }

    public async registrar_admin(usuario : UsuarioPorCrear){
      const fecha = parseDate(usuario.fecha_nacimiento);
        if (!fecha) throw new Error('Fecha de nacimiento inválida');
      const {data,error} = await this._supabaseService.Auth.signUp({
        email: usuario.email,
          password: usuario.contrasena,
          options: {
          data: {
              nombre: usuario.nombre,
              apellido: usuario.apellido,
              fecha_nacimiento: toISODateOnly(fecha),
              tipo_sangre: usuario.tipo_sangre,
              color_ojos: usuario.color_ojos,
              dias_vacaciones: usuario.dias_vacaciones,
              avatar_url: usuario.foto,
              tipo: usuario.tipo
            }
          }
            
        });
          
        if(error) {
            throw error
        };

      
      return data
          
  }

 async eliminar_usuario(email: string){
    const mailLimpio = email.trim().toLowerCase();
    try {
      const { error } = await this._supabaseService.client.rpc(
        'eliminar_usuario_por_mail',
        { p_mail: mailLimpio }
      );

      if (error) {
        throw error;
      }

    }catch (error) {
      console.error('Error al eliminar el usuario:', error);
      throw new Error('No se pudo eliminar el usuario.');
    }
  };
  
  async login(res: any) {
    const { data, error } = await this._supabaseService.Auth.signInWithPassword({
      email: res.email,
      password: res.password,
    });

    if (error) {
      throw new Error(`Error al loguearse: ${error.message}`);
    }

    if (!data.user) {
      throw new Error('Error al loguearse: ningún usuario retornado');
    }

    
    const { data: usuarioData, error: dbError } = await this._supabaseService.client
      .from('usuarios')
      .select('tipo')
      .eq('id', data.user.id)
      .maybeSingle();

    if (dbError || !usuarioData) {
      await this._supabaseService.Auth.signOut();
      throw new Error('Acceso denegado: el usuario no tiene un rol asignado');
    }

    const tipo = usuarioData.tipo?.trim();

    
    this.usuarioActual.set(data.user);
    
    return { user: data.user, tipo: tipo }; 
  }


  async logear_anonimo(nombre: string, email: string): Promise<void> {
  const emailLimpio = email.trim();
  const nombreLimpio = nombre.trim();

  
  if (this.usuarioActual()) {
    this.usuarioActual.set(null);
    await this._supabaseService.Auth.signOut();
  }

  this.nombre_invi.set(nombreLimpio);
  this.email_invi.set(emailLimpio);

  this.router.navigate(['/home']);
}

  async cargarUsuarioActual(): Promise<void> {
    const { data } = await this._supabaseService.Auth.getUser();
    this.usuarioActual.set(data?.user ?? null);
  }

  async verificar_rol(user: any): Promise<boolean> {
    const rol = await this.obtener_rol_usuario(user);
    return rol === 'admin' || rol === 'administrador';
  }

  async obtener_rol_usuario(user: any): Promise<string> {
    if (!user?.id && !user?.email) {
      return '';
    }

    let query = this.stg.client.from('usuarios').select('tipo');
    query = user?.id ? query.eq('id', user.id) : query.ilike('mail', user.email.trim());

    const { data, error } = await query.maybeSingle();
    if (error) {
      console.error('Error al verificar rol en usuarios:', error);
      return '';
    }

    return typeof data?.tipo === 'string' ? data.tipo.trim().toLowerCase() : '';
  }


    async cerrarSesion() {
    const { error } = await this._supabaseService.Auth.signOut();
    this.usuarioActual.set(null);
    this.nombre_invi.set('');
    this.email_invi.set('');
    this.carritoService.limpiar();
    this.router.navigate(['/']);

    if (error) {
      throw new Error(`Logout failed: ${error.message}`);
    }
  }
}
    

