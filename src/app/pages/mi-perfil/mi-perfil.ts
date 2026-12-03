import { Component, computed, effect, inject, signal } from '@angular/core';
import { Auth } from '../../services/auth';
import { PerfilService } from '../../services/mi_perfil/perfil';
import { PeliculaHistorial } from '../../interfaces/peliculas';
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
  peliculas = signal<PeliculaHistorial[]>([]);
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



}
