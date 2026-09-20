import { celdaCsv, construirCsv } from './csv';

describe('csv', () => {
  it('deja pasar texto simple y escapa comas, comillas y saltos de línea', () => {
    expect(celdaCsv('hola')).toBe('hola');
    expect(celdaCsv('a,b')).toBe('"a,b"');
    expect(celdaCsv('dijo "sí"')).toBe('"dijo ""sí"""');
    expect(celdaCsv('l1\nl2')).toBe('"l1\nl2"');
  });

  it('trata null y undefined como vacío y respeta el 0', () => {
    expect(celdaCsv(null)).toBe('');
    expect(celdaCsv(undefined)).toBe('');
    expect(celdaCsv(0)).toBe('0');
  });

  it('neutraliza fórmulas para que Excel no las ejecute', () => {
    expect(celdaCsv('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(celdaCsv('+1')).toBe("'+1");
    expect(celdaCsv('@cmd')).toBe("'@cmd");
  });

  it('construye filas separadas por CRLF con encabezados', () => {
    expect(construirCsv(['A', 'B'], [[1, 'x'], [2, 'y,z']])).toBe('A,B\r\n1,x\r\n2,"y,z"');
  });
});
