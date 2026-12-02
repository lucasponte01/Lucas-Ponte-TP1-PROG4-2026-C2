import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SignJWT, importPKCS8 } from 'https://esm.sh/jose@5.9.6';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function obtenerAccessTokenFirebase(
  clientEmail: string,
  privateKeyPem: string
): Promise<string> {
  const ahora = Math.floor(Date.now() / 1000);
  const claveNormalizada = privateKeyPem.replace(/\\n/g, '\n');
  const privateKey = await importPKCS8(claveNormalizada, 'RS256');

  const jwt = await new SignJWT({
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(clientEmail)
    .setSubject(clientEmail)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(ahora)
    .setExpirationTime(ahora + 3600)
    .sign(privateKey);

  const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenResp.ok) {
    const errText = await tokenResp.text();
    throw new Error(`Error obteniendo token OAuth2 de Google: ${errText}`);
  }

  const tokenData = await tokenResp.json();
  return tokenData.access_token as string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json().catch(() => ({}));
    const accion = body?.accion as 'activar' | 'desactivar' | 'notificar_estreno';
    const peliculaId = body?.pelicula_id as string | undefined;

    if (accion === 'activar' || accion === 'desactivar') {
      const {
        data: { user },
        error: userError,
      } = await userClient.auth.getUser();

      if (userError || !user) {
        return new Response(
          JSON.stringify({ error: 'Usuario no autenticado' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!peliculaId) {
        return new Response(
          JSON.stringify({ error: 'Falta pelicula_id' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (accion === 'activar') {
        const { data: existente, error: checkError } = await adminClient
          .from('alertas_estreno')
          .select('usuario_id, pelicula_id, notificado')
          .eq('usuario_id', user.id)
          .eq('pelicula_id', peliculaId)
          .maybeSingle();

        if (checkError) throw checkError;

        if (!existente) {
          const { error: insertError } = await adminClient
            .from('alertas_estreno')
            .insert({
              usuario_id: user.id,
              pelicula_id: peliculaId,
              notificado: false,
            });
          if (insertError) throw insertError;
        }

        return new Response(
          JSON.stringify({ ok: true, activa: true, pelicula_id: peliculaId }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        const { error: deleteError } = await adminClient
          .from('alertas_estreno')
          .delete()
          .eq('usuario_id', user.id)
          .eq('pelicula_id', peliculaId);

        if (deleteError) throw deleteError;

        return new Response(
          JSON.stringify({ ok: true, activa: false, pelicula_id: peliculaId }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    if (accion === 'notificar_estreno') {
      if (!peliculaId) {
        return new Response(
          JSON.stringify({ error: 'Falta pelicula_id para notificar' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: pelicula, error: peliError } = await adminClient
        .from('peliculas')
        .select('id, nombre, fecha_estreno')
        .eq('id', peliculaId)
        .single();

      if (peliError) throw peliError;

      const { data: alertas, error: alertasError } = await adminClient
        .from('alertas_estreno')
        .select('usuario_id, pelicula_id, notificado')
        .eq('pelicula_id', peliculaId)
        .eq('notificado', false);

      if (alertasError) throw alertasError;

      const pendientes = alertas ?? [];
      let enviosExitosos = 0;

      if (pendientes.length > 0) {
        const usuarioIds = Array.from(new Set(pendientes.map((a) => a.usuario_id)));

        const { data: dispositivos, error: dispError } = await adminClient
          .from('dispositivos_push')
          .select('id, usuario_id, token')
          .in('usuario_id', usuarioIds);

        if (dispError) throw dispError;

        const firebaseProjectId = Deno.env.get('FIREBASE_PROJECT_ID');
        const firebaseClientEmail = Deno.env.get('FIREBASE_CLIENT_EMAIL');
        const firebasePrivateKey = Deno.env.get('FIREBASE_PRIVATE_KEY');

        if (
          firebaseProjectId &&
          firebaseClientEmail &&
          firebasePrivateKey &&
          (dispositivos?.length ?? 0) > 0
        ) {
          const accessToken = await obtenerAccessTokenFirebase(
            firebaseClientEmail,
            firebasePrivateKey
          );

          const tokensInvalidos: string[] = [];

          for (const disp of dispositivos ?? []) {
            const fcmResp = await fetch(
              `https://fcm.googleapis.com/v1/projects/${firebaseProjectId}/messages:send`,
              {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${accessToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  message: {
                    token: disp.token,
                    notification: {
                      title: `¡Ya se habilitó la venta de "${pelicula.nombre}"!`,
                      body: `Ya podés sacar entradas para "${pelicula.nombre}" en Fotograma.`,
                    },
                    data: {
                      pelicula_id: String(pelicula.id),
                      url: '/',
                    },
                  },
                }),
              }
            );

            const fcmBody = await fcmResp.text();
            console.log('FCM ->', disp.usuario_id, 'status:', fcmResp.status, 'body:', fcmBody);

            if (fcmResp.ok) {
              enviosExitosos++;
            } else if (fcmResp.status === 404 || fcmBody.includes('UNREGISTERED')) {
              tokensInvalidos.push(disp.token);
            }
          }

          if (tokensInvalidos.length > 0) {
            await adminClient
              .from('dispositivos_push')
              .delete()
              .in('token', tokensInvalidos);
          }
        }

        const { error: updateError } = await adminClient
          .from('alertas_estreno')
          .update({ notificado: true })
          .eq('pelicula_id', peliculaId)
          .in('usuario_id', usuarioIds);

        if (updateError) throw updateError;
      }

      return new Response(
        JSON.stringify({
          ok: true,
          pelicula: pelicula.nombre,
          notificados: pendientes.length,
          push_enviados: enviosExitosos,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Acción no válida' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : 'Error interno';
    return new Response(
      JSON.stringify({ error: mensaje }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});