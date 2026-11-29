import fichasJson from "@/data/naturaleza/mar_barcos_fichas.json";
import { nombreBandera } from "@/lib/naturaleza-mar";

/**
 * Las fichas de los barcos de pesca para la app del mar: la nave, sus permisos y lo que su señal dejó ver en el año
 * (pesca, encuentros, vacíos de señal, puertos). La app las pide al abrir su pestaña. Datos de Global Fishing Watch
 * (CC BY-NC); nada del armador ni del dueño.
 */
export const revalidate = 86400;

interface Cruda {
  bandera: string | null;
  encuentros: { total: number; lista: { bandera_con: string | null }[] };
  puertos: { total: number; lista: { pais: string | null }[] };
}

export function GET() {
  const d = fichasJson as unknown as { desde: string; hasta: string; fichas: Cruda[] };
  const fichas = d.fichas.map((f) => ({
    ...f,
    banderaNombre: nombreBandera(f.bandera ?? "SIN"),
    encuentros: { ...f.encuentros, lista: f.encuentros.lista.map((e) => ({ ...e, banderaConNombre: e.bandera_con ? nombreBandera(e.bandera_con) : null })) },
    puertos: { ...f.puertos, lista: f.puertos.lista.map((p) => ({ ...p, paisNombre: p.pais ? nombreBandera(p.pais) : null })) },
  }));
  return Response.json({ desde: d.desde, hasta: d.hasta, fichas }, { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
