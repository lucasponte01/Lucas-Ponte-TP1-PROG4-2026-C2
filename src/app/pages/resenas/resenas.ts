import { Component, computed, inject, signal } from '@angular/core';
import { Auth } from '../../services/auth';
import { Reseñas } from '../../services/resenas/reseñas';
import { ActivatedRoute, Router } from '@angular/router';
import { PeliculaService } from '../../services/peliculas/peliculas';
import { NavbarComponent } from '../../components/ui/navbar/navbar';
import { MinAHsPipe } from '../../components/ui/pipe/min-a-hs-pipe';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ResenasPorCrear } from '../../interfaces/resenas';
import { CampoInput } from '../../components/ui/campo-input/campo-input';
import { ErrorRequerido } from '../../components/ui/error-requerido/error-requerido';
import { ErrorMinlenght } from '../../components/ui/error-minlenght/error-minlenght';
import { ErrorMaxlenght } from '../../components/ui/error-maxlenght/error-maxlenght';
import { ErrorPattern } from '../../components/ui/error-pattern/error-pattern';

@Component({
  imports: [NavbarComponent, MinAHsPipe, ReactiveFormsModule, CampoInput, ErrorRequerido, ErrorMinlenght, ErrorMaxlenght, ErrorPattern],
  selector: 'app-resenas',
  styleUrl: './resenas.css',
  templateUrl: './resenas.html',
})
export class Resenas {
  logo_menus = "/assets/imagenes/Gemini2.png"
  private route = inject(ActivatedRoute);
  private peliculaService = inject(PeliculaService);
  private resenasservices = inject(Reseñas)
  ruta = inject(Router);
  
  pelicula = signal<any>(null);
  resenas = signal<ResenasPorCrear[]>([]);
  cargando = signal<boolean>(true);

  err = signal('');

  async ngOnInit() {
    this.route.queryParams.subscribe(async params => {
      const peliculaId = params['peliculaId'];
      if (peliculaId) {
        await this.cargar_Datos_Pelicula(peliculaId);
      }
    });
  }

  promedioEstrellas = computed(() => {
    const lista = this.resenas();
    if (!lista || lista.length === 0) return 0;
    const suma = lista.reduce((acc, curr) => acc + curr.estrellas, 0);
    return (suma / lista.length).toFixed(1);
  });

  form_crear_resena = new FormGroup({
    estrellas: new FormControl<number>(5, [Validators.required , Validators.min(1) , Validators.max(5)]),
    comentario: new FormControl<string | null>('', [Validators.required , Validators.minLength(5) , Validators.maxLength(150), Validators.pattern(/^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ.]+$/)]),
  });


  async cargar_Datos_Pelicula(id: string) {
      
      this.cargando.set(true);
      try {
        const respuesta = await this.peliculaService.mostrar_pelicula_id(id);

        this.pelicula.set(respuesta.pelicula);
        this.resenas.set(respuesta.resenas );

      } catch (error) {
        this.err.set('Error al cargar detalles de la película:'+  this.extraerMensajeError(error, 'intentá nuevamente.'));
      } finally {
        this.cargando.set(false);
      }
    }

  async crear_resena_pelicula() {
    if (this.form_crear_resena.invalid || !this.pelicula()) return;
      this.cargando.set(true);
    try {
      const datosResena : ResenasPorCrear = {
        pelicula_id: this.pelicula().id,
        estrellas: Number(this.form_crear_resena.value.estrellas),
        comentario: this.form_crear_resena.value.comentario ||""
      };
      await this.resenasservices.crear_resena(datosResena);
      this.form_crear_resena.reset();
      this.ruta.navigate(['/home']);
      await this.cargar_Datos_Pelicula(this.pelicula().id);
    } catch (error) {
      this.err.set('Error al crear la reseña:' + this.extraerMensajeError(error, 'intentá nuevamente.'));
    } finally {
      this.cargando.set(false);
    }
  }

  private extraerMensajeError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as { message?: unknown }).message || fallback);
  }
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
}
}
