import * as L from './logica.js';
import { dibujo } from './moto.js';
import * as R from './respaldo.js';
import { crearRutas, duracion } from './rutas.js';

const VERSION = '1.6.0';
const CLAVE = 'mi-moto-al-dia';
const $ = (s, r = document) => r.querySelector(s);
const e = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (x) => Number(x || 0).toLocaleString('es-CO');
const pesos = (x) => `$${n(Math.round(x))}`;
const fecha = (t) => (t ? L.aFecha(t).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const ENLACES = {
  simit: 'https://www.fcm.org.co/simit/',
  runt: 'https://portalpublico.runt.gov.co/#/consulta-vehiculo/consulta/consulta-ciudadana',
  runtInicio: 'https://www.runt.gov.co/',
  sibga: 'https://web.mintransporte.gov.co/sibga/',
  sic: 'https://sicerco.sic.gov.co/sicerco/index.xhtml?faces-redirect=true',
};
const EQUIPAJE = ['Cédula, licencia y tarjeta de propiedad', 'Impermeable', 'Guantes y chaqueta', 'Herramienta básica', 'Kit de despinche', 'Presión de llantas', 'Luces, direccionales y pito', 'Cargador o batería externa', 'Botiquín y agua', 'Alguien sabe mi ruta'];

// ---------- Datos ----------
const vacio = () => ({ v: 1, motos: [], actual: null, piloto: {}, cascos: [], viaje: null, ajustes: {} });
let estado = vacio();
let sinGuardar = false;
function normalizar(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.motos)) throw new Error('formato');
  const r = { ...vacio(), ...d };
  r.motos = r.motos.map((m) => ({ servicios: [], tanqueadas: [], docs: {}, intervalos: {}, ...m, km: Number(m.km) || 0 }));
  if (!Array.isArray(r.cascos)) r.cascos = [];
  if (!r.motos.some((m) => m.id === r.actual)) r.actual = r.motos[0]?.id ?? null;
  return r;
}
const cargar = (texto) => L.rescatarDelEjemplo(normalizar(JSON.parse(texto)));
let crudo = null; // Lo último que esta ventana leyó o guardó.
try {
  crudo = localStorage.getItem(CLAVE);
  if (crudo) estado = cargar(crudo);
} catch {
  sinGuardar = crudo === null;
  if (crudo) { try { localStorage.setItem(`${CLAVE}-roto`, crudo); } catch { /* sin espacio */ } estado = vacio(); }
}
// Otra ventana de la app pudo guardar algo: se toma lo suyo antes de mostrar o cambiar nada.
function alDia() {
  let t; try { t = localStorage.getItem(CLAVE); } catch { return false; }
  if (!t || t === crudo) return false;
  try { estado = cargar(t); crudo = t; return true; } catch { return false; }
}
async function recuperarSiFalta() {
  if (estado.motos.length) { if (!estado.ejemplo) R.guardarCopia(JSON.stringify(estado), 'Al abrir la app').catch(() => {}); return; }
  if (crudo && !estadoRoto()) return;
  try {
    const t = await R.leerUltima(); const d = t && cargar(t);
    if (d?.motos.length && !estado.motos.length) { estado = d; guardar(); decir('Recuperé tus datos de la copia automática.'); }
  } catch { /* no hay copia */ }
}
const estadoRoto = () => { try { return localStorage.getItem(`${CLAVE}-roto`) === crudo; } catch { return true; } };
const respaldar = (motivo) => (estado.ejemplo || !estado.motos.length ? Promise.resolve() : R.guardarCopia(JSON.stringify(estado), motivo).catch(() => {}));

function guardar() {
  const t = JSON.stringify(estado);
  try { localStorage.setItem(CLAVE, t); crudo = t; sinGuardar = false; } catch { sinGuardar = true; }
  if (!estado.ejemplo) R.guardarUltima(t).catch(() => {});
  pintar();
  sincronizarAvisos();
}
const moto = () => estado.motos.find((m) => m.id === estado.actual);

// ---------- Íconos ----------
const TRAZOS = {
  bien: '<circle cx="12" cy="12" r="10"/><path d="m7.5 12.5 3 3 6-7"/>',
  ojo: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 17.6v.4"/>',
  mal: '<circle cx="12" cy="12" r="10"/><path d="m8 8 8 8M16 8l-8 8"/>',
  nada: '<circle cx="12" cy="12" r="10" stroke-dasharray="3 3"/><path d="M12 8v8M8 12h8"/>',
  inicio: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5 9 11h6l3.5 5.5M15 11l-1.5-4H17M7 9h4"/>',
  taller: '<path d="M14 7a4 4 0 0 1 5-4l-2.5 3L18 8l3-2.5a4 4 0 0 1-5.500 5L8 18.500 5.500 16z"/>',
  papeles: '<path d="M6 2h8l4 4v16H6zM9 11h6M9 15h6"/>',
  viaje: '<path d="M9 22 11 2M15 22 13 2M12 6v2M12 12v2M12 18v2M3 22 8 2M21 22 16 2"/>',
  mas: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  casco: '<path d="M3 15a9 9 0 0 1 18-2v3h-9l-2 4H6a3 3 0 0 1-3-3zM12 16l1-5h8"/>',
  multa: '<path d="M5 2h14v20l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6"/>',
  gas: '<path d="M4 21V4h10v17M2 21h14M7 8h4M14 11h3v6a2 2 0 0 0 4 0V9l-3-3"/>',
  impuesto: '<circle cx="12" cy="12" r="10"/><path d="M15 8.500c-4-2-6 0-5 2s5 1 5 3.500-3 3-6 1.500M12 5v14"/>',
  campana: '<path d="M5 17V11a7 7 0 0 1 14 0v6l2 1H3zM10 21h4"/>',
  copia: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  version: '<path d="M20 12a8 8 0 1 1-2.500-5.800M20 3v5h-5"/>',
  moto: '<path d="M3 21V9l9-6 9 6v12M8 21v-8h8v8"/>',
};
const ic = (k, cl = '') => `<svg class="ic ${cl}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[k]}</svg>`;
const fila = (nivel, titulo, texto, derecha, datos, extra = '') =>
  `<li><button class="item" ${datos}>${ic(nivel, nivel)}<span><strong>${e(titulo)}</strong><em class="${nivel}">${e(texto)}</em></span><span>${derecha}</span>${extra}</button></li>`;
const cabeza = (t, p = '') => `<header class="t"><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</header>`;
const enlace = (icono, titulo, texto, ruta) => `<li><a class="item" href="#${ruta}">${ic(icono)}<span><strong>${titulo}</strong><small>${texto}</small></span><span>Abrir</span></a></li>`;

// Las usan Inicio y Papeles.
const filasPapeles = (m) => L.documentos(m, estado.piloto).map((d) => {
  const num = (d.id === 'licencia' ? estado.piloto : m.docs)[`${d.id}Numero`];
  if (d.id === 'impuesto' && d.nivel !== 'bien' && m.avaluo) d.nota = `Cálculo: unos ${pesos(L.calcularImpuesto(m.avaluo))}. ${d.nota}`;
  const abajo = [d.id === 'impuesto' ? '' : num ? `N.º ${num}` : 'Falta el número', d.nota].filter(Boolean).join('. ');
  const derecha = d.fecha ? fecha(d.fecha) : d.nivel !== 'bien' ? 'Ingresar' : '';
  return fila(d.nivel, d.nombre, d.texto, derecha, `data-a="doc" data-id="${d.id}"`, abajo ? `<small class="abajo">${e(abajo)}</small>` : '');
}).join('');
const ficha = (m) => `<button class="ficha" data-a="moto" data-id="1" aria-label="Editar datos de la moto">${[['Modelo', m.modelo], ['Matrícula', fecha(m.matricula)], ['Cilindraje', m.electrica ? 'Eléctrica' : m.cc ? `${n(m.cc)} c.c.` : '']].map(([k, v]) => `<span><small>${k}</small><b class="${v ? '' : 'falta'}">${e(v || 'Agregar')}</b></span>`).join('')}</button>`;

// ---------- Pantallas ----------
const VISTAS = {
  bienvenida: () => `<section class="portada"><h1>Tu moto al día, sin sorpresas</h1>${dibujo('')}</section>
    <div class="c"><h2>Empieza por tu moto</h2><p>Con el kilometraje y las fechas, la app te dice qué toca y qué se vence. Todo queda guardado en este celular.</p>
    ${tarjetaInstalar()}<div class="bs"><button class="b" data-a="moto">Agregar mi moto</button><button class="b s" data-a="ejemplo">Ver con datos de ejemplo</button><a class="b s" href="#copia">Recuperar una copia</a></div></div>`,

  inicio(m) {
    const mant = L.mantenimiento(m).filter((x) => x.nivel !== 'nada').sort((a, b) => b.uso - a.uso).map((x) => ({ ...x, a: `data-a="servicio" data-id="${x.id}"` }));
    const urgentes = mant.filter((x) => x.nivel !== 'bien');
    const resto = mant.filter((x) => x.nivel === 'bien').slice(0, 3);
    const f = (x) => fila(x.nivel, x.nombre, x.texto, x.fecha ? fecha(x.fecha) : '', x.a);
    return `<section class="portada"><div class="fila"><h1>${e(m.marca)} ${e(m.linea)}</h1>${estado.motos.length > 1 ? `<select id="cambiar" aria-label="Cambiar de moto">${estado.motos.map((x) => `<option value="${e(x.id)}" ${x === m ? 'selected' : ''}>${e(x.placa || x.marca)}</option>`).join('')}</select>` : ''}</div>${dibujo(e(m.placa))}</section>
      <button class="km" data-a="km"><span><b>${n(m.km)} km</b><br>${m.kmFecha ? `Al ${fecha(m.kmFecha)}` : ''}</span><i>Actualizar</i></button>
      <div class="c">${sinGuardar ? '<p class="caja mal">Este navegador no deja guardar los datos aquí. Lo que escribas se pierde al cerrar.</p>' : ''}${estado.ejemplo ? '<div class="caja"><p>Estás viendo datos de ejemplo.</p><button class="b" data-a="borrar-ejemplo">Empezar con mi moto</button></div>' : ''}
      ${ficha(m)}
      <h2>Papeles</h2><ul class="lista">${filasPapeles(m)}</ul>
      <div class="bs"><a class="b a" href="#reten">Mostrar en un retén</a></div>
      ${tarjetaInstalar()}${urgentes.length ? `<h2>Mantenimiento por hacer</h2><ul class="lista">${urgentes.map(f).join('')}</ul>` : ''}
      ${!mant.length ? '<h2>Mantenimiento</h2><p class="sub">Anota el último cambio de aceite y la app te dice cuándo toca el próximo.</p>' : ''}${resto.length ? `<h2>Próximos mantenimientos</h2><ul class="lista">${resto.map(f).join('')}</ul>` : ''}
      <div class="bs"><button class="b" data-a="servicio">Anotar mantenimiento</button><button class="b s" data-a="tanqueo">Anotar tanqueo</button></div>${tarjetaAvisos()}</div>`;
  },

  taller(m) {
    const hist = [...m.servicios].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.km - a.km);
    return `${cabeza('Mantenimiento', 'Los intervalos son una guía. Toca uno para poner los de tu manual.')}<div class="c"><ul class="lista">${L.mantenimiento(m).map((s) => fila(s.nivel, s.nombre, s.texto, s.ultimo ? `${n(s.ultimo.km)} km` : 'Anotar', `data-a="servicio" data-id="${s.id}"`, s.ultimo ? `<span class="barra ${s.nivel}"><i style="width:${Math.min(100, s.uso * 100)}%"></i></span>` : '')).join('')}</ul>
      <h2>Historial</h2>${hist.length ? `<ul class="lista">${hist.map((h) => `<li><button class="item" data-a="ver-servicio" data-id="${e(h.id)}">${ic('taller')}<span><strong>${e(L.SERVICIOS.find((s) => s.id === h.tipo)?.nombre || h.tipo)}</strong><small>${fecha(h.fecha)}, ${n(h.km)} km${h.taller ? `, ${e(h.taller)}` : ''}</small></span><span>${h.costo ? pesos(h.costo) : ''}</span></button></li>`).join('')}</ul>` : '<p class="sub">Aún no has anotado mantenimientos.</p>'}</div>`;
  },

  papeles(m) {
    return `${cabeza('Papeles', 'Escribe el número y cuándo vence cada uno.')}<div class="c"><div class="bs"><a class="b a" href="#reten">Mostrar en un retén</a></div><ul class="lista">${filasPapeles(m)}</ul>
      ${tarjetaAvisos()}
      <div class="caja"><h3>¿No sabes las fechas?</h3><p>Consulta tu moto en el RUNT. Pide la placa y el documento del propietario.</p>${m.placa ? '<button class="b s" data-a="copiar-placa">Copiar placa</button>' : ''}<a class="b s" href="${ENLACES.runt}" data-salir="runt" target="_blank" rel="noopener">Consultar mi moto en RUNT</a></div>
      <div class="caja"><h3>Impuesto vehicular</h3><p>${L.pagaImpuesto(m) === false ? `Tu moto tiene ${n(m.cc)} c.c. Las de hasta 125 c.c. no pagan este impuesto. Algunas ciudades cobran aparte la semaforización.` : L.pagaImpuesto(m) ? `Tu moto tiene ${n(m.cc)} c.c., así que sí paga cada año.` : 'Para motos eléctricas la regla es distinta. Confírmala con tu Secretaría de Hacienda.'}</p>${L.pagaImpuesto(m) ? '<button class="b s" data-a="impuesto">Calcular cuánto pago</button>' : ''}</div></div>`;
  },

  reten(m) {
    const docs = L.documentos(m, estado.piloto).filter((d) => d.id !== 'impuesto');
    const dato = (d, k) => (d.id === 'licencia' ? estado.piloto : m.docs)[`${d.id}${k}`];
    const nombres = { soat: 'Póliza', tecno: 'Certificado', licencia: 'Número' };
    return `${cabeza('Mis papeles')}<div class="c"><div class="caja"><div class="fila"><span class="placa">${e(m.placa || 'Sin placa')}</span><span>${e(m.marca)} ${e(m.linea)} ${e(m.modelo)}</span></div>${m.matricula ? `<small>Matriculada el ${fecha(m.matricula)}</small>` : ''}</div>
      ${docs.map((d) => `<div class="caja"><div class="fila"><h3>${d.nombre}</h3>${ic(d.nivel, d.nivel)}</div>${dato(d, 'Numero') ? `<div><small>${nombres[d.id]}</small><div class="num largo">${e(dato(d, 'Numero'))}</div></div>` : ''}${dato(d, 'Otro') ? `<p>${d.id === 'licencia' ? 'Categoría ' : ''}${e(dato(d, 'Otro'))}</p>` : ''}<p class="${d.nivel}"><b>${d.fecha ? `${d.texto}, ${fecha(d.fecha)}` : 'Falta la fecha de vencimiento'}</b></p><div class="bs">${dato(d, 'Numero') ? `<button class="b s" data-a="copiar-numero" data-id="${d.id}">Copiar número</button>` : ''}<button class="b s" data-a="doc" data-id="${d.id}">${dato(d, 'Numero') ? 'Editar' : 'Ingresar número'}</button></div></div>`).join('')}
      <div class="caja"><h3>Esto es una ayuda, no el documento</h3><p>Para que valga en el celular, el agente debe verlo en el RUNT en línea. Para el SOAT también sirve el PDF original de la aseguradora. Una foto o un número anotado no bastan.</p>${m.placa ? '<button class="b s" data-a="copiar-placa">Copiar placa</button>' : ''}<a class="b" href="${ENLACES.runt}" data-salir="runt" target="_blank" rel="noopener">Consultar mi moto en RUNT</a><a class="b s" href="${ENLACES.runtInicio}" data-salir="runtInicio" target="_blank" rel="noopener">Licencia: página principal del RUNT</a><small>En carretera puede no haber señal: lleva los documentos físicos.</small></div></div>`;
  },

  viaje(m) {
    const v = estado.viaje;
    if (!v) return `${cabeza('¿Vas a viajar?', 'Dime a dónde y cuándo. Reviso si los papeles te cubren hasta el regreso y si la moto aguanta los kilómetros.')}<div class="c">${formViaje({})}</div>`;
    const r = L.revisarViaje(v, m, estado.piloto, estado.cascos);
    const t = { bien: ['Listo para salir', 'Papeles, moto y casco están al día.'], ojo: ['Puedes salir, pero revisa', `Hay ${r.ojo} ${r.ojo === 1 ? 'punto' : 'puntos'} por mirar.`], mal: ['Todavía no salgas', `Hay ${r.mal} ${r.mal === 1 ? 'cosa' : 'cosas'} por resolver.`] }[r.nivel];
    return `${cabeza(e(v.destino), `${fecha(v.salida)} a ${fecha(v.regreso)}${v.km ? `, ${n(v.km)} km ida y vuelta` : ''}`)}<div class="c"><div class="dictamen ${r.nivel}"><h2>${t[0]}</h2><p>${t[1]}</p></div>
      ${tarjetaRuta(v, m)}
      <h2>Papeles, moto y casco</h2><ul class="lista">${[...r.puntos].sort((a, b) => 'mal ojo bien'.indexOf(a.nivel) - 'mal ojo bien'.indexOf(b.nivel)).map((p) => fila(p.nivel, p.nombre, p.texto, p.nivel === 'bien' ? '' : 'Resolver', `data-a="${p.ir}" data-id="${p.id}"`)).join('')}</ul>
      <h2>Antes de prender</h2>${EQUIPAJE.map((x, i) => `<label class="ck"><input type="checkbox" id="eq${i}" data-equipo="${i}" ${v.listo?.[i] ? 'checked' : ''}><span>${x}</span></label>`).join('')}
      <div class="caja"><h3>En carretera</h3><p>Emergencias: <a href="tel:123"><b>123</b></a><br>Ayuda y estado de las vías: <a href="tel:%23767"><b>#767</b></a></p></div>
      <div class="bs"><button class="b s" data-a="editar-viaje">Cambiar viaje</button><button class="b p" data-a="fin-viaje">Terminar viaje</button></div></div>`;
  },

  mas: () => `${cabeza('Más')}<div class="c"><ul class="lista">
    ${instalada() ? '' : enlace('copia', 'Instalar en el celular', 'Úsala como cualquier app', 'instalar')}${enlace('casco', 'Casco', 'Revisa la etiqueta y la norma', 'casco')}${enlace('multa', 'Comparendos', 'Consulta en SIMIT', 'comparendos')}${enlace('gas', 'Gasolina y gastos', 'Consumo y cuánto llevas', 'gastos')}${enlace('moto', 'Mis motos', 'Agrega o cambia datos', 'motos')}${enlace('campana', 'Avisos', 'Vencimientos en tu celular', 'avisos')}${enlace('copia', 'Copia de seguridad', 'Guarda o recupera tus datos', 'copia')}${enlace('version', 'Versiones', `Tienes la ${VERSION}`, 'versiones')}</ul></div>`,

  casco: () => `${cabeza('Casco', 'Revisa lo que dice la etiqueta contra lo que pide Colombia.')}<div class="c">${estado.cascos.map((c) => { const r = L.revisarCasco(c); return `<div class="caja"><div class="fila"><h3>${e(c.marca)} ${e(c.referencia)}</h3>${ic(r.nivel, r.nivel)}</div><p class="${r.nivel}"><b>${r.titulo}</b></p>${r.puntos.length ? `<ul class="v">${r.puntos.map((p) => `<li>${e(p)}</li>`).join('')}</ul>` : ''}${c.norma === 'ece' && L.leerCodigoECE(c.codigo)?.valido ? `<small>${e(L.leerCodigoECE(c.codigo).motivo)}</small>` : ''}${r.cambio ? `<small>Cambio sugerido: ${fecha(r.cambio)}</small>` : ''}<button class="b s" data-a="casco" data-id="${e(c.id)}">Editar</button></div>`; }).join('')}
    <div class="bs"><button class="b" data-a="casco">Agregar casco</button></div>
    <div class="caja"><h3>Confirma que el certificado existe</h3><p>Una etiqueta se puede falsificar y esta revisión no lo detecta. La Superintendencia de Industria y Comercio tiene el registro de certificados: búscalo por la marca o el número que te dé el vendedor.</p><a class="b s" href="${ENLACES.sic}" data-salir="sic" target="_blank" rel="noopener">Abrir registro de la SIC</a></div>
    <h2>Qué acepta Colombia</h2><ul class="v"><li>ECE 22.05 o 22.06: etiqueta cosida en la correa, con una E y un número.</li><li>DOT FMVSS 218: marcado atrás, en la calcomanía o la pintura.</li><li>NTC 4533, la norma técnica colombiana.</li></ul></div>`,

  comparendos: (m) => `${cabeza('Comparendos', 'SIMIT muestra multas de todo el país con tu cédula o la placa.')}<div class="c"><div class="caja"><p>Copia la placa, abre SIMIT y pégala en la búsqueda.</p><div class="fila"><span class="placa">${e(m.placa || 'Sin placa')}</span>${m.placa ? '<button class="b s" data-a="copiar-placa">Copiar</button>' : '<button class="b s" data-a="moto" data-id="1">Agregar placa</button>'}</div><a class="b a" href="${ENLACES.simit}" data-salir="simit" target="_blank" rel="noopener" data-a="simit">Consultar en SIMIT</a><small>${m.simit ? `Última consulta desde la app: ${fecha(m.simit)}` : 'Aún no has consultado desde la app.'}</small></div>
    <div class="caja"><h3>Cuidado con las estafas</h3><p>No pagues desde enlaces que lleguen por mensaje de texto, correo o WhatsApp. Entra siempre por aquí o escribe la dirección tú mismo.</p></div>
    <div class="caja"><h3>¿Por qué no sale aquí mismo?</h3><p>La consulta se hace en la página oficial. La app no ve ni guarda el resultado.</p></div></div>`,

  gastos(m) {
    const ano = L.hoy().slice(0, 4);
    const suma = (l, k) => l.filter((x) => x.fecha.startsWith(ano)).reduce((s, x) => s + (Number(x[k]) || 0), 0);
    const c = L.consumo(m.tanqueadas);
    return `${cabeza('Gasolina y gastos')}<div class="c"><div class="caja dosn"><div><div class="num">${pesos(suma(m.tanqueadas, 'valor'))}</div><small>Gasolina en ${ano}</small></div><div><div class="num">${pesos(suma(m.servicios, 'costo'))}</div><small>Taller en ${ano}</small></div><div><div class="num">${c ? c.toFixed(1).replace('.', ',') : 'Sin dato'}</div><small>km por galón</small></div></div>
      <div class="bs"><button class="b" data-a="tanqueo">Anotar tanqueo</button></div><p class="sub" style="margin-top:12px">Para que el consumo sea real, llena el tanque cada vez que anotes.</p>
      <h2>Tanqueos</h2>${m.tanqueadas.length ? `<ul class="lista">${[...m.tanqueadas].sort((a, b) => b.km - a.km).map((t) => `<li><button class="item" data-a="tanqueo" data-id="${e(t.id)}">${ic('gas')}<span><strong>${e(String(t.galones).replace('.', ','))} galones</strong><small>${fecha(t.fecha)}, ${n(t.km)} km</small></span><span>${pesos(t.valor)}</span></button></li>`).join('')}</ul>` : '<p class="sub">Aún no hay tanqueos.</p>'}</div>`;
  },

  motos: () => `${cabeza('Mis motos')}<div class="c"><ul class="lista">${estado.motos.map((m) => `<li><button class="item" data-a="moto" data-id="${e(m.id)}">${ic('inicio')}<span><strong>${e(m.marca)} ${e(m.linea)}</strong><small>${e(m.placa || 'Sin placa')}, ${m.electrica ? 'eléctrica' : `${n(m.cc)} c.c.`}</small></span><span>Editar</span></button></li>`).join('')}</ul><div class="bs"><button class="b" data-a="moto">Agregar otra moto</button></div></div>`,

  avisos: () => `${cabeza('Avisos', 'Te aviso 30, 15, 7, 3 y 1 día antes, y el mismo día.')}<div class="c">${tarjetaAvisos(true)}
    <h2>Ponlos también en tu calendario</h2><p>Es la forma más segura: tu calendario avisa aunque no abras esta app. Se crea 15 días antes del vencimiento.</p><ul class="lista">${L.documentos(moto(), estado.piloto).filter((d) => d.fecha && d.dias >= 0).map((d) => `<li><a class="item" target="_blank" rel="noopener" href="${e(calendario(d))}">${ic('campana')}<span><strong>${d.nombre}</strong><small>Vence el ${fecha(d.fecha)}</small></span><span>Agregar</span></a></li>`).join('') || '<li class="sub">Primero ingresa las fechas en Papeles.</li>'}</ul></div>`,

  instalar: () => `${cabeza('Instalar', 'Queda con su ícono y funciona sin internet.')}<div class="c">${instalada() || recienInstalada ? '<div class="caja"><p class="bien"><b>Ya está instalada</b></p><p>Ábrela desde su ícono. Si no lo ves, busca «Mi moto» entre tus aplicaciones.</p></div>' : pasosInstalar()}${moto() ? '' : '<div class="bs"><a class="b s" href="#inicio">Volver</a></div>'}</div>`,

  copia: () => `${cabeza('Copia de seguridad', 'Tus datos viven solo en este celular. Si lo cambias o borras el navegador, se pierden sin una copia.')}<div class="c"><div class="bs">${moto() ? '<button class="b" data-a="exportar">Guardar copia</button>' : '<a class="b" href="#inicio">Volver</a>'}<button class="b s" data-a="importar">Recuperar copia</button></div>
    <h2>Copias automáticas</h2><div id="copias"></div>
    ${moto() && !estado.ejemplo ? '<div class="caja"><h3>Pasar los datos a otro navegador</h3><p>Copia este enlace y pégalo en el navegador donde instalaste la app. Lleva tus datos, así que no lo compartas.</p><button class="b s" data-a="copiar-datos">Copiar enlace con mis datos</button></div>' : ''}</div>`,

  versiones: () => `${cabeza('Versiones', `Tienes instalada la ${VERSION}.`)}<div class="c"><div class="bs"><button class="b" data-a="buscar-version">Buscar actualización</button></div><div id="historial"><p class="sub" style="margin-top:16px">Cargando historial…</p></div></div>`,
};

// ---------- Instalar ----------
let recienInstalada = false;
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const enlaceApp = () => new URL('./', location.href).href;
function navegador() {
  const u = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(u)) return 'ios';
  if (/; wv\)|FBAN|FBAV|Instagram/.test(u)) return 'interno'; // Navegador dentro de otra app: no puede instalar.
  if (/SamsungBrowser/.test(u)) return 'samsung';
  if (/Firefox/.test(u)) return 'firefox';
  return /Android/.test(u) ? 'chrome' : 'otro';
}
function abrirEnChrome() {
  const u = new URL(enlaceApp());
  return `<div class="bs"><a class="b" href="intent://${e(u.host + u.pathname)}#Intent;scheme=https;package=com.android.chrome;end">Abrir en Chrome</a><button class="b s" data-a="copiar-enlace">Copiar enlace</button></div>`;
}
function pasosInstalar() {
  if (window.instalable) return '<div class="caja"><p>Tu celular está listo para instalarla.</p><button class="b" data-a="instalar">Instalar ahora</button></div>';
  const donde = navegador();
  const pasos = {
    interno: ['Toca «Abrir en Chrome», aquí abajo.', 'Si no pasa nada, copia el enlace y pégalo en Chrome.', 'En Chrome, toca «Instalar app».'],
    chrome: ['Toca los tres puntos ⋮, arriba a la derecha.', 'Toca «Instalar app» o «Agregar a pantalla principal».', 'Confirma con «Instalar».'],
    samsung: ['Toca el menú ☰, abajo a la derecha.', 'Toca «Agregar página a».', 'Elige «Pantalla de inicio».'],
    firefox: ['Toca los tres puntos ⋮.', 'Toca «Instalar» o «Agregar a pantalla de inicio».'],
    ios: ['Abre esta página en Safari.', 'Toca el botón de compartir.', 'Toca «Agregar a inicio».'],
    otro: ['Abre este enlace en Chrome, en tu celular.', 'Toca los tres puntos ⋮ y luego «Instalar app».'],
  }[donde];
  const ayuda = donde === 'chrome' || donde === 'samsung' || donde === 'firefox' ? `<div class="caja"><h3>¿No te sale la opción?</h3><p>Puede que estés viendo la página dentro de otra app o en modo incógnito. Ábrela directamente en Chrome.</p>${abrirEnChrome()}</div>` : '';
  return `<h2>${donde === 'interno' ? 'Ábrela primero en Chrome' : 'Sigue estos pasos'}</h2>${donde === 'interno' ? '<p>La estás viendo dentro de otra app y desde aquí no se puede instalar.</p>' : ''}<ol class="v">${pasos.map((p) => `<li>${p}</li>`).join('')}</ol>${donde === 'interno' ? abrirEnChrome() : donde === 'otro' ? '<div class="bs"><button class="b s" data-a="copiar-enlace">Copiar enlace</button></div>' : ''}${ayuda}<p class="sub" style="margin-top:16px">Instálala antes de escribir tus datos. Si los escribes en otro navegador, no pasan solos.</p>`;
}
function tarjetaInstalar() {
  let luego = false; try { luego = !!localStorage.getItem('instalar-luego'); } catch { /* sin memoria */ }
  if (instalada() || recienInstalada || luego) return '';
  return '<div class="caja"><h3>Instálala en tu celular</h3><p>Queda con su ícono y abre sin internet.</p><button class="b a" data-a="instalar">Instalar</button><button class="b s" data-a="instalar-luego">Ahora no</button></div>';
}

function tarjetaAvisos(completa) {
  const permiso = 'Notification' in window ? Notification.permission : 'no';
  if (permiso === 'granted' && estado.ajustes.avisos) return completa ? '<div class="caja"><p class="bien"><b>Los avisos están activos</b></p><p>El celular decide cuándo revisar en segundo plano y puede dejar de hacerlo si pasas mucho sin abrir la app. Ábrela cada semana.</p><div class="bs"><button class="b s" data-a="probar-aviso">Probar aviso</button><button class="b s" data-a="apagar-avisos">Apagar</button></div></div>' : '';
  if (permiso === 'denied') return completa ? '<div class="caja"><p class="mal"><b>El celular tiene bloqueados los avisos</b></p><p>Actívalos en los ajustes del sitio, en la sección de notificaciones.</p></div>' : '';
  if (permiso === 'no' || !('serviceWorker' in navigator)) return completa ? '<div class="caja"><p>Este navegador no permite avisos. En Android usa Chrome e instala la app.</p></div>' : '';
  return '<div class="caja"><h3>Que no se te pase el SOAT</h3><p>Recibe un aviso antes de cada vencimiento.</p><button class="b" data-a="activar-avisos">Activar avisos</button></div>';
}
function calendario(d) {
  const limite = L.sumarDias(d.fecha, -15);
  const dia = limite > L.hoy() ? limite : L.hoy();
  const c = (t) => t.replaceAll('-', '');
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `Renovar ${d.nombre} de la moto`, dates: `${c(dia)}/${c(L.sumarDias(dia, 1))}`, details: `Vence el ${fecha(d.fecha)}.` })}`;
}

// ---------- Formularios ----------
const campo = (id, texto, tipo = 'text', valor = '', extra = '', ayuda = '') => `<label for="${id}">${texto}<input id="${id}" name="${id}" type="${tipo}" value="${e(valor)}" ${extra}>${ayuda ? `<small>${ayuda}</small>` : ''}</label>`;
const casilla = (id, texto, si) => `<label class="ck" for="${id}"><input id="${id}" name="${id}" type="checkbox" ${si ? 'checked' : ''}><span>${texto}</span></label>`;
const ENTERO = 'inputmode="numeric" min="0" step="1"';
const lugar = (id, texto, valor, extra = '') => `<div>${campo(id, texto, 'text', valor, `data-lugar maxlength="60" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Escribe la ciudad o el pueblo" ${extra}`)}<ul class="lista lugares" id="${id}-lista" aria-label="Lugares encontrados"></ul></div>`;
const formViaje = (v) => `<form data-f="viaje" style="margin-top:20px">${lugar('origen', '¿De dónde sales?', v.origen ?? estado.ajustes.origen)}${lugar('destino', '¿A dónde vas?', v.destino, 'required')}<details ${v.paradas?.length ? 'open' : ''}><summary>Agregar paradas en el camino</summary>${[0, 1, 2].map((i) => lugar(`parada${i}`, `Parada ${i + 1}`, v.paradas?.[i])).join('')}</details><div class="par">${campo('salida', 'Sales', 'date', v.salida || L.hoy(), 'required')}${campo('regreso', 'Regresas', 'date', v.regreso, 'required')}</div>${campo('km', 'Kilómetros, ida y vuelta', 'number', v.kmAuto ? '' : v.km, ENTERO, 'Déjalo vacío y la app los calcula.')}<button class="b">Revisar viaje</button></form>`;

// ---------- Ruta del viaje ----------
let rutas = null;
async function cargarRutas() {
  try { const r = await fetch('rutas.json'); if (!r.ok) return; rutas = crearRutas(await r.json()); } catch { return; }
  const v = estado.viaje;
  if (v?.kmAuto && !v.km && kmDeRuta(v)) { v.km = kmDeRuta(v); guardar(); } else if (location.hash === '#viaje') repintarLibre();
}
const lugaresDe = (v) => [v.origen, ...(v.paradas || []), v.destino];
function rutaDe(v) {
  if (!rutas || !v.origen) return null;
  const c = lugaresDe(v).map((t) => rutas.codigo(t));
  return c.includes(null) ? null : rutas.recorrido(c);
}
// Ida y vuelta. Si algún tramo no tiene carretera, el total no sirve.
const kmDeRuta = (v) => { const r = rutaDe(v); return r && !r.sin.length ? r.km * 2 : 0; };
function buscarLugar(x) {
  if (!rutas) return;
  const l = rutas.buscar(x.value);
  $(`#${x.id}-lista`).innerHTML = l.length === 1 && rutas.etiqueta(l[0]) === x.value ? '' : l.map((c) => `<li><button type="button" class="item" data-a="elegir-lugar" data-id="${x.id}|${c}">${e(rutas.etiqueta(c))}</button></li>`).join('');
}
const enlaceMapa = (v) => `https://www.google.com/maps/dir/?${new URLSearchParams({ api: 1, ...(v.origen && { origin: `${v.origen}, Colombia` }), destination: `${v.destino}, Colombia`, ...(v.paradas?.length && { waypoints: v.paradas.map((x) => `${x}, Colombia`).join('|') }), travelmode: 'two-wheeler' })}`;
const enlaceAgenda = (v) => { const c = (t) => t.replaceAll('-', ''); return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `Viaje en moto a ${v.destino}`, dates: `${c(v.salida)}/${c(L.sumarDias(v.regreso, 1))}`, details: v.origen ? `Salida desde ${v.origen}.` : '' })}`; };
function tarjetaRuta(v, m) {
  const r = rutaDe(v), y = new Intl.ListFormat('es');
  const botones = `<div class="bs"><a class="b" href="${e(enlaceMapa(v))}" target="_blank" rel="noopener">Abrir en Google Maps</a><button class="b s" data-a="compartir-viaje">Compartir mi ruta</button><a class="b s" href="${e(enlaceAgenda(v))}" target="_blank" rel="noopener">Poner en el calendario</a></div>`;
  const puente = [['Sales', v.salida], ['Regresas', v.regreso]].filter(([, d]) => L.esPuente(d)).map(([t]) => t);
  const avisos = [puente.length ? `${puente.length > 1 ? 'Sales y regresas' : puente[0]} en festivo o puente. Hay más tráfico, así que madruga.` : ''];
  const gas = L.gasolinaPara(v.km, m.tanqueadas);
  const gasolina = m.electrica || !v.km ? '' : `<div class="caja"><h3>Gasolina, ida y vuelta</h3>${gas ? `<div class="num">${gas.valor ? `Unos ${pesos(Math.round(gas.valor / 1000) * 1000)}` : `${gas.galones.toFixed(1).replace('.', ',')} galones`}</div><p>${gas.valor ? `Son ${gas.galones.toFixed(1).replace('.', ',')} galones, ` : 'Calculado '}según el consumo${gas.valor ? ' y el último precio' : ''} que anotaste.</p>` : '<p>Anota al menos dos tanqueos con el tanque lleno y te digo cuánto vas a gastar.</p><button class="b s" data-a="tanqueo">Anotar tanqueo</button>'}</div>`;
  if (!r) {
    const mala = !rutas ? '' : lugaresDe(v).find((t) => t && !rutas.codigo(t));
    const falta = !rutas ? 'Estoy cargando las rutas. Si no salen, conéctate a internet.' : !v.origen ? 'Dime de dónde sales y te muestro el tiempo, los kilómetros y los pueblos del camino.' : mala ? `No encontré «${e(mala)}» en la lista de municipios. Escríbelo y escógelo de la lista, o pon el pueblo más cercano.` : 'El origen y el destino son el mismo lugar.';
    return `<h2>Ruta</h2><div class="caja"><p>${falta}</p>${rutas ? '<button class="b s" data-a="editar-viaje">Completar la ruta</button>' : ''}</div>${avisos[0] ? `<div class="caja"><p>${avisos[0]}</p></div>` : ''}${gasolina}${botones}`;
  }
  if (r.sin.length) avisos.unshift(`No hay carretera regular entre ${r.sin.map(([a, b]) => `${rutas.nombre(a)} y ${rutas.nombre(b)}`).join(', ni entre ')}. Se llega por avión, río o mar.`);
  // Se cuenta con las paradas y se llega antes de las 6 p. m.
  const salir = 18 * 60 - r.conParadas;
  const hora = `${Math.floor(salir / 60) % 12 || 12}${salir % 60 ? `:${String(salir % 60).padStart(2, '0')}` : ''} ${salir < 720 ? 'a. m.' : 'p. m.'}`;
  if (r.min && !r.sin.length) avisos.push(salir >= 300 ? `Para llegar con luz, sal antes de las ${hora}` + (r.min > 540 ? ' Es una jornada larga, mejor pártela en dos días.' : '') : 'Es muy largo para un solo día con luz. Pártelo en dos.');
  if (r.descansos.length) avisos.push(`Para descansar cada dos horas: ${y.format(r.descansos.map(rutas.nombre))}.`);
  if (!r.sin.length) avisos.push('En los peajes nacionales las motos no pagan.');
  if (r.linea.includes('05001') && r.linea.includes('05615')) avisos.push('Las motos no pueden pasar por el Túnel de Oriente.');
  return `<h2>Ruta</h2><div class="caja">${r.min ? `<div class="num">Cerca de ${duracion(r.min)}</div><p>${n(r.km)} km, solo ida. Con paradas y trancones cuenta hasta ${duracion(r.conParadas)}.</p>` : ''}${rutas.mapa(r)}
    ${r.tramos.length > 1 ? `<ul class="v">${r.tramos.map((t) => `<li>${e(rutas.nombre(t.a))} a ${e(rutas.nombre(t.b))}: ${duracion(t.min)}, ${n(t.km)} km</li>`).join('')}</ul>` : ''}
    <ul class="v">${avisos.filter(Boolean).map((t) => `<li>${e(t)}</li>`).join('')}</ul>
    ${r.linea.length > 2 ? `<details><summary>Por dónde pasas</summary><ol class="v">${r.linea.map((c) => `<li>${r.puntos.includes(c) ? `<b>${e(rutas.nombre(c))}</b>` : e(rutas.nombre(c))}</li>`).join('')}</ol></details>` : ''}
    <small>Es un cálculo aproximado por la vía principal. No ve derrumbes, cierres ni tráfico: antes de salir mira Google Maps o llama al #767.</small></div>
    ${r.pico.length ? `<div class="caja"><h3>Pico y placa para motos</h3><p>En ${e(y.format(r.pico.map(rutas.nombre)))} puede haber pico y placa para motos. Los días y las horas cambian, así que consúltalos antes de salir.</p><a class="b s" href="https://www.pyphoy.com/colombia/motos" target="_blank" rel="noopener">Ver pico y placa de motos</a><small>PyPHoy es una página particular, no es del gobierno.</small></div>` : ''}${gasolina}${botones}`;
}

let borrarPendiente = null;
// Lo que se va escribiendo se guarda, por si se cierra el formulario o la app.
const BORRADORES = 'mi-moto-borradores';
const leerBorradores = () => { try { return JSON.parse(localStorage.getItem(BORRADORES)) || {}; } catch { return {}; } };
const ponerBorradores = (b) => { try { localStorage.setItem(BORRADORES, JSON.stringify(b)); } catch { /* sin espacio */ } };
const idBorrador = (f) => `${estado.actual || ''}|${f.dataset.f}|${f.dataset.id || ''}`;
function anotarBorrador(f) {
  const b = leerBorradores();
  b[idBorrador(f)] = { t: Date.now(), v: Object.fromEntries([...f.elements].filter((x) => x.name).map((x) => [x.name, x.type === 'checkbox' ? x.checked : x.value])) };
  ponerBorradores(b);
}
function quitarBorrador(clave) { const b = leerBorradores(); delete b[clave]; ponerBorradores(b); }
function ponerBorrador(f) {
  const b = f && leerBorradores()[idBorrador(f)];
  if (!b || Date.now() - b.t > 864e5) return;
  for (const x of f.elements) if (x.name in b.v) { if (x.type === 'checkbox') x.checked = b.v[x.name]; else x.value = b.v[x.name]; }
  f.insertAdjacentHTML('afterbegin', '<p class="sub">Aquí está lo que estabas escribiendo. Toca Guardar para terminar.</p>');
}

function abrir(titulo, cuerpo, borrar) {
  if (estado.ejemplo && cuerpo.includes('<form')) { titulo = 'Estás en el ejemplo'; cuerpo = '<p>Esto es solo una muestra. Para guardar tus datos, empieza con tu moto.</p><div class="bs"><button class="b" data-a="borrar-ejemplo">Empezar con mi moto</button></div>'; borrar = null; }
  borrarPendiente = borrar || null;
  const h = $('#hoja');
  h.innerHTML = `<div class="fila"><h2 id="hoja-titulo">${titulo}</h2><button class="x" data-a="cerrar" aria-label="Cerrar">×</button></div>${cuerpo}${borrar ? '<div class="bs"><button class="b p" data-a="borrar">Eliminar</button></div>' : ''}`;
  if (!h.open) h.showModal();
  ponerBorrador($('form', h));
}
const cerrar = () => $('#hoja').open && $('#hoja').close();
let temporizador;
const avisoEl = $('#aviso'); // Se mueve a la hoja abierta para que no quede tapado.
function decir(t) { const a = avisoEl; ($('#hoja').open ? $('#hoja') : document.body).append(a); a.textContent = t; a.classList.add('v'); clearTimeout(temporizador); temporizador = setTimeout(() => a.classList.remove('v'), 3500); }

// La app instalada abre los enlaces en una ventana propia y Android no deja que la página lo cambie.
// Por eso se explica cómo pasar a Chrome antes de abrirlos.
const SITIOS = { sibga: 'consulta del Ministerio', runt: 'RUNT', runtInicio: 'RUNT', sic: 'registro de la SIC', simit: 'SIMIT' };
function hojaSalir(k) {
  const placa = ['runt', 'simit'].includes(k) && moto()?.placa;
  abrir(`Abrir ${SITIOS[k]}`, `${placa ? `<div class="fila"><span class="placa">${e(placa)}</span><button class="b s" data-a="copiar-placa">Copiar placa</button></div>` : ''}<p>Se abre en una ventana dentro de la app. Si no te deja llenar los datos, pásala a Chrome:</p><ol class="v"><li>Toca <b>Abrir</b>.</li><li>Toca los tres puntos ⋮, arriba a la derecha.</li><li>Toca <b>Abrir en Chrome</b>.</li></ol><p>También puedes copiar el enlace y pegarlo en Chrome.</p>
    <div class="bs"><a class="b" href="${ENLACES[k]}" target="_blank" rel="noopener" ${k === 'simit' ? 'data-a="simit"' : ''}>Abrir</a><button class="b s" data-a="copiar-sitio" data-id="${k}">Copiar enlace</button></div>`);
}
function hojaMoto(m) {
  abrir(m ? 'Editar moto' : 'Tu moto', `<form data-f="moto" data-id="${e(m?.id || '')}"><div class="par">${campo('marca', 'Marca', 'text', m?.marca, 'required maxlength="24" placeholder="Yamaha"')}${campo('linea', 'Línea', 'text', m?.linea, 'maxlength="24" placeholder="FZ 25"')}</div>
    <div class="par">${campo('placa', 'Placa', 'text', m?.placa, 'maxlength="7" autocapitalize="characters" placeholder="ABC12D"')}${campo('cc', 'Cilindraje (c.c.)', 'number', m?.cc, `${ENTERO} max="3000" placeholder="150"`)}</div>${casilla('electrica', 'Es eléctrica', m?.electrica)}
    <div class="par">${campo('modelo', 'Modelo (año)', 'number', m?.modelo, `inputmode="numeric" min="1950" max="${new Date().getFullYear() + 2}" step="1" placeholder="2024"`)}${campo('km', 'Kilometraje', 'number', m?.km, `${ENTERO} required`)}</div>${campo('matricula', 'Fecha de matrícula', 'date', m?.matricula, `max="${L.hoy()}"`, 'Está en la tarjeta de propiedad. Sirve para saber cuándo toca la primera tecnomecánica.')}<button class="b">Guardar</button></form>`,
  m && (() => { estado.motos = estado.motos.filter((x) => x !== m); estado.actual = estado.motos[0]?.id ?? null; }));
}
function hojaServicio(tipo, s) {
  const m = moto(); const t = s?.tipo || tipo || 'aceite';
  const regla = L.mantenimiento(m).find((x) => x.id === t)?.regla || { km: 0, meses: 0 };
  abrir(s ? 'Editar mantenimiento' : 'Anotar mantenimiento', `<form data-f="servicio" data-id="${e(s?.id || '')}"><label for="tipo">¿Qué hiciste?<select id="tipo" name="tipo">${L.serviciosDe(m).map((x) => `<option value="${x.id}" ${x.id === t ? 'selected' : ''}>${x.nombre}</option>`).join('')}</select></label>
    <div class="par">${campo('fecha', 'Fecha', 'date', s?.fecha || L.hoy(), `required max="${L.hoy()}"`)}${campo('km', 'Kilometraje', 'number', s?.km ?? m.km, `${ENTERO} required`)}</div><div class="par">${campo('costo', 'Costo', 'number', s?.costo, ENTERO)}${campo('taller', 'Taller', 'text', s?.taller, 'maxlength="40"')}</div>${campo('nota', 'Nota', 'text', s?.nota, 'maxlength="120" placeholder="Marca del aceite o repuesto"')}
    <div class="par">${campo('cadaKm', 'Repetir cada (km)', 'number', regla.km, ENTERO)}${campo('cadaMeses', 'O cada (meses)', 'number', regla.meses, ENTERO)}</div><small>Pon los valores del manual de tu moto. Con 0 no se usa.</small><button class="b">Guardar</button></form>${s ? '' : '<div class="bs"><button class="b s" data-a="solo-intervalo">Guardar solo el intervalo</button></div>'}`,
  s && (() => { m.servicios = m.servicios.filter((x) => x !== s); }));
}
function hojaDoc(id) {
  const m = moto(); const ano = L.hoy().slice(0, 4);
  if (id === 'impuesto') {
    if (L.pagaImpuesto(m) === false) return abrir('Impuesto vehicular', `<p>Tu moto tiene ${n(m.cc)} c.c. Las de hasta 125 c.c. no pagan impuesto vehicular.</p>`);
    return abrir('Impuesto vehicular', `<form data-f="doc" data-id="impuesto">${campo('fecha', `Fecha límite en ${ano}`, 'date', m.docs.impuesto, '', 'La publica la Secretaría de Hacienda del departamento donde está matriculada.')}${casilla('pagado', `Ya pagué el de ${ano}`, String(m.docs.impuestoPagado) === ano)}<button class="b">Guardar</button></form><div class="bs"><button class="b s" data-a="impuesto">Calcular cuánto pago</button></div>`);
  }
  const p = estado.piloto;
  const [nombre, valor, ayuda, etNumero, numero, etOtro, otro, ayudaNumero] = {
    soat: ['SOAT', m.docs.soat, 'Está en la póliza. Dura un año.', 'Número de póliza', m.docs.soatNumero, 'Aseguradora', m.docs.soatOtro, 'Está en la póliza que te mandó la aseguradora.'],
    tecno: ['Revisión técnico-mecánica', m.docs.tecno, 'Las motos la hacen por primera vez a los 2 años de la matrícula y luego cada año. Si aún no la has hecho, deja la fecha vacía.', 'Número del certificado', m.docs.tecnoNumero, 'Centro de diagnóstico', m.docs.tecnoOtro, 'Está en el certificado que te dio el centro de diagnóstico.'],
    licencia: ['Licencia de conducción', estado.piloto.licencia, 'Está en la licencia, en la categoría A1 o A2.', 'Número de licencia', p.licenciaNumero, 'Categoría', p.licenciaOtro, 'Está en el frente de la licencia.'],
  }[id];
  abrir(nombre, `<form data-f="doc" data-id="${id}">${campo('numero', etNumero, 'text', numero, 'maxlength="40" autocomplete="off" autocapitalize="characters"', ayudaNumero)}${campo('otro', etOtro, 'text', otro, 'maxlength="40"')}${campo('fecha', 'Fecha de vencimiento', 'date', valor, '', ayuda)}<button class="b">Guardar</button></form>`);
}
function hojaCasco(c) {
  abrir(c ? 'Editar casco' : 'Tu casco', `<form data-f="casco" data-id="${e(c?.id || '')}"><div class="par">${campo('marca', 'Marca', 'text', c?.marca, 'required maxlength="24"')}${campo('referencia', 'Referencia', 'text', c?.referencia, 'maxlength="30"')}</div>
    <label for="norma">Norma que dice la etiqueta<select id="norma" name="norma">${[['ece', 'ECE 22.05 o 22.06'], ['dot', 'DOT FMVSS 218'], ['ntc', 'NTC 4533'], ['ninguna', 'Ninguna de estas']].map(([k, t]) => `<option value="${k}" ${c?.norma === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${campo('codigo', 'Registro o código', 'text', c?.codigo, 'maxlength="40" autocapitalize="characters" placeholder="E9 051234/P-56789"', 'En ECE está en la etiqueta cosida a la correa. En los otros, usa el número de certificado o lote.')}
    ${campo('fabricacion', 'Fecha de fabricación', 'date', c?.fabricacion, `max="${L.hoy()}"`, 'Si solo dice mes y año, pon el día 1.')}<div>${L.ETIQUETA.map(([k, t]) => casilla(`et_${k}`, t, c?.etiqueta?.[k])).join('')}${casilla('golpe', 'Ha recibido un golpe fuerte', c?.golpe)}</div><button class="b">Revisar casco</button></form>`,
  c && (() => { estado.cascos = estado.cascos.filter((x) => x !== c); }));
}
function hojaTanqueo(t) {
  const m = moto();
  abrir(t ? 'Editar tanqueo' : 'Anotar tanqueo', `<form data-f="tanqueo" data-id="${e(t?.id || '')}"><div class="par">${campo('fecha', 'Fecha', 'date', t?.fecha || L.hoy(), `required max="${L.hoy()}"`)}${campo('km', 'Kilometraje', 'number', t?.km ?? m.km, `${ENTERO} required`)}</div><div class="par">${campo('galones', 'Galones', 'number', t?.galones, 'required inputmode="decimal" min="0.01" step="any"')}${campo('valor', 'Valor pagado', 'number', t?.valor, `${ENTERO} required`)}</div><button class="b">Guardar</button></form>`,
  t && (() => { m.tanqueadas = m.tanqueadas.filter((x) => x !== t); }));
}
let tablaAvaluos = null;
async function cargarAvaluos() {
  if (!tablaAvaluos) { const r = await fetch('avaluos-2026.json'); if (!r.ok) throw new Error(r.status); tablaAvaluos = await r.json(); }
  return tablaAvaluos;
}
async function hojaImpuesto() {
  const m = moto();
  if (L.pagaImpuesto(m) === false) return hojaDoc('impuesto');
  abrir('Cuánto pago de impuesto', `<p>Escoge tu moto y sale el valor. Si hay varias parecidas, mira la línea en tu tarjeta de propiedad.</p>
    <div class="par" style="margin-top:14px">${campo('av-modelo', 'Modelo (año)', 'number', m.modelo, 'inputmode="numeric" min="1950" max="2100" placeholder="2020"')}${campo('av-busca', 'Marca y línea', 'text', `${m.marca} ${m.linea}`.trim(), 'autocomplete="off"')}</div>
    <div id="av-res" aria-live="polite"></div><ul class="lista" id="av-lista"><li class="sub">Cargando la tabla…</li></ul>
    <details><summary>Mi moto no aparece</summary><p>Búscala en la consulta oficial del Ministerio de Transporte. Escoge el año, «Motocicletas y motocarros», la marca, la línea y el modelo. Luego escribe aquí el avalúo que te salga.</p><p>Si es nueva, usa el valor de la factura sin IVA.</p><a class="b s" href="${ENLACES.sibga}" target="_blank" rel="noopener" data-salir="sibga">Abrir consulta oficial</a>${campo('av-manual', 'Avalúo en pesos', 'number', m.avaluo, ENTERO)}<button class="b s" data-a="avaluo-manual">Calcular con este valor</button></details>`);
  try { await cargarAvaluos(); } catch { if ($('#av-lista')) $('#av-lista').innerHTML = '<li class="mal">No pude abrir la tabla. Conéctate a internet e inténtalo otra vez.</li>'; return; }
  if (!$('#av-lista')) return;
  listarAvaluos();
  if (m.avaluoLinea) mostrarAvaluo(tablaAvaluos.filas.findIndex((f) => f.slice(0, 3).join('|') === m.avaluoLinea));
}
function listarAvaluos() {
  const hallados = L.buscarAvaluo(tablaAvaluos, $('#av-busca').value, moto().cc);
  $('#av-lista').innerHTML = hallados.length ? hallados.map((i) => { const [ma, li, cc] = tablaAvaluos.filas[i]; return `<li><button class="item" data-a="elegir-avaluo" data-id="${i}">${ic('inicio')}<span><strong>${e(li)}</strong><small>${e(ma)}, ${n(cc)} c.c.</small></span><span>Escoger</span></button></li>`; }).join('') : '<li class="sub" style="padding:14px 0">No encontré esa moto. Prueba solo con la marca o con el nombre corto, por ejemplo «Pulsar 200».</li>';
}
function mostrarAvaluo(i) {
  const f = tablaAvaluos.filas[i]; if (!f) return;
  const m = moto(); const modelo = Number($('#av-modelo').value);
  if (!modelo) { decir('Escribe primero el modelo (año) de tu moto.'); $('#av-modelo').focus(); return; }
  const r = L.avaluoDe(tablaAvaluos, i, modelo, Number(L.hoy().slice(0, 4)));
  if (!r) { $('#av-res').innerHTML = `<div class="caja"><b>La tabla de ${tablaAvaluos.ano} no trae el modelo ${modelo}</b><p>Abre «Mi moto no aparece», más abajo. Si es nueva, se usa el valor de la factura sin IVA.</p></div>`; return; }
  Object.assign(m, { modelo, avaluo: r.valor, avaluoLinea: f.slice(0, 3).join('|') });
  guardar();
  resultadoImpuesto(`${f[0]} ${f[1]}, ${n(f[2])} c.c., modelo ${modelo}`, r);
}
function resultadoImpuesto(titulo, r) {
  const a = L.calcularImpuesto(r.valor), b = r.hasta ? L.calcularImpuesto(r.hasta) : a;
  $('#av-res').innerHTML = `<div class="caja"><small>${e(titulo)}</small><div class="num">${r.hasta ? `${pesos(a)} a ${pesos(b)}` : `Unos ${pesos(a)}`}</div><p>Es el 1,5 % del avalúo de ${pesos(r.valor)}${r.tabla ? `, según la tabla oficial de ${r.tabla}` : ''}.</p>${r.viejo ? '<p>La tabla empieza en 2001, así que usé ese año.</p>' : ''}${r.hasta ? '<p>Es un estimado: para 2027 el avalúo puede subir hasta 6,3 %. El valor exacto está en la consulta oficial.</p>' : r.pasada ? '<p>Es un estimado, porque la tabla es de un año anterior.</p>' : ''}<small>No incluye descuentos por pronto pago, multas ni cobros locales. En Bogotá la tarifa es 0,2 puntos más alta. El recibo de Hacienda es el que vale.</small></div>`;
  $('#av-res').scrollIntoView({ block: 'nearest' });
}

const poner = (lista, id, datos) => { const x = lista.find((y) => y.id === id); if (x) Object.assign(x, datos); else lista.push({ id: nuevoId(), ...datos }); };
const subirKm = (m, km, dia) => { if (km > m.km) { m.km = km; m.kmFecha = dia; } };
function guardarIntervalo(m, d) {
  m.intervalos[d.tipo] = { km: Number(d.cadaKm) || 0, meses: Number(d.cadaMeses) || 0 };
}
const FORMULARIOS = {
  moto(d, id) {
    const datos = { marca: d.marca.trim(), linea: d.linea.trim(), placa: d.placa.toUpperCase().replace(/[^A-Z0-9]/g, ''), cc: Number(d.cc) || 0, electrica: !!d.electrica, modelo: Number(d.modelo) || '', matricula: d.matricula, km: Number(d.km) };
    if (!datos.electrica && !datos.cc) return decir('Falta el cilindraje. Sirve para saber si pagas impuesto.');
    const m = estado.motos.find((x) => x.id === id);
    if (m) { if (m.km !== datos.km) datos.kmFecha = L.hoy(); Object.assign(m, datos); }
    else { const nueva = { id: nuevoId(), servicios: [], tanqueadas: [], docs: {}, intervalos: {}, kmFecha: L.hoy(), ...datos }; estado.motos.push(nueva); estado.actual = nueva.id; navigator.storage?.persist?.().catch(() => {}); location.hash = 'inicio'; }
    return 'Moto guardada';
  },
  km(d) {
    const m = moto(); const km = Number(d.km);
    if (km < m.km && !d.corregir) return decir(`Es menos que ${n(m.km)} km. Marca la casilla si estás corrigiendo.`);
    m.km = km; m.kmFecha = L.hoy(); return 'Kilometraje actualizado';
  },
  servicio(d, id) {
    const m = moto();
    poner(m.servicios, id, { tipo: d.tipo, fecha: d.fecha, km: Number(d.km), costo: Number(d.costo) || 0, taller: d.taller.trim(), nota: d.nota.trim() });
    guardarIntervalo(m, d); subirKm(m, Number(d.km), d.fecha); return 'Mantenimiento guardado';
  },
  doc(d, id) {
    const destino = id === 'licencia' ? estado.piloto : moto().docs;
    destino[id] = d.fecha;
    if (id !== 'impuesto') { destino[`${id}Numero`] = d.numero.trim(); destino[`${id}Otro`] = d.otro.trim(); }
    if (id === 'impuesto') moto().docs.impuestoPagado = d.pagado ? L.hoy().slice(0, 4) : '';
    return 'Datos guardados';
  },
  casco(d, id) {
    poner(estado.cascos, id, { marca: d.marca.trim(), referencia: d.referencia.trim(), norma: d.norma, codigo: d.codigo.trim(), fabricacion: d.fabricacion, golpe: !!d.golpe, etiqueta: Object.fromEntries(L.ETIQUETA.map(([k]) => [k, !!d[`et_${k}`]])) });
    location.hash = 'casco'; return 'Casco guardado';
  },
  tanqueo(d, id) {
    const m = moto(); poner(m.tanqueadas, id, { fecha: d.fecha, km: Number(d.km), galones: Number(d.galones), valor: Number(d.valor) }); subirKm(m, Number(d.km), d.fecha); return 'Tanqueo guardado';
  },
  viaje(d) {
    if (d.regreso < d.salida) return decir('El regreso no puede ser antes de la salida.');
    const bonito = (t) => { const c = rutas?.codigo(t); return c ? rutas.etiqueta(c) : (t || '').trim(); };
    const v = { listo: estado.viaje?.listo || {}, origen: bonito(d.origen), destino: bonito(d.destino), paradas: [d.parada0, d.parada1, d.parada2].map(bonito).filter(Boolean), salida: d.salida, regreso: d.regreso, km: Number(d.km) || 0 };
    if (!v.km) { v.kmAuto = true; v.km = kmDeRuta(v); }
    if (rutas?.codigo(v.origen)) estado.ajustes.origen = v.origen;
    estado.viaje = v; return 'Viaje revisado';
  },
};

// ---------- Acciones ----------
const ACCIONES = {
  cerrar() { const f = $('#hoja form'); if (f?.dataset.f) quitarBorrador(idBorrador(f)); cerrar(); },
  moto: (id) => hojaMoto(id === '1' ? moto() : estado.motos.find((m) => m.id === id)),
  km: () => abrir('Kilometraje', `<form data-f="km">${campo('km', '¿Cuánto marca el tablero?', 'number', moto().km, `${ENTERO} required`)}${casilla('corregir', 'Estoy corrigiendo un error', false)}<button class="b">Guardar</button></form>`),
  servicio: (id) => hojaServicio(id),
  'ver-servicio': (id) => hojaServicio(null, moto().servicios.find((s) => s.id === id)),
  'solo-intervalo'() { guardarIntervalo(moto(), Object.fromEntries(new FormData($('#hoja form')))); cerrar(); guardar(); decir('Intervalo guardado'); },
  doc: hojaDoc,
  casco: (id) => { const c = estado.cascos.find((x) => x.id === id); if (id === 'casco' && estado.cascos.length) location.hash = 'casco'; else hojaCasco(c); },
  tanqueo: (id) => hojaTanqueo(moto().tanqueadas.find((t) => t.id === id)),
  impuesto: hojaImpuesto,
  'elegir-avaluo': (id) => mostrarAvaluo(Number(id)),
  'avaluo-manual'() {
    const v = Number($('#av-manual').value); if (!v) return decir('Escribe el avalúo en pesos.');
    Object.assign(moto(), { avaluo: v, avaluoLinea: '' }); guardar(); resultadoImpuesto('Con el avalúo que escribiste', { valor: v });
  },
  'elegir-lugar'(id) {
    const [campoId, codigo] = id.split('|'); const x = $(`#${campoId}`);
    x.value = rutas.etiqueta(codigo); $(`#${campoId}-lista`).innerHTML = ''; anotarBorrador(x.form); x.focus();
  },
  async 'compartir-viaje'() {
    const v = estado.viaje, m = moto(), x = rutaDe(v);
    const t = [`Viaje en moto a ${v.destino}.`, `Salgo${v.origen ? ` de ${v.origen}` : ''} el ${fecha(v.salida)} y regreso el ${fecha(v.regreso)}.`, v.paradas?.length ? `Paro en ${v.paradas.join(', ')}.` : '', x?.linea.length > 2 ? `Paso por ${x.linea.slice(1, -1).map(rutas.nombre).join(', ')}.` : '', `Voy en una ${[m.marca, m.linea].filter(Boolean).join(' ')}${m.placa ? `, placa ${m.placa}` : ''}.`].filter(Boolean).join('\n');
    if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (x2) { if (x2.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(t); decir('Copiado. Pégalo en WhatsApp.'); } catch { abrir('Copia tu ruta', `<textarea readonly rows="8">${e(t)}</textarea>`); }
  },
  'editar-viaje': () => abrir('Cambiar viaje', formViaje(estado.viaje)),
  'fin-viaje'() { const v = estado.viaje; estado.viaje = null; guardar(); decir(`Viaje a ${v.destino} terminado`); },
  borrar() {
    const b = $('#hoja [data-a=borrar]');
    if (!b.dataset.seguro) { b.dataset.seguro = 1; b.textContent = 'Toca otra vez para eliminar'; return; }
    respaldar('Antes de eliminar'); borrarPendiente?.(); cerrar(); guardar(); decir('Eliminado');
  },
  async 'copiar-placa'() { try { await navigator.clipboard.writeText(moto().placa); decir('Placa copiada'); } catch { decir(`Tu placa es ${moto().placa}`); } },
  async 'copiar-numero'(id) { const t = (id === 'licencia' ? estado.piloto : moto().docs)[`${id}Numero`]; try { await navigator.clipboard.writeText(t); decir('Número copiado'); } catch { decir(t); } },
  async 'copiar-sitio'(id) {
    if (id === 'simit') moto().simit = L.hoy();
    try { await navigator.clipboard.writeText(ENLACES[id]); decir('Enlace copiado. Ábrelo en Chrome.'); } catch { abrir('Copia este enlace', `<textarea readonly rows="4">${e(ENLACES[id])}</textarea>`); }
    if (id === 'simit') guardar();
  },
  simit() { moto().simit = L.hoy(); setTimeout(guardar, 300); },
  ejemplo() { estado = ejemplo(); location.hash = 'inicio'; guardar(); },
  'borrar-ejemplo'() { cerrar(); estado = vacio(); guardar(); hojaMoto(); },
  exportar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(estado, null, 1)], { type: 'application/json' }));
    a.download = `mi-moto-${L.hoy()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); decir('Copia guardada en Descargas');
  },
  importar() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      try { const d = normalizar(JSON.parse(await i.files[0].text())); abrir('Recuperar copia', `<p>La copia tiene ${d.motos.length} ${d.motos.length === 1 ? 'moto' : 'motos'}. Reemplaza lo que hay ahora en la app.</p><div class="bs"><button class="b" id="si-importar">Reemplazar</button></div>`); $('#si-importar').onclick = async () => { await respaldar('Antes de recuperar otra copia'); estado = d; cerrar(); guardar(); decir('Copia recuperada'); }; } catch { decir('Ese archivo no es una copia de esta app.'); }
    };
    i.click();
  },
  async 'usar-copia'(id) {
    const c = (await R.leerCopias()).find((x) => x.id === Number(id)); if (!c) return;
    await respaldar('Antes de recuperar otra copia'); estado = cargar(c.texto); guardar(); decir('Copia recuperada');
  },
  async 'copiar-datos'() {
    const enlaceDatos = `${enlaceApp()}#datos=${btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(estado)))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}`;
    try { await navigator.clipboard.writeText(enlaceDatos); decir('Copiado. Pégalo en la barra de Chrome.'); } catch { abrir('Copia este enlace', `<textarea readonly rows="6">${e(enlaceDatos)}</textarea>`); }
  },
  async 'activar-avisos'() {
    const p = await Notification.requestPermission();
    estado.ajustes.avisos = p === 'granted'; guardar();
    decir(p === 'granted' ? 'Avisos activados' : 'No diste permiso para los avisos.');
  },
  'apagar-avisos'() { estado.ajustes.avisos = false; guardar(); },
  async 'probar-aviso'() { const r = await navigator.serviceWorker.ready; r.showNotification('Así se ve un aviso', { body: 'Te llegará antes de cada vencimiento.', icon: 'iconos/icono-192.png', tag: 'prueba' }); },
  async instalar() {
    const p = window.instalable; window.instalable = null;
    if (!p) { location.hash = 'instalar'; return; }
    p.prompt(); await p.userChoice; pintar();
  },
  'instalar-luego'() { try { localStorage.setItem('instalar-luego', '1'); } catch { /* vuelve a salir la próxima vez */ } pintar(); },
  async 'copiar-enlace'() { try { await navigator.clipboard.writeText(enlaceApp()); decir('Enlace copiado. Pégalo en Chrome.'); } catch { decir(enlaceApp()); } },
  async 'buscar-version'() {
    decir('Buscando…');
    try { const h = await leerVersiones(); await registro?.update(); decir(mayor(h.version, VERSION) ? `Hay una versión nueva: ${h.version}` : 'Ya tienes la última versión.'); } catch { decir('No pude buscar. Revisa tu conexión.'); }
  },
  actualizar() {
    const b = $('#nueva .b'); b.textContent = 'Actualizando…'; b.disabled = true;
    actualizando = true;
    if (registro?.waiting) registro.waiting.postMessage('actualizar'); else location.reload();
  },
};

function ejemplo() {
  const h = L.hoy(); const d = (x) => L.sumarDias(h, x);
  return normalizar({ ...vacio(), ejemplo: true, actual: 'ej', piloto: { licencia: d(1400), licenciaNumero: 'EJEMPLO-003', licenciaOtro: 'A2' }, motos: [{ id: 'ej', marca: 'Yamaha', linea: 'FZ 25', placa: 'ABC12D', cc: 249, modelo: 2024, matricula: d(-900), km: 18450, kmFecha: h, docs: { soat: d(12), soatNumero: 'EJEMPLO-001', soatOtro: 'Aseguradora', tecno: d(205), tecnoNumero: 'EJEMPLO-002' }, intervalos: {},
    servicios: [{ id: 'a', tipo: 'aceite', fecha: d(-70), km: 15700, costo: 62000, taller: 'Taller del barrio', nota: '20W-50' }, { id: 'b', tipo: 'pastillas_del', fecha: d(-240), km: 11200, costo: 48000 }, { id: 'c', tipo: 'cadena', fecha: d(-9), km: 18200, costo: 0 }, { id: 'd', tipo: 'llanta_tras', fecha: d(-240), km: 11200, costo: 285000 }],
    tanqueadas: [{ id: 't1', fecha: d(-20), km: 17820, galones: 2.8, valor: 45000 }, { id: 't2', fecha: d(-11), km: 18120, galones: 2.9, valor: 46500 }, { id: 't3', fecha: d(-2), km: 18410, galones: 2.7, valor: 43500 }] }],
    cascos: [{ id: 'k', marca: 'Casco', referencia: 'integral', norma: 'ece', codigo: 'E9 051234/P-56789', fabricacion: d(-700), etiqueta: { norma: true, fabricante: true, pais: true, talla: true, lote: true } }],
    viaje: { origen: 'Bogotá', destino: 'Villa de Leyva, Boyacá', paradas: [], salida: d(5), regreso: d(8), km: 340, kmAuto: true, listo: { 0: true, 1: true } } });
}

// ---------- Pintar ----------
const MENU = [['inicio', 'Inicio'], ['taller', 'Taller'], ['papeles', 'Papeles'], ['viaje', 'Viaje'], ['mas', 'Más']];
let rutaPintada;
function pintar() {
  const m = moto();
  const pedida = location.hash.slice(1);
  const ruta = !m ? (['instalar', 'copia'].includes(pedida) ? pedida : 'bienvenida') : Object.hasOwn(VISTAS, pedida) && pedida !== 'bienvenida' ? pedida : 'inicio';
  $('#vista').innerHTML = VISTAS[ruta](m);
  $('#menu').hidden = !m;
  const activa = MENU.some(([k]) => k === ruta) ? ruta : ruta === 'reten' ? 'papeles' : 'mas';
  $('#menu').innerHTML = MENU.map(([k, t]) => `<a href="#${k}" ${k === activa ? 'aria-current="page"' : ''}>${ic(k)}${t}</a>`).join('');
  if (rutaPintada !== ruta) { scrollTo(0, 0); rutaPintada = ruta; }
  if (ruta === 'versiones') pintarHistorial();
  if (ruta === 'copia') pintarCopias();
  ponerBorrador($('#vista form'));
}
async function pintarCopias() {
  let l = []; try { l = await R.leerCopias(); } catch { /* no disponible */ }
  if (!$('#copias')) return;
  $('#copias').innerHTML = l.length ? `<ul class="lista">${l.map((c) => { let m = []; try { m = JSON.parse(c.texto).motos; } catch { /* dañada */ } return `<li><button class="item" data-a="usar-copia" data-id="${c.id}">${ic('copia')}<span><strong>${e(new Date(c.cuando).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}</strong><small>${e(m.map((x) => x.placa || x.marca).join(', '))}. ${e(c.motivo)}</small></span><span>Recuperar</span></button></li>`; }).join('')}</ul>` : '<p class="sub">Todavía no hay. Se crea una cada vez que abres la app con datos nuevos y antes de eliminar algo.</p>';
}
function recibirDatos() {
  if (!location.hash.startsWith('#datos=')) return;
  const t = location.hash.slice(7); history.replaceState(null, '', '#inicio');
  try {
    const d = normalizar(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)))));
    abrir('Traer mis datos', `<p>El enlace trae: ${e(d.motos.map((m) => m.placa || m.marca).join(', '))}.${estado.motos.length && !estado.ejemplo ? ' Reemplaza lo que hay ahora en la app.' : ''}</p><div class="bs"><button class="b" id="si-traer">Traer mis datos</button></div>`);
    $('#si-traer').onclick = async () => { await respaldar('Antes de traer datos'); estado = d; cerrar(); guardar(); decir('Tus datos ya están aquí'); };
  } catch { decir('El enlace llegó incompleto. Cópialo otra vez.'); }
}
async function pintarHistorial() {
  let html;
  try {
    const h = await leerVersiones();
    html = h.historial.map((v) => `<h2>${e(v.version)}${v.version === VERSION ? ', la que tienes' : ''}</h2><small>${fecha(v.fecha)}</small><ul class="v">${v.cambios.map((c) => `<li>${e(c)}</li>`).join('')}</ul>`).join('');
  } catch { html = '<p class="sub" style="margin-top:16px">Conéctate a internet para ver el historial.</p>'; }
  if ($('#historial')) $('#historial').innerHTML = html;
}

document.addEventListener('click', (ev) => {
  if (ev.target === $('#hoja')) { if (!$('#hoja form')) cerrar(); return; }
  const salir = ev.target.closest('[data-salir]');
  if (salir && instalada()) { ev.preventDefault(); hojaSalir(salir.dataset.salir); return; }
  const b = ev.target.closest('[data-a]');
  if (b) ACCIONES[b.dataset.a]?.(b.dataset.id);
});
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.target;
  if (estado.ejemplo) return abrir('', '<form>');
  const claveBorrador = idBorrador(f);
  const r = FORMULARIOS[f.dataset.f](Object.fromEntries(new FormData(f)), f.dataset.id);
  if (r) { quitarBorrador(claveBorrador); cerrar(); guardar(); decir(r); }
});
document.addEventListener('input', (ev) => { if ('lugar' in ev.target.dataset) buscarLugar(ev.target); if (ev.target.id === 'av-busca' && tablaAvaluos) listarAvaluos(); const f = ev.target.form; if (f?.dataset.f) anotarBorrador(f); });
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.id === 'cambiar') { estado.actual = t.value; guardar(); }
  if (t.dataset.equipo) { (estado.viaje.listo ||= {})[t.dataset.equipo] = t.checked; guardar(); $(`#${t.id}`)?.focus(); }
  if (t.id === 'tipo') { const x = L.mantenimiento(moto()).find((s) => s.id === t.value).regla; $('#cadaKm').value = x.km; $('#cadaMeses').value = x.meses; }
});
addEventListener('hashchange', () => { cerrar(); recibirDatos(); pintar(); });
addEventListener('storage', (ev) => { if (ev.key === CLAVE && alDia()) { cerrar(); pintar(); } });

// ---------- Instalación, avisos y versiones ----------
let registro = null, actualizando = false;
const repintarLibre = () => { if (!$('#hoja').open && !document.activeElement?.matches('input,select')) pintar(); };
addEventListener('instalable', repintarLibre);
addEventListener('appinstalled', () => { window.instalable = null; recienInstalada = true; decir('Instalada. Búscala entre tus aplicaciones.'); pintar(); });

const mayor = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
async function leerVersiones() { const r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); }
async function mostrarNueva() {
  let v = ''; try { v = (await leerVersiones()).version; } catch { /* sin internet se muestra sin número */ }
  $('#nueva').innerHTML = `<div><b>Nueva versión ${e(v)}</b><button class="b" data-a="actualizar">Actualizar</button></div>`;
  $('#nueva').hidden = false;
}
async function sincronizarAvisos() {
  if (!registro || !('caches' in window)) return;
  try {
    const c = await caches.open('moto-datos');
    await c.put('fechas', new Response(JSON.stringify({ activos: !!estado.ajustes.avisos && !estado.ejemplo, lista: L.fechasParaAvisar(estado) })));
    if (!estado.ajustes.avisos) return;
    const r = await navigator.serviceWorker.ready;
    r.active.postMessage('revisar');
    await r.periodicSync?.register('vencimientos', { minInterval: 12 * 36e5 });
  } catch { /* La revisión en segundo plano solo existe con la app instalada. */ }
}
async function iniciar() {
  pintar();
  cargarRutas();
  recibirDatos();
  await recuperarSiFalta();
  if (!('serviceWorker' in navigator)) return;
  try {
    registro = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (registro.waiting && navigator.serviceWorker.controller) mostrarNueva();
    registro.addEventListener('updatefound', () => {
      const nuevo = registro.installing;
      nuevo?.addEventListener('statechange', () => { if (nuevo.state === 'installed' && navigator.serviceWorker.controller) mostrarNueva(); });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (actualizando) location.reload(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { alDia(); registro.update().catch(() => {}); sincronizarAvisos(); repintarLibre(); } });
    sincronizarAvisos();
  } catch { /* La app funciona igual, solo que sin modo sin conexión. */ }
}
iniciar();
