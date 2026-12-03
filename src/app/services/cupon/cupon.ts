import { Injectable, inject } from '@angular/core';
import { SupabaseService } from '../supabase.service';
import { Cupon, CuponPorCrear } from '../../interfaces/cupon';
import { calcularEdad } from '../../validators/fecha-nacimiento.validator';

@Injectable({ providedIn: 'root' })
export class CuponesService {
  private sup = inject(SupabaseService);
  private cupones = this.sup.client.from('cupones');

  async listarCupones(): Promise<Cupon[]> {
    const { data, error } = await this.cupones.select('*').order('fecha_fin', { ascending: true });

    if (error) throw error;
    return (data ?? []) as Cupon[];
  }

  async crearCupon(Cupon: CuponPorCrear): Promise<Cupon> {
    const cupon: CuponPorCrear = {
      codigo: Cupon.codigo,
      valor: Cupon.valor,
      edad_minima:
        Cupon.edad_minima !== null && Cupon.edad_minima !== undefined
          ? Cupon.edad_minima
          : null,
      solo_primera_compra: Cupon.solo_primera_compra,
      activo: Cupon.activo,
      fecha_inicio: Cupon.fecha_inicio || null,
      fecha_fin: Cupon.fecha_fin || null,
    };

    const { data, error } = await this.cupones.insert(cupon).select().single();

    if (error) throw error;
    return data as Cupon;
  }

  async modificarCupon(cupon: Cupon): Promise<Cupon> {
    const { id } = cupon;
    const cuponData: CuponPorCrear = {
      codigo: cupon.codigo,
      valor: cupon.valor,
      edad_minima:
        cupon.edad_minima !== null && cupon.edad_minima !== undefined
          ? cupon.edad_minima
          : null,
      solo_primera_compra: cupon.solo_primera_compra,
      activo: cupon.activo,
      fecha_inicio: cupon.fecha_inicio || null,
      fecha_fin: cupon.fecha_fin || null,
    };

    const { data, error } = await this.cupones.update(cuponData).eq('id', id).select().single();

    if (error) throw error;
    return data as Cupon;
  }

  async eliminarCupon(codigo: string): Promise<void> {
    const { error } = await this.cupones.update({ activo: false }).eq('codigo', codigo);

    if (error) throw error;
  }

  async obtenerPorCodigo(codigo: string): Promise<Cupon | null> {
    const limpio = codigo;
    if (!limpio) return null;

    const { data, error } = await this.cupones.select('*').eq('codigo', limpio).maybeSingle();

    if (error) throw error;
    return (data as Cupon | null) ?? null;
  }

  async tieneComprasPrevias(usuarioId: string): Promise<boolean> {
    const { count, error } = await this.sup.client.from('compras').select('id', { count: 'exact', head: true }).eq('usuario_id', usuarioId);

    if (error) throw error;
    return (count ?? 0) > 0;
  }

  async obtenerEdadUsuario(usuarioId: string): Promise<number | null> {
  
  const { data, error } = await this.sup.client.from('usuarios').select('fecha_nacimiento').eq('id', usuarioId).maybeSingle();

  if (error) throw error;
  return calcularEdad(data?.fecha_nacimiento ?? null);
}

async validarYCalcularDescuento(params: {
  codigo: string;
  subtotal: number;
  usuarioId: string | null;
  }): Promise<| { ok: true; cupon: Cupon; descuento: number; totalFinal: number } | { ok: false; motivo: string }> {
    const { codigo, subtotal, usuarioId } = params;
    const cupon = await this.obtenerPorCodigo(codigo);

    if (!cupon) {
      return { ok: false, motivo: 'El código de cupón no existe.' };
    }

    if (!cupon.activo) {
      return { ok: false, motivo: 'El cupón está inactivo.' };
    }

    const hoyIso = new Date().toISOString().slice(0, 10);
    if (cupon.fecha_inicio && hoyIso < cupon.fecha_inicio.slice(0, 10)) {
      return { ok: false, motivo: 'El cupón todavía no está vigente.' };
    }
    if (cupon.fecha_fin && hoyIso > cupon.fecha_fin.slice(0, 10)) {
      return { ok: false, motivo: 'El cupón está vencido.' };
    }

    if (cupon.solo_primera_compra) {
      if (!usuarioId) {
        return {
          ok: false,
          motivo: 'Este cupón aplica solo en la primera compra de usuarios registrados.',
        };
      }
      const yaCompro = await this.tieneComprasPrevias(usuarioId);
      if (yaCompro) {
        return { ok: false, motivo: 'Este cupón solo es válido para tu primera compra.' };
      }
    }

    if (cupon.edad_minima !== null && cupon.edad_minima !== undefined) {
      if (!usuarioId) {
        return {
          ok: false,
          motivo: `Este cupón requiere tener al menos ${cupon.edad_minima} años (iniciá sesión).`,
        };
      }
      const edad = await this.obtenerEdadUsuario(usuarioId);
      if (edad === null || edad < cupon.edad_minima) {
        return {
          ok: false,
          motivo: `Este cupón requiere tener al menos ${cupon.edad_minima} años.`,
        };
      }
    }

    const porcentaje = Number(cupon.valor);
    const descuento = Math.round((subtotal * porcentaje) / 100);
    const totalFinal = Math.max(0, subtotal - descuento);

    return { ok: true, cupon, descuento, totalFinal };
  }

  async obtenerCuponesElegiblesParaUsuario( usuarioId: string | null): Promise<Cupon[]> {
  if (!usuarioId) return [];

  const { data, error } = await this.cupones
    .select('*')
    .eq('activo', true);

  if (error) throw error;

  const lista = (data as Cupon[]) ?? [];
  const hoyIso = new Date().toISOString().slice(0, 10);

  const vigentes = lista.filter((c) => {
    const inicioOk = !c.fecha_inicio || hoyIso >= c.fecha_inicio.slice(0, 10);
    const finOk = !c.fecha_fin || hoyIso <= c.fecha_fin.slice(0, 10);
    return inicioOk && finOk;
  });

  if (vigentes.length === 0) return [];

  const necesitaPrimeraCompra = vigentes.some((c) => c.solo_primera_compra);
  const necesitaEdad = vigentes.some(
    (c) => c.edad_minima !== null && c.edad_minima !== undefined
  );

  const yaCompro = necesitaPrimeraCompra
    ? await this.tieneComprasPrevias(usuarioId)
    : false;

  const edadUsuario = necesitaEdad
    ? await this.obtenerEdadUsuario(usuarioId)
    : null;

  return vigentes.filter((c) => {
    if (c.solo_primera_compra && yaCompro) return false;
    if (c.edad_minima !== null && c.edad_minima !== undefined) {
      if (edadUsuario === null || edadUsuario < c.edad_minima) return false;
    }
    return true;
  });
}
}