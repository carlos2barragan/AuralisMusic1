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

