import { Component, computed, inject, signal } from '@angular/core';
import { NavbarComponent } from '../../../components/ui/navbar/navbar';
import { CampoInput } from '../../../components/ui/campo-input/campo-input';
import { CandyServise } from '../../../services/candy/candy';
import CandyProducto, { CandyPorCrear } from '../../../interfaces/cady_productos';
import ComboProducto from '../../../interfaces/combos';
import { ComboServise } from '../../../services/combo/combos';
import { CurrencyPipe } from '@angular/common';
import { CarritoService } from '../../../services/carrito/carrito';
import { ActivatedRoute, Router } from '@angular/router';
import { Carrito } from '../../../components/ui/carrito/carrito';
import { SoloCompra } from '../../../directives/solo-compra';
import { ResaltarComboDirective } from '../../../directives/resaltar-combo';

@Component({
  imports: [NavbarComponent, CampoInput, CurrencyPipe, Carrito , SoloCompra , ResaltarComboDirective],
  selector: 'app-candy',
  styleUrl: './candy.css',
  templateUrl: './candy.html',
})
export class Candy {
  logo_menus = "/assets/imagenes/Gemini2.png"
  candy = inject(CandyServise);
  combo = inject(ComboServise)
  carrito = inject(CarritoService);
  private route = inject(ActivatedRoute);
   private ruta = inject(Router);

  cargando = signal<boolean | null>(null)
  candy_muestra = signal<CandyProducto[]>([]);
  combo_muestra = signal<ComboProducto[]>([]);
  funcionId = signal<string | null>(null);
  vieneEnModoCompra = signal<boolean>(false);

  modoCompra = computed(
    () => this.vieneEnModoCompra() || this.carrito.entradas().length > 0
  );

  combosActivos = computed(() => {
    return this.combo_muestra()
      .filter((c) => c.activo !== false)
      .sort((a, b) => Number(Boolean(b.destacado)) - Number(Boolean(a.destacado)));
  });
  
   async ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      this.funcionId.set(params['funcionId'] ?? null);
      this.vieneEnModoCompra.set(params['modoCompra'] === '1');
    });
    this.cargando.set(true);
    try {
      
      await this.traerTodos_productos();
      
    } finally {
      this.cargando.set(false);
    }
  }


textoBusqueda = signal('');

CandyFiltrados = computed(() => {
  const texto = this.textoBusqueda().trim().toLowerCase();
  const resultado: CandyProducto[] = [];

  for (const producto of this.candy_muestra()) {
    if (!texto) {
      resultado.push(producto);
      continue;
    }

    let coincideCategoria = false;
    for (const categoria of producto.categorias) {
      if (categoria.toLowerCase().includes(texto)) {
        coincideCategoria = true;
        break;
      }
    }

    if (coincideCategoria) {
      resultado.push(producto);
    }
  }

  return resultado;
});

onBuscar(texto: string): void {
  this.textoBusqueda.set(texto);
}

  async traerTodos_productos() {
    this.candy_muestra.set(await this.candy.mostrar_productos());
    this.combo_muestra.set(await this.combo.obtenerCombos())
  }

  cantidadEnCarrito(id: string): number {
    return (
      this.carrito.productosCandy().find((item) => item.id === id && item.tipo === 'candy')?.cantidad ?? 0);
  }

  agregarCandy(
    item: { id: string; nombre: string; precio: number; costo_puntos?: number | null; costoPuntos?: number | null },
    detalle?: string
  ) {
    this.carrito.agregarItem(
      {
        id: item.id,
        nombre: item.nombre,
        precio: Number(item.precio),
        tipo: 'candy',
        detalle,
        costoPuntos: item.costoPuntos ?? item.costo_puntos ?? null,
      },
      1
    );
  }

  restarCandy(id: string) {
    this.carrito.cambiarCantidad(id, 'candy', -1);
  }

  continuarCompra() {
  const funcionId = this.funcionId() ?? this.carrito.resumenFuncion()?.funcionId;
  this.carrito.cerrar();

  const queryParams: Record<string, string> = {
    modoCompra: '1',
  };

  if (funcionId) {
    queryParams['funcionId'] = funcionId;
  }

  void this.ruta.navigate(['compra/resumen'], { queryParams }); 
}



}
