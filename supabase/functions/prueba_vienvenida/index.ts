import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SignJWT, importPKCS8 } from 'https://esm.sh/jose@5.9.6';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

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
    signal: AbortSignal.timeout(8000),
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
    const tokenDirecto = (body?.token as string | undefined)?.trim();
    const titulo =
      (body?.titulo as string | undefined)?.trim() || 'Bienvenido a Fotograma';
    const mensaje =
      (body?.mensaje as string | undefined)?.trim() ||
      '¡Notificación de prueba disparada al momento!';

    let tokensDestino: string[] = [];

    if (tokenDirecto) {
      tokensDestino = [tokenDirecto];
    } else {
      const {
        data: { user },
        error: userError,
      } = await userClient.auth.getUser();

      if (userError || !user) {
        return jsonResponse({ error: 'Usuario no autenticado' }, 401);
      }

      const { data: dispositivos, error: dispError } = await adminClient
        .from('dispositivos_push')
        .select('token')
        .eq('usuario_id', user.id);

      if (dispError) throw dispError;

      tokensDestino = Array.from(
        new Set((dispositivos ?? []).map((d) => d.token).filter(Boolean))
      );
    }

    if (tokensDestino.length === 0) {
      return jsonResponse(
        {
          ok: false,
          error: 'No hay tokens push registrados para probar el envío',
        },
        400
      );
    }

    const firebaseProjectId = Deno.env.get('FIREBASE_PROJECT_ID');
    const firebaseClientEmail = Deno.env.get('FIREBASE_CLIENT_EMAIL');
    const firebasePrivateKey = Deno.env.get('FIREBASE_PRIVATE_KEY');

    if (!firebaseProjectId || !firebaseClientEmail || !firebasePrivateKey) {
      throw new Error('Faltan credenciales de Firebase en las variables de entorno');
    }

    const accessToken = await obtenerAccessTokenFirebase(
      firebaseClientEmail,
      firebasePrivateKey
    );

    let enviosExitosos = 0;
    const tokensInvalidos: string[] = [];
    const errores: Array<{ token: string; status: number; detalle: string }> = [];

    for (const token of tokensDestino) {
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
              token,
              notification: {
                title: titulo,
                body: mensaje,
              },
              webpush: {
                headers: {
                  Urgency: 'high',
                },
                notification: {
                  title: titulo,
                  body: mensaje,
                  icon: '/assets/imagenes/Gemini2.png',
                },
                fcm_options: {
                  link: '/',
                },
              },
              data: {
                tipo: 'bienvenida_prueba',
                timestamp: String(Date.now()),
                url: '/',
              },
            },
          }),
          signal: AbortSignal.timeout(8000),
        }
      );

      const fcmBody = await fcmResp.text();
      if (fcmResp.ok) {
        enviosExitosos++;
      } else {
        errores.push({ token, status: fcmResp.status, detalle: fcmBody });
        if (fcmResp.status === 404 || fcmBody.includes('UNREGISTERED')) {
          tokensInvalidos.push(token);
        }
      }
    }

    if (tokensInvalidos.length > 0 && !tokenDirecto) {
      await adminClient
        .from('dispositivos_push')
        .delete()
        .in('token', tokensInvalidos);
    }

    return jsonResponse(
      {
        ok: enviosExitosos > 0,
        titulo,
        mensaje,
        enviados: enviosExitosos,
        total_tokens: tokensDestino.length,
        errores,
      },
      200
    );
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : 'Error interno';
    console.error('Error en prueba_vienvenida:', mensaje);
    return jsonResponse({ error: mensaje }, 500);
  }
});