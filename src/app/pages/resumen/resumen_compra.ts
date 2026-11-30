import { Component, computed, effect, inject, output, signal } from '@angular/core';
import { CarritoService } from '../../services/carrito/carrito';
import { SupabaseService } from '../../services/supabase.service';
import { EstadoResumenCompra } from '../../interfaces/compras';
import { Auth } from '../../services/auth';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Butacas } from '../butacas/butacas';
import { ButacaService } from '../../services/butacas/butacas';
import { NavbarComponent } from '../../components/ui/navbar/navbar';

@Component({
  imports: [CurrencyPipe, NavbarComponent],
  selector: 'app-resumen',
  styleUrl: './resumen.css',
  templateUrl: './resumen.html',
})
export class Resumen_compra {
  logo_menus = "/assets/imagenes/Gemini2.png"
  carrito = inject(CarritoService);
  auth = inject(Auth);
  private route = inject(ActivatedRoute);
  private butacasService = inject(ButacaService);

  confirmar = output<{ email: string; esAnonimo: boolean; usuarioId: string | null }>();
  estadoCambio = output<EstadoResumenCompra>();
  
  funcionvolver = signal<string | null>(null);
  intentoConfirmar = signal<boolean>(false);

  usuarioId = computed(() => this.auth.usuarioActual()?.id ?? null);
  esAnonimo = computed(() => !this.usuarioId());

  emailSesion = computed(() => {
    const user = this.auth.usuarioActual();
    if (!user) return null;
    return (user.email ?? (user.user_metadata?.['mail'] as string | undefined) ?? '').trim();
  });

  
  emailFinal = computed(() => {
    if (!this.esAnonimo()) {
      return this.emailSesion() ?? '';
    }
    return this.auth.email_invi().trim();
  });

  emailValido = computed(() => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.emailFinal());
  });

  puedeConfirmar = computed(() => {
    return this.carrito.cantidadTotal() > 0 && this.emailValido();
  });

  constructor() {
    effect(() => {
      const email = this.emailFinal();
      this.carrito.setEmailFlujo(email);
      this.estadoCambio.emit({
        email,
        esAnonimo: this.esAnonimo(),
        valido: this.emailValido(),
      });
    });
  }

  async ngOnInit() {
    const funcionId = this.route.snapshot.queryParamMap.get('funcionId');
    this.funcionvolver.set(funcionId)
    if (funcionId && !this.carrito.resumenFuncion()) {
      const funcion = await this.butacasService.mostrar_funcion_y_butacas(funcionId);
      if (funcion) {
        this.carrito.setResumenFuncion({
          funcionId: String(funcion.id),
          peliculaId: String(funcion.pelicula_id ?? ''),
          salaId: String(funcion.sala_id ?? ''),
          peliculaNombre: funcion.peliculas?.nombre ?? 'Película',
          salaNombre: funcion.sala_nombre ?? funcion.salas?.nombre ?? 'Sala',
          horario: funcion.inicio
            ? new Date(funcion.inicio).toLocaleString('es-AR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })
            : 'Horario a confirmar',
        });
      }
    }
  }

  Confirmar() {
    this.intentoConfirmar.set(true);
    if (!this.puedeConfirmar()) return;

    this.confirmar.emit({
      email: this.emailFinal(),
      esAnonimo: this.esAnonimo(),
      usuarioId: this.usuarioId(),
    });
  }
}
