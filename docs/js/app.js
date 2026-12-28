// Arranque, rutas y servicios compartidos por las pantallas.
import { SUPABASE_URL, SUPABASE_KEY, TRABAJO_DATOS } from './config.js';
import { abrirAlmacen } from './almacen.js';
import { crearNube } from './nube.js';
import { crearSincro } from './sincro.js';
import { h, vivos, icono, svgIcono } from './util.js';
import { abrirCalculadora } from './calculadora.js';
import { mezclarAjustes } from './modelo.js';
import { pintarInicio } from './pantallas/inicio.js';
import { pintarTrabajo } from './pantallas/trabajo.js';
import { pintarFicha, descartarVacio } from './pantallas/ficha.js';
import { pintarAjustes } from './pantallas/ajustes.js';
import { pintarResumen, pintarResumenTrabajo, pintarPedido, pintarPedidoTrabajo } from './pantallas/resumen.js';
import { pintarPapelera } from './pantallas/papelera.js';
import { pintarGuia } from './pantallas/guia.js';
import { fijarCocinaTipo } from './alzado.js';
import { letraGrande, GUIA } from './ayuda.js';
import { fotosParaLimpiar, trabajosARecuperar } from './trabajos.js';
import { pintarPendientes } from './pantallas/pendientes.js';
import { vigilarVersion, pintarAvisoVersion } from './version.js';

const raiz = document.getElementById('app');
const RETARDO_SINCRO = 1500;

const App = {
  almacen: null, nube: null, sincro: null, uid: null, email: '',
  vaciar: null, // cada pantalla guarda aquí lo que tenga pendiente; se llama al cambiar de pantalla o cerrar la app
  refrescar: null, // repinta la pantalla si llegan cambios de la nube

  alSalir: null, // al dejar la ficha: descarta lo vacío
  // Teléfono y estado del trabajo (columna med_trabajos.datos). En pruebas se enciende con localStorage.
  trabajoDatos: TRABAJO_DATOS || (() => { try { return localStorage.getItem('medidas-trabajo-datos') === '1'; } catch { return false; } })(),
  _ajustes: mezclarAjustes(null), _filaAjustes: null,

  // Ajustes compartidos entre dispositivos (tabla med_ajustes, una fila por cuenta con id = uid).
  ajustes() { return Object.assign({}, App._ajustes, { paredesM: App._ajustes.paredes_m }); },
  async cargarAjustes() {
    const f = App.uid ? await App.almacen.leer('ajustes', App.uid) : null;
    App._filaAjustes = f;
    if (f) { App._ajustes = mezclarAjustes(f.datos); fijarCocinaTipo(App._ajustes.cocina_tipo); return; }
    // Aún sin ajustes compartidos: los que tuviera este dispositivo.
    const d = {}, u = await App.almacen.getMeta('unidad'), pm = await App.almacen.getMeta('paredesM');
    if (u) d.unidad = u;
    if (pm !== null) d.paredes_m = pm;
    App._ajustes = mezclarAjustes(d);
    fijarCocinaTipo(App._ajustes.cocina_tipo);
  },
  async cambiarAjustes(cambios) {
    const f = App._filaAjustes || { id: App.uid, datos: {}, creado_at: new Date().toISOString(), updated_at: null, borrado_at: null };
    const fila = Object.assign({}, f, { datos: Object.assign({}, f.datos, cambios) });
    App._filaAjustes = fila;
    App._ajustes = mezclarAjustes(fila.datos);
    fijarCocinaTipo(App._ajustes.cocina_tipo);
    await App.guardarFila('ajustes', fila);
  },
  cambiarUnidad(u) { return App.cambiarAjustes({ unidad: u }); },
  cambiarParedesM(v) { return App.cambiarAjustes({ paredes_m: v }); },

  async guardarFila(tabla, fila) {
    await App.almacen.guardar(tabla, fila);
    App.pintarEstado();
    clearTimeout(App._t);
    App._t = setTimeout(() => App.sincro.sincronizar(), RETARDO_SINCRO);
  },

  async pintarEstado() {
    const el = document.querySelector('[data-acc="estado"]');
    if (!el) return;
    const n = await App.sincro.pendientes(), r = (await App.sincro.rechazadas()).length, err = App.sincro.ultimoError();
    // Un icono pequeño de nube (y el número si hay algo por subir); el texto completo, para lectores y al pasar el ratón.
    const texto = err === 'sesion' ? 'Entra de nuevo' : r ? r + ' sin poder subir' : n ? n + ' por subir: guardado en este dispositivo, sube solo al tener conexión' : 'Todo guardado en la nube';
    const cual = err === 'sesion' || r ? 'nube_mal' : n ? 'nube_subir' : 'nube', cifra = r || n;
    el.innerHTML = svgIcono(cual);
    if (cifra && err !== 'sesion') el.append(h('span', { class: 'cifra', 'aria-hidden': 'true' }, String(cifra)));
    el.append(h('span', { class: 'solo-lector' }, texto));
    el.title = texto;
    el.className = 'estado' + (err === 'sesion' || n ? ' pendiente' : '') + (r || err === 'sesion' ? ' rechazo' : '');
  },

  ir(hash) { location.hash = hash; },

  // Monta la cabecera y devuelve el contenedor de la pantalla.
  // botones: los de la propia pantalla, a la derecha del título (siempre a mano, la cabecera no se va al bajar).
  marco(pantalla, titulo, atras, botones) {
    raiz.replaceChildren();
    const main = h('main', { 'data-pantalla': pantalla });
    raiz.append(
      h('header', {},
        atras ? h('a', { class: 'atras', href: atras, 'aria-label': 'Volver' }, '←') : null,
        h('b', { class: 'titulo' }, titulo),
        botones && botones.length ? h('span', { class: botones[0].classList.contains('boton-barra') ? 'barra-acciones' : 'botones-cab' }, ...botones) : null,
        h('button', { type: 'button', class: 'letra-boton', 'data-acc': 'letra-grande', 'aria-label': 'Letra grande', title: 'Agranda o reduce la letra en este dispositivo',
          onclick: ev => { const on = letraGrande(!document.documentElement.classList.contains('letra-grande')); ev.currentTarget.setAttribute('aria-label', on ? 'Letra normal' : 'Letra grande'); } }, 'A+'),
        h('a', { class: 'ayuda-boton', href: GUIA + '#' + pantalla, target: '_blank', rel: 'noopener', 'data-acc': 'ayuda', 'aria-label': 'Ayuda', title: 'Guía de uso de esta pantalla' }, '?'),
        icono(h('button', { type: 'button', class: 'calc-boton', 'data-acc': 'abrir-calculadora', onclick: abrirCalculadora }), 'calculadora', 'Calculadora'),
        h('button', { type: 'button', 'data-acc': 'estado', class: 'estado', onclick: () => App.alTocarEstado() }, ''),
        pantalla === 'ajustes' ? null : h('a', { class: 'engranaje', href: '#/ajustes', 'data-acc': 'ajustes', 'aria-label': 'Ajustes' }, '⚙')),
      main);
    App.pintarEstado();
    return main;
  },

  async alTocarEstado() {
    if (App.sincro.ultimoError() === 'sesion') return pintarEntrada();
    if ((await App.sincro.rechazadas()).length) return App.ir('#/pendientes');
    // Que se vea qué significa la nube (en el móvil no hay «pasar el ratón»).
    const el = document.querySelector('[data-acc="estado"]'), n = await App.sincro.pendientes();
    App.nota(n ? (el && el.title) + '. Subiendo ahora…' : 'Todo guardado en la nube.');
    App.sincro.sincronizar();
  },

  // Aviso corto abajo, que se va solo.
  nota(texto) {
    document.querySelectorAll('.nota-breve').forEach(x => x.remove());
    const n = h('div', { class: 'nota-breve', role: 'status', 'data-acc': 'nota-breve' }, texto);
    document.body.append(n);
    setTimeout(() => n.remove(), 4000);
  },

  // Trabajos borrados que siguen teniendo fichas vivas (de otro móvil): vuelven.
  async recuperarTrabajos() {
    const [trabajos, fichas] = await Promise.all([App.almacen.todos('trabajos'), App.almacen.todos('fichas')]);
    for (const t of trabajosARecuperar(trabajos, fichas)) await App.guardarFila('trabajos', Object.assign(t, { borrado_at: null }));
  },

  async salirDeCuenta() {
    await App.nube.salir();
    await App.almacen.setMeta('uid', null);
    App.uid = null;
    pintarEntrada();
  },
};

function nubeSinConexion() {
  const falla = async () => { const e = new Error('sin librería'); e.tipo = 'red'; throw e; };
  return {
    entrar: async () => ({ ok: false, error: 'Sin conexión. Inténtalo cuando tengas cobertura.' }),
    entrarGoogle: async () => ({ ok: false, error: 'Sin conexión. Inténtalo cuando tengas cobertura.' }), sesionActual: async () => null,
    salir: async () => {}, cambiarClave: async () => ({ ok: false, error: 'Sin conexión. Inténtalo cuando tengas cobertura.' }), crear: falla, actualizar: falla, leerFila: falla, cambiosDesde: falla, subirArchivo: falla, bajarArchivo: falla,
  };
}

function pintarEntrada(aviso) {
  raiz.replaceChildren();
  const email = h('input', { type: 'email', 'data-acc': 'email', placeholder: 'Correo', autocomplete: 'username' });
  const pass = h('input', { type: 'password', 'data-acc': 'pass', placeholder: 'Contraseña', autocomplete: 'current-password' });
  const msg = h('p', { class: 'aviso' }, aviso || '');
  const form = h('form', { class: 'entrada', onsubmit: async ev => {
    ev.preventDefault();
    msg.textContent = 'Comprobando…';
    const r = await App.nube.entrar(email.value.trim(), pass.value);
    if (!r.ok) { msg.textContent = r.error; return; }
    App.uid = r.uid; App.email = r.email;
    await App.almacen.setMeta('uid', r.uid);
    await App.almacen.setMeta('email', r.email);
    await App.cargarAjustes();
    if (!location.hash) location.hash = '#/';
    await ruta();
    App.sincro.sincronizar();
  } }, h('h1', {}, 'Libreta Taller'), email, pass, h('button', { type: 'submit', class: 'prin', 'data-acc': 'entrar' }, 'Entrar'),
  h('button', { type: 'button', 'data-acc': 'google', onclick: async () => {
    msg.textContent = 'Abriendo Google…';
    const r = await App.nube.entrarGoogle();
    if (!r.ok) msg.textContent = r.error;
  } }, 'Entrar con Google'), msg);
  raiz.append(form);
}

async function ruta() {
  if (!App.uid) return pintarEntrada();
  if (App.vaciar) { const v = App.vaciar; App.vaciar = null; await v(); }
  if (App.alSalir) { const s = App.alSalir; App.alSalir = null; await s(); }
  App.refrescar = null;
  // Cada pantalla parte de las alturas de Ajustes (la ficha y el resumen ponen las de su cocina)
  if (App._ajustes) fijarCocinaTipo(App._ajustes.cocina_tipo);
  const [, seccion, id] = (location.hash || '#/').split('/');
  if (seccion === 'trabajo') return pintarTrabajo(App, id);
  if (seccion === 'sueltas') return pintarTrabajo(App, null);
  if (seccion === 'ficha') return pintarFicha(App, id);
  if (seccion === 'ajustes') return pintarAjustes(App, id);
  if (seccion === 'resumen') return pintarResumen(App, id);
  if (seccion === 'resumen-trabajo') return pintarResumenTrabajo(App, id);
  if (seccion === 'pedido') return pintarPedido(App, id, (location.hash || '').split('/')[3]);
  if (seccion === 'pedido-trabajo') { const r = (location.hash || '').split('/'); return pintarPedidoTrabajo(App, id, r[3], r[4]); }
  if (seccion === 'papelera') return pintarPapelera(App);
  if (seccion === 'pendientes') return pintarPendientes(App);
  if (seccion === 'guia') return pintarGuia(App, id);
  return pintarInicio(App);
}

// Que el navegador no borre los datos de la app si el móvil se queda sin espacio (lo pendiente de subir se perdería).
function pedirAlmacenFijo() {
  const s = navigator.storage;
  if (!s || !s.persist) return;
  Promise.resolve(s.persisted ? s.persisted() : false).then(ya => ya || s.persist()).catch(() => {});
}

// Fotos que ya están en la nube y no hacen falta en el móvil: fichas sin tocar en 60 días o cosas borradas.
async function limpiarFotos() {
  try {
    const [adjuntos, fichas, cola, blobs] = await Promise.all([App.almacen.todos('adjuntos'), App.almacen.todos('fichas'), App.almacen.claves('cola'), App.almacen.claves('blobs')]);
    for (const id of fotosParaLimpiar({ adjuntos, fichas, cola: new Set(cola), blobs })) await App.almacen.quitar('blobs', id);
  } catch (e) { console.error(e); }
}

async function arrancar() {
  letraGrande();
  pedirAlmacenFijo();
  App.almacen = await abrirAlmacen();
  // 28/12/2026: la nube pasó a la base «trabajo». La sesión de la base anterior ya no vale: se pide entrar otra vez.
  if ((await App.almacen.getMeta('base')) !== 'trabajo') {
    try { localStorage.removeItem('medidas-auth'); } catch (e) { /* sin almacenamiento */ }
    await App.almacen.setMeta('uid', null);
    await App.almacen.setMeta('base', 'trabajo');
  }
  App.email = (await App.almacen.getMeta('email')) || '';
  // La cuenta se recuerda aquí para poder abrir la app sin cobertura aunque el token haya caducado.
  App.uid = await App.almacen.getMeta('uid');
  await App.cargarAjustes();
  // Sin la librería (sin cobertura y sin copia guardada) la app abre igual: todo queda pendiente de subir.
  App.nube = window.supabase
    ? crearNube(window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'medidas-auth', persistSession: true, autoRefreshToken: true, flowType: 'pkce' } }))
    : nubeSinConexion();
  // Vuelta de «Entrar con Google» (?code=… o ?error=…): se apunta la cuenta y se limpia la dirección.
  const vuelta = new URLSearchParams(location.search);
  let avisoGoogle = '';
  if (vuelta.has('code') || vuelta.has('error')) {
    if (vuelta.has('error')) avisoGoogle = /signup|not allowed/i.test(vuelta.get('error_description') || '') ? 'Esa cuenta de Google no tiene acceso. Elige la cuenta del trabajo.' : 'No se pudo entrar con Google. Inténtalo otra vez.';
    const s = await App.nube.sesionActual();
    if (s) {
      App.uid = s.uid; App.email = s.email;
      await App.almacen.setMeta('uid', s.uid);
      await App.almacen.setMeta('email', s.email);
      await App.cargarAjustes();
    } else if (!avisoGoogle) avisoGoogle = 'No se pudo entrar con Google. Inténtalo otra vez.';
    history.replaceState(null, '', location.pathname + (location.hash || '#/'));
  }
  App.sincro = crearSincro({ almacen: App.almacen, nube: App.nube });
  App.sincro.alCambiar(async hayCambios => {
    if (hayCambios) { await App.cargarAjustes(); await App.recuperarTrabajos(); }
    App.pintarEstado();
    if (hayCambios && App.refrescar && !document.activeElement.matches('input,textarea')) App.refrescar();
  });
  window.addEventListener('hashchange', ruta);
  // Lo pendiente se guarda también si la app se cierra o pasa a segundo plano.
  addEventListener('pagehide', () => App.vaciar && App.vaciar());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && App.vaciar) App.vaciar(); });
  window.addEventListener('online', () => App.sincro.sincronizar());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && App.uid) App.sincro.sincronizar(); });
  // Fichas que se quedaron vacías (por ejemplo, si se cerró la app recién creada): fuera.
  if (App.uid) for (const f of vivos(await App.almacen.todos('fichas'))) await descartarVacio(App, f);
  if (App.uid) await App.recuperarTrabajos();
  if (avisoGoogle && !App.uid) pintarEntrada(avisoGoogle); else await ruta();
  if (App.uid) App.sincro.sincronizar();
  limpiarFotos();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    vigilarVersion(navigator.serviceWorker, pintarAvisoVersion);
    // Al volver a la app después de un rato, mira si hay versión nueva.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
    });
  }
}

arrancar();
