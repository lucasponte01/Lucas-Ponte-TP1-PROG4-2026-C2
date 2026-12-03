import { Injectable, inject, signal } from "@angular/core";
import { ResultadoValidacionQr } from "../../interfaces/qr";
import { SupabaseService } from "../supabase.service";
import { Logactividad } from "../admin/log_act";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable({ providedIn: 'root' })
export class QrValidacionService {
  private sup = inject(SupabaseService);
  private log_service = inject(Logactividad);

  validando = signal(false);
  ultimoResultado = signal<ResultadoValidacionQr | null>(null);

  async procesarQrCompra(rawLectura: string): Promise<ResultadoValidacionQr> {
    const qrCodigo = (rawLectura ?? '').trim().toLowerCase();

    if (!UUID_REGEX.test(qrCodigo)) {
      const res: ResultadoValidacionQr = {
        ok: false,
        entradasActualizadas: 0,
        candyActualizados: 0,
        mensaje: 'El código QR no tiene un formato UUID válido.',
      };
      this.ultimoResultado.set(res);
      return res;
    }

    this.validando.set(true);
    try {
      const { data: compra, error: errCompra } = await this.sup.client.from('compras').select('id, estado_pago, qr_codigo').eq('qr_codigo', qrCodigo).maybeSingle();

      if (errCompra) throw errCompra;

      if (!compra) {
        const res: ResultadoValidacionQr = {
          ok: false,
          entradasActualizadas: 0,
          candyActualizados: 0,
          mensaje: 'No se encontró ninguna compra asociada a este QR.',
        };
        this.ultimoResultado.set(res);
        return res;
      }

      if (compra.estado_pago === 'validado') {
        const res: ResultadoValidacionQr = {
          ok: false,
          yaValidado: true,
          compraId: compra.id,
          entradasActualizadas: 0,
          candyActualizados: 0,
          mensaje: 'Este QR ya fue validado anteriormente y no se puede reutilizar.',
        };
        this.ultimoResultado.set(res);
        return res;
      }

      const { data: entradasPagadas, error: errEntradas } = await this.sup.client.from('entradas').update({ estado: 'pagado' }).eq('compra_id', compra.id).eq('estado', 'pendiente').select('id');

      if (errEntradas) throw errEntradas;

      const { data: candyPagados, error: errCandy } = await this.sup.client.from('compra_items_candy').update({ estado: 'entregado' }).eq('compra_id', compra.id).eq('estado', 'pendiente').select('id');

      if (errCandy) throw errCandy;

      const cantEntradas = entradasPagadas?.length ?? 0;
      const cantCandy = candyPagados?.length ?? 0;

      if (cantEntradas === 0 && cantCandy === 0) {
        const { error: errMarcarSinItems } = await this.sup.client.from('compras').update({ estado_pago: 'validado' }).eq('id', compra.id);

        if (errMarcarSinItems) throw errMarcarSinItems;

        const res: ResultadoValidacionQr = {
          ok: false,
          yaValidado: true,
          compraId: compra.id,
          entradasActualizadas: 0,
          candyActualizados: 0,
          mensaje: 'No había ítems pendientes en esta compra; el QR queda invalidado.',
        };
        this.ultimoResultado.set(res);
        return res;
      }

      const { error: errValidarCompra } = await this.sup.client.from('compras').update({ estado_pago: 'validado' }).eq('id', compra.id);

      if (errValidarCompra) throw errValidarCompra;

      const detallePartes: string[] = [];
      if (cantEntradas > 0) detallePartes.push(`${cantEntradas} entrada/s`);
      if (cantCandy > 0) detallePartes.push(`${cantCandy} ítem/s de Candy Bar`);

      await this.log_service.registrar({
        accion: 'validar_qr',
        entidad: 'compras',
        entidadId: compra.id,
      });

      const res: ResultadoValidacionQr = {
        ok: true,
        compraId: compra.id,
        entradasActualizadas: cantEntradas,
        candyActualizados: cantCandy,
        mensaje: `Validado (${detallePartes.join(' y ')}). QR invalidado.`,
      };
      this.ultimoResultado.set(res);
      return res;
    } catch (error) {
      console.error('Error al procesar QR de compra:', error);
      const res: ResultadoValidacionQr = {
        ok: false,
        entradasActualizadas: 0,
        candyActualizados: 0,
        mensaje: 'Error al validar el QR en la base de datos.',
      };
      this.ultimoResultado.set(res);
      return res;
    } finally {
      this.validando.set(false);
    }
  }

  limpiarResultado() {
    this.ultimoResultado.set(null);
  }
}