import { computed, inject, Injectable, signal } from "@angular/core";
import { ItemCarrito, ResumenFuncionCarrito } from "../../interfaces/carrito";
import { Router } from "@angular/router";
import { Cupon } from "../../interfaces/cupon";

@Injectable({ providedIn: 'root' })
export class CarritoService {
  private router = inject(Router);
  abierto = signal<boolean>(false);
  items = signal<ItemCarrito[]>([]);
  private huboItems = signal<boolean>(false);

  entradas = computed(() => this.items().filter((i) => i.tipo === 'entrada'));
  productosCandy = computed(() => this.items().filter((i) => i.tipo === 'candy'));

  totalPuntosCanje = computed(() =>
    this.items().reduce((acc, item) => {
      if (!item.canjeado || !item.costoPuntos || item.costoPuntos <= 0) return acc;
      return acc + item.costoPuntos * item.cantidad;
    }, 0)
  );

  subtotalEntradas = computed(() =>
    this.entradas().reduce(
      (acc, item) => acc + (item.canjeado ? 0 : item.precio * item.cantidad),
      0
    )
  );

  subtotalCandy = computed(() =>
    this.productosCandy().reduce(
      (acc, item) => acc + (item.canjeado ? 0 : item.precio * item.cantidad),
      0
    )
  );

  totalGeneral = computed(() => this.subtotalEntradas() + this.subtotalCandy());
  cantidadTotal = computed(() =>
    this.items().reduce((acc, item) => acc + item.cantidad, 0)
  );

  cuponAplicado = signal<Cupon | null>(null);
  descuentoMonto = signal<number>(0);

  totalConDescuento = computed(() =>
    Math.max(0, this.totalGeneral() - this.descuentoMonto())
  );

  

  abrir() {
    this.abierto.set(true);
  }

  cerrar() {
    this.abierto.set(false);
  }

  cambiar() {
    this.abierto.update((v) => !v);
  }

  sincronizarButaca(butaca: { id: string; nombre: string; precio: number; detalle?: string; costoPuntos?: number | null },seleccionada: boolean) {
    if (!seleccionada) {
      this.quitarItem(butaca.id, 'entrada', false);
      return;
    }

    this.huboItems.set(true);
    this.items.update((lista) => {
      const idx = lista.findIndex((i) => i.id === butaca.id && i.tipo === 'entrada');
      const itemActualizado: ItemCarrito = {
        id: butaca.id,
        nombre: butaca.nombre,
        precio: Number(butaca.precio),
        cantidad: 1,
        tipo: 'entrada',
        detalle: butaca.detalle,
        costoPuntos: butaca.costoPuntos ?? null,
      };

      if (idx > -1) {
        const copia = [...lista];
        copia[idx] = { ...copia[idx], ...itemActualizado, cantidad: copia[idx].cantidad };
        return copia;
      }

      return [...lista, itemActualizado];
    });
  }

  agregarItem(nuevo: Omit<ItemCarrito, 'cantidad'>, cantidad = 1) {
    this.huboItems.set(true);
    this.items.update((lista) => {
      const idx = lista.findIndex(
        (i) => i.id === nuevo.id && i.tipo === nuevo.tipo
      );
      if (idx > -1) {
        const copia = [...lista];
        copia[idx] = {
          ...copia[idx],
          cantidad: copia[idx].cantidad + cantidad,
          
        };
        return copia;
      }
      return [...lista, { ...nuevo, cantidad }];
    });
  }

  cambiarCantidad(id: string, tipo: 'entrada' | 'candy', delta: number, redirigirAlHome = true) {
    this.items.update((lista) =>
      lista
        .map((item) =>
          item.id === id && item.tipo === tipo
            ? { ...item, cantidad: item.cantidad + delta }
            : item
        )
        .filter((item) => item.cantidad > 0)
    );
    this.evaluarCarritoVacio(redirigirAlHome);
  }

  quitarItem(id: string, tipo: 'entrada' | 'candy', redirigirAlHome = true) {
    this.items.update((lista) =>
      lista.filter((item) => !(item.id === id && item.tipo === tipo))
    );
    this.evaluarCarritoVacio(redirigirAlHome);
  }

  limpiar(redirigirAlHome = true) {
  const teniaItems = this.items().length > 0 || this.huboItems();
  this.items.set([]);
  this.huboItems.set(false);
  this.resumenFuncion.set(null);
  this.emailFlujo.set('');
  this.quitarCupon();
  this.cerrar();


  if (redirigirAlHome && teniaItems) {
    this.router.navigate(['/home']);
  }
}

  private evaluarCarritoVacio(redirigirAlHome: boolean) {
    if (this.items().length === 0 && this.huboItems()) {
      this.huboItems.set(false);
      this.cerrar();
      if (redirigirAlHome) {
        this.router.navigate(['/home']); 
      }
    }
  }

  resumenFuncion = signal<ResumenFuncionCarrito | null>(null);
    emailFlujo = signal<string>('');

    setResumenFuncion(datos: ResumenFuncionCarrito | null) {
      this.resumenFuncion.set(datos);
    }

    setEmailFlujo(email: string) {
      this.emailFlujo.set(email.trim());
    }

  aplicarDescuentoCupon(cupon: Cupon, montoDescuento: number) {
    this.cuponAplicado.set(cupon);
    this.descuentoMonto.set(Math.max(0, Math.min(montoDescuento, this.totalGeneral())));
  }

  quitarCupon() {
    this.cuponAplicado.set(null);
    this.descuentoMonto.set(0);
  }

  alternarCanjeItem(id: string, tipo: 'entrada' | 'candy', saldoDisponible: number) {
    this.items.update((lista) =>
      lista.map((item) => {
        if (item.id !== id || item.tipo !== tipo) return item;
        const costoUnit = Number(item.costoPuntos ?? 0);
        if (costoUnit <= 0) return item;

        // Si ya estaba canjeado, lo devolvemos a pago en dinero
        if (item.canjeado) {
          return { ...item, canjeado: false };
        }

        // Verificamos si alcanza el saldo para canjear este ítem
        const puntosYaUsados = lista.reduce((sum, i) => {
          if (!i.canjeado || !i.costoPuntos) return sum;
          return sum + i.costoPuntos * i.cantidad;
        }, 0);
        const costoItem = costoUnit * item.cantidad;

        if (puntosYaUsados + costoItem > saldoDisponible) {
          return item;
        }

        return { ...item, canjeado: true };
      })
    );
  }
}