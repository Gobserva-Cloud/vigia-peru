import type { Metadata } from "next";
import AppAreas, { type DatosAreas } from "@/components/naturaleza/apps/AppAreas";
import { urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { anp, incendios, anpExtra } from "@/lib/naturaleza/resumen";

type Params = { ver?: string; ambito?: string; area?: string };

export const metadata: Metadata = {
  title: "Áreas protegidas",
  description: "El mapa de los parques, reservas y santuarios del Perú (SERNANP), con la deforestación y la minería ilegal que se detectó dentro de cada uno.",
  alternates: { canonical: urlCanonica("naturaleza", "/areas-protegidas") },
};

export const revalidate = 3600;

const AMBITOS = ["nacional", "regional", "privada", "zona_reservada"];

/**
 * Áreas protegidas (Gobserva Naturaleza), rehecha como app el 2026-11-27 (el usuario: «que se note tipo app»): las 265 del
 * SERNANP en el mapa, con lo que pasa adentro, y el panel de lista, detalle, causas y capas
 * (components/naturaleza/apps/AppAreas.tsx). ?ver= (deforestacion, mineria, todas), ?ambito= y ?area= eligen al abrir.
 */
export default async function AreasProtegidas(props: { searchParams?: Promise<Params> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const t = anp.totales;
  const d = t.deforestacion;
  const focos = new Map(incendios.por_anp_7d.map((f) => [f.codigo, f.n]));
  const ver = searchParams?.ver === "mineria" ? "mineria" : searchParams?.ver === "todas" ? "todas" : "deforestacion";
  const ambito = AMBITOS.includes(searchParams?.ambito ?? "") ? searchParams!.ambito! : "";
  const area = anp.areas.some((a) => a.codigo === searchParams?.area) ? searchParams!.area! : null;

  const datos: DatosAreas = {
    areas: anp.areas.map((a) => ({
      codigo: a.codigo,
      nombre: a.nombre,
      categoria: a.categoria,
      ambito: a.ambito,
      hectareas: a.hectareas,
      norma: a.norma,
      fecha_norma: a.fecha_norma,
      centro: a.centro,
      bbox: a.bbox,
      departamentos: a.departamentos,
      def: a.deforestacion
        ? {
            anio: a.deforestacion.anio,
            ha: a.deforestacion.ha,
            desde2001: a.deforestacion.ha_desde_2001 ?? null,
            porAnio: a.deforestacion.por_anio ? Object.entries(a.deforestacion.por_anio).map(([anio, valor]) => ({ anio, valor })) : [],
            ultima: a.deforestacion.ultima_fecha ?? null,
          }
        : null,
      mineria: a.mineria_ilegal ?? 0,
      focos: focos.get(a.codigo) ?? 0,
      foto: anpExtra[a.codigo]?.imagen ?? null,
      resumen: anpExtra[a.codigo]?.wikipedia?.resumen.slice(0, 260) ?? null,
    })),
    sitios: anp.mineria_ilegal.map((s) => ({ lon: s.lon, lat: s.lat, area: s.area, tipo: s.tipo, estado: s.estado, lugar: s.lugar })),
    totales: {
      areas: t.areas,
      hectareas: Object.values(t.por_ambito).reduce((s, x) => s + x.hectareas, 0),
      porAmbito: Object.entries(t.por_ambito)
        .map(([clave, x]) => ({ clave, areas: x.areas, hectareas: x.hectareas }))
        .sort((a, b) => b.hectareas - a.hectareas),
      def: { anio: d.anio, ha: d.ha, areasConHallazgos: d.areas_con_hallazgos, areasMonitoreadas: d.areas_monitoreadas, hasta: d.hasta, porCausa: d.por_causa },
      mineria: { sitios: t.mineria_ilegal.sitios, dentro: t.mineria_ilegal.dentro_de_anp },
    },
    nota: anp.nota,
    fuente: anp.fuente.url,
    actualizado: anp.actualizado,
  };
  return <AppAreas datos={datos} base={base} inicial={{ ver, ambito, area }} />;
}
