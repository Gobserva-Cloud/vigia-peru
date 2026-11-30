import historiaJson from "@/data/naturaleza/incendios_historia.json";
import type { Metadata } from "next";
import AppIncendios, { type DatosIncendios, type FocoApp } from "@/components/naturaleza/apps/AppIncendios";
import { urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { diaMes, fechaCorta } from "@/lib/naturaleza/datos";
import { anp, incendios } from "@/lib/naturaleza/resumen";

export const metadata: Metadata = {
  title: "Incendios y focos de calor",
  description: "El mapa de los focos de calor que vieron los satélites de la NASA en el Perú en los últimos 7 días: por día, por región, los más intensos y los que caen dentro de áreas protegidas.",
  alternates: { canonical: urlCanonica("naturaleza", "/incendios") },
};

export const revalidate = 3600;

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const CONFIANZA: Record<string, 0 | 1 | 2> = { baja: 0, nominal: 1, alta: 2 };

/** «Ayer» en Lima: el último día con imagen VIIRS completa en NASA GIBS. */
function ayerEnLima(): string {
  return new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10);
}

/**
 * Incendios (Gobserva Naturaleza), rehecha como app el 2026-11-27 (el usuario: «que se note tipo app, no tipo landing»):
 * el mapa de los focos de calor VIIRS de NASA FIRMS de 7 días con sus filtros y el panel por región, por área protegida,
 * los más intensos y por día (components/naturaleza/apps/AppIncendios.tsx). Aquí se arman los datos, compactos.
 */
const historia = historiaJson as unknown as { anios: number[]; pais: number[]; hasta: string; por_mes: { anio: number; meses: number[] }[]; departamentos: { ubigeo: string; nombre: string; focos: number[] }[]; nota: string; fuente: { nombre: string; url: string } };

export default async function Incendios() {
  const base = await baseProducto("naturaleza");
  const i = incendios;
  const dias = i.por_dia.map((d) => {
    const f = new Date(`${d.fecha}T12:00:00Z`);
    return { fecha: d.fecha, corto: `${DIAS[f.getUTCDay()]} ${f.getUTCDate()}`, largo: `${DIAS_LARGOS[f.getUTCDay()]} ${diaMes(d.fecha)}`, n: d.n };
  });
  const indiceDia = new Map(dias.map((d, k) => [d.fecha, k]));
  // Las últimas 24 h son las de focos_24h (la misma cuenta que la cifra); los demás, por días desde el último foco.
  const clave = (f: { lat: number; lon: number; fecha: string; hora: string }) => `${f.lat},${f.lon},${f.fecha},${f.hora}`;
  const recientes = new Set(i.focos_24h.map(clave));
  const ultimoDia = Date.parse(`${i.ultimo_foco.slice(0, 10)}T12:00:00Z`);
  const areasConFocos = new Set(i.por_anp_7d.map((a) => a.codigo));
  const nombresAnp: Record<string, string> = {};
  for (const a of anp.areas) if (areasConFocos.has(a.codigo)) nombresAnp[a.codigo] = a.nombre;
  const focos: FocoApp[] = i.focos_7d.map((f) => {
    const dias_ = Math.round((ultimoDia - Date.parse(`${f.fecha}T12:00:00Z`)) / 86_400_000);
    const edad: 0 | 1 | 2 = recientes.has(clave(f)) ? 0 : dias_ <= 2 ? 1 : 2;
    if (f.anp && !nombresAnp[f.anp]) nombresAnp[f.anp] = anp.areas.find((a) => a.codigo === f.anp)?.nombre ?? f.anp;
    return [f.lat, f.lon, f.frp, edad, CONFIANZA[f.confianza] ?? 1, f.satelite, f.ubigeo ?? null, f.anp ?? null, indiceDia.get(f.fecha) ?? 0, f.hora];
  });
  const cajas = new Map(anp.areas.map((a) => [a.codigo, a.bbox as [number, number, number, number]]));
  const ayer = ayerEnLima();
  const datos: DatosIncendios = {
    historia: {
      anios: historia.anios,
      series: [{ clave: "pais", nombre: "Todo el Perú", focos: historia.pais }, ...historia.departamentos.map((d) => ({ clave: d.ubigeo, nombre: d.nombre, focos: d.focos }))],
      porMes: historia.por_mes.map((x) => x.meses),
      ultimoParcial: historia.hasta.slice(0, 4) === String(historia.anios[historia.anios.length - 1]) && historia.hasta.slice(5) < "12-25" ? `los datos llegan al ${historia.hasta}` : undefined,
      nota: historia.nota,
      fuente: historia.fuente,
    },
    focos,
    dias,
    departamentos: i.por_departamento_7d.map((d) => ({ ubigeo: d.ubigeo, nombre: d.departamento, n: d.n })),
    areas: i.por_anp_7d.map((a) => ({ codigo: a.codigo, nombre: a.nombre, n: a.n, caja: cajas.get(a.codigo) ?? null })),
    nombresDep: i.departamentos ?? {},
    nombresAnp,
    total24: i.total_24h,
    total7: i.total_7d,
    dentro: i.dentro_de_anp_7d,
    ultimo: `${fechaCorta(i.ultimo_foco.slice(0, 10))}, ${i.ultimo_foco.slice(11)}`,
    nota: i.nota,
    ayer,
    ayerTexto: diaMes(ayer),
    consultado: fechaCorta(i.consultado),
    fuente: { nombre: i.fuente.nombre, url: i.fuente.url },
    historico: i.fuente.historico ?? null,
  };
  return <AppIncendios datos={datos} base={base} />;
}
