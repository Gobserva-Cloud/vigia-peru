import { distrito } from "@/lib/naturaleza/distritos";
import { lugarDe } from "@/lib/naturaleza/ubigeos";
import historiaJson from "@/data/naturaleza/mineria_historia.json";
import { catastro, catastroAnp } from "@/lib/naturaleza/catastro";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { numero } from "@/lib/formato";
import type { Metadata } from "next";
import AppMineria, { type DatosMineria } from "@/components/naturaleza/apps/AppMineria";
import { urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { alertas } from "@/lib/naturaleza/datos";
import { mineria, nombreLugar } from "@/lib/naturaleza/mineria";
import { anp } from "@/lib/naturaleza/resumen";

export const metadata: Metadata = {
  title: "Minería ilegal",
  description:
    "El mapa de la minería en la Amazonía peruana, año por año desde el satélite: dónde está, cuánto crece, los sitios de minería ilegal dentro de áreas protegidas y cuántos mineros esperan formalizarse.",
  alternates: { canonical: urlCanonica("naturaleza", "/mineria-ilegal") },
};

export const revalidate = 3600;

/**
 * Minería ilegal (Gobserva Naturaleza), rehecha como app el 2026-11-27 (el usuario: «mapa de minería ilegal no hay ni
 * nada… que se note tipo app»): el mapa de las cicatrices de minería año por año (Amazon Mining Watch), los sitios del
 * SERNANP y las áreas protegidas, con el panel de resumen, lugares y áreas (components/naturaleza/apps/AppMineria.tsx).
 */
const historia = historiaJson as unknown as { anios: number[]; pais: number[]; departamentos: { ubigeo: string; nombre: string; ha: number[] }[]; fuente: { nombre: string; url: string }; nota: string };

export default async function MineriaIlegal() {
  const base = await baseProducto("naturaleza");
  const a = mineria.amw;
  const nombres = new Map(anp.areas.map((x) => [x.codigo, x]));
  // Cada lugar, por el distrito con alertas más cercano (sólo hay límites de provincia): «cerca de Huepetuhe».
  const lugares = a.lugares.map((l) => {
    const cerca = alertas.anio.distritos.reduce(
      (m, d) => {
        const dist = Math.hypot(d.centro[0] - l.centro[0], d.centro[1] - l.centro[1]);
        return dist < m.dist ? { d, dist } : m;
      },
      { d: null as (typeof alertas.anio.distritos)[number] | null, dist: 0.35 },
    ).d;
    return {
      nombre: cerca ? `Cerca de ${cerca.distrito}` : nombreLugar(l.provincia),
      donde: `${nombreLugar(l.provincia)}, ${nombreLugar(l.departamento)}`,
      centro: l.centro as [number, number],
      ha: l.ha,
      desde: l.desde,
      imagen: l.imagen ? { fecha: l.imagen.fecha, sensor: l.imagen.sensor } : null,
    };
  });
  const datos: DatosMineria = {
    anios: a.anios,
    departamentos: a.por_departamento.map((d) => ({ ubigeo: d.ubigeo, nombre: nombreLugar(d.nombre), ha: d.ha })),
    lugares,
    areas: mineria.sernanp.por_area.map((x) => ({
      codigo: x.codigo,
      nombre: x.nombre,
      sitios: x.sitios,
      activos: x.activos,
      caja: (nombres.get(x.codigo)?.bbox as [number, number, number, number] | undefined) ?? null,
    })),
    sitios: anp.mineria_ilegal.map((s) => ({
      lon: s.lon,
      lat: s.lat,
      area: s.area,
      nombreArea: s.area ? nombres.get(s.area)?.nombre ?? null : null,
      tipo: s.tipo,
      estado: s.estado,
      lugar: s.lugar ? nombreLugar(s.lugar) : null,
    })),
    reinfo: { total: mineria.reinfo.total, actualizado: mineria.reinfo.actualizado ?? null },
    historia: {
      anios: historia.anios,
      series: [{ clave: "pais", nombre: "Todo el Perú", ha: historia.pais }, ...historia.departamentos.map((d) => ({ clave: d.ubigeo, nombre: d.nombre, ha: d.ha }))],
      fuente: historia.fuente,
      nota: historia.nota,
    },
    catastro: {
      tituladas: numero(catastro.pais.tituladas),
      tituladasHa: hectareas(catastro.pais.tituladas_ha),
      enTramite: numero(catastro.pais.en_tramite),
      enTramiteHa: hectareas(catastro.pais.en_tramite_ha),
      metalicas: numero(catastro.pais.metalicas),
      noMetalicas: numero(catastro.pais.no_metalicas),
      regiones: catastro.departamentos.map((d) => ({ ubigeo: d.ubigeo, nombre: d.nombre, tituladas: d.tituladas, ha: d.tituladas_ha, haTexto: hectareas(d.tituladas_ha) })),
      // recorte: los 10 distritos con más superficie titulada; la tabla descargable trae los demás.
      distritos: [...catastro.distritos]
        .sort((a, b) => b[2] - a[2])
        .slice(0, 10)
        .map((d) => {
          const l = lugarDe(d[0]);
          return { ubigeo: d[0], nombre: l.distrito ?? d[0], donde: [l.provincia, l.region].filter(Boolean).join(", "), tituladas: d[1], ha: d[2], haTexto: hectareas(d[2]), conFicha: Boolean(distrito(d[0])) };
        }),
      sobreAreas: {
        total: numero(catastroAnp.totales.areas),
        concesiones: numero(catastroAnp.totales.tituladas + catastroAnp.totales.en_tramite),
        ha: hectareas(catastroAnp.totales.ha),
        lista: catastroAnp.areas.map((a) => ({ codigo: a.codigo, nombre: a.nombre, n: a.tituladas + a.en_tramite, ha: a.ha, haTexto: hectareas(a.ha), pct: `${a.pct.toLocaleString("es-PE")} %` })),
      },
      fuente: catastro.fuente,
      consultado: catastro.consultado,
    },
    financia: mineria.financia ? { aportantes: mineria.financia.aportantes } : null,
    consultado: mineria.consultado,
  };
  return <AppMineria datos={datos} base={base} />;
}
