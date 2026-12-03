import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from "@angular/router";
import { Auth } from '../../services/auth';
import { ReactiveFormsModule } from '@angular/forms';
import Pelicula from '../../interfaces/peliculas';
import { Funcion } from '../../interfaces/funcion';
import { FuncionService } from '../../services/funciones/funciones';
import { StorageService } from '../../services/storage/storage-service';
import { MinAHsPipe } from '../../components/ui/pipe/min-a-hs-pipe';
import { PeliculaService } from '../../services/peliculas/peliculas';
import { CampoInput } from '../../components/ui/campo-input/campo-input';
import { NavbarComponent } from '../../components/ui/navbar/navbar';
import { AdminService } from '../../services/admin/admin';
import { esProximamente, parseISODateOnly, toDDMMYYYY } from '../../utils/parse_date';
import { PushNotificaciones } from '../../services/push/Push_notificaciones';
import { BotonPush } from '../../components/ui/boton/boton-push/boton-push';

@Component({
  imports: [RouterLink, ReactiveFormsModule, MinAHsPipe, CampoInput, NavbarComponent, BotonPush],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  logo_menus = "/assets/imagenes/Gemini2.png"
  private auth = inject(Auth);
  private route = inject(Router);
  private db = inject(PeliculaService)
  private funcion = inject(FuncionService);
  private stg = inject(StorageService);
  private adminService = inject(AdminService);
  private push = inject(PushNotificaciones);

  peliculas = signal<Pelicula[]>([]);
  funciones = signal<Funcion[]>([]);
  cargando = signal<boolean | null>(null)
  textoBusqueda = signal('');

  foto_pelicula = signal<string[]>([]);
  mostrarpeliculas = signal(false);
  cargando_peliculas = signal(false);

  esAdmin = signal<boolean>(false);
  rolActual = signal<string>('');

  esEmpleado = computed(() => this.rolActual() === 'empleado');
  esReportes = computed(() => this.rolActual() === 'reportes');
  esActividad = computed(() => this.rolActual() === 'actividad');
  esFacturacion = computed(() => this.rolActual() === 'facturacion');

  // modal edad
  modalEdadAbierto = signal(false);
  edadBloqueada = signal<number | null>(null);
  nombrePeliculaBloqueada = signal<string>('');

  // peliculas + vistas
  topPeliculas = signal<Pelicula[]>([]);
  cargandoTop = signal<boolean>(true);


  PeliculasFiltrados = computed(() => {
    const texto = this.textoBusqueda().trim().toLowerCase();
    const resultado: Pelicula[] = [];

    for (const pelicula of this.peliculas()) {
      if (!texto) {
        resultado.push(pelicula);
        continue;
      }

      const coincideNombre = pelicula.nombre.toLowerCase().includes(texto);
      let coincideGenero = false;
      for (const genero of pelicula.generos) {
        if (genero.toLowerCase().includes(texto)) {
          coincideGenero = true;
          break;
        }
      }

      if (coincideNombre || coincideGenero) {
        resultado.push(pelicula);
      }
    }

    return resultado;
  });

  onBuscar(texto: string): void {
    this.textoBusqueda.set(texto);
  }

  async ngOnInit() {
    this.cargando.set(true);
    try {
      const user = this.auth.usuarioActual();
        if (user?.id) {
          void this.verificarRolUsuario();
        } else {
          this.esAdmin.set(false);
        }
      await this.traerTodas_peliculas();
      await this.traerTodas_funciones();
      await this.cargarAlertas(this.auth.usuarioActual()?.id ?? null);
      await this.cargarEstadoNotificaciones();
      await this.cargarTopPeliculas();
      await this.abrirSelectorpelis();
    } catch (error) {
      console.error('Error al cargar datos iniciales:', error);
    } finally {
      this.cargando.set(false);
    }
  }

  private async cargarTopPeliculas(): Promise<void> {
    this.cargandoTop.set(true);
    try {
      const top3 = await this.adminService.obtenerTopPeliculasVendidas(3);
      this.topPeliculas.set(top3);
    } catch (error) {
      console.error('Error al cargar top 3 películas:', error);
      this.topPeliculas.set([]);
    } finally {
      this.cargandoTop.set(false);
    }
  }

  async verificarRolUsuario() {
    let user = this.auth.usuarioActual();
    if (!user?.id && !user?.email) {
      const { data } = await this.stg.client.auth.getSession();
      user = data.session?.user ?? null;
    }

    if (!user?.id && !user?.email) {
      this.esAdmin.set(false);
      this.rolActual.set('');
      return;
    }

    const rolDb = await this.auth.obtener_rol_usuario(user);
    const tipoMeta =
      typeof user.user_metadata?.['tipo'] === 'string'
        ? user.user_metadata['tipo'].trim().toLowerCase()
        : '';
    const tipoFinal = rolDb || tipoMeta;

    this.rolActual.set(tipoFinal);
    this.esAdmin.set(tipoFinal === 'admin' || tipoFinal === 'administrador');
  }

  async traerTodas_peliculas() {
    this.peliculas.set(await this.db.mostrarpeliculas());
  }

  async traerTodas_funciones() {
    this.funciones.set(await this.funcion.mostrar_funcion());
  }

  verDetallePelicula(pelicula: any) {
    const tienePermiso = this.auth.verificarAccesoPelicula(pelicula.restriccion_edad);
    console.log('¿Tiene acceso?', tienePermiso);

    if (tienePermiso) {
      this.route.navigate(['compra/funciones'], {
        queryParams: { peliculaId: pelicula.id },
      });
    } else {
      this.edadBloqueada.set(pelicula.restriccion_edad ?? 18);
      this.nombrePeliculaBloqueada.set(pelicula.nombre ?? '');
      this.modalEdadAbierto.set(true);
    }
  }

  cerrarModalEdad() {
    this.modalEdadAbierto.set(false);
    this.edadBloqueada.set(null);
    this.nombrePeliculaBloqueada.set('');
  }

  async abrirSelectorpelis(): Promise<void> {
    this.mostrarpeliculas.set(true);
    this.cargando_peliculas.set(true);
    try {
      const pelicula = await this.stg.listar_peliculas();
      this.foto_pelicula.set(pelicula);
    } catch (error) {
      console.error(error);
    } finally {
      this.cargando_peliculas.set(false);
    }
  }

  async cerrar_sesion() {
    try {
      await this.auth.cerrarSesion();
      this.route.navigate(['/login']);
    } catch (error) {
      console.error(error);
    }
  }

  // seccion proximamente
  alertasActivas = signal<Set<string>>(new Set());
  mensajeAlerta = signal<string | null>(null);
  errorAlerta = signal<boolean>(false);

  peliculasNotificadas = signal<Set<string>>(new Set());

  notificadoPorPelicula = signal<Record<string, boolean>>({});

  proximamente = computed(() => {
    const mapaNotificados = this.notificadoPorPelicula();
    return this.peliculas()
      .filter((p) => esProximamente(p.fecha_estreno) && !mapaNotificados[String(p.id)])
      .sort((a, b) => (a.fecha_estreno ?? '').localeCompare(b.fecha_estreno ?? ''));
  });

  estaNotificada(peliculaId: string | number): boolean {
    return Boolean(this.notificadoPorPelicula()[String(peliculaId)]);
  }

  

  formatearFechaEstreno(fechaISO: string | null | undefined): string {
    if (!fechaISO) return 'A confirmar';
    const fecha = parseISODateOnly(fechaISO.slice(0, 10));
    return fecha ? toDDMMYYYY(fecha) : fechaISO;
  }

  async cargarAlertas(usuarioId: string | null): Promise<void> {
    if (!usuarioId) {
      this.alertasActivas.set(new Set());
      return;
    }
    const ids = await this.db.obtenerPeliculasConAlerta(usuarioId);
    this.alertasActivas.set(new Set(ids));
  }

  async Alerta(pelicula: any): Promise<void> {
    this.mensajeAlerta.set(null);
    this.errorAlerta.set(false);

    const usuario = this.auth.usuarioActual();
    const usuarioId = usuario?.id ?? null;

    if (!usuarioId) {
      this.errorAlerta.set(true);
      this.mensajeAlerta.set('Iniciá sesión para activar alertas.');
      return;
    }

    const id = String(pelicula.id);
    const activar = !this.alertasActivas().has(id);

    try {
      let avisoPermiso = '';

      if (activar) {
        const token = await this.push.registrarTokenActual();
        if (!token) {
          avisoPermiso = ' (sin permiso de push en este dispositivo)';
        }
      }

      const activa = await this.db.cambiarEstadoAlerta(id, activar);
      const actualizado = new Set(this.alertasActivas());
      activa ? actualizado.add(id) : actualizado.delete(id);
      this.alertasActivas.set(actualizado);

      this.mensajeAlerta.set(
        activa
          ? `Alerta activada para "${pelicula.nombre}"${avisoPermiso}.`
          : `Alerta desactivada para "${pelicula.nombre}".`
      );
    } catch (err) {
      console.error(err);
      this.errorAlerta.set(true);
      this.mensajeAlerta.set('No se pudo actualizar la alerta.');
    }
  }

  async cargarEstadoNotificaciones() {
    const mapa = await this.db.obtenerEstadoNotificadoPorPelicula();
    this.notificadoPorPelicula.set(mapa);
  }

  proximosFiltrados = computed(() => {
    const notificadas = this.peliculasNotificadas();
    return this.proximamente().filter((p) => !notificadas.has(String(p.id)));
  });

  quitarDeProximamente(peliculaId: string): void {
    const actualizado = new Set(this.peliculasNotificadas());
    actualizado.add(String(peliculaId));
    this.peliculasNotificadas.set(actualizado);
  }
}