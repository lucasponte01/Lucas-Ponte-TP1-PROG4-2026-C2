import { inject, Injectable } from '@angular/core';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getMessaging, getToken } from 'firebase/messaging';
import { Auth } from '../auth';
import { SupabaseService } from '../supabase.service';

@Injectable({ providedIn: 'root' })
export class PushNotificaciones {
  private auth = inject(Auth);
  private sup = inject(SupabaseService);

  private readonly firebaseConfig = {
    apiKey: 'AIzaSyBmeHhJebhIUx6R24wSUe1wb_NOpZCCXzY',
    authDomain: 'fotograma-af72e.firebaseapp.com',
    projectId: 'fotograma-af72e',
    storageBucket: 'fotograma-af72e.firebasestorage.app',
    messagingSenderId: '789556825567',
    appId: '1:789556825567:web:ed0b67a06e6269b5b0486a',
  };

  private readonly vapidKey =
    'BMsDgAV6mlF0OAnbSvHYKOILBVtYNw3lxSaNKG1C_HHHGOkkjQ-nHz4v1bYvjV_LAannGTzbP8NQ7Hi-3LshvrQ';

  private readonly app = getApps().length ? getApp() : initializeApp(this.firebaseConfig);

  async registrarTokenActual(): Promise<string | null> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return null;
    }

    const usuarioId = this.auth.usuarioActual()?.id;
    if (!usuarioId) {
      return null;
    }

    const permiso = await Notification.requestPermission();
    if (permiso !== 'granted') {
      return null;
    }

    const messaging = getMessaging(this.app);
    const swRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');

    if (!swRegistration.active) {
      const workerInstalando = swRegistration.installing || swRegistration.waiting;
      if (workerInstalando) {
        await new Promise<void>((resolve) => {
          workerInstalando.addEventListener('statechange', () => {
            if (workerInstalando.state === 'activated') {
              resolve();
            }
          });
        });
      }
      await navigator.serviceWorker.ready;
    }

    const token = await getToken(messaging, {
      vapidKey: this.vapidKey,
      serviceWorkerRegistration: swRegistration,
    });

    if (!token) {
      return null;
    }

    await this.guardarTokenPush(usuarioId, token);
    console.log('Token guardado en dispositivos_push:', { usuarioId, token });

    return token;
  }

  async guardarTokenPush(usuarioId: string, token: string): Promise<void> {
    const { error } = await this.sup.client
      .from('dispositivos_push')
      .upsert(
        {
          usuario_id: usuarioId,
          token,
          actualizado_en: new Date().toISOString(),
        },
        { onConflict: 'token' }
      );

    if (error) throw error;
  }
}