import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Params, Router, RouterModule } from '@angular/router';
import { Auth } from '../../../services/auth';
import { CarritoService } from '../../../services/carrito/carrito';

@Component({
  imports: [ CommonModule, RouterModule],
  selector: 'app-navbar',
  styleUrl: './navbar.css',
  templateUrl: './navbar.html',
})
export class NavbarComponent {
  auth = inject(Auth)
  carrito = inject(CarritoService)
  router = inject(Router);
  @Input() logo_menus: string = '';
  @Input() volver?: string;
  @Input() volverQueryParams?: Params;

  async cerrar_sesion() {
    try {
      await this.auth.cerrarSesion();
      
    } catch (error) {
      console.error(error);
    }
  }

  async volver_ruta(ruta?: string, queryParams?: Params): Promise<void> {
    const destino = ruta ?? this.volver;
    const params = queryParams ?? this.volverQueryParams;

    if (!destino) {
      await this.router.navigate(['/home']);
      return;
    }

    if (params) {
      await this.router.navigate([destino], { queryParams: params });
    } else {
      await this.router.navigate([destino]);
    }
  }

  url_foto(){
    this.carrito.limpiar(false);
  }
 
}