import type { Metadata } from "next";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { ExploradorDatos, type ConjuntoVista } from "@/components/naturaleza/piezas/ExploradorDatos";
import { Tablero } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { CONJUNTOS, type Conjunto } from "@/lib/naturaleza/conjuntos";
import { fechaCorta } from "@/lib/naturaleza/datos";

export const metadata: Metadata = {
  title: "Datos para descargar",
  description:
    "Todos los datos de Gobserva Naturaleza en CSV, listos para Excel: alertas de deforestación, minería, áreas protegidas, focos de calor, sanciones y cómo votó el Congreso. Con su fuente, su licencia, sus primeras filas y cómo citarlos.",
  alternates: { canonical: urlCanonica("naturaleza", "/datos") },
};

export const revalidate = 3600;

const ICONO: Record<Conjunto["tema"], NombreIconoPixel> = { "Territorios indígenas": "lugar", Mar: "satelite", Bosques: "deforestacion", Minería: "mineria", "Áreas protegidas": "areas", "Flora y fauna": "flora", Incendios: "incendios", Sanciones: "quien", "Leyes y Congreso": "normas" };
/** Cómo se lee un antiguo enlace a un tema (#mineria) o un tema en la dirección (?tema=Minería). */
const ancla = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z]+/g, "-");
const celda = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return s.length > 60 ? `${s.slice(0, 57)}...` : s;
};

/**
 * Datos para descargar (Gobserva Naturaleza; rehecha el 2026-11-30): los conjuntos se exploran por tema y uno a la vez,
 * con sus primeras filas a la vista (components/naturaleza/piezas/ExploradorDatos.tsx). Debajo, lo mismo para programas y
 * agentes. En la barra, las tres cosas a mirar antes de usar un dato.
 */
export default async function Datos(props: { searchParams?: Promise<{ tema?: string; c?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const temas = [...new Set(CONJUNTOS.map((c) => c.tema))];
  const conjuntos: ConjuntoVista[] = CONJUNTOS.map((c) => {
    const filas = c.filas();
    return {
      clave: c.clave,
      titulo: c.titulo,
      tema: c.tema,
      que: c.que,
      fuente: c.fuente,
      licencia: c.licencia,
      fecha: c.fecha || null,
      fechaTexto: c.fecha ? fechaCorta(c.fecha) : null,
      columnas: c.columnas,
      filas: filas.length,
      muestra: filas.slice(0, 5).map((f) => f.map(celda)),
    };
  });
  const total = conjuntos.reduce((t, x) => t + x.filas, 0);
  const hoy = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
  const temaInicial = temas.find((t) => t === searchParams?.tema || ancla(t) === searchParams?.tema);

  return (
    <Tablero
      ruta="/datos"
      base={base}
      icono="fuentes"
      titulo="Datos para descargar"
      bajada="Todo lo que ves en los mapas, en tablas que abre Excel. Sin cuenta y sin pedir permiso."
      cifras={[
        { valor: conjuntos.length, etiqueta: "conjuntos de datos", tono: "acento" },
        { valor: numero(total), etiqueta: "filas en total" },
      ]}
      lateral={
        <ul className="space-y-2">
          {(
            [
              ["fuentes", "Cita la fuente original", "Geobosques, el SERNANP, la NASA o el Congreso hicieron el dato. Cada conjunto la dice."],
              ["alerta", "Mira la fecha", "Cada conjunto dice hasta cuándo llega. Se actualizan cuando la fuente publica."],
              ["explorar", "Lee qué mide", "Una alerta no es una hectárea y un foco de calor no siempre es un incendio."],
            ] as const
          ).map(([icono, t, d]) => (
            <li key={t} className="flex gap-2.5 rounded-xl border border-line p-3">
              <IconoPixel nombre={icono} tamano={15} className="mt-0.5 shrink-0 text-granate" />
              <span>
                <b className="block text-meta font-semibold text-ink">{t}</b>
                <span className="text-micro leading-relaxed text-inkSoft">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      }
      pie={<>Los datos son de sus fuentes; Gobserva sólo los ordena. Revisa la licencia de cada conjunto antes de republicar.</>}
    >
      <div className="space-y-8">
        <section aria-labelledby="t-conjuntos">
          <h2 id="t-conjuntos" className="font-display text-seccion font-bold leading-tight text-ink">
            Elige un tema y un conjunto
          </h2>
          <p className="mb-3 mt-0.5 text-meta text-inkSoft">Antes de bajarlo, mira sus primeras filas y sus columnas.</p>
          <ExploradorDatos
            temas={temas.map((t) => ({ tema: t, icono: ICONO[t] }))}
            conjuntos={conjuntos}
            inicial={{ tema: temaInicial, c: searchParams?.c }}
            base={base}
            hoyTexto={fechaCorta(hoy)}
            anio={hoy.slice(0, 4)}
          />
        </section>

        <section aria-labelledby="t-programas" className="overflow-hidden rounded-2xl border border-line bg-paper">
          <header className="flex items-start gap-3 border-b border-line px-4 py-3.5 sm:px-5">
            <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
              <IconoPixel nombre="satelite" tamano={18} />
            </span>
            <div>
              <h2 id="t-programas" className="font-display text-bloque font-bold leading-snug text-ink">
                Para programas y agentes
              </h2>
              <p className="text-micro text-inkSoft">Lo mismo en JSON, con CORS abierto. Es la base para conectar un asistente (MCP).</p>
            </div>
          </header>
          <ul className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
            {(
              [
                ["Servidor MCP", "Veinticuatro herramientas para un asistente: fichas, barcos, permisos, concesiones mineras y sus titulares, series y tablas.", "/mcp"],
                ["El catálogo", "Qué conjuntos hay, sus columnas, y las leyes con su historia.", "/datos/catalogo"],
                ["La API, descrita", "OpenAPI 3.1, lista para un cliente o un cuaderno.", "/datos/openapi"],
                ["Cada tabla", "Agrega formato=json; pagina con limite y desde.", "/datos/areas-protegidas?formato=json&limite=5"],
              ] as const
            ).map(([t, d, r]) => (
              <li key={t} className="p-4 sm:[&:nth-child(n+3)]:border-t sm:[&:nth-child(n+3)]:border-line xl:[&:nth-child(n+3)]:border-t-0">
                <b className="block text-dato font-semibold text-ink">{t}</b>
                <span className="mt-0.5 block text-micro leading-relaxed text-inkSoft">{d}</span>
                <a href={rutaEn(base, r)} className="mt-1.5 block break-all font-mono text-micro text-granate hover:underline">
                  {r.startsWith("/datos/areas") ? r : `naturaleza.gobserva.cloud${r}`}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Tablero>
  );
}
