// Reglas y cálculos de la app. No toca la pantalla, así se puede probar con `node --test`.

export const SERVICIOS = [
  { id: 'aceite', nombre: 'Cambio de aceite', km: 3000, meses: 6 },
  { id: 'filtro_aceite', nombre: 'Filtro de aceite', km: 6000, meses: 12 },
  { id: 'pastillas_del', nombre: 'Pastillas delanteras', km: 10000, meses: 0 },
  { id: 'pastillas_tras', nombre: 'Pastillas o bandas traseras', km: 12000, meses: 0 },
  { id: 'cadena', nombre: 'Limpiar y lubricar cadena', km: 500, meses: 1 },
  { id: 'arrastre', nombre: 'Kit de arrastre', km: 20000, meses: 0 },
  { id: 'llanta_del', nombre: 'Llanta delantera', km: 20000, meses: 60 },
  { id: 'llanta_tras', nombre: 'Llanta trasera', km: 15000, meses: 60 },
  { id: 'liquido', nombre: 'Líquido de frenos', km: 20000, meses: 24 },
  { id: 'filtro_aire', nombre: 'Filtro de aire', km: 10000, meses: 12 },
  { id: 'bujia', nombre: 'Bujía', km: 10000, meses: 0 },
  { id: 'bateria', nombre: 'Batería', km: 0, meses: 24 },
];
const SOLO_GASOLINA = ['aceite', 'filtro_aceite', 'filtro_aire', 'bujia'];
export const serviciosDe = (moto) => SERVICIOS.filter((s) => !(moto.electrica && SOLO_GASOLINA.includes(s.id)));

// ---------- Fechas (siempre locales, en formato AAAA-MM-DD) ----------
const dos = (n) => String(n).padStart(2, '0');
export const aTexto = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const hoy = () => aTexto(new Date());
export const aFecha = (t) => { const [a, m, d] = t.split('-').map(Number); return new Date(a, m - 1, d, 12); };
export const diasEntre = (desde, hasta) => Math.round((aFecha(hasta) - aFecha(desde)) / 864e5);
export function sumarMeses(texto, meses) {
  const [a, m, d] = texto.split('-').map(Number);
  const ultimo = new Date(a, m - 1 + meses + 1, 0).getDate();
  return aTexto(new Date(a, m - 1 + meses, Math.min(d, ultimo), 12));
}
export function sumarDias(texto, dias) { const f = aFecha(texto); f.setDate(f.getDate() + dias); return aTexto(f); }

export const nivelPorDias = (d) => (d < 0 ? 'mal' : d <= 30 ? 'ojo' : 'bien');
export function fraseDias(d) {
  if (d === 0) return 'Vence hoy';
  if (d === 1) return 'Vence mañana';
  if (d === -1) return 'Venció ayer';
  return d > 0 ? `Vence en ${d} días` : `Venció hace ${-d} días`;
}

// ---------- Documentos ----------
// Tecnomecánica: la primera se hace a los 2 años de la matrícula y luego cada año.
export function venceTecno(moto) {
  if (moto.docs?.tecno) return { fecha: moto.docs.tecno, primera: false };
  if (moto.matricula) return { fecha: sumarMeses(moto.matricula, 24), primera: true };
  return null;
}
// Impuesto vehicular: las motos de hasta 125 c.c. no lo pagan (Ley 488 de 1998).
export const pagaImpuesto = (moto) => (moto.electrica ? null : Number(moto.cc) > 125);
export const TARIFA_IMPUESTO = 0.015;
export const calcularImpuesto = (avaluo) => Math.round((Number(avaluo) * TARIFA_IMPUESTO) / 1000) * 1000;

// ---------- Avalúo oficial ----------
const palabras = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/(\d)([A-Z])|([A-Z])(\d)/g, '$1$3 $2$4').split(/[^A-Z0-9]+/).filter(Boolean);
// Devuelve los números de fila que más se parecen a lo escrito. El cilindraje desempata.
export function buscarAvaluo(tabla, texto, cc, maximo = 8) {
  const q = [...new Set(palabras(texto))];
  if (!q.length) return [];
  tabla.indice ||= tabla.filas.map((f) => ({ marca: palabras(f[0]), linea: palabras(f[1]) }));
  return tabla.filas.map((f, i) => {
    const { marca, linea } = tabla.indice[i];
    let p = 0, enLinea = 0;
    for (const w of q) {
      const exacta = linea.includes(w);
      if (exacta || (w.length > 1 && linea.some((x) => x.startsWith(w)))) { p += exacta ? 4 : 2; enLinea++; } else if (marca.includes(w)) p += 3;
    }
    if (!p) return null;
    if (cc) { const d = Math.abs(f[2] - cc); p += d <= 5 ? 3 : d <= 20 ? 1 : d > 60 ? -4 : 0; }
    return { i, p: p - (linea.length - enLinea) * 0.1 };
  }).filter((x) => x && x.p > 2).sort((a, b) => b.p - a.p || a.i - b.i).slice(0, maximo).map((x) => x.i);
}
export const TOPE_2027 = 1.063;
export function avaluoDe(tabla, i, modelo, ano) {
  const [, , , valores] = tabla.filas[i];
  const k = Math.max(0, modelo - tabla.desde);
  if (!valores[k]) return null;
  const valor = valores[k] * 1000;
  return { valor, tabla: tabla.ano, viejo: modelo < tabla.desde, hasta: ano === 2027 ? Math.round(valor * TOPE_2027) : 0, pasada: ano > tabla.ano };
}

export function documentos(moto, piloto, dia = hoy()) {
  const lista = [];
  const agregar = (id, nombre, fecha, nota = '') => {
    if (!fecha) return lista.push({ id, nombre, fecha: null, nivel: 'nada', texto: 'Falta la fecha', nota });
    const dias = diasEntre(dia, fecha);
    lista.push({ id, nombre, fecha, dias, nivel: nivelPorDias(dias), texto: fraseDias(dias), nota });
  };
  agregar('soat', 'SOAT', moto.docs?.soat);
  const t = venceTecno(moto);
  // Con más de 2 años de matrícula y sin fecha escrita no se sabe si ya la hizo: se pide el dato, no se da por vencida.
  if (t?.primera && diasEntre(dia, t.fecha) < 0) lista.push({ id: 'tecno', nombre: 'Revisión técnico-mecánica', fecha: null, nivel: 'ojo', texto: 'Escribe cuándo vence', nota: 'Tu moto ya la necesita: tiene más de 2 años de matrícula' });
  else agregar('tecno', 'Revisión técnico-mecánica', t?.fecha, t?.primera ? 'Primera revisión: 2 años después de la matrícula' : '');
  agregar('licencia', 'Licencia de conducción', piloto?.licencia);

  const ano = dia.slice(0, 4);
  const paga = pagaImpuesto(moto);
  if (paga === false) {
    lista.push({ id: 'impuesto', nombre: 'Impuesto vehicular', fecha: null, nivel: 'bien', texto: 'No paga', nota: `Tiene ${moto.cc} c.c. y solo pagan las de más de 125 c.c.` });
  } else if (String(moto.docs?.impuestoPagado) === ano) {
    lista.push({ id: 'impuesto', nombre: 'Impuesto vehicular', fecha: null, nivel: 'bien', texto: `Pagado ${ano}`, nota: '' });
  } else {
    agregar('impuesto', 'Impuesto vehicular', moto.docs?.impuesto, paga === null ? 'Moto eléctrica: confirma con tu Secretaría de Hacienda' : 'La fecha límite la pone cada departamento');
  }
  return lista;
}

// ---------- Mantenimiento ----------
export const ultimoServicio = (moto, tipo) =>
  (moto.servicios || []).filter((s) => s.tipo === tipo)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.km - a.km)[0] || null;

export function mantenimiento(moto, dia = hoy()) {
  return serviciosDe(moto).map((s) => {
    const regla = { km: s.km, meses: s.meses, ...(moto.intervalos?.[s.id] || {}) };
    const ultimo = ultimoServicio(moto, s.id);
    const base = { id: s.id, nombre: s.nombre, regla, ultimo };
    if (!ultimo) return { ...base, nivel: 'nada', uso: 0, texto: 'Sin registro' };
    const faltaKm = regla.km ? ultimo.km + regla.km - moto.km : null;
    const fecha = regla.meses ? sumarMeses(ultimo.fecha, regla.meses) : null;
    const faltaDias = fecha ? diasEntre(dia, fecha) : null;
    const usoKm = regla.km ? (moto.km - ultimo.km) / regla.km : 0;
    const usoDias = fecha ? diasEntre(ultimo.fecha, dia) / Math.max(1, diasEntre(ultimo.fecha, fecha)) : 0;
    const uso = Math.max(0, usoKm, usoDias);
    const nivel = uso >= 1 ? 'mal' : uso >= 0.85 ? 'ojo' : 'bien';
    const porKm = usoKm >= usoDias && faltaKm !== null;
    const n = (x) => Math.abs(x).toLocaleString('es-CO');
    const texto = porKm
      ? (faltaKm > 0 ? `Faltan ${n(faltaKm)} km` : faltaKm === 0 ? 'Toca ya' : `Pasado por ${n(faltaKm)} km`)
      : faltaDias === null ? 'Sin intervalo'
        : faltaDias > 0 ? `Faltan ${n(faltaDias)} días` : faltaDias === 0 ? 'Toca hoy' : `Pasado por ${n(faltaDias)} días`;
    return { ...base, nivel, uso, faltaKm, faltaDias, fecha, texto };
  });
}

// ---------- Casco ----------
// Colombia acepta el Reglamento ONU 22 (serie 05 o superior) y FMVSS 218 (DOT):
// Resolución 1080 de 2019, modificada por la 20233040005155 de 2023, sobre la base de la NTC 4533.
const PAISES = { 1: 'Alemania', 2: 'Francia', 3: 'Italia', 4: 'Países Bajos', 5: 'Suecia', 6: 'Bélgica', 7: 'Hungría', 8: 'República Checa', 9: 'España', 11: 'Reino Unido', 12: 'Austria', 13: 'Luxemburgo', 14: 'Suiza', 16: 'Noruega', 17: 'Finlandia', 18: 'Dinamarca', 19: 'Rumania', 20: 'Polonia', 21: 'Portugal', 24: 'Irlanda', 26: 'Eslovenia', 27: 'Eslovaquia', 37: 'Turquía', 43: 'Japón' };
const MENTON = { J: 'no protege el mentón (abierto)', P: 'protege el mentón', NP: 'la mentonera no protege', 'P/J': 'protege el mentón cerrado y sirve abierto' };

export function leerCodigoECE(codigo) {
  const t = String(codigo || '').toUpperCase().replace(/\s+/g, '');
  const m = t.match(/^E?(\d{1,2})[-/.]?(0\d)(?:R-?)?-?(\d{3,6})(?:[/-]?(P\/J|N\/?P|J|P))?(?:[/-]?(\d+))?$/);
  if (!t) return null;
  if (!m || !/^E/.test(t)) return { valido: false, motivo: 'No tiene la forma de un código ECE, por ejemplo E9 051234/P-56789.' };
  const [, pais, serie, , tipo] = m;
  const partes = [`Aprobado en ${PAISES[+pais] || `el país E${+pais}`}`, `norma ECE 22.${serie}`];
  if (tipo) partes.push(MENTON[tipo === 'N/P' ? 'NP' : tipo]);
  if (+serie < 5) return { valido: false, serie, motivo: `Es de la serie ${serie}. Colombia pide la 05 o una más nueva.` };
  return { valido: true, serie, motivo: `${partes.join(', ')}.` };
}

export const ETIQUETA = [
  ['norma', 'Dice qué norma cumple'],
  ['fabricante', 'Dice el fabricante o importador'],
  ['pais', 'Dice el país de origen'],
  ['talla', 'Dice la talla'],
  ['lote', 'Dice el lote y la fecha de producción'],
];

export function revisarCasco(c, dia = hoy()) {
  const malos = [], ojos = [];
  if (c.golpe) malos.push('Recibió un golpe fuerte: cámbialo, aunque se vea bien.');
  if (c.norma === 'ninguna') malos.push('No indica una norma aceptada en Colombia.');
  if (c.norma === 'ece' && c.codigo) { const r = leerCodigoECE(c.codigo); if (!r.valido) malos.push(r.motivo); }
  if (c.norma === 'ece' && !c.codigo) ojos.push('Escribe el código de la etiqueta cosida en la correa.');
  const faltan = ETIQUETA.filter(([k]) => !c.etiqueta?.[k]);
  if (faltan.length) ojos.push(`En la etiqueta falta: ${faltan.map(([, n]) => n.replace(/^Dice (qué |el |la )?/, '')).join(', ')}.`);
  let cambio = null;
  if (c.fabricacion) {
    cambio = sumarMeses(c.fabricacion, 60);
    const d = diasEntre(dia, cambio);
    if (d < 0) ojos.push('Tiene más de 5 años. Los fabricantes suelen recomendar cambiarlo.');
  } else ojos.push('Falta la fecha de fabricación.');
  const nivel = malos.length ? 'mal' : ojos.length ? 'ojo' : 'bien';
  const titulo = { mal: 'No lo uses así', ojo: 'Le faltan datos o revisión', bien: 'Pasa la revisión de etiqueta' }[nivel];
  return { nivel, titulo, puntos: [...malos, ...ojos], cambio };
}

// ---------- Viaje ----------
export function revisarViaje(viaje, moto, piloto, cascos, dia = hoy()) {
  const fin = viaje.regreso || viaje.salida || dia;
  const puntos = documentos(moto, piloto, dia).filter((d) => d.id !== 'impuesto').map((d) => {
    if (!d.fecha) return { id: d.id, nombre: d.nombre, nivel: 'mal', texto: 'Ingresa la fecha de vencimiento', ir: 'doc' };
    const margen = diasEntre(fin, d.fecha);
    if (margen < 0) return { id: d.id, nombre: d.nombre, nivel: 'mal', texto: d.dias < 0 ? d.texto : 'Se vence antes de que regreses', ir: 'doc' };
    return { id: d.id, nombre: d.nombre, nivel: margen <= 7 ? 'ojo' : 'bien', texto: margen === 0 ? 'Vence el día que regresas' : `Te cubre y sobran ${margen} días`, ir: 'doc' };
  });
  const km = Number(viaje.km) || 0;
  for (const s of mantenimiento(moto, dia)) {
    if (!['aceite', 'pastillas_del', 'pastillas_tras', 'cadena', 'llanta_del', 'llanta_tras'].includes(s.id)) continue;
    const p = { id: s.id, nombre: s.nombre, ir: 'servicio' };
    if (s.nivel === 'nada') puntos.push({ ...p, nivel: 'ojo', texto: 'Sin registro: revísalo antes de salir' });
    else if (s.nivel === 'mal') puntos.push({ ...p, nivel: 'mal', texto: s.texto });
    else if (s.faltaKm != null && s.faltaKm < km) puntos.push({ ...p, nivel: 'ojo', texto: `Se cumple en el camino, a los ${s.faltaKm.toLocaleString('es-CO')} km` });
    else puntos.push({ ...p, nivel: s.nivel, texto: s.texto });
  }
  if (!cascos.length) puntos.push({ id: 'casco', nombre: 'Casco', nivel: 'ojo', texto: 'Registra tu casco para revisarlo', ir: 'casco' });
  else {
    const r = cascos.map((c) => revisarCasco(c, dia)).sort((a, b) => 'bien ojo mal'.indexOf(a.nivel) - 'bien ojo mal'.indexOf(b.nivel))[0];
    puntos.push({ id: 'casco', nombre: 'Casco', nivel: r.nivel, texto: r.titulo, ir: 'casco' });
  }
  const mal = puntos.filter((p) => p.nivel === 'mal').length;
  const ojo = puntos.filter((p) => p.nivel === 'ojo').length;
  return { puntos, mal, ojo, nivel: mal ? 'mal' : ojo ? 'ojo' : 'bien' };
}

// Festivos de Colombia: fijos, los que pasan al lunes y los de Semana Santa.
export function festivos(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const f = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7, g = d + f - 7 * Math.floor((a + 11 * d + 22 * f) / 451) + 114;
  const p2 = (x) => String(x).padStart(2, '0');
  const pascua = `${ano}-${p2(Math.floor(g / 31))}-${p2((g % 31) + 1)}`;
  const lunes = (t) => sumarDias(t, (8 - aFecha(t).getDay()) % 7);
  return new Set([...['01-01', '05-01', '07-20', '08-07', '12-08', '12-25'].map((x) => `${ano}-${x}`),
    ...['01-06', '03-19', '06-29', '07-09', '08-15', '10-12', '11-01', '11-11'].map((x) => lunes(`${ano}-${x}`)),
    ...[-3, -2, 43, 64, 71].map((x) => sumarDias(pascua, x))]);
}
// Un día de mucho tráfico: festivo, o fin de semana pegado a un lunes o viernes festivo.
export function esPuente(dia) {
  const si = (t) => festivos(Number(t.slice(0, 4))).has(t);
  const s = aFecha(dia).getDay();
  return si(dia) || (s === 0 && (si(sumarDias(dia, 1)) || si(sumarDias(dia, -2)))) || (s === 6 && (si(sumarDias(dia, 2)) || si(sumarDias(dia, -1)))) || (s === 5 && si(sumarDias(dia, 3)));
}
// Gasolina para unos kilómetros, con el consumo y el último precio anotados.
export function gasolinaPara(km, tanqueadas) {
  const c = consumo(tanqueadas); if (!c || !km) return null;
  const u = [...tanqueadas].sort((a, b) => a.km - b.km).filter((t) => t.valor > 0 && t.galones > 0).at(-1);
  return { galones: km / c, valor: u ? (km / c) * (u.valor / u.galones) : null };
}

// ---------- Datos de ejemplo ----------
// Antes se podía escribir encima del ejemplo. Si alguien lo hizo, esto separa lo suyo de lo inventado.
export function rescatarDelEjemplo(estado) {
  if (!estado.ejemplo) return estado;
  const ej = estado.motos.find((m) => m.id === 'ej');
  const intacta = ej && ej.placa === 'ABC12D' && ej.marca === 'Yamaha' && ej.linea === 'FZ 25';
  const KM = { a: 15700, b: 11200, c: 18200, d: 11200, t1: 17820, t2: 18120, t3: 18410 };
  const propio = (x) => KM[x.id] !== x.km;
  const algoPropio = !ej || !intacta || estado.motos.length > 1 || ej.servicios.some(propio) || ej.tanqueadas.some(propio);
  if (!algoPropio) return estado;
  const r = { ...estado, ejemplo: false };
  r.motos = estado.motos.filter((m) => m !== ej || !intacta || ej.servicios.some(propio) || ej.tanqueadas.some(propio)).map((m) => {
    if (m !== ej) return m;
    const creado = m.tanqueadas.find((t) => t.id === 't3')?.fecha;
    const docs = Object.fromEntries(Object.entries(m.docs).filter(([, v]) => !/^EJEMPLO-|^Aseguradora$/.test(v)));
    if (creado) {
      const dia = sumarDias(creado, 2);
      if (docs.soat === sumarDias(dia, 12)) delete docs.soat;
      if (docs.tecno === sumarDias(dia, 205)) delete docs.tecno;
      if (r.piloto?.licencia === sumarDias(dia, 1400)) r.piloto = {};
    }
    return { ...m, docs, servicios: m.servicios.filter(propio), tanqueadas: m.tanqueadas.filter(propio) };
  });
  r.cascos = estado.cascos.filter((c) => !(c.id === 'k' && c.marca === 'Casco' && c.codigo === 'E9 051234/P-56789'));
  if (r.viaje?.destino === 'Villa de Leyva' && r.viaje.km === 360) r.viaje = null;
  if (!r.motos.some((m) => m.id === r.actual)) r.actual = r.motos[0]?.id ?? null;
  return r;
}

// ---------- Avisos ----------
export const DIAS_AVISO = [30, 15, 7, 3, 1, 0];
// Lista con fechas que el service worker revisa aunque la app esté cerrada.
export function fechasParaAvisar(estado, dia = hoy()) {
  const lista = [];
  estado.motos.forEach((m) => {
    const nombre = m.placa || m.marca;
    documentos(m, estado.piloto, dia).forEach((d) => {
      if (!d.fecha || (d.id === 'licencia' && m !== estado.motos[0])) return;
      lista.push({ id: d.id === 'licencia' ? 'licencia' : `${m.id}-${d.id}`, titulo: d.id === 'licencia' ? d.nombre : `${d.nombre} de ${nombre}`, fecha: d.fecha });
    });
    mantenimiento(m, dia).forEach((s) => {
      if (s.id === 'cadena') return;
      // Si ya se pasó por kilómetros, avisa hoy aunque la fecha no haya llegado.
      const fecha = s.faltaKm != null && s.faltaKm <= 0 ? dia : s.fecha;
      if (fecha) lista.push({ id: `${m.id}-${s.id}`, titulo: `${s.nombre} de ${nombre}`, fecha });
    });
  });
  return lista;
}

export function consumo(tanqueadas) {
  const t = [...(tanqueadas || [])].sort((a, b) => a.km - b.km);
  if (t.length < 2) return null;
  const km = t.at(-1).km - t[0].km;
  const galones = t.slice(1).reduce((s, x) => s + x.galones, 0);
  return km > 0 && galones > 0 ? km / galones : null;
}
