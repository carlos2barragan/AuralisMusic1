/** Escapa una celda CSV; los valores que empiezan con = + - @ se neutralizan para que Excel no los ejecute como fórmula. */
export function celdaCsv(valor: unknown): string {
  let s = valor === null || valor === undefined ? '' : String(valor);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function construirCsv(encabezados: string[], filas: unknown[][]): string {
  return [encabezados, ...filas].map(f => f.map(celdaCsv).join(',')).join('\r\n');
}

/** Descarga el CSV (con BOM para que Excel respete los acentos). */
export function descargarCsv(nombre: string, encabezados: string[], filas: unknown[][]): void {
  const blob = new Blob(['﻿' + construirCsv(encabezados, filas)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
