// Guarda la app para usarla sin internet, avisa de vencimientos e instala versiones nuevas.
// Al publicar: sube VERSION aquí y en version.json (las pruebas revisan que coincidan).
const VERSION = '1.6.0';
const CACHE = `app-${VERSION}`;
const DATOS = 'moto-datos'; // No se borra al actualizar.
const DIAS_AVISO = [30, 15, 7, 3, 1, 0];
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'app.js', 'logica.js', 'moto.js', 'respaldo.js', 'rutas.js', 'rutas.json', 'manifest.webmanifest', 'avaluos-2026.json',
  'fuentes/barlow-latin-500-normal.woff2', 'fuentes/barlow-latin-700-normal.woff2', 'fuentes/barlow-condensed-latin-700-normal.woff2',
  'iconos/icono-192.png', 'iconos/icono-512.png'];

self.addEventListener('install', (e) => {
  // cache:'reload' evita guardar archivos viejos de la memoria del navegador.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('app-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => {
  if (e.data === 'actualizar') self.skipWaiting();
  if (e.data === 'revisar') e.waitUntil(avisar());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith('/version.json')) return; // Siempre de internet.
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const clave = e.request.mode === 'navigate' ? 'index.html' : e.request;
    return (await cache.match(clave, { ignoreSearch: true })) || fetch(e.request);
  })());
});

self.addEventListener('periodicsync', (e) => { if (e.tag === 'vencimientos') e.waitUntil(avisar()); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: 'window' });
    return abiertas[0] ? abiertas[0].focus() : self.clients.openWindow('./');
  })());
});

let enCurso = Promise.resolve();
function avisar() { return (enCurso = enCurso.catch(() => {}).then(revisar)); }
async function revisar() {
  if (self.Notification?.permission !== 'granted') return;
  const c = await caches.open(DATOS);
  const datos = await (await c.match('fechas'))?.json();
  if (!datos?.activos) return;
  const enviados = (await (await c.match('enviados'))?.json()) || {};
  const h = new Date();
  const hoy = Date.UTC(h.getFullYear(), h.getMonth(), h.getDate());
  const vigentes = {};
  for (const x of datos.lista) {
    const [a, m, d] = x.fecha.split('-').map(Number);
    const dias = Math.round((Date.UTC(a, m - 1, d) - hoy) / 864e5);
    // Etapa alcanzada: así no se pierde el aviso si el celular no revisó justo ese día.
    const etapa = dias < 0 ? 'vencido' : DIAS_AVISO.filter((n) => dias <= n).at(-1);
    if (etapa === undefined) continue;
    const clave = `${x.id}|${x.fecha}|${etapa}`;
    vigentes[clave] = 1;
    if (enviados[clave]) continue;
    const texto = dias < 0 ? `Está pendiente desde hace ${-dias} ${dias === -1 ? 'día' : 'días'}.` : dias === 0 ? 'Es hoy.' : dias === 1 ? 'Es mañana.' : `Faltan ${dias} días.`;
    await self.registration.showNotification(x.titulo, { body: texto, tag: x.id, icon: 'iconos/icono-192.png', lang: 'es' });
  }
  await c.put('enviados', new Response(JSON.stringify(vigentes)));
}
