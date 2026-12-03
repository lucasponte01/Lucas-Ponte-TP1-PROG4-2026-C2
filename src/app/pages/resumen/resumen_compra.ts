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
import { CompraService } from '../../services/compra/compras';
import { CuponesService } from '../../services/cupon/cupon';
import { Cupon } from '../../interfaces/cupon';
import { PuntosService } from '../../services/puntos/puntos';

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
  private compraService = inject(CompraService);
  private cuponService = inject(CuponesService);
  private puntosService = inject(PuntosService);

  confirmar = output<{ email: string; esAnonimo: boolean; usuarioId: string | null }>();
  estadoCambio = output<EstadoResumenCompra>();
  
  funcionvolver = signal<string | null>(null);
  intentoConfirmar = signal<boolean>(false);
  errorCompra = signal<string | null>(null);
  compraConfirmada = signal<{ id: string; qrCodigo: string } | null>(null);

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

  codigoCupon = signal('');
  errorCupon = signal<string | null>(null);
  aplicandoCupon = signal(false);
  cuponesElegibles = signal<Cupon[]>([]);
  mostrarModalCupon = signal<boolean>(false);

  saldoPuntos = signal<number>(0);

  saldoRestante = computed(() =>
    Math.max(0, this.saldoPuntos() - this.carrito.totalPuntosCanje())
  );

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
    effect(() => {
      const subtotal = this.carrito.totalGeneral();
      const cupon = this.carrito.cuponAplicado();
      if (!cupon) return;

      if (subtotal <= 0) {
        this.carrito.quitarCupon();
        return;
      }

      const monto = Math.round((subtotal * Number(cupon.valor)) / 100);
      this.carrito.aplicarDescuentoCupon(cupon, monto);
    });
    effect(() => {
      const uid = this.usuarioId();
      if (!uid) {
        this.cuponesElegibles.set([]);
        this.mostrarModalCupon.set(false);
        this.saldoPuntos.set(0);
        return;
      }

      this.cargarCuponesElegibles(uid);
      this.cargarSaldoPuntos(uid);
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

  async aplicar_cupon(): Promise<void> {
    this.errorCupon.set(null);

    const codigo = this.codigoCupon().trim();
    if (!codigo) {
      this.errorCupon.set('Ingresá un código de cupón.');
      return;
    }

    const subtotal = this.carrito.totalGeneral();
    if (subtotal <= 0) {
      this.errorCupon.set('Agregá ítems al carrito antes de aplicar un cupón.');
      return;
    }

    this.aplicandoCupon.set(true);
    try {
      const res = await this.cuponService.validarYCalcularDescuento({
        codigo,
        subtotal,
        usuarioId: this.usuarioId(),
      });

      if (!res.ok) {
        this.carrito.quitarCupon();
        this.errorCupon.set(res.motivo);
        return;
      }

      this.carrito.aplicarDescuentoCupon(res.cupon, res.descuento);
    } catch (err) {
      console.error('Error al validar cupón:', err);
      this.errorCupon.set('No se pudo validar el cupón. Intentá de nuevo.');
    } finally {
      this.aplicandoCupon.set(false);
    }
  }

  quitar_cupon(): void {
    this.errorCupon.set(null);
    this.codigoCupon.set('');
    this.carrito.quitarCupon();
  }

  async cargarCuponesElegibles(uid: string): Promise<void> {
  try {
        const elegibles = await this.cuponService.obtenerCuponesElegiblesParaUsuario(uid);
        this.cuponesElegibles.set(elegibles);
        if (elegibles.length > 0 && !this.carrito.cuponAplicado()) {
          this.mostrarModalCupon.set(true);
        }
      } catch (err) {
        console.error('Error al obtener cupones disponibles:', err);
      }
    }

    cerrarModalCupon(): void {
      this.mostrarModalCupon.set(false);
    }

    async usarCuponSugerido(codigo: string): Promise<void> {
      this.codigoCupon.set(codigo);
      this.mostrarModalCupon.set(false);
      await this.aplicar_cupon();
    }

    async cargarSaldoPuntos(uid: string): Promise<void> {
      try {
        const saldo = await this.puntosService.obtenerSaldo(uid);
        this.saldoPuntos.set(saldo);
      } catch (err) {
        console.error('Error al cargar saldo de puntos:', err);
      }
    }

  async Confirmar() {
    this.intentoConfirmar.set(true);
    this.errorCompra.set(null);

    if (!this.puedeConfirmar()) return;

    const uid = this.usuarioId();
    const fn = this.carrito.resumenFuncion();
    const total = this.carrito.totalConDescuento();

    
    const itemsCanjeados = uid
      ? this.carrito.items().filter((i) => i.canjeado && (i.costoPuntos ?? 0) > 0)
      : [];
    const puntosCanjeados = uid ? this.carrito.totalPuntosCanje() : 0;

    try {
      const compra = await this.compraService.finalizarCompra({
        usuarioId: uid,
        emailContacto: this.emailFinal(),
        peliculaId: fn?.peliculaId ?? '',
        funcionId: fn?.funcionId ?? '',
        salaId: fn?.salaId ?? '',
        peliculaNombre: fn?.peliculaNombre ?? 'Película',
        salaNombre: fn?.salaNombre ?? 'Sala',
        horarioTexto: fn?.horario ?? 'Horario a confirmar',
        totalPagadoDinero: total,
        totalPagadoPuntos: puntosCanjeados,
        estadoPago: 'pagado',
      });

      if (uid && itemsCanjeados.length > 0) {
        for (const item of itemsCanjeados) {
          const costoTotalItem = Number(item.costoPuntos ?? 0) * item.cantidad;
          await this.puntosService.canjearPuntos({
            usuarioId: uid,
            puntosUsados: costoTotalItem,
            tipoItem: item.tipo === 'entrada' ? 'entrada' : 'candy',
            refId: item.id,
          });
        }
        await this.cargarSaldoPuntos(uid);
      }

      this.compraConfirmada.set({
        id: compra.id,
        qrCodigo: compra.qr_codigo,
      });

      this.confirmar.emit({
        email: this.emailFinal(),
        esAnonimo: this.esAnonimo(),
        usuarioId: uid,
      });

      this.carrito.limpiar(false);
    } catch (err) {
      console.error('Error al confirmar la compra:', err);
      this.errorCompra.set('No se pudo registrar la compra. Revisá la conexión e intentá de nuevo.');
    }
  }
}
