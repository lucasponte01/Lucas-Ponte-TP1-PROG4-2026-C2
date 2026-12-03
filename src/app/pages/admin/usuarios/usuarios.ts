import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../../services/auth';
import { StorageService } from '../../../services/storage/storage-service';
import { FormGroup, FormControl, Validators, ReactiveFormsModule } from '@angular/forms';
import { fechaNacimientoValidator } from '../../../validators/fecha-nacimiento.validator';
import UsuarioPorCrear from '../../../interfaces/usuario';
import { CampoInput } from '../../../components/ui/campo-input/campo-input';
import { ErrorRequerido } from '../../../components/ui/error-requerido/error-requerido';
import { ErrorMaxlenght } from '../../../components/ui/error-maxlenght/error-maxlenght';
import { ErrorMinlenght } from '../../../components/ui/error-minlenght/error-minlenght';
import { ErrorPattern } from '../../../components/ui/error-pattern/error-pattern';
import { ErrorEmail } from '../../../components/ui/error-email/error-email';
import { NavbarComponent } from '../../../components/ui/navbar/navbar'; 
import { Rolservises } from '../../../services/admin/rol';

export const TIPOS_BASE = ['admin', 'cliente', 'empleado', 'reportes', 'actividad', 'facturacion'] as const;

@Component({
  imports: [ReactiveFormsModule, CampoInput, ErrorRequerido, ErrorMaxlenght, ErrorMinlenght, ErrorPattern, ErrorEmail, NavbarComponent],
  selector: 'app-usuarios',
  styleUrl: './usuarios.css',
  templateUrl: './usuarios.html',
})
export class Usuarios {
  auth = inject(Auth)
  rout = inject(Router)
  stg = inject(StorageService)
  sup = inject(Rolservises)

  logo_2= "/assets/imagenes/Gemini2.png"

  errores = signal("")
  avatares = signal<string[]>([]);
  mensajeExito = signal('');
  avatarSeleccionado = signal<string | null>(null);
  mostrarSelectorAvatar = signal(false);
  cargando_Avatares = signal(false);

  vistaActiva = signal<string>('crear');

  tiposRol = signal<string[]>([...TIPOS_BASE]);
  usuariosLista = signal<any[]>([]);
  cargandoUsuarios = signal<boolean>(false);
  guardandoRol = signal<boolean>(false);
  filtroUsuario = signal<string>('');
  usuarioSeleccionado = signal<any | null>(null);
  rolEdicion = signal<string>('cliente');

  async ngOnInit() {
      await this.cargarRolesConfigurables();
    }

  cambiarVista(vista: string) {
    this.vistaActiva.set(vista);
    this.errores.set('');
    this.mensajeExito.set('');
    if (vista === 'roles') {
      void this.cargarUsuarios();
    }
  }

  async cargarRolesConfigurables() {
    try {
      const { data, error } = await this.sup.obtener_rol();
      if (error || !data) return;

      const setRoles = new Set<string>([...TIPOS_BASE]);
      for (const r of data) {
        const nom = String(r?.name ?? '').trim().toLowerCase();
        if (nom) setRoles.add(nom);
      }
      this.tiposRol.set(Array.from(setRoles));
    } catch (err) {
      console.error('Error al cargar roles:', err);
    }
  }

  async cargarUsuarios() {
    this.cargandoUsuarios.set(true);
    this.errores.set('');
    try {
      const { data, error } = await this.sup.cargar_usuarios()

      if (error) throw error;
      this.usuariosLista.set(data ?? []);
    } catch (err: unknown) {
      this.errores.set(err instanceof Error ? err.message : 'No se pudieron cargar los usuarios.');
    } finally {
      this.cargandoUsuarios.set(false);
    }
  }

  usuariosFiltrados(): any[] {
    const q = this.filtroUsuario().trim().toLowerCase();
    const lista = this.usuariosLista();
    if (!q) return lista;
    return lista.filter((u) => {
      const nombre = String(u.nombre ?? '').toLowerCase();
      const apellido = String(u.apellido ?? '').toLowerCase();
      const email = String(u.email ?? '').toLowerCase();
      const tipo = String(u.tipo ?? '').toLowerCase();
      return nombre.includes(q) || apellido.includes(q) || email.includes(q) || tipo.includes(q);
    });
  }

  seleccionarUsuario(u: any) {
    this.usuarioSeleccionado.set(u);
    this.rolEdicion.set(String(u.tipo ?? 'cliente').toLowerCase());
    this.mensajeExito.set('');
    this.errores.set('');
  }

  async guardarRolUsuario() {
      const u = this.usuarioSeleccionado();
      const nuevoTipo = this.rolEdicion().trim().toLowerCase();
      if (!u || !nuevoTipo) return;

      this.guardandoRol.set(true);
      this.errores.set('');
      this.mensajeExito.set('');

      try {
        const { error } = await this.sup.guardar_rol(u.id, nuevoTipo);

        if (error) throw error;

        this.usuariosLista.update((arr) =>
          arr.map((item) => (item.id === u.id ? { ...item, tipo: nuevoTipo } : item))
        );
        this.usuarioSeleccionado.set({ ...u, tipo: nuevoTipo });
        this.mensajeExito.set(`Rol "${nuevoTipo}" asignado a ${u.email ?? u.nombre}.`);
      } catch (err: unknown) {
        this.errores.set(err instanceof Error ? err.message : 'No se pudo actualizar el rol.');
      } finally {
        this.guardandoRol.set(false);
      }
    }
  form_registro_admin = new FormGroup({
    nombre: new FormControl('', [Validators.required, Validators.minLength(2) , Validators.maxLength(15) , Validators.pattern(/^[a-zA-Z\- ]+$/)]),
    apellido: new FormControl('', [Validators.required, Validators.minLength(2) , Validators.maxLength(15) , Validators.pattern(/^[a-zA-Z\- ]+$/)]),
    email: new FormControl('', [Validators.email , Validators.required]),
    contrasena: new FormControl('',[Validators.required , Validators.minLength(6)]),
    fecha_nacimiento: new FormControl('', [Validators.required, fechaNacimientoValidator]),
    tipo_sangre: new FormControl('', [Validators.required]),
    color_ojos: new FormControl('', [Validators.required]),
    dias_vacaciones: new FormControl<number | null>(null, [Validators.required, Validators.min(1) ,Validators.max(365) ]),
    foto: new FormControl<string | null>(null,),
    tipo: new FormControl('admin', [Validators.required , Validators.pattern(/^[a-zA-Z\- ]+$/)])
  });

   cargarImagenCrear(evento: Event) {
    const elemento = evento.target as HTMLInputElement;
    if (elemento.files && elemento.files.length > 0) {
      this.form_registro_admin.controls.foto.setValue(URL.createObjectURL(elemento.files[0]));
    }
  }

  async registrar_admin(){
    if (this.form_registro_admin.invalid) {
      return;
    }

    this.errores.set("");

    const payload = this.form_registro_admin.getRawValue();

    try {
      await this.auth.registrar_admin(payload as UsuarioPorCrear);
      this.form_registro_admin.reset({
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo registrar el usuario.';
      this.errores.set(msg);
    }
  }

  async abrirSelectorAvatar(): Promise<void> {
  this.mostrarSelectorAvatar.set(true);
  this.cargando_Avatares.set(true);
  this.errores.set("")

  try {
    this.errores.set("")
      const avatares = await this.stg.listarAvatares();
      this.avatares.set(avatares);
    } catch (error) {
      this.errores.set(error instanceof Error ? error.message : String(error));
    } finally {
      this.cargando_Avatares.set(false);
    } 
  } 

  elegirAvatar(url: string): void {
    this.avatarSeleccionado.set(url);
  }

  confirmarAvatar(): void {
    this.form_registro_admin.controls.foto.setValue(this.avatarSeleccionado());
    this.mostrarSelectorAvatar.set(false);
  }

  //eliminar usuario
  form_eliminar = new FormGroup({
      email: new FormControl('', [Validators.email , Validators.required]),
    })

  async eliminar_usuario(){
    if (this.form_eliminar.invalid) {
      return;
    }

    this.errores.set("");

    try {
      await this.auth.eliminar_usuario(this.form_eliminar.value.email as string);
      this.form_eliminar.reset();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo eliminar el usuario.';
      this.errores.set(msg);
    }
  }
}
