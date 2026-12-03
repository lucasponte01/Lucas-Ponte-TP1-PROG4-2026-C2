import { Routes } from '@angular/router';
import { authGuard } from './pages/guard/auth-guard';

export const routes: Routes = [
    {
         path: '',
        redirectTo: 'login',
        pathMatch: 'full'
        
    },
    {
        path: 'login',
        loadComponent: () => import('./pages/login/login').then(m => m.Login)
    },
    {
        path:'login/admin',
        loadComponent:() => import('./pages/login/login-admin/login-admin').then(m => m.LoginAdmin)
    },
    {
        path: 'registro',
        loadComponent: () => import('./pages/registro/registro').then(m => m.Registro),
         
    },  
    {
        path: 'home',
        loadComponent: () => import('./pages/home/home').then(m => m.Home),
        canActivate :[authGuard],
    },
    {
        path: 'candy',
        loadComponent: () => import('./pages/home/candy/candy').then(m => m.Candy),
        canActivate :[authGuard],
    },
      
    {
        path: 'anonimo',
        loadComponent: () => import('./pages/registro/registro-anonimo/registro-anonimo').then(m => m.RegistroAnonimo)
    },
    {
        path: 'admin',
        loadChildren: () => import('./pages/admin/admin.routes').then((m) => m.instalarroute),
        data: { roles: ['admin', 'actividad', 'facturacion', 'reportes'] },
    },
    {
        path:'compra/funciones',
        loadComponent:() => import('./pages/funciones/funciones').then(m => m.Funciones),
        canActivate :[authGuard],
    },
    {
        path:'resenas',
        loadComponent:() => import('./pages/resenas/resenas').then(m => m.Resenas),
        canActivate :[authGuard]
    },
    {
        path: 'compra/butacas',
        loadComponent: () => import('./pages/butacas/butacas').then(m => m.Butacas),
        canActivate: [authGuard]
    },
    {
        path: 'compra/resumen',
        loadComponent: () => import('./pages/resumen/resumen_compra').then(m => m.Resumen_compra),
        canActivate: [authGuard]
    },
    {
        path:'perfil',
        loadComponent: () => import('./pages/mi-perfil/mi-perfil').then(m => m.MiPerfil),
        canActivate: [authGuard]
    },
    {
        path: 'empleado',
        loadComponent: () => import('./pages/empleado/empleado/empleado').then(m => m.Empleado),
        canActivate: [authGuard],
        data: { roles: ['empleado', 'admin'] },
    },
    {
        path: 'sumar_pelicula',
        loadComponent: () => import('./pages/r-pelis/r-pelis').then(m => m.RPelis),
        canActivate: [authGuard],
        
    },

    

];
