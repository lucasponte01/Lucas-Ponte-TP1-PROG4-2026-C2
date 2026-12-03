import { Component, inject, signal } from '@angular/core';
import { CuponesService } from '../../../services/cupon/cupon';
import { Cupon as CuponInterface, CuponPorCrear } from '../../../interfaces/cupon';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { dateValidator } from '../../../validators/date.validator';
import { parseDate, parseISODateOnly, toDDMMYYYY, toISODateOnly } from '../../../utils/parse_date';
import { NavbarComponent } from '../../../components/ui/navbar/navbar';
import { CampoInput } from '../../../components/ui/campo-input/campo-input';
import { ErrorRequerido } from '../../../components/ui/error-requerido/error-requerido';
import { ErrorMinlenght } from '../../../components/ui/error-minlenght/error-minlenght';
import { ErrorMaxlenght } from '../../../components/ui/error-maxlenght/error-maxlenght';
import { fechaNacimientoValidator } from '../../../validators/fecha-nacimiento.validator';

@Component({
  imports: [ReactiveFormsModule, NavbarComponent, CampoInput, ErrorRequerido, ErrorMinlenght, ErrorMaxlenght],
  selector: 'app-cupon',
  styleUrl: './cupon.css',
  templateUrl: './cupon.html',
})
export class Cupon {
  logo_menus = "/assets/imagenes/Gemini2.png"
  private cuponesService = inject(CuponesService);

  cupones = signal<CuponInterface[]>([]);
  editandoId = signal<string | null>(null);
  errorMsg = signal<string | null>(null);

  vistaActiva = signal<string>('crear');

  cambiarVista(vista: string) {
      this.vistaActiva.set(vista);
      this.errorMsg.set('');
      this.cargarCupones();
  }

  async ngOnInit() {
    await this.cargarCupones();
  }

  async cargarCupones() {
    
    this.errorMsg.set(null);
    try {
      const lista = await this.cuponesService.listarCupones();
      this.cupones.set(lista);
    } catch (err) {
      this.errorMsg.set('No se pudieron cargar los cupones.');
    }
  }


//crear cupon 
  cuponForm = new FormGroup({
    codigo: new FormControl('', [Validators.required, Validators.minLength(3)]),
    valor: new FormControl(0, [Validators.required, Validators.min(1)]),
    edad_minima: new FormControl<number | null>(null, [Validators.min(0), Validators.max(120)]),
    solo_primera_compra: new FormControl(false),
    activo: new FormControl(true),
    fecha_inicio: new FormControl('', [Validators.required, dateValidator]),
    fecha_fin: new FormControl('', [Validators.required, dateValidator])
  });

  async crear_cupon(): Promise<void> {
      if (this.cuponForm.invalid) {
        this.errorMsg.set('Revisá los campos marcados en rojo antes de guardar.');
        return;
      }
      this.errorMsg.set('');

      try {
  
        const fechaInicio = parseDate(this.cuponForm.value.fecha_inicio ?? '');
        if (!fechaInicio) {
          this.errorMsg.set('Fecha de inicio inválida');
          return;
        }

        const fechaFin = parseDate(this.cuponForm.value.fecha_fin ?? '');
        if (!fechaFin) {
          this.errorMsg.set('Fecha de fin inválida');
          return;
        }
  
        const nuevocupon: CuponPorCrear = {
          codigo: this.cuponForm.value.codigo!,
          valor: this.cuponForm.value.valor!,
          edad_minima: this.cuponForm.value.edad_minima ?? null,
          solo_primera_compra: this.cuponForm.value.solo_primera_compra ?? false,
          activo: this.cuponForm.value.activo ?? true,
          fecha_inicio: toISODateOnly(fechaInicio),
          fecha_fin: toISODateOnly(fechaFin),
        };
  
        await this.cuponesService.crearCupon(nuevocupon);
        this.cuponForm.reset();
        await this.cargarCupones();
      } catch {
        this.errorMsg.set('Error al crear el cupón');
      } 
    }

//modificar cupon

  cupon_seleccionado = signal<CuponInterface | null>(null);

  form_edicion_cupones = new FormGroup({
      id: new FormControl('', [Validators.required]),
      codigo: new FormControl('', [Validators.required, Validators.minLength(3)]),
      valor: new FormControl(0, [Validators.required, Validators.min(1)]),
      edad_minima: new FormControl<number | null>(null, [Validators.min(0), Validators.max(120)]),
      solo_primera_compra: new FormControl(false),
      activo: new FormControl(true),
      fecha_inicio: new FormControl('', [Validators.required, dateValidator]),
      fecha_fin: new FormControl('', [Validators.required, dateValidator])
  });

  seleccionar_cupon_para_editar(cupon: CuponInterface) {
  this.errorMsg.set('');
  this.editandoId.set(cupon.id);

  const inicio = parseISODateOnly(cupon.fecha_inicio ?? '');
  const fin = parseISODateOnly(cupon.fecha_fin ?? '');

  this.form_edicion_cupones.patchValue({
    id: cupon.id,
    codigo: cupon.codigo,
    valor: cupon.valor,
    edad_minima: cupon.edad_minima ?? null,
    solo_primera_compra: Boolean(cupon.solo_primera_compra),
    activo: Boolean(cupon.activo),
    fecha_inicio: inicio ? toDDMMYYYY(inicio) : '',
    fecha_fin: fin ? toDDMMYYYY(fin) : '',
  });

  this.cupon_seleccionado.set(cupon);
}

async modificar_cupon(): Promise<void> {
      this.errorMsg.set('');
      if (this.form_edicion_cupones.invalid) return;

      try {
      
        const fechaInicio = parseDate(this.form_edicion_cupones.value.fecha_inicio ?? '');
        if (!fechaInicio) {
          this.errorMsg.set('Fecha de inicio inválida');
          return;
        }

        const fechaFin = parseDate(this.form_edicion_cupones.value.fecha_fin ?? '');
        if (!fechaFin) {
          this.errorMsg.set('Fecha de fin inválida');
          return;
        }

        const cuponModificada: CuponInterface = {
          id: this.form_edicion_cupones.value.id!,
          codigo: this.form_edicion_cupones.value.codigo!,
          valor: this.form_edicion_cupones.value.valor!,
          edad_minima: this.form_edicion_cupones.value.edad_minima ?? null,
          solo_primera_compra: this.form_edicion_cupones.value.solo_primera_compra ?? false,
          activo: this.form_edicion_cupones.value.activo ?? true,
          fecha_inicio: toISODateOnly(fechaInicio),
          fecha_fin: toISODateOnly(fechaFin),
        };
       
        await this.cuponesService.modificarCupon(cuponModificada);
        
        this.form_edicion_cupones.reset();
        this.cupon_seleccionado.set(null);
        await this.cargarCupones();
        
      } catch {
        this.errorMsg.set('Error al modificar el cupón');
      } 
    }

//eliminar cupon
  cupon_a_baja = signal<CuponInterface | null>(null);

  form_eliminacion_cupones = new FormGroup({
    codigo: new FormControl('', [Validators.required, Validators.minLength(3)]),
  });    

    async eliminar_cupon(codigo: string): Promise<void> {
    this.errorMsg.set('');
    try {
      await this.cuponesService.eliminarCupon(codigo);

      if (this.cupon_a_baja()?.codigo === codigo) {
        this.form_eliminacion_cupones.reset();
        this.cupon_a_baja.set(null);
      }

      await this.cargarCupones();
    } catch {
      this.errorMsg.set('Error al desactivar el cupón');
    }
  }
}

