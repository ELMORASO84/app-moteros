// Segunda copia de los datos en IndexedDB: la última guardada y varias anteriores.
const MAXIMO = 10;
let base;
function abrir() {
  return (base ||= new Promise((si, no) => {
    const p = indexedDB.open('mi-moto', 1);
    p.onupgradeneeded = () => { p.result.createObjectStore('ultima'); p.result.createObjectStore('copias', { keyPath: 'id', autoIncrement: true }); };
    p.onsuccess = () => si(p.result);
    p.onerror = () => no(p.error);
  }).catch((e) => { base = null; throw e; }));
}
async function usar(almacen, modo, f) {
  const t = (await abrir()).transaction(almacen, modo, { durability: 'strict' });
  const r = f(t.objectStore(almacen));
  return new Promise((si, no) => { t.oncomplete = () => si(r?.result); t.onerror = t.onabort = () => no(t.error); });
}
export const guardarUltima = (texto) => usar('ultima', 'readwrite', (a) => a.put(texto, 'datos'));
export const leerUltima = () => usar('ultima', 'readonly', (a) => a.get('datos'));
export const leerCopias = async () => (await usar('copias', 'readonly', (a) => a.getAll())).reverse();
export async function guardarCopia(texto, motivo) {
  const copias = await leerCopias();
  if (copias[0]?.texto === texto) return;
  await usar('copias', 'readwrite', (a) => {
    a.add({ cuando: Date.now(), motivo, texto });
    copias.slice(MAXIMO - 1).forEach((c) => a.delete(c.id));
  });
}
