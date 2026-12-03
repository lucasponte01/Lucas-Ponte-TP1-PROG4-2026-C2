import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../../services/auth';
import { SupabaseService } from '../../services/supabase.service';

export const authGuard: CanActivateFn = async (route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const supa = inject(SupabaseService);

  function permisosPorTipoDefecto(tipo: string): string[] {
  switch (tipo) {
    case 'admin':
    case 'administrador':
      return ['*'];
    case 'empleado':
      return ['qrs', 'empleado'];
    case 'reportes':
      return ['reportes', 'facturacion'];
    case 'actividad':
      return ['actividad'];
    case 'facturacion':
      return ['facturacion'];
    default:
      return [];
  }
}

  const esAnonimo = auth.nombre_invi && auth.nombre_invi().trim() !== '';
  if (esAnonimo) {
    return true;
  }

  let usuarioSupabase = auth.usuarioActual ? auth.usuarioActual() : null;
  if (!usuarioSupabase?.id) {
    const { data } = await supa.client.auth.getSession();
    usuarioSupabase = data.session?.user ?? null;
  }

  if (!usuarioSupabase?.id) {
    return router.createUrlTree(['/login']);
  }

  const { data: usuarioData, error } = await supa.client
    .from('usuarios')
    .select('tipo')
    .eq('id', usuarioSupabase.id)
    .maybeSingle();

  const tipoMeta =
    typeof usuarioSupabase.user_metadata?.['tipo'] === 'string'
      ? usuarioSupabase.user_metadata['tipo'].trim().toLowerCase()
      : '';

  const tipoDb =
    typeof usuarioData?.tipo === 'string'
      ? usuarioData.tipo.trim().toLowerCase()
      : '';

  const rolEfectivo = tipoDb || tipoMeta;

  // 1) Validación por `data.roles`
  const rolesPermitidosRaw = route.data?.['roles'] as string[] | undefined;
  if (rolesPermitidosRaw && rolesPermitidosRaw.length > 0) {
    const rolesPermitidos = rolesPermitidosRaw.map((r) => r.trim().toLowerCase());
    if (error || !rolEfectivo || !rolesPermitidos.includes(rolEfectivo)) {
      return router.createUrlTree(['/home']);
    }
  }

  // 2) Validación por `data.permisos` consultando `rol` por `nombre`
  const permisosRequeridosRaw = route.data?.['permisos'] as string[] | undefined;
  if (permisosRequeridosRaw && permisosRequeridosRaw.length > 0) {
    if (rolEfectivo === 'administrador' || rolEfectivo === 'admin') {
      return true;
    }

    if (!rolEfectivo || rolEfectivo === 'cliente') {
      return router.createUrlTree(['/home']);
    }

    let permisosUsuario = permisosPorTipoDefecto(rolEfectivo);

    const { data: rolConfig, error: errRol } = await supa.client
      .from('roles')
      .select('permissions')
      .ilike('name', rolEfectivo)
      .maybeSingle();

    if (!errRol && Array.isArray(rolConfig?.permissions) && rolConfig.permissions.length > 0) {
      const desdeDb = rolConfig.permissions.map((p: unknown) => String(p).trim().toLowerCase());
      permisosUsuario = Array.from(new Set([...permisosUsuario, ...desdeDb]));
    }

    const requeridos = permisosRequeridosRaw.map((p) => p.trim().toLowerCase());
    const autorizado =
      permisosUsuario.includes('*') ||
      requeridos.some((req) => permisosUsuario.includes(req));

    if (!autorizado) {
      return router.createUrlTree(['/home']);
    }
  }

  return true;
};