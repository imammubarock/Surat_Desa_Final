/**
 * ============================================================================
 * SERVICE WORKER — PANEL ADMIN SURAT DESA TEGALSARI (ANDROID PWA / APK MODE)
 * Strategi: Network-First dengan Fallback Cache agar aplikasi selalu memuat
 * pembaruan terbaru dari server namun tetap memenuhi standar instalasi APK/PWA.
 * ============================================================================
 */

const CACHE_NAME = 'admin-tegalsari-cache-v2.13.4';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest-admin.json',
  './css/style.css?v=2.8.2',
  './js/config.js?v=2.1.0',
  './js/api.js?v=2.5.0',
  './js/app.js?v=2.12.2',
  './js/verifikasi-penduduk.js?v=1.2.2',
  './js/usulan-penduduk.js?v=1.0.3',
  './img/logo-desa.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch(() => {
        // Abaikan jika salah satu aset opsional gagal di-precache
      });
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Jangan pernah men-cache request POST atau panggilan REST API Google Apps Script
  if (req.method !== 'GET' || req.url.includes('script.google.com') || req.url.includes('googleusercontent.com')) {
    return;
  }

  // Network-First Strategy: Utamakan jaringan terbaru, gunakan cache jika offline
  event.respondWith(
    fetch(req)
      .then((networkResp) => {
        if (networkResp && networkResp.status === 200 && networkResp.type === 'basic') {
          const respClone = networkResp.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(req, respClone);
          });
        }
        return networkResp;
      })
      .catch(() => {
        return caches.match(req).then((cachedResp) => {
          return cachedResp || caches.match('./index.html');
        });
      })
  );
});

// ============================================================================
// NATIVE SYSTEM NOTIFICATION HANDLER (ANDROID STATUS BAR & LOCK SCREEN BANNER)
// ============================================================================
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SHOW_SYSTEM_NOTIFICATION') {
    const title = data.title || 'E-Surat Desa Tegalsari';
    const options = {
      body: data.body || 'Ada pembaruan permohonan surat warga.',
      icon: './img/logo-desa.png',
      badge: './img/logo-desa.png',
      tag: data.tag || ('esurat-notif-' + Date.now()),
      renotify: true,
      requireInteraction: data.requireInteraction !== false,
      vibrate: [200, 100, 200, 100, 300],
      data: {
        targetTab: data.targetTab || 'mandiri',
        reqId: data.reqId || ''
      },
      actions: [
        { action: 'open_mandiri', title: '⚡ Buka Antrean' },
        { action: 'dismiss', title: 'Tutup' }
      ]
    };
    event.waitUntil(self.registration.showNotification(title, options));
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const notifData = (event.notification && event.notification.data) || {};
  const targetTab = notifData.targetTab || 'mandiri';
  const targetUrl = './?mode=admin&tab=' + encodeURIComponent(targetTab);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client && 'focus' in client) {
          client.postMessage({
            type: 'NOTIFICATION_CLICK_NAVIGATE',
            targetTab: targetTab,
            reqId: notifData.reqId || ''
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
