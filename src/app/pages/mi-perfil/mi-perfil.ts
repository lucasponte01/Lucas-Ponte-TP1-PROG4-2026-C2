import { Component, computed, effect, inject, signal } from '@angular/core';
import { Auth } from '../../services/auth';
import { PerfilService } from '../../services/mi_perfil/perfil';
import { EntradaHistorialItem, PeliculaHistorial } from '../../interfaces/peliculas';
import { NavbarComponent } from '../../components/ui/navbar/navbar';
import { DatePipe } from '@angular/common';
import { ResumenPuntosPerfil } from '../../interfaces/canjes';

@Component({
  imports: [NavbarComponent , DatePipe],
  selector: 'app-mi-perfil',
  styleUrl: './mi-perfil.css',
  templateUrl: './mi-perfil.html',
})
export class MiPerfil {
  private auth = inject(Auth);
  private perfilService = inject(PerfilService);

  logo_menus = '/assets/imagenes/Gemini2.png';
  peliculas = signal<EntradaHistorialItem[]>([]);
  cargando = signal<boolean>(false);
  errorMsg = signal<string | null>(null);
  guardandoId = signal<string | null>(null);

  usuario = computed(() => this.auth.usuarioActual());
  estrellas = [1, 2, 3, 4, 5];

  resumenPuntos = signal<ResumenPuntosPerfil>({
    saldoActual: 0,
    totalCanjeado: 0,
    cantidadCanjes: 0,
    canjes: [],
  });
  cancelandoCompraId = signal<string | null>(null);
  exitoMsg = signal<string | null>(null);

  constructor() {
    effect(() => {
      const uid = this.usuario()?.id;
      if (uid) {
        void this.cargarHistorial(uid);
      } else {
        this.peliculas.set([]);
        this.resumenPuntos.set({
          saldoActual: 0,
          totalCanjeado: 0,
          cantidadCanjes: 0,
          canjes: [],
        });
      }
    });
  }

  async cargarHistorial(usuarioId: string) {
    this.cargando.set(true);
    this.errorMsg.set(null);
    try {
      const [lista, puntos] = await Promise.all([
        this.perfilService.obtenerHistorialPeliculas(usuarioId),
        this.perfilService.obtenerResumenYCanjes(usuarioId),
      ]);
      this.peliculas.set(lista);
      this.resumenPuntos.set(puntos);
    } catch (err) {
      console.error('Error cargando historial:', err);
      this.errorMsg.set('No se pudo cargar tu historial.');
    } finally {
      this.cargando.set(false);
    }
  }

  async cancelarCompra(item: EntradaHistorialItem) {
    const uid = this.usuario()?.id;
    if (!uid || !item.puedeCancelar) return;

    this.cancelandoCompraId.set(item.compraId);
    this.errorMsg.set(null);
    this.exitoMsg.set(null);

    try {
      const res = await this.perfilService.cancelarCompraConCredito({
        usuarioId: uid,
        compraId: item.compraId,
      });

      this.exitoMsg.set(
        `Compra cancelada. Se acreditaron +${res.creditoOtorgado} pts a tu saldo (nuevo saldo: ${res.nuevoSaldo} pts) y se liberaron tus butacas.`
      );
      await this.cargarHistorial(uid);
    } catch (err: any) {
      console.error('Error al cancelar compra:', err);
      this.errorMsg.set(err?.message ?? 'No se pudo cancelar la compra.');
    } finally {
      this.cancelandoCompraId.set(null);
    }
  }
}
