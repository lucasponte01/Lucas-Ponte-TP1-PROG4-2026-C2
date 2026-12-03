if (accion === 'prueba_bienvenida') {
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

      const tokenDirecto = (body?.token as string | undefined)?.trim();
      const titulo =
        (body?.titulo as string | undefined)?.trim() || 'Bienvenido a Fotograma';
      const mensaje =
        (body?.mensaje as string | undefined)?.trim() ||
        '¡Notificación de prueba disparada en tiempo real!';

      let tokensDestino: string[] = [];

      if (tokenDirecto) {
        tokensDestino = [tokenDirecto];
      } else {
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
        return new Response(
          JSON.stringify({
            ok: false,
            error: 'No hay tokens push registrados para este usuario',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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

      return new Response(
        JSON.stringify({
          ok: enviosExitosos > 0,
          titulo,
          mensaje,
          enviados: enviosExitosos,
          total_tokens: tokensDestino.length,
          errores,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }