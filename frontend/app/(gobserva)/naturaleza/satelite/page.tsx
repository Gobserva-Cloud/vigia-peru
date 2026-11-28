import type { Metadata } from "next";
import { Migas } from "@/components/patrones/Migas";
import { VisorSatelite } from "@/components/naturaleza/VisorSatelite";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import { VolverDesde } from "@/components/naturaleza/app/Volver";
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
    <VisorSatelite
      lugares={lugares}
      focos={focos}
      ayer={ayerEnLima()}
      inicial={lugar}
      capaInicial={capa}
      zona={area?.bbox}
      encabezado={
        <header className="mb-4 border-b border-line pb-4">
          <VolverDesde className="mb-3" />
          <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Satélite" }]} />
          <div className="mt-2 flex items-start gap-3">
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
              <IconoPixel nombre="satelite" tamano={20} />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink">El Perú desde el satélite</h1>
              <p className="mt-0.5 text-meta leading-snug text-inkSoft">Cualquier lugar, de 1985 a hoy. Compara fechas con la cortina y prende las capas.</p>
            </div>
          </div>
        </header>
      }
    />
  );
}
