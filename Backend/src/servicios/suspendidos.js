// Cache en memoria de cuentas suspendidas para poder bloquear tokens vigentes sin consultar la base en cada petición.
const ids = new Set();

export const marcarSuspendido = (id) => ids.add(String(id));
export const quitarSuspension = (id) => ids.delete(String(id));
export const estaSuspendido = (id) => ids.has(String(id));
export const cargarSuspendidos = (lista) => { ids.clear(); lista.forEach((i) => ids.add(String(i))); };
