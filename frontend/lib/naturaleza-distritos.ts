/**
 * Los distritos con alertas de pérdida de bosque (Gobserva Naturaleza, 2026-11-28): los que Geobosques lista en el año,
 * cada uno con su puesto en el país y en su región. Es la base de la ficha por distrito (/distritos/[ubigeo]), que junta
 * lo que el sitio sabe alrededor de su centro (lib/naturaleza-aqui.ts). Sólo servidor.
 */
import "server-only";
import { alertas } from "./naturaleza-datos";
import { DEPARTAMENTOS } from "./naturaleza-regiones";

export interface Distrito {
  ubigeo: string;
  nombre: string;
  provincia: string | null;
  region: string;
  ubigeoRegion: string;
  alertas: number;
  ultima: number;
  centro: [number, number];
  caja: [number, number, number, number];
  puestoPais: number;
  puestoRegion: number;
  /** Cuántos distritos de su región tienen alertas. */
  deRegion: number;
}

let memoria: Distrito[] | null = null;

export function distritos(): Distrito[] {
  if (memoria) return memoria;
  const orden = [...alertas.anio.distritos].sort((a, b) => b.alertas - a.alertas);
  const cuenta = new Map<string, number>();
  const lista = orden.map((d, i) => {
    const u = d.ubigeo.slice(0, 2);
    cuenta.set(u, (cuenta.get(u) ?? 0) + 1);
    return {
      ubigeo: d.ubigeo,
      nombre: d.distrito,
      provincia: d.provincia ?? null,
      region: DEPARTAMENTOS[u] ?? d.departamento ?? "",
      ubigeoRegion: u,
      alertas: d.alertas,
      ultima: d.ultima ?? 0,
      centro: d.centro as [number, number],
      caja: d.caja as [number, number, number, number],
      puestoPais: i + 1,
      puestoRegion: cuenta.get(u)!,
      deRegion: 0,
    };
  });
  for (const d of lista) d.deRegion = cuenta.get(d.ubigeoRegion) ?? 0;
  memoria = lista;
  return lista;
}

export const distrito = (ubigeo: string) => distritos().find((d) => d.ubigeo === ubigeo) ?? null;
