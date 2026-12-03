
import { AbstractControl, ValidatorFn } from '@angular/forms';
import { parseDate, parseISODateOnly } from '../utils/parse_date';

export function calcularEdad(valor: string | Date | null | undefined): number | null {
  if (!valor) return null;

  let fecha: Date | null = null;

  if (valor instanceof Date) {
    fecha = valor;
  } else {
    const limpio = String(valor).trim();
    fecha = parseDate(limpio) ?? parseISODateOnly(limpio.slice(0, 10));
  }

  if (!fecha || Number.isNaN(fecha.getTime())) return null;

  const hoy = new Date();
  let edad = hoy.getFullYear() - fecha.getFullYear();
  const noCumplioAnioTodavia =
    hoy.getMonth() < fecha.getMonth() ||
    (hoy.getMonth() === fecha.getMonth() && hoy.getDate() < fecha.getDate());

  if (noCumplioAnioTodavia) {
    edad -= 1;
  }

  return edad;
}

export const fechaNacimientoValidator: ValidatorFn = (control: AbstractControl) => {
  if (!control.value) return null;

  const fecha = parseDate(control.value);
  if (!fecha) return { invalidDate: true };

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fechaSinHora = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  if (fechaSinHora > hoy) return { fechaFutura: true };

  const edad = calcularEdad(fechaSinHora);
  if (edad === null) return { invalidDate: true };
  if (edad < 15) return { menorDeEdad: true };
  if (edad > 120) return { edadInvalida: true };

  return null;
};

