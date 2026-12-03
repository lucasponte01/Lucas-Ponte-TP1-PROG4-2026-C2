import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EstadoPropuesta, PropuestaPelicula } from '../../../interfaces/peliculas';
import { PropuestasService } from '../../../services/peliculas/sumar_peli';
import { NavbarComponent } from '../../../components/ui/navbar/navbar';

@Component({
  imports: [NavbarComponent],
  selector: 'app-propuestas',
  styleUrl: './propuestas.css',
  templateUrl: './propuestas.html',
})
export class Propuestas {
  logo_menus = '/assets/imagenes/Gemini2.png';

  private propuestasService = inject(PropuestasService);
  private router = inject(Router);
 

  tituloPrecargado = signal<string>('');
  descripcionPrecargada = signal<string>('');
  propuestaIdPrecargada = signal<string | null>(null);

  readonly filtros: Array<EstadoPropuesta | 'todas'> = [
    'pendiente',
    'aceptada',
    'rechazada',
    'todas',
  ];

  propuestas = signal<PropuestaPelicula[]>([]);
  filtroEstado = signal<EstadoPropuesta | 'todas'>('pendiente');
  cargando = signal<boolean>(false);
  procesandoId = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  ngOnInit() {
    void this.cargarPropuestas();
  }

  async seleccionarFiltro(estado: EstadoPropuesta | 'todas') {
    this.filtroEstado.set(estado);
    await this.cargarPropuestas();
  }

  async cargarPropuestas() {
    this.cargando.set(true);
    this.mensajeError.set(null);
    try {
      const lista = await this.propuestasService.listarTodasPropuestas(this.filtroEstado());
      this.propuestas.set(lista);
    } catch (err: any) {
      console.error('Error al cargar propuestas:', err);
      this.mensajeError.set(err?.message ?? 'No se pudieron cargar las propuestas.');
    } finally {
      this.cargando.set(false);
    }
  }

  async aceptarPropuesta(propuesta: PropuestaPelicula) {
    this.procesandoId.set(propuesta.id);
    this.mensajeError.set(null);
    try {
      await this.propuestasService.cambiarEstadoPropuesta(propuesta.id, 'aceptada');
      await this.navegarAAltaConPrecarga(propuesta);
    } catch (err: any) {
      console.error('Error al aceptar propuesta:', err);
      this.mensajeError.set(err?.message ?? 'No se pudo aceptar la propuesta.');
    } finally {
      this.procesandoId.set(null);
    }
  }

  async rechazarPropuesta(propuesta: PropuestaPelicula) {
    this.procesandoId.set(propuesta.id);
    this.mensajeError.set(null);
    try {
      await this.propuestasService.cambiarEstadoPropuesta(propuesta.id, 'rechazada');
      await this.cargarPropuestas();
    } catch (err: any) {
      console.error('Error al rechazar propuesta:', err);
      this.mensajeError.set(err?.message ?? 'No se pudo rechazar la propuesta.');
    } finally {
      this.procesandoId.set(null);
    }
  }

  aplicarPrecargaAlFormulario(): void {
    const titulo = this.tituloPrecargado();
    const descripcion = this.descripcionPrecargada();

    if (!titulo && !descripcion) return;
  }
  private async navegarAAltaConPrecarga(propuesta: PropuestaPelicula) {
    await this.router.navigate(['/admin/peliculas'], {
      queryParams: {
        propuestaId: propuesta.id,
        titulo: propuesta.titulo,
        descripcion: propuesta.descripción,
      },
      state: {
        propuestaPrecargada: {
          id: propuesta.id,
          titulo: propuesta.titulo,
          descripcion: propuesta.descripción,
          justificacion: propuesta.justificacion,
        },
      },
    });
  }
}

