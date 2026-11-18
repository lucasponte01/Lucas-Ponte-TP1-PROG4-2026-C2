import { Component, inject, signal } from '@angular/core';
import { CandyServise } from '../../../services/candy/candy';
import CandyProducto, { CandyPorCrear, CandyPorModificar } from '../../../interfaces/cady_productos';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NavbarComponent } from '../../../components/ui/navbar/navbar';
import { CampoInput } from '../../../components/ui/campo-input/campo-input';
import { ErrorRequerido } from '../../../components/ui/error-requerido/error-requerido';
import { ErrorMinlenght } from '../../../components/ui/error-minlenght/error-minlenght';
import { ErrorMaxlenght } from '../../../components/ui/error-maxlenght/error-maxlenght';
import { ErrorPattern } from '../../../components/ui/error-pattern/error-pattern';

@Component({
  imports: [ReactiveFormsModule, NavbarComponent, CampoInput, ErrorRequerido, ErrorMinlenght, ErrorMaxlenght, ErrorPattern],
  selector: 'app-candy',
  styleUrl: './candy.css',
  templateUrl: './candy.html',
})
export class Candy {
  logo_menus = "/assets/imagenes/Gemini2.png"
  private candyService = inject(CandyServise);
  vistaActiva = signal<string>('crear');

  cargando = signal(true);
  productos = signal<CandyProducto[]>([]);

  modoEdicion = signal(false);
  productoIdEditando = signal<string | null>(null)
  
  archivoSeleccionado: File | null = null;

  async ngOnInit() {
    await this.cargarProductos();
  }

  cambiarVista(vista: string) {
    this.vistaActiva.set(vista);
    this.cargarProductos();
   
  }

  async cargarProductos() {
    try {
      this.cargando.set(true);
      const data = await this.candyService.mostrar_productos();
      this.productos.set(data);
    } catch (error) {
      console.error('Error al cargar productos de candy:', error);
    } finally {
      this.cargando.set(false);
    }
  }

  //crear candy 
  form_crear = new FormGroup({
      nombre: new FormControl('', [Validators.required , Validators.minLength(1), Validators.maxLength(100) , Validators.pattern(/^[a-zA-Z0-9\s]+$/)]),
      precio: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.max(100000)]),
      categorias: new FormControl('', [Validators.required , Validators.minLength(1), Validators.maxLength(100) , Validators.pattern(/^[a-zA-Z0-9\s,]+$/)]),
      foto: new FormControl<File | null>(null, [Validators.required])
    });

  archivo(event: any , formulario:FormGroup) {
    const file = event.target.files[0];
    if (file) {
      this.archivoSeleccionado = file;
      
      formulario.patchValue({ foto: file as any });
      formulario.get('foto')?.markAsTouched();
    }
  }

  async crear_producto() {
    
    try {
      this.cargando.set(true);

      
      let urlFoto = '';
      if (this.archivoSeleccionado) {
        const urlSubida = await this.candyService.subirArchivo(this.archivoSeleccionado);
        if (urlSubida) {
          urlFoto = urlSubida;
        }
      }

      
      const categoriasStr = this.form_crear.value.categorias || '';
      const categoriasArray = categoriasStr
        .split(',')
        .map((c: string) => c.trim())
        .filter((c: string) => c.length > 0);

      const nuevoProducto: CandyPorCrear = {
        nombre: this.form_crear.value.nombre || '',
        precio: Number(this.form_crear.value.precio) || 0,
        categorias: categoriasArray,
        foto: urlFoto
      };

   
      await this.candyService.crear_Producto(nuevoProducto);
      this.form_crear.reset();
      this.archivoSeleccionado = null;

    } catch (error) {
      console.error('Error al crear el producto:', error);
    } finally {
      this.cargando.set(false);
    }
  }
  //modificar producto
  producto_seleccionado = signal<CandyProducto | null>(null);
  

  form_edicion = new FormGroup({
    nombre: new FormControl('', [Validators.required,Validators.minLength(1),Validators.maxLength(100),Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s0-9]+$/)]),
    precio: new FormControl('', [Validators.required,Validators.minLength(1)]),
    categorias: new FormControl('', [Validators.required,Validators.minLength(1),Validators.maxLength(100),Validators.pattern(/^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s0-9,]+$/)]),
    foto: new FormControl<File | null>(null)
  });

  async seleccionar_producto_para_editar(item: CandyProducto) {
    try {
      const productoFresco = await this.candyService.mostrar_productos_id(item.nombre);
      
      this.producto_seleccionado.set(productoFresco);

      this.form_edicion.patchValue({
        nombre: productoFresco.nombre,
        precio: productoFresco.precio.toString(),
        categorias: productoFresco.categorias ? productoFresco.categorias.join(', ') : '',
        foto: null
      });

    } catch (error) {
      console.error('Error al traer el producto para editar:', error);
      
    }
}

  async modificar_producto() {
    const prodActual = this.producto_seleccionado();
    if (!prodActual) return;

    try {
    
      let urlFoto = prodActual.foto;
      const archivoNuevo = this.form_edicion.value.foto;
      
      if (archivoNuevo) {
        const urlSubida = await this.candyService.subirArchivo(archivoNuevo);
        if (urlSubida) {
          urlFoto = urlSubida;
        }
      }

      
      const categoriasStr = this.form_edicion.value.categorias || '';
      const categoriasArray = categoriasStr
        .split(',')
        .map((c: string) => c.trim())
        .filter((c: string) => c.length > 0);

      
      const productoModificado: CandyPorModificar = {
        id: prodActual.id,
        nombre: this.form_edicion.value.nombre || '',
        precio: Number(this.form_edicion.value.precio) || 0,
        categorias: categoriasArray,
        foto: urlFoto
      };

      await this.candyService.modificar_producto(productoModificado);
      
      this.producto_seleccionado.set(null);
      await this.cargarProductos(); 

    } catch (error) {
      console.error('Error al modificar producto:', error);
      
    } 
  }
  //eliminar producto
  form_eliminar = new FormGroup({
    nombre: new FormControl('', [Validators.required])
  });
  async eliminar_producto() {
    const nombreProducto = this.form_eliminar.value.nombre || '';
    try {
      
      await this.candyService.eliminar_producto(nombreProducto);
      
      this.form_eliminar.reset();
      await this.cargarProductos();

    } catch (error) {
      console.error('Error al eliminar producto:', error);
      
    } 
  
  
  }
}



