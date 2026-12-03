import { inject, Injectable } from "@angular/core";
import { SupabaseService } from "../supabase.service";
import { EntradaHistorialItem, PeliculaHistorial } from "../../interfaces/peliculas";
import { ResumenPuntosPerfil, ItemCanjeHistorial } from "../../interfaces/canjes";

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private sup = inject(SupabaseService);

  evaluarReglaCancelacion(fechaInicioISO: string | null | undefined,estadoPago: string,tieneUsuario: boolean): { puedeCancelar: boolean; motivo: string | null } {
    if (!tieneUsuario) {
      return {
        puedeCancelar: false,
        motivo: 'Solo usuarios registrados pueden cancelar y recibir crédito.',
      };
    }

    if (estadoPago === 'cancelado') {
      return {
        puedeCancelar: false,
        motivo: 'Compra cancelada.',
      };
    }

    if (!fechaInicioISO) {
      return {
        puedeCancelar: false,
        motivo: 'No se pudo verificar el horario de la función.',
      };
    }

    const inicioMs = new Date(fechaInicioISO).getTime();
    if (Number.isNaN(inicioMs)) {
      return {
        puedeCancelar: false,
        motivo: 'Horario de función inválido.',
      };
    }

    const dosHorasMs = 2 * 60 * 60 * 1000;
    const diferenciaMs = inicioMs - Date.now();

    if (diferenciaMs <= dosHorasMs) {
      return {
        puedeCancelar: false,
        motivo: 'Cancelación disponible hasta 2 horas antes de la función.',
      };
    }

    return { puedeCancelar: true, motivo: null };
  }

  async obtenerHistorialPeliculas(usuarioId: string): Promise<EntradaHistorialItem[]> {
    const [{ data: compras, error: errCompras }, { data: resenas, error: errResenas }] =
      await Promise.all([
        this.sup.client.from('compras').select('id, fecha_compra, pelicula_id, funcion_id, total, total_pagado_dinero, estado_pago').eq('usuario_id', usuarioId).order('fecha_compra', { ascending: false }),
        this.sup.client.from('resenas').select('pelicula_id, estrellas, comentario, creada_en').eq('usuario_id', usuarioId).order('creada_en', { ascending: false }),
      ]);

    if (errCompras) throw errCompras;
    if (errResenas) throw errResenas;

    const listaCompras = compras ?? [];

    const peliculaIds = Array.from(
      new Set(listaCompras.map((c) => c.pelicula_id).filter((id): id is string => Boolean(id))));

    const funcionIds = Array.from(
      new Set(listaCompras.map((c) => c.funcion_id).filter((id): id is string => Boolean(id))));

    const mapaPeliculas = new Map<string, { nombre: string; posterUrl: string }>();
    if (peliculaIds.length > 0) {
      const { data: peliculasData, error: errPeliculas } = await this.sup.client.from('peliculas').select('id, nombre, imagen_url').in('id', peliculaIds);

      if (errPeliculas) throw errPeliculas;

      for (const p of peliculasData ?? []) {
        mapaPeliculas.set(String(p.id), {
          nombre: p.nombre ?? 'Película',
          posterUrl: p.imagen_url ?? '',
        });
      }
    }

    const mapaFunciones = new Map<string, string | null>();
    if (funcionIds.length > 0) {
      const { data: funcionesData, error: errFunciones } = await this.sup.client.from('funciones').select('id, inicio').in('id', funcionIds);

      if (errFunciones) throw errFunciones;

      for (const f of funcionesData ?? []) {
        mapaFunciones.set(String(f.id), f.inicio ?? null);
      }
    }

    const mapaResenas = new Map<string, { estrellas: number; comentario: string | null }>();
    for (const r of resenas ?? []) {
      const pelId = String(r.pelicula_id);
      if (!mapaResenas.has(pelId)) {
        mapaResenas.set(pelId, {
          estrellas: Number(r.estrellas),
          comentario: r.comentario ?? null,
        });
      }
    }

    const items: EntradaHistorialItem[] = [];

    for (const row of listaCompras) {
      const pelId = String(row.pelicula_id ?? '');
      if (!pelId) continue;

      const funcionId = row.funcion_id ? String(row.funcion_id) : null;
      const fechaInicioFuncion = funcionId ? (mapaFunciones.get(funcionId) ?? null) : null;
      const estadoPago = String(row.estado_pago ?? 'pagado');
      const totalPagado = Number(row.total_pagado_dinero ?? row.total ?? 0);

      const pel = mapaPeliculas.get(pelId);
      const resena = mapaResenas.get(pelId);
      const regla = this.evaluarReglaCancelacion(fechaInicioFuncion, estadoPago, Boolean(usuarioId));

      items.push({
        compraId: String(row.id),
        funcionId,
        fechaInicioFuncion,
        totalPagado,
        estadoPago,
        puedeCancelar: regla.puedeCancelar,
        motivoBloqueoCancelacion: regla.motivo,
        peliculaId: pelId,
        titulo: pel?.nombre ?? 'Película',
        posterUrl: pel?.posterUrl ?? '',
        fechaVista: fechaInicioFuncion ?? row.fecha_compra,
        cantidadCompras: 1,
        calificacion: resena ? resena.estrellas : null,
        comentario: resena ? resena.comentario : null,
      });
    }

    return items;
  }

  async cancelarCompraConCredito(params: {
    usuarioId: string;
    compraId: string;
  }): Promise<{ creditoOtorgado: number; nuevoSaldo: number }> {
    const { usuarioId, compraId } = params;

    if (!usuarioId) {
      throw new Error('Debés iniciar sesión para cancelar una compra.');
    }

    const { data: compra, error: errCompra } = await this.sup.client.from('compras').select('id, usuario_id, funcion_id, total, total_pagado_dinero, estado_pago').eq('id', compraId).eq('usuario_id', usuarioId).single();

    if (errCompra || !compra) {
      throw errCompra ?? new Error('No se encontró la compra.');
    }

    if (compra.estado_pago === 'cancelado') {
      throw new Error('Esta compra ya fue cancelada.');
    }

    let fechaInicio: string | null = null;
    if (compra.funcion_id) {
      const { data: funcion, error: errFunc } = await this.sup.client.from('funciones').select('id, inicio').eq('id', compra.funcion_id).maybeSingle();

      if (errFunc) throw errFunc;
      fechaInicio = funcion?.inicio ?? null;
    }

    const regla = this.evaluarReglaCancelacion(fechaInicio, String(compra.estado_pago), true);
    if (!regla.puedeCancelar) {
      throw new Error(regla.motivo ?? 'No es posible cancelar esta compra.');
    }

    // 1. Obtener butacas asociadas a la compra para liberarlas
    const { data: entradasCompra, error: errEntradas } = await this.sup.client.from('entradas').select('butaca_id, funcion_id').eq('compra_id', compraId);

    if (errEntradas) throw errEntradas;

    const funcionId = compra.funcion_id ? String(compra.funcion_id) : null;
    const butacaIds = Array.from(
      new Set(
        (entradasCompra ?? []).map((e) => e.butaca_id).filter((id): id is string => Boolean(id))));

    if (funcionId && butacaIds.length > 0) {
      const { error: errOcupadas } = await this.sup.client.from('butacas_ocupadas').delete().eq('funcion_id', funcionId).in('butaca_id', butacaIds);

      if (errOcupadas) throw errOcupadas;

      await this.sup.client.from('reservas_temporales').delete().eq('funcion_id', funcionId).in('butaca_id', butacaIds);
    }

    // 2. Marcar entradas y compra como canceladas
    await this.sup.client.from('entradas').update({ estado: 'cancelada' }).eq('compra_id', compraId).select('id, butaca_id, estado');

    const { error: errUpdateCompra } = await this.sup.client.from('compras').update({ estado_pago: 'cancelado' }).eq('id', compraId).eq('usuario_id', usuarioId);

    if (errUpdateCompra) throw errUpdateCompra;

    // 3. Otorgar crédito en cuenta (no devolución en efectivo)
    const creditoOtorgado = Math.max(0,Math.floor(Number(compra.total_pagado_dinero ?? compra.total ?? 0)));

    const { data: creditoActualData, error: errSaldo } = await this.sup.client.from('creditos').select('saldo').eq('usuario_id', usuarioId).maybeSingle();

    if (errSaldo) throw errSaldo;

    const saldoAnterior = Number(creditoActualData?.saldo ?? 0);
    const nuevoSaldo = saldoAnterior + creditoOtorgado;

    if (creditoOtorgado > 0) {
      const { error: errMov } = await this.sup.client.from('movimientos_credito')
        .insert({
          usuario_id: usuarioId,
          tipo: 'cancelacion',
          monto: creditoOtorgado,
          compra_id: compraId,
        });

      if (errMov) throw errMov;

      const { error: errUpsert } = await this.sup.client.from('creditos')
        .upsert(
          { usuario_id: usuarioId, saldo: nuevoSaldo },
          { onConflict: 'usuario_id' }
        );

      if (errUpsert) throw errUpsert;
    }

    return { creditoOtorgado, nuevoSaldo };
  }

  async obtenerResumenYCanjes(usuarioId: string): Promise<ResumenPuntosPerfil> {
    const [
      { data: credito, error: errCredito },
      { data: movimientosCanje, error: errMovs },
      { data: canjesData, error: errCanjes },
    ] = await Promise.all([
      this.sup.client.from('creditos').select('saldo').eq('usuario_id', usuarioId).maybeSingle(),
      this.sup.client.from('movimientos_credito').select('id, monto, creado_en, tipo').eq('usuario_id', usuarioId).eq('tipo', 'canje').order('creado_en', { ascending: false }),
      this.sup.client.from('canje_credito').select('id, movimiento_id, tipo_item, ref_id, puntos_usados').eq('usuario_id', usuarioId),
    ]);

    if (errCredito) throw errCredito;
    if (errMovs) throw errMovs;
    if (errCanjes) throw errCanjes;

    const saldoActual = Number(credito?.saldo ?? 0);

    const mapaMovimientos = new Map<string, string | null>();
    let totalDesdeMovs = 0;

    for (const m of movimientosCanje ?? []) {
      mapaMovimientos.set(String(m.id), m.creado_en ?? null);
      totalDesdeMovs += Math.abs(Number(m.monto ?? 0));
    }

    const candyIds = Array.from(
      new Set(
        (canjesData ?? []).filter((c) => c.tipo_item === 'candy' && c.ref_id).map((c) => String(c.ref_id))));

    const mapaCandy = new Map<string, string>();
    if (candyIds.length > 0) {
      const { data: candies } = await this.sup.client.from('candy_productos').select('id, nombre').in('id', candyIds);

      for (const p of candies ?? []) {
        mapaCandy.set(String(p.id), p.nombre ?? 'Producto Candy');
      }
    }

    const canjes: ItemCanjeHistorial[] = (canjesData ?? []).map((c) => {
      const tipoItem = String(c.tipo_item ?? '');
      const refId = String(c.ref_id ?? '');
      const esEntrada = tipoItem === 'entrada';
      const esCandy = tipoItem === 'candy';

      const nombreReferencia = esCandy
        ? (mapaCandy.get(refId) ?? `Producto #${refId.slice(0, 8)}`)
        : esEntrada
          ? `Entrada / Butaca #${refId.slice(0, 8)}`
          : `Ítem #${refId.slice(0, 8)}`;

      return {
        id: String(c.id),
        fecha: c.movimiento_id ? (mapaMovimientos.get(String(c.movimiento_id)) ?? null) : null,
        tipoItem,
        tipoLabel: esEntrada ? 'Entrada' : esCandy ? 'Candy Bar' : tipoItem || 'Canje',
        refId,
        nombreReferencia,
        puntosUsados: Number(c.puntos_usados ?? 0),
      };
    });

    canjes.sort((a, b) => {
      const ta = a.fecha ? new Date(a.fecha).getTime() : 0;
      const tb = b.fecha ? new Date(b.fecha).getTime() : 0;
      return tb - ta;
    });

    const totalDesdeCanjes = canjes.reduce((acc, item) => acc + item.puntosUsados, 0);
    const totalCanjeado = totalDesdeCanjes > 0 ? totalDesdeCanjes : totalDesdeMovs;

    return {
      saldoActual,
      totalCanjeado,
      cantidadCanjes: canjes.length,
      canjes,
    };
  }
}