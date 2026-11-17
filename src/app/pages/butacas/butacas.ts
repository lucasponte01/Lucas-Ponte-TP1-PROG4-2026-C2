import { Component, inject, OnDestroy, signal } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import Butaca from '../../interfaces/butaca';
import { ButacaService } from '../../services/butacas/butacas';
import { NavbarComponent } from '../../components/ui/navbar/navbar';

@Component({
  selector: 'app-butacas',
  standalone: true,
  imports: [NavbarComponent, RouterModule],
  styleUrl: './butacas.css',
  templateUrl: './butacas.html',
})
export class Butacas implements OnDestroy{
  logo_menus = "/assets/imagenes/Gemini2.png";
  private route = inject(ActivatedRoute);
  private butacaService = inject(ButacaService);

  cargando = signal(true);
  funcionActual = signal<any>(null);
  filasConButacas = signal<{ fila: string; butacas: Butaca[] }[]>([]);
  butacasOcupadasIds = signal<string[]>([]);
  butacasSeleccionadasIds = signal<string[]>([]);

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

  Seleccionar(butaca: Butaca) {
    if (this.butacasOcupadasIds().includes(butaca.id)) return;

    if (butaca.tipo === 'vip') {
      const confirmar = window.confirm('Estás seleccionando una butaca VIP con costo diferencial. ¿Deseás continuar?');
      if (!confirmar) return;
    }

    const seleccionadas = [...this.butacasSeleccionadasIds()];
    const index = seleccionadas.indexOf(butaca.id);

    if (index > -1) {
      seleccionadas.splice(index, 1);
    } else {
      seleccionadas.push(butaca.id);
    }

    this.butacasSeleccionadasIds.set(seleccionadas);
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
}