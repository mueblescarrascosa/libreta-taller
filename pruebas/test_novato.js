// 1.51.1: repaso como quien no conoce el oficio: palabras explicadas en cada ficha, botones de muebles con su nombre
// entero, puntuación explicada, TeoWin solo donde sirve y la nube que dice cómo está al tocarla.
import { prueba, afirma, igual, fin } from './mini.js';
import { abrir, entrar } from './arnes.js';

async function cocina(a) {
  await entrar(a);
  await a.page.click('[data-acc="crear-ejemplo"]'); await a.page.waitForSelector('[data-pantalla="trabajo"]');
  await a.page.click('[data-acc="tipo"][data-v="cocina"]'); await a.page.waitForSelector('[data-pantalla="ficha"]');
}

prueba('palabras del oficio y botones con su nombre entero', async () => {
  const a = await abrir(); try {
    await cocina(a);
    const pal = await a.page.innerText('[data-acc="como-rellenar"] [data-acc="palabras"]');
    afirma(/Rinconero: mueble de esquina/.test(pal) && /Escobero/.test(pal), pal);
    const botones = await a.page.$$eval('[data-pared="A"] [data-acc="anadir-modulo"]', bs => bs.map(b => b.textContent));
    for (const t of ['Lavavajillas', 'Horno y microondas', 'Frigorífico', 'Campana decorativa', 'Microondas', 'Sobre frigorífico']) afirma(botones.includes(t), t + ' en ' + botones.join(' | '));
    afirma(!botones.some(t => /\.$|\//.test(t)), 'sin abreviaturas: ' + botones.join(' | '));
    await a.page.fill('[data-pared="A"] > .fila-largo > [data-c="largo"] input', '3,6');
    await a.page.click('[data-pared="A"] [data-fila="bajos"] [data-acc="anadir-modulo"][data-v="fregadero"]');
    await a.page.click('[data-pared="A"] [data-fila="bajos"] .modulo.abierto [data-acc="rapido"][data-v="800"]');
    await a.page.waitForSelector('[data-acc="puntuacion"]');
    const dis = await a.page.innerText('body');
    afirma(!/apliques una\.Electro/.test(dis), 'texto de Diseñar sin pegar');
    afirma(/Almacenaje: cuánto cabe guardado/.test(dis), 'puntuación explicada');
    igual(a.errores, []);
  } finally { await a.cerrar(); }
});
prueba('palabras en puertas y armario', async () => {
  const a = await abrir(); try {
    await entrar(a);
    await a.page.click('[data-acc="crear-ejemplo"]'); await a.page.waitForSelector('[data-pantalla="trabajo"]');
    await a.page.click('[data-acc="tipo"][data-v="puerta"]'); await a.page.waitForSelector('[data-pantalla="ficha"]');
    const pal = await a.page.innerText('[data-acc="palabras"]');
    afirma(/Premarco/.test(pal) && /Tapetas/.test(pal) && /Condena/.test(pal) && /Paño fijo/.test(pal), pal);
    igual(a.errores, []);
  } finally { await a.cerrar(); }
});
prueba('TeoWin solo donde se puede elegir carpeta', async () => {
  const a = await abrir(); try {
    await a.page.addInitScript(() => { delete window.showDirectoryPicker; });
    await a.page.reload();
    await cocina(a);
    igual(await a.page.$('.zona-teowin'), null, 'en el móvil no sale');
    igual(a.errores, []);
  } finally { await a.cerrar(); }
});
prueba('la nube dice cómo está al tocarla', async () => {
  const a = await abrir(); try {
    await cocina(a);
    await a.page.click('[data-acc="estado"]');
    await a.page.waitForSelector('[data-acc="nota-breve"]');
    const t = await a.page.innerText('[data-acc="nota-breve"]');
    afirma(/nube|subir/i.test(t), t);
    igual(a.errores, []);
  } finally { await a.cerrar(); }
});
fin();
