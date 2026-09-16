import { describe, expect, it, jest, beforeEach } from "@jest/globals";

jest.unstable_mockModule("../Modelos/usuariosModelos.js", () => ({
  default: { findById: jest.fn() },
}));

const Usuario = (await import("../Modelos/usuariosModelos.js")).default;
const { soloAdmin } = await import("../middlewares/verificarAdmin.js");
const { aceptaTipo, CATEGORIA_DE_TIPO, TIPOS_DE_CATEGORIA } = await import("../servicios/notificaciones.js");
const presencia = await import("../servicios/presencia.js");
const { marcarSuspendido, quitarSuspension, estaSuspendido } = await import("../servicios/suspendidos.js");
const { variacion, suma } = await import("../Controladores/adminController.js");
const { tokenValido } = await import("../middlewares/autenticacion.js");

const respuesta = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };

describe("soloAdmin (verifica el rol contra la base, no solo contra el token)", () => {
  beforeEach(() => jest.clearAllMocks());

  const consulta = (valor) => ({ select: jest.fn().mockResolvedValue(valor) });

  it("deja pasar a un administrador activo", async () => {
    Usuario.findById.mockReturnValue(consulta({ rol: "administrador", suspendido: false }));
    const next = jest.fn();
    await soloAdmin({ usuario: { id: "u1", rol: "administrador" } }, respuesta(), next);
    expect(next).toHaveBeenCalled();
  });

  it("bloquea a quien el token dice admin pero en la base ya no lo es", async () => {
    Usuario.findById.mockReturnValue(consulta({ rol: "usuario", suspendido: false }));
    const res = respuesta(); const next = jest.fn();
    await soloAdmin({ usuario: { id: "u1", rol: "administrador" } }, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("bloquea a un administrador suspendido y a usuarios inexistentes", async () => {
    for (const fila of [{ rol: "administrador", suspendido: true }, null]) {
      Usuario.findById.mockReturnValue(consulta(fila));
      const res = respuesta(); const next = jest.fn();
      await soloAdmin({ usuario: { id: "u1" } }, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    }
  });

  it("responde 401 sin usuario en la petición", async () => {
    const res = respuesta();
    await soloAdmin({}, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

describe("tokenValido y cuentas suspendidas", () => {
  it("rechaza con 403 un token válido de una cuenta suspendida", async () => {
    const jwt = (await import("jsonwebtoken")).default;
    process.env.JWT_SECRET = "secreto-de-prueba";
    const token = jwt.sign({ id: "abc123", rol: "usuario" }, process.env.JWT_SECRET);
    const req = { header: () => `Bearer ${token}` };
    marcarSuspendido("abc123");
    const res = respuesta(); const next = jest.fn();
    tokenValido(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
    quitarSuspension("abc123");
    expect(estaSuspendido("abc123")).toBe(false);
    tokenValido(req, respuesta(), next);
    expect(next).toHaveBeenCalled();
  });
});

describe("preferencias de notificaciones", () => {
  it("cada tipo pertenece a una categoría y las categorías se pueden listar", () => {
    expect(CATEGORIA_DE_TIPO.lanzamiento).toBe("lanzamientos");
    expect(TIPOS_DE_CATEGORIA("misCanciones").sort()).toEqual(["cancion_publicada", "logro", "playlist_add"]);
  });

  it("acepta todo por defecto y respeta el interruptor general y el de cada tipo", () => {
    expect(aceptaTipo({ config: {} }, "lanzamiento")).toBe(true);
    expect(aceptaTipo({ config: { notificaciones: false } }, "lanzamiento")).toBe(false);
    expect(aceptaTipo({ config: { notifTipos: { lanzamientos: false } } }, "lanzamiento")).toBe(false);
    expect(aceptaTipo({ config: { notifTipos: { lanzamientos: false } } }, "logro")).toBe(true);
  });

  it("los avisos de administración llegan siempre", () => {
    expect(aceptaTipo({ config: { notificaciones: false } }, "solicitud_artista")).toBe(true);
  });
});

describe("presencia", () => {
  beforeEach(() => presencia.reiniciarPresencia());

  it("cuenta como en línea solo a quien envió latido en los últimos 45 s", () => {
    presencia.latido("a", {}, 1_000);
    presencia.latido("b", {}, 40_000);
    expect(presencia.resumenEnVivo(50_000).enLinea).toBe(1);
    expect(presencia.idsEnLinea(50_000)).toEqual(["b"]);
  });

  it("agrupa los oyentes por canción y ordena por número de oyentes", () => {
    const c1 = { id: "1", titulo: "Uno", cantante: "X" };
    const c2 = { id: "2", titulo: "Dos", cantante: "Y" };
    presencia.latido("a", { escuchando: true, cancion: c1 }, 1000);
    presencia.latido("b", { escuchando: true, cancion: c1 }, 1000);
    presencia.latido("c", { escuchando: true, cancion: c2 }, 1000);
    presencia.latido("d", { escuchando: false, cancion: c2 }, 1000);
    const r = presencia.resumenEnVivo(2000);
    expect(r.enLinea).toBe(4);
    expect(r.escuchando).toBe(3);
    expect(r.sonando.map((s) => [s.titulo, s.oyentes])).toEqual([["Uno", 2], ["Dos", 1]]);
  });

  it("desconectar quita al usuario al instante", () => {
    presencia.latido("a", {}, 1000);
    presencia.desconectar("a");
    expect(presencia.resumenEnVivo(1500).enLinea).toBe(0);
  });
});

describe("métricas del panel", () => {
  it("variacion calcula el cambio porcentual y devuelve null sin base", () => {
    expect(variacion(15, 10)).toBe(50);
    expect(variacion(5, 10)).toBe(-50);
    expect(variacion(3, 0)).toBeNull();
  });
  it("suma suma", () => expect(suma([1, 2, 3])).toBe(6));
});
