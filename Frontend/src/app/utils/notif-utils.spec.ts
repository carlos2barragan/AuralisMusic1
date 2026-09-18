import { agrupar, categoriaDe, etiquetaContador, grupoDe, haceTiempo } from './notif-utils';

describe('notif-utils', () => {
  const ahora = new Date(2026, 11, 11, 15, 0, 0);
  const hace = (ms: number) => new Date(ahora.getTime() - ms).toISOString();
  const MIN = 60_000, H = 3_600_000, D = 86_400_000;

  describe('etiquetaContador', () => {
    it('muestra el número hasta 9 y "9+" a partir de 10', () => {
      expect(etiquetaContador(1)).toBe('1');
      expect(etiquetaContador(9)).toBe('9');
      expect(etiquetaContador(10)).toBe('9+');
      expect(etiquetaContador(250)).toBe('9+');
    });
  });

  describe('haceTiempo', () => {
    it('usa ahora, minutos, horas y días', () => {
      expect(haceTiempo(hace(10_000), ahora.getTime())).toBe('ahora');
      expect(haceTiempo(hace(5 * MIN), ahora.getTime())).toBe('hace 5 min');
      expect(haceTiempo(hace(3 * H), ahora.getTime())).toBe('hace 3 h');
      expect(haceTiempo(hace(2 * D), ahora.getTime())).toBe('hace 2 d');
    });
    it('devuelve cadena vacía con una fecha inválida', () => {
      expect(haceTiempo('no-es-fecha')).toBe('');
    });
    it('no muestra tiempos negativos si el reloj del servidor va adelantado', () => {
      expect(haceTiempo(hace(-5 * MIN), ahora.getTime())).toBe('ahora');
    });
  });

  describe('grupoDe / agrupar', () => {
    it('separa Hoy, Ayer, Esta semana y Antes por día natural', () => {
      expect(grupoDe(new Date(2026, 11, 11, 0, 5).toISOString(), ahora)).toBe('Hoy');
      expect(grupoDe(new Date(2026, 11, 10, 23, 59).toISOString(), ahora)).toBe('Ayer');
      expect(grupoDe(new Date(2026, 11, 7, 10).toISOString(), ahora)).toBe('Esta semana');
      expect(grupoDe(new Date(2026, 11, 4, 10).toISOString(), ahora)).toBe('Antes');
    });
    it('agrupa en orden y omite los grupos vacíos', () => {
      const items = [
        { id: 1, createdAt: new Date(2026, 11, 1).toISOString() },
        { id: 2, createdAt: new Date(2026, 11, 11, 9).toISOString() },
        { id: 3, createdAt: new Date(2026, 11, 11, 8).toISOString() },
      ];
      const g = agrupar(items, ahora);
      expect(g.map(x => x.grupo)).toEqual(['Hoy', 'Antes']);
      expect(g[0].items.map(i => i.id)).toEqual([2, 3]);
    });
  });

  describe('categoriaDe', () => {
    it('asigna cada tipo a la pestaña correcta', () => {
      expect(categoriaDe({ tipo: 'lanzamiento' })).toBe('lanzamientos');
      expect(categoriaDe({ tipo: 'seguidor' })).toBe('artistas');
      expect(categoriaDe({ tipo: 'logro' })).toBe('misCanciones');
      expect(categoriaDe({ tipo: 'playlist_add' })).toBe('misCanciones');
      expect(categoriaDe({ tipo: 'plan' })).toBe('sistema');
      expect(categoriaDe({ tipo: 'solicitud_artista' })).toBe('admin');
    });
  });
});
