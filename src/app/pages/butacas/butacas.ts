import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import Butaca from '../../interfaces/butaca';
import { ButacaService } from '../../services/butacas/butacas';
import { NavbarComponent } from '../../components/ui/navbar/navbar';
import { CarritoService } from '../../services/carrito/carrito';
import { Carrito } from '../../components/ui/carrito/carrito';

@Component({
  selector: 'app-butacas',
  standalone: true,
  imports: [NavbarComponent, RouterModule, Carrito],
  styleUrl: './butacas.css',
  templateUrl: './butacas.html',
})
export class Butacas {
  logo_menus = '/assets/imagenes/Gemini2.png';
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private butacaService = inject(ButacaService);
  carritoService = inject(CarritoService);

  cargando = signal(true);
  funcionActual = signal<any>(null);
  filasConButacas = signal<{ fila: string; butacas: Butaca[] }[]>([]);
  butacasOcupadasIds = this.butacaService.butacasOcupadasIds;

  peliculaIdParaVolver = signal<string | null>(null);

  butacasSeleccionadasIds = computed(() =>
    this.carritoService.entradas().map((item) => item.id)
  );

  //modal vip
  modalVipAbierto = signal(false);
  butacaVipPendiente = signal<Butaca | null>(null);

  async ngOnInit() {
    this.route.queryParams.subscribe(async (params) => {
      const funcionId = params['funcionId'];
      if (!funcionId) return;

      await this.cargarDatos(funcionId);
    });
  }

  async cargarDatos(funcionId: string) {
    try {
      this.cargando.set(true);
      this.peliculaIdParaVolver.set(null);

      const funcion = await this.butacaService.mostrar_funcion_y_butacas(funcionId);
      this.funcionActual.set(funcion);

      const peliId = funcion?.pelicula_id ?? funcion?.pelicula?.id ?? null;
      this.peliculaIdParaVolver.set(peliId);

      const butacasSala = await this.butacaService.mostrar_por_sala(funcion.sala_id);
      const ocupadas = await this.butacaService.mostrar_ocupadas(funcionId);
      this.butacaService.butacasOcupadasIds.set(ocupadas);

      const agrupadas = (butacasSala || []).reduce(
        (acc: { [key: string]: Butaca[] }, butaca: Butaca) => {
          if (!acc[butaca.fila]) acc[butaca.fila] = [];
          acc[butaca.fila].push(butaca);
          return acc;
        },
        {}
      );

      const arrayFilas = Object.keys(agrupadas).map((fila) => ({
        fila,
        butacas: agrupadas[fila],
      }));

      this.filasConButacas.set(arrayFilas);
    } catch (error) {
      console.error('Error al cargar los datos de la sala:', error);
    } finally {
      this.cargando.set(false);
    }
  }

  private obtenerPrecioButaca(butaca: Butaca): number {
    const funcion = this.funcionActual();
    const b = butaca as any;

    if (butaca.tipo === 'vip') {
      return Number(b.precio ?? funcion?.precio_vip ?? funcion?.precio ?? 0);
    }
    return Number(b.precio_base ?? funcion?.precio_base ?? b.precio ?? 0);
  }

  Seleccionar(butaca: Butaca) {
  if (this.butacasOcupadasIds().includes(butaca.id)) return;

  const yaEstaSeleccionada = this.estaSeleccionada(butaca.id);

  // Solo pedimos confirmación al seleccionar una butaca VIP (no al quitarla)
  if (!yaEstaSeleccionada && butaca.tipo === 'vip') {
    this.butacaVipPendiente.set(butaca);
    this.modalVipAbierto.set(true);
    return;
  }

  this.aplicarSeleccionButaca(butaca, !yaEstaSeleccionada);
}

  confirmarButacaVip() {
    const butaca = this.butacaVipPendiente();
    if (butaca) {
      this.aplicarSeleccionButaca(butaca, true);
    }
      this.cancelarButacaVip();
  }

  cancelarButacaVip() {
    this.modalVipAbierto.set(false);
    this.butacaVipPendiente.set(null);
  }

  private aplicarSeleccionButaca(butaca: Butaca, seleccionar: boolean) {
    const salaLabel = this.funcionActual()?.sala_id
      ? `Sala ${this.funcionActual().sala_id}`
      : 'Entrada';

    this.carritoService.sincronizarButaca(
      {
        id: butaca.id,
        nombre: `Fila ${butaca.fila} - Asiento ${butaca.numero}`,
        precio: this.obtenerPrecioButaca(butaca),
        detalle: `${salaLabel}${butaca.tipo === 'vip' ? ' · VIP' : ''}`,
      },
      seleccionar
    );
  }

  estaSeleccionada(id: string): boolean {
    return this.butacasSeleccionadasIds().includes(id);
  }

  estaOcupada(id: string): boolean {
    return this.butacasOcupadasIds().includes(id);
  }

  async confirmarReserva() {
    if (this.butacasSeleccionadasIds().length === 0) return;

    try {
      this.cargando.set(true);
      const funcionId = this.funcionActual().id;

      await this.butacaService.reservar_butacas(funcionId, this.butacasSeleccionadasIds());
      const ocupadas = await this.butacaService.mostrar_ocupadas(funcionId);
      this.butacaService.butacasOcupadasIds.set(ocupadas);
    } catch (error) {
      console.error('Error al confirmar reserva:', error);
    } finally {
      this.cargando.set(false);
    }
  }

  async Candy_Carrito() {
    const funcionId = this.funcionActual()?.id;
    const butacaIds = this.carritoService.entradas().map((entrada) => entrada.id);

    if (!funcionId || butacaIds.length === 0) return;

    try {
      this.cargando.set(true);
      await this.butacaService.bloquearYEscucharAlIrACandy(funcionId, butacaIds);
      this.carritoService.cerrar();

      await this.router.navigate(['/candy'], {
        queryParams: {
          funcionId,
          modoCompra: '1',
        },
      });
    } catch (error) {
      console.error('Error al bloquear butacas para ir a Candy:', error);
    } finally {
      this.cargando.set(false);
    }
  }
}