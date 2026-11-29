/**
 * Los puertos a los que entraron los barcos de pesca con ficha (Gobserva Naturaleza v2): se arman juntando las visitas a
 * puerto de cada barco (scripts/naturaleza/mar_barcos_fichas.py, Global Fishing Watch, CC BY-NC). Sólo cuentan los barcos
 * con ficha y hasta cien visitas de cada uno: es una muestra, no el movimiento total del puerto.
 */
import { fichasBarcos, nombreBandera } from "./naturaleza-mar";
import { idPuerto } from "./naturaleza-puerto-id";

export interface Puerto {
  id: string;
  nombre: string;
  pais: string | null;
  paisNombre: string | null;
  lon: number;
  lat: number;
  visitas: number;
  horas: number;
  /** Los barcos que entraron, de más a menos visitas. */
  barcos: { id: number; nombre: string | null; bandera: string | null; visitas: number; ultima: string }[];
  banderas: { bandera: string; nombre: string; barcos: number; visitas: number }[];
  /** Visitas por mes, en orden. */
  meses: { mes: string; visitas: number }[];
}

let memoria: Puerto[] | null = null;

export function puertos(): Puerto[] {
  if (memoria) return memoria;
  const m = new Map<string, { nombre: string; pais: string | null; lon: number; lat: number; visitas: number; horas: number; barcos: Map<number, { id: number; nombre: string | null; bandera: string | null; visitas: number; ultima: string }>; meses: Map<string, number> }>();
  for (const f of fichasBarcos.fichas)
    for (const v of f.puertos.lista) {
      if (!v.puerto) continue;
      const k = idPuerto(v.puerto, v.pais);
      const x = m.get(k) ?? { nombre: v.puerto, pais: v.pais, lon: 0, lat: 0, visitas: 0, horas: 0, barcos: new Map(), meses: new Map() };
      x.lon = (x.lon * x.visitas + v.lon) / (x.visitas + 1);
      x.lat = (x.lat * x.visitas + v.lat) / (x.visitas + 1);
      x.visitas++;
      x.horas += v.horas;
      const b = x.barcos.get(f.id) ?? { id: f.id, nombre: f.nombre, bandera: f.bandera, visitas: 0, ultima: v.dia };
      b.visitas++;
      if (v.dia > b.ultima) b.ultima = v.dia;
      x.barcos.set(f.id, b);
      x.meses.set(v.dia.slice(0, 7), (x.meses.get(v.dia.slice(0, 7)) ?? 0) + 1);
      m.set(k, x);
    }
  memoria = [...m.entries()]
    .map(([id, x]) => {
      const barcos = [...x.barcos.values()].sort((a, b) => b.visitas - a.visitas);
      const porBandera = new Map<string, { barcos: number; visitas: number }>();
      for (const b of barcos) {
        const y = porBandera.get(b.bandera ?? "SIN") ?? { barcos: 0, visitas: 0 };
        y.barcos++;
        y.visitas += b.visitas;
        porBandera.set(b.bandera ?? "SIN", y);
      }
      return {
        id,
        nombre: x.nombre,
        pais: x.pais,
        paisNombre: x.pais ? nombreBandera(x.pais) : null,
        lon: Math.round(x.lon * 1000) / 1000,
        lat: Math.round(x.lat * 1000) / 1000,
        visitas: x.visitas,
        horas: Math.round(x.horas),
        barcos,
        banderas: [...porBandera.entries()].map(([bandera, y]) => ({ bandera, nombre: nombreBandera(bandera), ...y })).sort((a, b) => b.visitas - a.visitas),
        meses: [...x.meses.entries()].map(([mes, visitas]) => ({ mes, visitas })).sort((a, b) => (a.mes < b.mes ? -1 : 1)),
      };
    })
    .sort((a, b) => b.visitas - a.visitas);
  return memoria;
}

export const puerto = (id: string) => puertos().find((p) => p.id === id) ?? null;
