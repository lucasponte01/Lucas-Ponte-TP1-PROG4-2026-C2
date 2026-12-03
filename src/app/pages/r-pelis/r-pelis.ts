import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PropuestaPelicula } from '../../interfaces/peliculas';
import { Auth } from '../../services/auth';
import { PropuestasService } from '../../services/peliculas/sumar_peli';
import { SupabaseService } from '../../services/supabase.service';
import { NavbarComponent } from '../../components/ui/navbar/navbar';
import { CampoInput } from '../../components/ui/campo-input/campo-input';
import { ErrorRequerido } from '../../components/ui/error-requerido/error-requerido';
import { ErrorMinlenght } from '../../components/ui/error-minlenght/error-minlenght';
import { ErrorMaxlenght } from '../../components/ui/error-maxlenght/error-maxlenght';
import { ErrorPattern } from '../../components/ui/error-pattern/error-pattern';

@Component({
  imports: [NavbarComponent, ReactiveFormsModule, CampoInput, ErrorRequerido, ErrorMinlenght, ErrorMaxlenght, ErrorPattern],
  selector: 'app-r-pelis',
  styleUrl: './r-pelis.css',
  templateUrl: './r-pelis.html',
})
export class RPelis {
  logo_menus = '/assets/imagenes/Gemini2.png';

  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private sup = inject(SupabaseService);
  private propuestasService = inject(PropuestasService);

  propuestas = signal<PropuestaPelicula[]>([]);
  cargando = signal<boolean>(false);
  enviando = signal<boolean>(false);
  mensajeExito = signal<string | null>(null);
  mensajeError = signal<string | null>(null);

  tienePendiente = computed(() =>
    this.propuestas().some((p) => p.estado === 'pendiente')
  );

  form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120) , Validators.pattern(/^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s.,:;()-]+$/)]],
    descripcion: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(800)]],
    justificacion: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(500)]],
  });

  async ngOnInit() {
    await this.cargarMisPropuestas();
  }

  private async obtenerUsuarioId(): Promise<string | null> {
    const userActual: any = this.auth.usuarioActual?.();
    if (userActual?.id) {
      return String(userActual.id);
    }

    const { data } = await this.sup.client.auth.getSession();
    return data.session?.user?.id ? String(data.session.user.id) : null;
  }

  async cargarMisPropuestas() {
    this.cargando.set(true);
    this.mensajeError.set(null);
    try {
      const usuarioId = await this.obtenerUsuarioId();
      if (!usuarioId) {
        this.mensajeError.set('Tenés que iniciar sesión para recomendar una película.');
        return;
      }

      const lista = await this.propuestasService.obtenerMisPropuestas(usuarioId);
      this.propuestas.set(lista);
    } catch (err: any) {
      console.error('Error al cargar propuestas del cliente:', err);
      this.mensajeError.set(err?.message ?? 'No se pudieron cargar tus recomendaciones.');
    } finally {
      this.cargando.set(false);
    }
  }

  async enviarRecomendacion() {
    if (this.form.invalid || this.tienePendiente() || this.enviando()) {
      this.form.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    this.mensajeError.set(null);
    this.mensajeExito.set(null);

    try {
      const usuarioId = await this.obtenerUsuarioId();
      if (!usuarioId) {
        throw new Error('Sesión no encontrada. Iniciá sesión nuevamente.');
      }

      const { titulo, descripcion, justificacion } = this.form.getRawValue();
      const creada = await this.propuestasService.crearPropuesta({
        usuario_id: usuarioId,
        titulo,
        descripción: descripcion,
        justificacion,
      });

      this.propuestas.update((actuales) => [creada, ...actuales]);
      this.form.reset();
      this.mensajeExito.set(
        '¡Recomendación enviada! Quedó en estado pendiente hasta que el administrador la revise.'
      );
    } catch (err: any) {
      console.error('Error al enviar recomendación:', err);
      this.mensajeError.set(err?.message ?? 'No se pudo enviar la recomendación.');
    } finally {
      this.enviando.set(false);
    }
  }
}
