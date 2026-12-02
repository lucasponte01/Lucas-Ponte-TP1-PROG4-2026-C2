
import { inject, Injectable, signal } from '@angular/core';
import { SupabaseService } from '../supabase.service';
import Butaca from '../../interfaces/butaca';
import { RealtimeChannel } from '@supabase/supabase-js';

@Injectable({ providedIn: 'root' })
export class ButacaService {
  sup = inject(SupabaseService);

  canalButacas = this.sup.client.channel('cambios-butacas-sala');
  private canalFuncion: RealtimeChannel | null = null;
  private funcionSuscriptaId: string | null = null;

  butacasOcupadasIds = signal<string[]>([]);

  async mostrar_por_sala(sala_id: string): Promise<Butaca[]> {
    const { data, error } = await this.sup.client.from('butacas').select('*').eq('sala_id', sala_id).order('fila').order('numero');

    if (error) throw error;
    return data as Butaca[];
  }

  async mostrar_funcion_y_butacas(funcion_id: string) {
  const { data, error } = await this.sup.client
    .from('funciones')
    .select('*, salas(nombre), peliculas(nombre, preventa_pct_descuento, fecha_estreno)')
    .eq('id', funcion_id)
    .single();

  if (error) throw error;

  
  let salaNombre = (data as any)?.salas?.nombre as string | undefined;
  if (!salaNombre && data?.sala_id) {
    const { data: sala } = await this.sup.client
      .from('salas')
      .select('nombre')
      .eq('id', data.sala_id)
      .maybeSingle();
    salaNombre = sala?.nombre;
  }

  return {
    ...data,
    sala_nombre: salaNombre ?? 'Sala',
  };
}

  async mostrar_ocupadas(funcion_id: string): Promise<string[]> {
    const { data, error } = await this.sup.client
      .from('butacas_ocupadas')
      .select('butaca_id')
      .eq('funcion_id', funcion_id);

    if (error) throw error;

    const ids: string[] = [];
    for (const fila of data ?? []) {
      ids.push(fila.butaca_id);
    }
    return ids;
  }

  async reservar_butacas(funcion_id: string, butaca_ids: string[]): Promise<void> {
  if (butaca_ids.length === 0) return;

  const filas = butaca_ids.map((butaca_id) => ({
    funcion_id,
    butaca_id,
  }));

  const { error } = await this.sup.client
    .from('reservas_temporales')
    .upsert(filas, {
      onConflict: 'funcion_id,butaca_id',
      ignoreDuplicates: true,
    });

  if (error) throw error;
}

  realtime_butacas(funcionId: string, callback: () => void){
    return this.sup.client
      .channel(`room-${funcionId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'reservas_temporales',
          filter: `funcion_id=eq.${funcionId}`
        },
        () => {
          callback(); 
        }
      )
      .subscribe();
  }

  async bloquearYEscucharAlIrACandy(funcionId: string, butacaIds: string[]): Promise<void> {
    if (!funcionId) return;

    
    if (butacaIds.length > 0) {
      await this.reservar_butacas(funcionId, butacaIds);
    }

    
    const ocupadas = await this.mostrar_ocupadas(funcionId);
    this.butacasOcupadasIds.set(ocupadas);

    
    if (this.funcionSuscriptaId === funcionId && this.canalFuncion) {
      return;
    }

    this.detenerEscuchaCandy();
    this.funcionSuscriptaId = funcionId;
    this.canalFuncion = this.realtime_butacas(funcionId, async () => {
      const actualizadas = await this.mostrar_ocupadas(funcionId);
      this.butacasOcupadasIds.set(actualizadas);
    });
  }

  detenerEscuchaCandy(): void {
    if (this.canalFuncion) {
      this.sup.client.removeChannel(this.canalFuncion);
      this.canalFuncion = null;
    }
    this.funcionSuscriptaId = null;
  }
  
}
