import { Component, signal } from '@angular/core';
import { createClient } from '@supabase/supabase-js';
import { environment } from '../../../../../environments/environment';

@Component({
  imports: [],
  selector: 'app-boton-push',
  styleUrl: './boton-push.css',
  templateUrl: './boton-push.html',
})
export class BotonPush {
  private supabase = createClient(environment.supabaseUrl, environment.supabaseKey);

  enviando = signal(false);
  estado = signal<string | null>(null);

  async dispararBienvenida() {
    this.enviando.set(true);
    this.estado.set(null);

    try {
      const { data, error } = await this.supabase.functions.invoke('prueba_vienvenida', {
        body: {
          accion: 'prueba_bienvenida',
          titulo: 'Bienvenido a Fotograma',
          mensaje: '¡Push de prueba enviado al instante!',
        },
      });

      if (error) throw error;

      this.estado.set(`Enviado (${data?.enviados ?? 1} dispositivo/s).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al enviar el push';
      this.estado.set(msg);
    } finally {
      this.enviando.set(false);
    }
  }
}
