import { EstadoPreventa } from "../interfaces/preventa";


export function obtenerEstadoPreventa(params: {
  esPreventa?: boolean | null;
  porcentajeDescuento?: number | null;
  fechaReferenciaISO?: string | null; 
  ahora?: Date;
}): EstadoPreventa {
  const porcentaje = Number(params.porcentajeDescuento ?? 0);

  if (!params.esPreventa || porcentaje <= 0 || !params.fechaReferenciaISO) {
    return { activa: false, porcentaje: 0, diasRestantes: null };
  }

  // Si viene como 'YYYY-MM-DD', lo tratamos como fecha local; si viene con hora/ISO, Date lo parsea
  const raw = params.fechaReferenciaISO.trim();
  const fechaObjetivo = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T00:00:00`)
    : new Date(raw);

  if (Number.isNaN(fechaObjetivo.getTime())) {
    return { activa: false, porcentaje: 0, diasRestantes: null };
  }

  const ahora = params.ahora ?? new Date();
  const diffMs = fechaObjetivo.getTime() - ahora.getTime();

  // Si ya llegó o pasó la fecha/hora de estreno o inicio, vuelve automáticamente al precio normal
  if (diffMs <= 0) {
    return { activa: false, porcentaje: 0, diasRestantes: 0 };
  }

  const msPorDia = 1000 * 60 * 60 * 24;
  const diasRestantes = Math.ceil(diffMs / msPorDia);

  // Activa desde 7 días antes hasta el momento del estreno/inicio
  const activa = diasRestantes <= 7;

  return {
    activa,
    porcentaje: activa ? porcentaje : 0,
    diasRestantes,
  };
}

export function aplicarDescuentoPreventa(
  precioNormal: number,
  estado: EstadoPreventa
): number {
  const base = Math.max(0, Number(precioNormal) || 0);
  if (!estado.activa || estado.porcentaje <= 0) {
    return base;
  }
  const final = base * (1 - estado.porcentaje / 100);
  return Number(Math.max(0, final).toFixed(2));
}