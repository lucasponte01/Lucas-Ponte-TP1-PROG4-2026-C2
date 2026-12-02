importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyBmeHhJebhIUx6R24wSUe1wb_NOpZCCXzY',
  authDomain: 'fotograma-af72e.firebaseapp.com',
  projectId: 'fotograma-af72e',
  storageBucket: 'fotograma-af72e.firebasestorage.app',
  messagingSenderId: '789556825567',
  appId: '1:789556825567:web:ed0b67a06e6269b5b0486a',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title ?? '¡Ya se habilitó la venta!';
  const options = {
    body: payload.notification?.body ?? 'Ya podés sacar entradas en Fotograma.',
    icon: '/assets/imagenes/Gemini2.png',
    data: payload.data ?? {},
  };

  self.registration.showNotification(title, options);
});