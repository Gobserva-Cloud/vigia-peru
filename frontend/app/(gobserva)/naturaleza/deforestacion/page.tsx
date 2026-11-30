import type { Metadata } from "next";
import caminosJson from "@/data/naturaleza/caminos.json";
import AppDeforestacion, { type DatosDeforestacion } from "@/components/naturaleza/apps/AppDeforestacion";
import { urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { perdidaHa } from "@/lib/naturaleza/bosque";
import { alertas, diaMes, mesCorto, nombreMes, rangoFechas } from "@/lib/naturaleza/datos";

type Params = { ver?: string; departamento?: string };

export const metadata: Metadata = {
  title: "Deforestación",
  description: "El mapa de las alertas de pérdida de bosque de Geobosques en 2026, por región y por distrito, mes a mes, y 25 años de bosque perdido en el Perú.",
  alternates: { canonical: urlCanonica("naturaleza", "/deforestacion") },
};

export const revalidate = 3600;

/**
 * Deforestación (Gobserva Naturaleza), rehecha como app el 2026-11-27 (el usuario: «que se note tipo app»): el mapa de las
 * alertas de Geobosques (las regiones pintadas lejos, cada alerta de cerca), la pérdida de 2001 a 2025 y las alertas de los
 * últimos días, con el panel de regiones, distritos, meses y capas (components/naturaleza/apps/AppDeforestacion.tsx).
 * ?departamento=XX abre con esa región elegida (la portada enlaza así); ?ver=historia, con la pérdida por año.
 */
export default async function Deforestacion(props: { searchParams?: Promise<Params> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const u = alertas.ultima;
  const a = alertas.anio;
  const ultimaPorDep = new Map(u.por_departamento.map((d) => [d.ubigeo, d.alertas]));
  const imagenes = new Map(u.distritos.map((d) => [d.ubigeo, d.imagenes]));
  const dep = /^\d{2}$/.test(searchParams?.departamento ?? "") ? searchParams!.departamento! : null;
  const datos: DatosDeforestacion = {
    caminos: caminosJson.anios,
    perdidaHa: Object.fromEntries(perdidaHa.anios.map((a, i) => [a, perdidaHa.pais.ha[i]])),
    aniosPerdida: perdidaHa.anios,
    series: [{ clave: "pais", nombre: "Todo el Perú", lugar: "el Perú", ha: perdidaHa.pais.ha, bosque: perdidaHa.pais.bosque_2024 }, ...perdidaHa.departamentos.map((d) => ({ clave: d.ubigeo, nombre: d.nombre, ha: d.ha, bosque: d.bosque_2024 }))],
    anio: a.anio,
    alertas: a.alertas,
    ultima: { desde: u.desde, hasta: u.hasta, alertas: u.alertas, rango: rangoFechas(u.desde, u.hasta), hastaLargo: diaMes(a.hasta) },
    porMes: a.por_mes.map((m) => ({ mes: m.mes, corto: mesCorto(m.mes), largo: `${nombreMes(m.mes)} de ${a.anio}`, alertas: m.alertas })),
    departamentos: a.por_departamento.map((d) => ({ ubigeo: d.ubigeo, nombre: d.nombre, alertas: d.alertas, ultima: ultimaPorDep.get(d.ubigeo) ?? 0 })),
    distritos: a.distritos.map((d) => {
      const im = d.imagenes ?? imagenes.get(d.ubigeo);
      return {
        ubigeo: d.ubigeo,
        distrito: d.distrito,
        provincia: d.provincia,
        departamento: d.departamento,
        alertas: d.alertas,
        ultima: d.ultima ?? 0,
        centro: d.centro,
        caja: d.caja,
        ahora: im?.ahora ? { fecha: im.ahora.fecha, sensor: im.ahora.sensor } : null,
        antes: im?.antes ? { fecha: im.antes.fecha, sensor: im.antes.sensor } : null,
      };
    }),
    consultado: alertas.consultado,
  };
  return (
    <AppDeforestacion
      datos={datos}
      base={base}
      departamentoInicial={dep && datos.departamentos.some((d) => d.ubigeo === dep) ? dep : null}
      historia={searchParams?.ver === "historia"}
    />
  );
}
