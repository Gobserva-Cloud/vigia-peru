/**
 * Las provincias de Gobserva Naturaleza (v2, Fase 2): cada una suma lo de sus distritos, sólo con datos que ya existen
 * (alertas de pérdida de bosque de Geobosques y focos de calor de NASA FIRMS, que traen el ubigeo del distrito). Sólo
 * figuran las provincias con algún distrito con alertas. Sólo servidor.
 */
import "server-only";
import { distritos, type Distrito } from "./naturaleza-distritos";
import { incendios } from "./naturaleza-resumen";

export interface Provincia {
  /** Cuatro cifras: departamento y provincia. */
  ubigeo: string;
  nombre: string;
  region: string;
  ubigeoRegion: string;
  alertas: number;
  ultima: number;
  focos7d: number;
  distritos: Distrito[];
  /** El centro de sus distritos con alertas, ponderado por alertas. */
  centro: [number, number];
  puestoPais: number;
  puestoRegion: number;
  deRegion: number;
}

let memoria: Provincia[] | null = null;

export function provincias(): Provincia[] {
  if (memoria) return memoria;
  const grupos = new Map<string, Distrito[]>();
  for (const d of distritos()) {
    const u = d.ubigeo.slice(0, 4);
    grupos.set(u, [...(grupos.get(u) ?? []), d]);
  }
  const focos = new Map<string, number>();
  for (const f of incendios.focos_7d) {
    const u = String(f.ubigeo ?? "").slice(0, 4);
    if (u.length === 4) focos.set(u, (focos.get(u) ?? 0) + 1);
  }
  const lista = [...grupos.entries()]
    .map(([ubigeo, ds]) => {
      const alertas = ds.reduce((s, d) => s + d.alertas, 0);
      return {
        ubigeo,
        nombre: ds[0].provincia ?? `Provincia ${ubigeo}`,
        region: ds[0].region,
        ubigeoRegion: ds[0].ubigeoRegion,
        alertas,
        ultima: ds.reduce((s, d) => s + d.ultima, 0),
        focos7d: focos.get(ubigeo) ?? 0,
        distritos: ds,
        centro: [ds.reduce((s, d) => s + d.centro[0] * d.alertas, 0) / alertas, ds.reduce((s, d) => s + d.centro[1] * d.alertas, 0) / alertas] as [number, number],
        puestoPais: 0,
        puestoRegion: 0,
        deRegion: 0,
      };
    })
    .sort((a, b) => b.alertas - a.alertas);
  const cuenta = new Map<string, number>();
  lista.forEach((p, i) => {
    p.puestoPais = i + 1;
    cuenta.set(p.ubigeoRegion, (cuenta.get(p.ubigeoRegion) ?? 0) + 1);
    p.puestoRegion = cuenta.get(p.ubigeoRegion)!;
  });
  for (const p of lista) p.deRegion = cuenta.get(p.ubigeoRegion) ?? 0;
  memoria = lista;
  return lista;
}

export const provincia = (ubigeo: string) => provincias().find((p) => p.ubigeo === ubigeo) ?? null;
