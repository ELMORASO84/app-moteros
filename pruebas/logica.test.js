import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import * as L from '../logica.js';
import { crearRutas } from '../rutas.js';
const H = '2026-12-29';
const M = (x = {}) => ({ id: 'm', marca: 'X', cc: 150, km: 10000, docs: {}, servicios: [], intervalos: {}, tanqueadas: [], ...x });

test('fechas: fin de mes, bisiesto y cambio de año', () => {
  assert.equal(L.sumarMeses('2026-08-31', 6), '2027-02-28');
  assert.equal(L.sumarMeses('2024-02-29', 24), '2026-02-28');
  assert.equal(L.sumarDias(H, 5), '2027-01-03');
  assert.equal(L.diasEntre(H, '2027-01-01'), 3);
});
test('tecnomecánica: primera a los 2 años, luego manda la fecha escrita', () => {
  assert.equal(L.venceTecno(M({ matricula: '2025-03-10' })).fecha, '2027-03-10');
  assert.equal(L.venceTecno(M({ matricula: '2020-03-10', docs: { tecno: '2027-05-01' } })).fecha, '2027-05-01');
});
test('impuesto: solo más de 125 c.c.', () => {
  assert.equal(L.pagaImpuesto(M({ cc: 125 })), false);
  assert.equal(L.pagaImpuesto(M({ cc: 126 })), true);
  assert.equal(L.pagaImpuesto(M({ cc: 0, electrica: true })), null);
  assert.equal(L.calcularImpuesto(12000000), 180000);
  const pagado = L.documentos(M({ docs: { impuestoPagado: '2026' } }), {}, H).find((d) => d.id === 'impuesto');
  assert.equal(pagado.nivel, 'bien');
  assert.equal(L.documentos(M({ docs: { impuestoPagado: '2026' } }), {}, '2027-01-01').find((d) => d.id === 'impuesto').nivel, 'nada');
});
test('mantenimiento por km y por tiempo, el que llegue primero', () => {
  const aceite = (s, km = 10000) => L.mantenimiento(M({ km, servicios: [{ tipo: 'aceite', ...s }] }), H)[0];
  assert.equal(aceite({ km: 9000, fecha: '2026-12-01' }).nivel, 'bien');
  assert.equal(aceite({ km: 7300, fecha: '2026-12-01' }).nivel, 'ojo');
  assert.equal(aceite({ km: 7000, fecha: '2026-12-01' }).nivel, 'mal');
  assert.match(aceite({ km: 9900, fecha: '2026-01-01' }).texto, /Pasado por .* días/);
  assert.equal(L.mantenimiento(M({ electrica: true })).some((s) => s.id === 'aceite'), false);
});
test('código ECE', () => {
  for (const c of ['E9 051234/P-56789', 'E11 061234/P/J-12', 'E3 0512345 NP', 'e4-05-1234'])assert.equal(L.leerCodigoECE(c).valido, true, c);
  assert.match(L.leerCodigoECE('E9 051234/P-56789').motivo, /España.*22\.05.*mentón/);
  assert.match(L.leerCodigoECE('E11 061234/J-12').motivo, /Reino Unido.*22\.06/);
  assert.match(L.leerCodigoECE('E9 041234').motivo, /serie 04/);
  assert.equal(L.leerCodigoECE('hola').valido, false);
  assert.equal(L.leerCodigoECE('9 051234').valido, false);
});
test('casco: golpe y falta de norma lo descartan', () => {
  const et = Object.fromEntries(L.ETIQUETA.map(([k]) => [k, true]));
  const ok = { norma: 'dot', fabricacion: '2025-01-01', etiqueta: et };
  assert.equal(L.revisarCasco(ok, H).nivel, 'bien');
  assert.equal(L.revisarCasco({ ...ok, golpe: true }, H).nivel, 'mal');
  assert.equal(L.revisarCasco({ ...ok, norma: 'ninguna' }, H).nivel, 'mal');
  assert.equal(L.revisarCasco({ ...ok, fabricacion: '2020-01-01' }, H).nivel, 'ojo');
});
test('viaje: el SOAT debe cubrir hasta el regreso', () => {
  const m = M({ docs: { soat: '2027-01-05', tecno: '2027-12-01' } });
  const soat = (regreso) => L.revisarViaje({ salida: '2027-01-02', regreso, km: 100 }, m, { licencia: '2030-01-01' }, [], H).puntos.find((p) => p.id === 'soat').nivel;
  assert.equal(soat('2027-01-05'), 'ojo'); assert.equal(soat('2027-01-06'), 'mal');
  const r = L.revisarViaje({ salida: H, regreso: H }, M(), {}, [], H);
  assert.equal(r.puntos.find((p) => p.id === 'soat').texto, 'Ingresa la fecha de vencimiento');
});
test('avisos y consumo', () => {
  const e = { motos: [M({ placa: 'ABC12D', docs: { soat: '2027-01-05' } })], piloto: { licencia: '2027-02-01' } };
  assert.deepEqual(L.fechasParaAvisar(e, H).map((x) => x.titulo), ['SOAT de ABC12D', 'Licencia de conducción']);
  assert.equal(L.consumo([{ km: 100, galones: 3 }, { km: 400, galones: 3 }]), 100);
  assert.equal(L.consumo([]), null);
});
test('la versión coincide en todos los archivos y no falta ninguno', () => {
  const leer = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const v = JSON.parse(leer('version.json'));
  const de = (f) => leer(f).match(/const VERSION = '([^']+)'/)[1];
  assert.equal(de('sw.js'), v.version); assert.equal(de('app.js'), v.version); assert.equal(v.historial[0].version, v.version);
  const lista = leer('sw.js').match(/ARCHIVOS = \[([\s\S]*?)\]/)[1].match(/'[^']+'/g).map((x) => x.slice(1, -1));
  for (const f of lista) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
});
test('rescata lo que se escribió encima del ejemplo', () => {
  const ej = (x = {}) => ({ ejemplo: true, actual: 'ej', piloto: { licencia: '2030-10-29' }, cascos: [], viaje: null, motos: [{ id: 'ej', marca: 'Yamaha', linea: 'FZ 25', placa: 'ABC12D', docs: { soat: '2027-01-10', tecno: '2028-01-01' }, servicios: [{ id: 'a', km: 15700 }, { id: 'z', km: 20 }], tanqueadas: [{ id: 't3', km: 18410, fecha: '2026-12-27' }], ...x }] });
  const r = L.rescatarDelEjemplo(ej({ placa: 'LEO11A' }));
  assert.equal(r.ejemplo, false);
  assert.deepEqual(r.motos[0].servicios.map((s) => s.id), ['z']);
  assert.deepEqual(r.motos[0].docs, { tecno: '2028-01-01' });
  assert.deepEqual(r.piloto, {});
  const intacto = ej({ servicios: [{ id: 'a', km: 15700 }] });
  assert.equal(L.rescatarDelEjemplo(intacto), intacto);
});
test('técnico-mecánica sin fecha en moto vieja: pide el dato, no la da por vencida', () => {
  const t = (m) => L.documentos(M(m), {}, H).find((d) => d.id === 'tecno');
  assert.deepEqual([t({ matricula: '2020-01-01' }).nivel, t({ matricula: '2020-01-01' }).fecha], ['ojo', null]);
  assert.equal(t({ matricula: '2020-01-01', docs: { tecno: '2026-01-01' } }).nivel, 'mal');
  assert.equal(t({ matricula: '2025-06-01' }).fecha, '2027-06-01');
  assert.equal(L.revisarViaje({ salida: H, regreso: H }, M({ matricula: '2020-01-01' }), {}, [], H).puntos.find((p) => p.id === 'tecno').nivel, 'mal');
});
test('avalúo: encuentra la moto y calcula con la tabla oficial', () => {
  const t = JSON.parse(readFileSync(new URL('../avaluos-2026.json', import.meta.url), 'utf8'));
  assert.ok(t.filas.length > 1900 && t.filas.every((f) => f[2] > 125 && f[3].length === 25 && f[3].every(Number.isInteger)));
  const ver = (q, cc) => L.buscarAvaluo(t, q, cc).map((i) => t.filas[i].slice(0, 3).join(' '));
  assert.match(ver('Yamaha FZ16', 153)[0], /YAMAHA FZ16/);
  assert.match(ver('bajaj pulsar 180', 178)[0], /BAJAJ PULSAR 180/);
  assert.match(ver('Suzuki Gixxer 250', 250)[0], /SUZUKI GIXXER.* 250/);
  assert.match(ver('honda xr190l', 190)[0], /HONDA XR 190L/);
  assert.match(ver('Dominar 400', 373)[0], /DOMINAR 400/);
  assert.deepEqual(ver('', 150), []);
  const i = t.filas.findIndex((f) => f[1] === 'DOMINAR 400');
  assert.equal(L.avaluoDe(t, i, 2025, 2026).valor, 17570000);
  assert.equal(L.avaluoDe(t, i, 2024, 2026).valor, 15318000);
  assert.equal(L.avaluoDe(t, i, 2026, 2026), null);
  assert.equal(L.avaluoDe(t, i, 1998, 2026).viejo, true);
  assert.ok(L.avaluoDe(t, i, 2025, 2027).hasta > 17570000);
});
test('festivos de 2027 y puentes', () => {
  assert.deepEqual([...L.festivos(2027)].sort(), ['01-01', '01-11', '03-22', '03-25', '03-26', '05-01', '05-10', '05-31', '06-07', '07-05', '07-12', '07-20', '08-07', '08-16', '10-18', '11-01', '11-15', '12-08', '12-25'].map((d) => `2027-${d}`));
  assert.deepEqual(['2027-01-09', '2027-01-10', '2027-01-11', '2027-01-12', '2027-01-20'].map(L.esPuente), [true, true, true, false, false]);
});
test('gasolina del viaje según los tanqueos', () => {
  const t = [{ km: 1000, galones: 3, valor: 48000 }, { km: 1300, galones: 3, valor: 51000 }];
  assert.deepEqual(L.gasolinaPara(400, t), { galones: 4, valor: 68000 });
  assert.equal(L.gasolinaPara(400, t.slice(1)), null);
});
test('rutas: encuentra lugares, suma tramos y no inventa carretera', () => {
  const r = crearRutas(JSON.parse(readFileSync(new URL('../rutas.json', import.meta.url), 'utf8')));
  assert.deepEqual(['bogotá', 'CALI', 'Armenia', 'Armenia, Antioquia', 'cartagena', 'San Pedro', 'xyz', ''].map(r.codigo), ['11001', '76001', '63001', '05059', '13001', null, null, null]);
  assert.equal(r.buscar('cali')[0], '76001');
  for (const [a, b, min, max] of [['11001', '05001', 380, 450], ['11001', '13001', 950, 1150], ['76001', '52001', 350, 430], ['11001', '15407', 140, 190]]) {
    const x = r.recorrido([a, b]); assert.ok(x.km >= min && x.km <= max, `${a}-${b}: ${x.km}`);
    const vuelta = r.recorrido([b, a]); assert.equal(vuelta.km, x.km);
  }
  const p = r.recorrido(['76001', '19001', '52001']);
  assert.equal(p.km, p.tramos[0].km + p.tramos[1].km); assert.equal(p.tramos.length, 2);
  assert.equal(r.recorrido(['11001', '91001']).sin.length, 1);
  assert.equal(r.recorrido(['11001', '11001']), null);
  assert.match(r.mapa(p), /^<svg/);
});
