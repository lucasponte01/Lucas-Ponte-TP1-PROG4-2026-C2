import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../../services/auth';
import { SupabaseService } from '../../services/supabase.service';

export const authGuard: CanActivateFn = async (route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const supa = inject(SupabaseService);

  const esAnonimo = auth.nombre_invi && auth.nombre_invi().trim() !== '';
  if (esAnonimo) {
    return true;
  }

  // 1) Leer signal o esperar sesión activa de Supabase si aún no se hidrató
  let usuarioSupabase = auth.usuarioActual ? auth.usuarioActual() : null;
  if (!usuarioSupabase?.id) {
    const { data } = await supa.client.auth.getSession();
    usuarioSupabase = data.session?.user ?? null;
  }

  if (!usuarioSupabase?.id) {
    return router.createUrlTree(['/login']);
  }

 
  const rolesPermitidosRaw = route.data?.['roles'] as string[] | undefined;
  if (rolesPermitidosRaw && rolesPermitidosRaw.length > 0) {
    const rolesPermitidos = rolesPermitidosRaw.map((r) => r.trim().toLowerCase());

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

    if (error || !rolEfectivo || !rolesPermitidos.includes(rolEfectivo)) {
      return router.createUrlTree(['/home']);
    }
  }

  return true;
};