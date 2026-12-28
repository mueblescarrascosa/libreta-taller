// Service worker de Medidas: deja instalar la app y abrirla sin cobertura.
// Sus archivos: primero la copia guardada (abre al instante) y por detrás se pregunta al servidor; si algo
// cambió se guarda y se avisa a la app («Hay una versión nueva»). Supabase no se toca.
// Al actualizarse solo borra sus cachés (medidas-*): en la misma web hay otras apps con las suyas.
const CACHE = 'medidas-v107';
const APP = ['./', './index.html', './pin.js', './guia-uso.html', './styles.css', './manifest.webmanifest', './icons/icon-192-v2.png', './icons/icon-512-v2.png', './js/app.js', './js/almacen.js', './js/alzado.js', './js/boceto.js', './js/calculadora.js', './js/campos.js', './js/config.js', './js/imagen.js', './js/modelo.js', './js/modulos.js', './js/nube.js', './js/pdf.js', './js/perspectiva.js', './js/resumen.js', './js/rotulos.js', './js/frentes.js', './js/avisos-obra.js', './js/consejos.js', './js/coste.js', './js/tarifa.js', './js/puntuacion.js', './js/disenar.js', './js/relleno.js', './js/isla.js', './js/interior.js', './js/tendencias.js', './js/teowin.js', './js/teowin-cabecera.js', './js/pantallas/teowin-ui.js', './api/tendencias.json', './js/pedido.js', './js/ayuda.js', './js/material.js', './js/presupuesto.js', './js/plano-editor.js', './js/plano-geo.js', './js/plano-vista.js', './js/sincro.js', './js/trabajos.js', './js/version.js', './js/unidades.js', './js/util.js', './js/pantallas/adjuntos.js', './js/pantallas/ajustes.js', './js/pantallas/ficha.js', './js/pantallas/inicio.js', './js/pantallas/papelera.js', './js/pantallas/guia.js', './js/pantallas/pendientes.js', './js/pantallas/perspectiva-ui.js', './js/pantallas/resumen.js', './js/pantallas/trabajo.js'];
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.1/dist/umd/supabase.js';
const LIBS = /^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)\//;
const PDF = ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'];

self.addEventListener('install', e => {
  // La librería se guarda ya en la instalación: sin ella no hay sincronización al abrir sin cobertura.
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([c.addAll(APP.map(u => new Request(u, { cache: 'reload' }))), c.add(new Request(LIB, { mode: 'cors' })).catch(() => null), ...PDF.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => null))])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('medidas-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // Caché primero: en la tablet del taller, con poca cobertura, preguntar archivo por archivo tardaba segundos.
    // Por detrás siempre se pregunta al servidor (no-cache: si no ha cambiado contesta «sin cambios» y apenas
    // gasta datos); si un archivo cambió (ETag/Last-Modified) se guarda y se avisa a la app.
    const nav = req.mode === 'navigate';
    e.respondWith(caches.open(CACHE).then(async c => {
      const guardada = await c.match(req, { ignoreSearch: nav });
      const red = (nav ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req, { cache: 'no-cache' })).then(async r => {
        if (r.ok) {
          await c.put(req, r.clone());
          if (guardada && distinta(guardada, r)) await avisarVersion();
        }
        return r;
      });
      if (guardada) { e.waitUntil(red.catch(() => {})); return guardada; }
      return red.catch(() => caches.match(req).then(r => r || caches.match('./index.html')));
    }));
    return;
  }
  if (LIBS.test(req.url)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const guardada = await c.match(req);
      if (guardada) return guardada;
      const r = await fetch(req);
      if (r.ok) c.put(req, r.clone());
      return r;
    }));
  }
});

// ¿El archivo del servidor es otro que el guardado? (GitHub Pages manda ETag y Last-Modified)
function distinta(vieja, nueva) {
  const a = vieja.headers.get('etag'), b = nueva.headers.get('etag');
  if (a && b) return a !== b;
  const c = vieja.headers.get('last-modified'), d = nueva.headers.get('last-modified');
  return !!(c && d && c !== d);
}

async function avisarVersion() {
  for (const cl of await self.clients.matchAll({ type: 'window' })) cl.postMessage({ tipo: 'actualizacion' });
}