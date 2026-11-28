import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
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
export class Butacas implements OnDestroy{
  logo_menus = "/assets/imagenes/Gemini2.png";
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private butacaService = inject(ButacaService);
  carritoService = inject(CarritoService);

  cargando = signal(true);
  funcionActual = signal<any>(null);
  filasConButacas = signal<{ fila: string; butacas: Butaca[] }[]>([]);
  butacasOcupadasIds = signal<string[]>([]);
  butacasSeleccionadasIds = computed(() =>
  this.carritoService.entradas().map((item) => item.id)
);

  private subscription: any;

  async ngOnInit() {
    this.route.queryParams.subscribe(async params => {
      const funcionId = params['funcionId'];
      if (!funcionId) return;

      await this.cargarDatos(funcionId);

      this.subscription = this.butacaService.realtime_butacas(funcionId, async () => {
        
        const ocupadas = await this.butacaService.mostrar_ocupadas(funcionId);
        this.butacasOcupadasIds.set(ocupadas);
      });
    });
  }

ngOnDestroy() {
    
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }

  async cargarDatos(funcionId: string) {
    try {
      this.cargando.set(true);

      const funcion = await this.butacaService.mostrar_funcion_y_butacas(funcionId);
      this.funcionActual.set(funcion);
      const butacasSala = await this.butacaService.mostrar_por_sala(funcion.sala_id);
      const ocupadas = await this.butacaService.mostrar_ocupadas(funcionId);
      this.butacasOcupadasIds.set(ocupadas);
     
      const agrupadas = (butacasSala || []).reduce((acc: { [key: string]: Butaca[] }, butaca: Butaca) => {
        if (!acc[butaca.fila]) acc[butaca.fila] = [];
        acc[butaca.fila].push(butaca);
        return acc;
      }, {});

      const arrayFilas = Object.keys(agrupadas).map(fila => ({
        fila,
        butacas: agrupadas[fila]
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
    return Number(b.precio_base ?? funcion?.precio_base ?? b.precio ??0);
  }

  Seleccionar(butaca: Butaca) {
    if (this.butacasOcupadasIds().includes(butaca.id)) return;

    if (butaca.tipo === 'vip') {
      const confirmar = window.confirm('Estás seleccionando una butaca VIP con costo diferencial. ¿Deseás continuar?');
      if (!confirmar) return;
    }

    const yaEstaSeleccionada = this.estaSeleccionada(butaca.id);
    const ahoraSeleccionada = !yaEstaSeleccionada;

    const salaLabel = this.funcionActual()?.sala_id ? `Sala ${this.funcionActual().sala_id}` : 'Entrada';
    this.carritoService.sincronizarButaca(
      {
        id: butaca.id,
        nombre: `Fila ${butaca.fila} - Asiento ${butaca.numero}`,
        precio: this.obtenerPrecioButaca(butaca),
        detalle: `${salaLabel}${butaca.tipo === 'vip' ? ' · VIP' : ''}`,
      },
      ahoraSeleccionada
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
      console.log('Reserva temporal registrada con éxito');
      
    } catch (error) {
      console.error('Error al confirmar reserva:', error);
    } finally {
      this.cargando.set(false);
    }
  }

  irACandyDesdeCarrito() {
    this.carritoService.cerrar();
    this.router.navigate(['/candy'], {
      queryParams: {
        funcionId: this.funcionActual()?.id,
        modoCompra: '1',
      },
    });
  }
}