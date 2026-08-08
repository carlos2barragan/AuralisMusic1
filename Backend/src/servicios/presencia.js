// Presencia en memoria: cada cliente envía un latido cada ~20 s; "en línea" = latido en los últimos 45 s.
export const TTL_MS = 45_000;
const conectados = new Map(); // userId -> { visto, escuchando, cancion }
const muestras = [];          // [{ t, enLinea, escuchando }] una por minuto

export function latido(userId, { escuchando = false, cancion = null } = {}, ahora = Date.now()) {
  conectados.set(String(userId), {
    visto: ahora,
    escuchando: !!escuchando && !!cancion,
    cancion: escuchando && cancion ? cancion : null,
  });
}

export function desconectar(userId) { conectados.delete(String(userId)); }

function vigentes(ahora = Date.now()) {
  for (const [id, v] of conectados) if (ahora - v.visto > TTL_MS) conectados.delete(id);
  return conectados;
}

export const idsEnLinea = (ahora) => [...vigentes(ahora).keys()];

export function resumenEnVivo(ahora = Date.now()) {
  const activos = vigentes(ahora);
  const grupos = new Map();
  let escuchando = 0;
  for (const v of activos.values()) {
    if (!v.escuchando) continue;
    escuchando++;
    const c = v.cancion;
    const clave = `${c.fuente || "auralis"}:${c.id || c.titulo}`;
    const g = grupos.get(clave) || { clave, titulo: c.titulo, cantante: c.cantante, imagen: c.imagen || "", fuente: c.fuente || "auralis", oyentes: 0 };
    g.oyentes++;
    grupos.set(clave, g);
  }
  return {
    enLinea: activos.size,
    escuchando,
    sonando: [...grupos.values()].sort((a, b) => b.oyentes - a.oyentes).slice(0, 10),
  };
}

export function tomarMuestra(ahora = Date.now()) {
  const r = resumenEnVivo(ahora);
  muestras.push({ t: ahora, enLinea: r.enLinea, escuchando: r.escuchando });
  if (muestras.length > 60) muestras.shift();
}

export const historialMuestras = () => muestras.slice();

export function reiniciarPresencia() { conectados.clear(); muestras.length = 0; }
