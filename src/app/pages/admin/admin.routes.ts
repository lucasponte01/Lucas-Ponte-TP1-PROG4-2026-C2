import { Route } from '@angular/router';
import { authGuard } from '../guard/auth-guard';

export const instalarroute: Route[] = [
  {
    path: 'peliculas',
    loadComponent: () => import('./peliculas/peliculas').then((m) => m.PeliculasAdmin),
    canActivate: [authGuard],
    data: { roles: ['admin'] },
  },
  {
    path: 'usuarios',
    loadComponent: () => import('./usuarios/usuarios').then((m) => m.Usuarios),
    canActivate: [authGuard],
    data: { roles: ['admin'] },
  },
  {
    path: 'funciones',
    loadComponent: () => import('./funciones/funciones').then((m) => m.FuncionesAdmin),
    canActivate: [authGuard],
    data: { roles: ['admin'] },
  },
  {
    path: 'salas',
    loadComponent: () => import('./salas/salas').then((m) => m.SalasAdmin),
    canActivate: [authGuard],
    data: { roles: ['admin'] },
  },
  {
    path: 'candy',
    loadComponent: () => import('./candy/candy').then((m) => m.Candy),
    canActivate: [authGuard],
    data: { roles: ['admin'] },
  },
  {
    path: 'cupon',
    loadComponent: () => import('./cupon/cupon').then((m) => m.Cupon),
    canActivate: [authGuard],
    data: { roles: ['admin'] },
  },
  {
    path: 'estadisticas',
    loadComponent: () => import('./estadisticas/estadisticas').then((m) => m.Estadisticas),
    canActivate: [authGuard],
    data: { roles: ['admin', 'reportes'], permisos: ['reportes'] },
  },
  {
    path: 'actividad',
    loadComponent: () => import('./log-act/log-act').then((m) => m.LogAct),
    canActivate: [authGuard],
    data: { roles: ['admin', 'actividad'], permisos: ['actividad'] },
  },
  {
    path: 'facturacion',
    loadComponent: () => import('./facturacion/facturacion').then((m) => m.Facturacion),
    canActivate: [authGuard],
    data: { roles: ['admin', 'facturacion', 'reportes'], permisos: ['facturacion'] },
  },
  {
    path: 'propuestas',
    loadComponent: () => import('./propuestas/propuestas').then((m) => m.Propuestas),
    canActivate: [authGuard],
    data: { roles: ['admin', 'actividad'], permisos: ['actividad'] },
  },
];