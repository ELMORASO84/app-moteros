// Rutas por carretera entre municipios de Colombia. Los datos (rutas.json) y el cálculo vienen de SAMPAO Movilidad.
export const plano = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Ciudades donde las motos suelen tener pico y placa. Los días y horas cambian seguido, por eso no se guardan aquí.
const PICO_MOTOS = new Set('05001 05079 05088 05129 05212 05266 05308 05360 05380 05631 08433 08758 13001 13836 19001 23417 27001 47001 52001 54001 54498 54518 63001 66001 66170 68001 73461'.split(' '));

// Nombres como los dice la gente, en vez del nombre oficial.
const CORRIENTES = { 11001: 'Bogotá', 76001: 'Cali', 13001: 'Cartagena', 54001: 'Cúcuta', 52001: 'Pasto', 76111: 'Buga', 13468: 'Mompox', 23417: 'Lorica', 52835: 'Tumaco', 25843: 'Ubaté' };

const lineaKm = (a, b) => {
  const r = Math.PI / 180;
  const x = Math.sin((b[3] - a[3]) * r / 2) ** 2 + Math.cos(a[3] * r) * Math.cos(b[3] * r) * Math.sin((b[4] - a[4]) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
const redondearMin = (h) => { const p = h < 1 ? 5 : h < 4 ? 15 : 30; return Math.max(10, Math.round(h * 60 / p) * p); };
const redondearKm = (k) => { const p = k < 100 ? 5 : 10; return Math.max(5, Math.round(k / p) * p); };
export const duracion = (m) => [Math.floor(m / 60) && `${Math.floor(m / 60)} h`, m % 60 && `${m % 60} min`].filter(Boolean).join(' ');

export function crearRutas(datos) {
  const lista = datos.municipios.map(([c, x, ...resto]) => [c, CORRIENTES[c] || x, ...resto]);
  const muni = new Map(lista.map((m) => [m[0], m]));
  const indice = lista.map((m) => ({ m, n: plano(m[1]), d: plano(m[2]) }));
  const nombre = (c) => muni.get(c)[1];
  const etiqueta = (c) => { const [, a, b] = muni.get(c); return c === '11001' ? a : `${a}, ${b}`; };
  const porEtiqueta = new Map(lista.map((m) => [plano(etiqueta(m[0])), m[0]]));

  // Cada vía se parte en sus pueblos y los km y las horas se reparten según la distancia entre ellos.
  const red = {};
  for (const [a, b, km, horas] of datos.vias) {
    const p = [a, ...(datos.pasa[`${a}-${b}`] || '').split(' ').filter((x) => muni.has(x)), b];
    const d = p.slice(1).map((x, i) => lineaKm(muni.get(p[i]), muni.get(x)));
    const total = d.reduce((x, y) => x + y, 0);
    d.forEach((x, i) => {
      const f = x / total;
      (red[p[i]] ||= []).push([p[i + 1], km * f, horas * f]);
      (red[p[i + 1]] ||= []).push([p[i], km * f, horas * f]);
    });
  }
  const sinVia = (m) => datos.sinVia.includes(m[0]) || datos.sinViaDept.includes(plano(m[2])) || plano(m[2]).includes('san andres');
  // Tramo fuera de las vías principales: línea recta corregida por curvas y terreno.
  const secundaria = (a, b) => {
    const f = [a, b].filter((c) => datos.plano.includes(plano(c[2]))).length / 2;
    const l = lineaKm(a, b), k = l * (l < 30 ? 1.3 : 1.5 - 0.2 * f);
    return [k, k / (38 + 14 * f) + 0.15];
  };
  const accesos = (c) => (red[c[0]] ? [[c[0], 0, 0]] : Object.keys(red).map((x) => [x, lineaKm(c, muni.get(x))]).sort((x, y) => x[1] - y[1]).slice(0, 8).filter((x) => x[1] < 260).map(([x]) => [x, ...secundaria(c, muni.get(x))]));

  // La ruta más rápida entre dos municipios, o null si no hay carretera.
  function tramo(desde, hasta) {
    const a = muni.get(desde), b = muni.get(hasta);
    if (!a || !b || sinVia(a) || sinVia(b)) return null;
    const visto = {}, listo = new Set(), fin = {};
    for (const [x, k, h] of accesos(a)) visto[x] = { k, h };
    for (const [x, k, h] of accesos(b)) fin[x] = { k, h };
    let mejor = null;
    if (!(red[desde] && red[hasta]) && lineaKm(a, b) < 130) { const [k, h] = secundaria(a, b); mejor = { k, h, pasos: [] }; }
    for (;;) {
      const x = Object.keys(visto).filter((y) => !listo.has(y)).sort((p, q) => visto[p].h - visto[q].h)[0];
      if (!x || (mejor && visto[x].h >= mejor.h)) break;
      listo.add(x);
      const v = visto[x];
      if (fin[x] && (!mejor || v.h + fin[x].h < mejor.h)) {
        const pasos = [];
        for (let y = x; y; y = visto[y].de) pasos.unshift({ c: y, h: visto[y].h });
        mejor = { k: v.k + fin[x].k, h: v.h + fin[x].h, pasos };
      }
      for (const [y, k, h] of red[x]) if (!visto[y] || v.h + h < visto[y].h) visto[y] = { k: v.k + k, h: v.h + h, de: x };
    }
    return mejor;
  }

  return {
    nombre, etiqueta,
    // Convierte lo escrito en un código. Si hay varios con el mismo nombre gana la capital; si no hay capital, no se adivina.
    codigo(texto) {
      const t = plano(texto || ''); if (!t) return null;
      if (porEtiqueta.has(t)) return porEtiqueta.get(t);
      const iguales = indice.filter((x) => x.n === t);
      return (iguales.length === 1 ? iguales[0] : iguales.find((x) => x.m[0].endsWith('001')))?.m[0] || null;
    },
    buscar(texto, max = 6) {
      const t = plano(texto || ''); if (t.length < 2) return [];
      const palabras = t.split(' ');
      return indice.map((x) => {
        if (!palabras.every((p) => `${x.n} ${x.d}`.includes(p))) return null;
        const s = x.n === t ? 100 : x.n.startsWith(t) ? 60 : ` ${x.n}`.includes(` ${palabras[0]}`) ? 40 : x.n.includes(palabras[0]) ? 20 : 0;
        return [s + (x.m[0].endsWith('001') ? 15 : 0), x];
      }).filter(Boolean).sort((p, q) => q[0] - p[0] || p[1].n.localeCompare(q[1].n)).slice(0, max).map(([, x]) => x.m[0]);
    },
    // Recorrido por varios puntos en orden. Solo ida.
    recorrido(puntos) {
      const p = puntos.filter((c, i) => c && muni.has(c) && c !== puntos[i - 1]);
      if (p.length < 2) return null;
      const tramos = [], sin = [], linea = [p[0]], pasos = [];
      let horas = 0;
      p.slice(1).forEach((b, i) => {
        const a = p[i], r = tramo(a, b);
        if (!r) { sin.push([a, b]); linea.push(b); return; }
        const pasa = r.pasos.filter((x) => x.c !== a && x.c !== b);
        tramos.push({ a, b, km: redondearKm(r.k), min: redondearMin(r.h), pasa: pasa.map((x) => x.c) });
        for (const x of pasa) pasos.push({ c: x.c, h: horas + x.h });
        horas += r.h; pasos.push({ c: b, h: horas, parada: true });
        linea.push(...pasa.map((x) => x.c), b);
      });
      const suma = (k) => tramos.reduce((s, t) => s + t[k], 0);
      const total = suma('min');
      return { puntos: p, tramos, sin, linea, km: suma('km'), min: total, conParadas: redondearMin(total / 60 * 1.25), descansos: descansos(pasos, horas), pico: [...new Set(linea)].filter((c) => PICO_MOTOS.has(c)) };
    },
    // Dibujo sencillo del recorrido, sin internet.
    mapa(r) {
      const W = 340, H = 240, ll = r.linea.map((c) => muni.get(c)).map((m) => [m[4], m[3]]);
      const xs = ll.map((q) => q[0]), ys = ll.map((q) => q[1]);
      const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
      const esc = Math.min((W - 110) / Math.max(0.3, Math.max(...xs) - Math.min(...xs)), (H - 60) / Math.max(0.3, Math.max(...ys) - Math.min(...ys)));
      const xy = ([x, y]) => [W / 2 + (x - mx) * esc, H / 2 - (y - my) * esc].map((v) => Math.round(v * 10) / 10);
      const pts = ll.map(xy), puestos = [];
      const marcas = r.puntos.map((c, i) => {
        const m = muni.get(c), [x, y] = xy([m[4], m[3]]), der = x > W / 2;
        let ty = y + 5; while (puestos.some((q) => Math.abs(q - ty) < 17)) ty += ty > H / 2 ? -17 : 17;
        puestos.push(ty);
        return `<circle cx="${x}" cy="${y}" r="7" class="${i === r.puntos.length - 1 ? 'fin' : ''}"/><text x="${x + (der ? -12 : 12)}" y="${ty}" text-anchor="${der ? 'end' : 'start'}">${m[1]}</text>`;
      }).join('');
      return `<svg class="mapa" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de ${nombre(r.puntos[0])} a ${nombre(r.puntos.at(-1))}"><path class="pais" d="M${datos.contorno.map((q) => xy(q).join(' ')).join('L')}Z"/><path class="ruta" d="M${pts.map((q) => q.join(' ')).join('L')}"/>${pts.map(([x, y]) => `<circle class="paso" cx="${x}" cy="${y}" r="1.6"/>`).join('')}${marcas}</svg>`;
    },
  };
}
// Un pueblo para descansar cada dos horas, más o menos. Las paradas del viaje ya cuentan como descanso.
function descansos(pasos, total) {
  const r = []; let ultimo = 0;
  for (let i = 0; i < pasos.length; i++) {
    const p = pasos[i], sig = pasos[i + 1];
    if (!sig) break;
    if (p.parada) { ultimo = p.h; continue; }
    if (p.h - ultimo >= 1 && sig.h - ultimo > 2 && total - p.h > 0.75) { r.push(p.c); ultimo = p.h; }
  }
  return r;
}
