import type { Metadata } from "next";
import { Migas } from "@/components/patrones/Migas";
import { VisorSatelite } from "@/components/naturaleza/VisorSatelite";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { alertas } from "@/lib/naturaleza-datos";
import { anp, incendios } from "@/lib/naturaleza-resumen";

export const metadata: Metadata = {
  title: "El Perú desde el satélite",
  description:
    "Cualquier lugar del Perú desde el satélite: mes a mes y año a año en 30 m (Sentinel-2 y Landsat), mosaicos de 1985, 1990 y 2000, y un día cualquiera desde 2000. Compara antes y ahora, y enciende las alertas de pérdida de bosque, las áreas protegidas y los focos de calor.",
  alternates: { canonical: urlCanonica("naturaleza", "/satelite") },
};

export const revalidate = 3600;

/** «Ayer» en Lima: el último día con imagen VIIRS completa en NASA GIBS. */
function ayerEnLima(): string {
  return new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10);
}

/** El visor satelital (Gobserva Naturaleza): los lugares de la última entrega de Geobosques y las capas abiertas. */
export default function Satelite({ searchParams }: { searchParams?: { lugar?: string; capa?: string; anp?: string } }) {
  const base = baseProducto("naturaleza");
  const lugares = alertas.ultima.distritos.map((d) => ({
    ubigeo: d.ubigeo,
    nombre: d.distrito,
    donde: [d.provincia, d.departamento].filter(Boolean).join(", "),
    alertas: d.alertas,
    centro: d.centro,
    ahora: d.imagenes?.ahora ? { fecha: d.imagenes.ahora.fecha, sensor: d.imagenes.ahora.sensor } : null,
    antes: d.imagenes?.antes ? { fecha: d.imagenes.antes.fecha, sensor: d.imagenes.antes.sensor } : null,
  }));
  const focos = incendios.focos_7d.map((f) => [f.lat, f.lon] as [number, number]);
  const lugar = typeof searchParams?.lugar === "string" && /^\d{6}$/.test(searchParams.lugar) ? searchParams.lugar : undefined;
  const capa = (["focos", "perdida", "integradas"] as const).find((c) => c === searchParams?.capa);
  // Un área protegida (?anp=pn04): se encuadra su caja y se encienden sus límites.
  const area = searchParams?.anp ? anp.areas.find((a) => a.codigo === searchParams.anp) : undefined;
  return (
    <div className="container-page pb-10 pt-4 sm:pt-6">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Satélite" }]} />
      <h1 className="mt-3 font-display text-cifra font-bold leading-tight text-ink sm:text-titulo">El Perú desde el satélite</h1>
      <p className="mt-1 max-w-[70ch] text-dato leading-relaxed text-inkSoft">
        Elige un lugar y, en «Fechas», míralo mes a mes, año a año desde 2016 o como era en 1985, 1990 y 2000; ponlo junto a hoy con la cortina. En
        «Capas», las alertas de pérdida de bosque, 25 años de deforestación, las áreas protegidas y los focos de calor.
      </p>
      <div className="mt-4">
        <VisorSatelite lugares={lugares} focos={focos} ayer={ayerEnLima()} inicial={lugar} capaInicial={capa} zona={area?.bbox} />
      </div>
    </div>
  );
}
