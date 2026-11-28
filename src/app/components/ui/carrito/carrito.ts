import { Component, inject, input, output } from '@angular/core';
import { CarritoService } from '../../../services/carrito/carrito';
import { CurrencyPipe } from '@angular/common';

@Component({
  imports: [CurrencyPipe],
  selector: 'app-carrito',
  styleUrl: './carrito.css',
  templateUrl: './carrito.html',
})
export class Carrito {
  carrito = inject(CarritoService);

  textoContinuar = input<string>('Continuar');
  continuar = output<void>();

  sumar(id: string, tipo: 'entrada'|'candy') {
    this.carrito.cambiarCantidad(id, tipo, 1);
  }

  restar(id: string, tipo: 'entrada'|'candy') {
    this.carrito.cambiarCantidad(id, tipo, -1);
  }

  onContinuar() {
    this.continuar.emit();
  }
}

