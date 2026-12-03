import { Injectable } from "@angular/core";
import { SupabaseService } from "../supabase.service";


export type TipoItemCanje = 'entrada' | 'candy';

@Injectable({ providedIn: 'root' })
export class PuntosService {
  constructor(private sup: SupabaseService) {}

  async obtenerSaldo(usuarioId: string): Promise<number> {
    if (!usuarioId) return 0;

    const { data, error } = await this.sup.client.from('creditos').select('saldo').eq('usuario_id', usuarioId).maybeSingle();

    if (error) {
      console.error('Error obteniendo saldo de puntos:', error);
      return 0;
    }

    return Number(data?.saldo ?? 0);
  }

  async acumularPuntosPorCompra(params: {
    usuarioId: string | null | undefined;
    montoPagado: number;
    compraId: string;
  }): Promise<number> {
    const { usuarioId, montoPagado, compraId } = params;

    if (!usuarioId) return 0;

    const puntosGanados = Math.max(0, Math.floor(Number(montoPagado) || 0));
    if (puntosGanados <= 0) return 0;

    const { error: movError } = await this.sup.client.from('movimientos_credito')
      .insert({
        usuario_id: usuarioId,
        tipo: 'acumulacion',
        monto: puntosGanados,
        compra_id: compraId,
      });

    if (movError) {
      console.error('Error insertando movimiento de acumulación:', movError);
      throw movError;
    }

    const saldoActual = await this.obtenerSaldo(usuarioId);
    const nuevoSaldo = saldoActual + puntosGanados;

    const { error: credError } = await this.sup.client.from('creditos')
      .upsert(
        { usuario_id: usuarioId, saldo: nuevoSaldo },
        { onConflict: 'usuario_id' }
      );

    if (credError) {
      console.error('Error actualizando saldo de crédito:', credError);
      throw credError;
    }

    return puntosGanados;
  }

  async canjearPuntos(params: {
    usuarioId: string;
    puntosUsados: number;
    tipoItem: TipoItemCanje;
    refId: string;
  }): Promise<{ movimientoId: string; nuevoSaldo: number }> {
    const { usuarioId, puntosUsados, tipoItem, refId } = params;
    const costo = Math.floor(Number(puntosUsados) || 0);

    if (!usuarioId) throw new Error('Debés iniciar sesión para canjear puntos.');
    if (costo <= 0) throw new Error('El costo en puntos no es válido.');

    const saldoActual = await this.obtenerSaldo(usuarioId);
    if (saldoActual < costo) {
      throw new Error('No tenés suficientes puntos para este canje.');
    }

    const { data: mov, error: movError } = await this.sup.client.from('movimientos_credito')
    .insert({
        usuario_id: usuarioId,
        tipo: 'canje',
        monto: -costo,
        compra_id: null,
      }).select('id').single();

    if (movError || !mov) {
      console.error('Error insertando movimiento de canje:', movError);
      throw movError ?? new Error('No se pudo registrar el movimiento de canje.');
    }

    const nuevoSaldo = saldoActual - costo;

    const { error: credError } = await this.sup.client.from('creditos')
      .upsert(
        { usuario_id: usuarioId, saldo: nuevoSaldo },
        { onConflict: 'usuario_id' }
      );

    if (credError) {
      console.error('Error descontando saldo en crédito:', credError);
      throw credError;
    }

    const { error: canjeError } = await this.sup.client.from('canje_credito')
      .insert({
        usuario_id: usuarioId,
        movimiento_id: mov.id,
        tipo_item: tipoItem,
        ref_id: refId,
        puntos_usados: costo,
      });

    if (canjeError) {
      console.error('Error registrando detalle en canje_credito:', canjeError);
      throw canjeError;
    }

    return { movimientoId: mov.id, nuevoSaldo };
    }
}