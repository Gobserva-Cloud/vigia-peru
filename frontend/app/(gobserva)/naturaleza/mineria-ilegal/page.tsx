import type { Metadata } from "next";
import AppMineria, { type DatosMineria } from "@/components/naturaleza/app/AppMineria";
import { urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { alertas } from "@/lib/naturaleza-datos";
import { mineria, nombreLugar } from "@/lib/naturaleza-mineria";
import { anp } from "@/lib/naturaleza-resumen";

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
 * SERNANP y las áreas protegidas, con el panel de resumen, lugares y áreas (components/naturaleza/app/AppMineria.tsx).
 */
export default function MineriaIlegal() {
  const base = baseProducto("naturaleza");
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
    financia: mineria.financia
      ? {
          inscritos: mineria.financia.inscritos_personas,
          aportantes: mineria.financia.aportantes,
          aportes: mineria.financia.aportes,
          monto: mineria.financia.monto,
          consultado: mineria.financia.consultado,
          minimo: mineria.financia.minimo,
          total: mineria.financia.organizaciones_total,
          procesos: mineria.financia.procesos,
          organizaciones: mineria.financia.organizaciones.map((o) => ({ nombre: o.organizacion, procesos: o.procesos, aportantes: o.aportantes, monto: o.monto })),
          otras: mineria.financia.otras,
          departamentos: mineria.financia.por_departamento.map((d) => ({ nombre: nombreLugar(d.nombre), aportantes: d.aportantes, monto: d.monto })),
          fuentes: mineria.financia.fuentes,
        }
      : null,
    consultado: mineria.consultado,
  };
  return <AppMineria datos={datos} base={base} />;
}
