/**
 * Geometría mínima de Gobserva Naturaleza: saber si un punto cae dentro de un polígono. La usan «Qué hay aquí»
 * (lib/naturaleza/aqui.ts) para las áreas protegidas y, después, los territorios indígenas y las concesiones. Sin
 * dependencias y sin «server-only», para poder probarla.
 *
 * Un anillo es una lista plana lon, lat, lon, lat…; un polígono, una lista de anillos (el primero es el borde, los demás
 * son huecos); una forma, una lista de polígonos. Es lo que escribe scripts/naturaleza/anp_poligonos.py.
 */
export type Anillo = number[];
export type Poligono = Anillo[];
export type Forma = Poligono[];

/** ¿El punto está dentro del anillo? (regla par-impar; un punto justo sobre el borde puede dar cualquiera de los dos). */
export function enAnillo(lon: number, lat: number, a: Anillo): boolean {
  let dentro = false;
  for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    const xi = a[i];
    const yi = a[i + 1];
    const xj = a[j];
    const yj = a[j + 1];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/** Dentro del borde y fuera de todos sus huecos. */
export const enPoligono = (lon: number, lat: number, p: Poligono): boolean => p.length > 0 && enAnillo(lon, lat, p[0]) && !p.slice(1).some((hueco) => enAnillo(lon, lat, hueco));

export const enForma = (lon: number, lat: number, f: Forma): boolean => f.some((p) => enPoligono(lon, lat, p));

/** El rectángulo sólo sirve de filtro previo: descarta rápido lo que no puede contener el punto. */
export const enCaja = (lon: number, lat: number, c: number[]): boolean => lon >= c[0] && lon <= c[2] && lat >= c[1] && lat <= c[3];
