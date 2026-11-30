import type { Metadata } from "next";
import Link from "next/link";
import { CopiarTexto } from "@/components/naturaleza/app/CopiarTexto";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import { Caja, Chip, Fecha, Tablero, type Tono } from "@/components/naturaleza/app/ui";
import { RecordarVista } from "@/components/naturaleza/app/Volver";
import { ResumenFrescura } from "@/components/naturaleza/app/Cifra";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { fechaCorta } from "@/lib/naturaleza-datos";
import { novedades, novedadesComoTexto } from "@/lib/naturaleza-hoy";

export const metadata: Metadata = {
  title: "Lo último: bosque, fuego, minería y normas",
  description: "Lo más reciente de cada fuente de Gobserva Naturaleza en una página: alertas de bosque, focos de calor, minería, áreas protegidas, normas y sanciones, con su fecha y su fuente, listo para copiar.",
  alternates: { canonical: urlCanonica("naturaleza", "/hoy"), types: { "application/atom+xml": urlCanonica("naturaleza", "/hoy.xml") } },
};

export const revalidate = 3600;

const TEXTO: Record<string, string> = {
  acento: "text-granate",
  fuego: "text-[rgb(var(--nat-fuego))]",
  oro: "text-[rgb(var(--nat-oro))]",
  perdida: "text-[rgb(var(--nat-perdida-3))]",
};

/**
 * Lo último (Gobserva Naturaleza, 2026-11-28): una caja por tema con la cifra más reciente, su titular, tres o cuatro
 * datos que llevan a su ficha, la advertencia para no leerla mal, la fecha y la fuente. A la izquierda, el índice y el
 * botón para copiar todo como texto con sus fuentes (para un informe, un boletín o una clase).
 */
export default async function Hoy(props: { searchParams?: Promise<{ ver?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const todas = novedades();
  const activa = todas.find((n) => n.clave === searchParams?.ver) ?? null;
  const visibles = activa ? [activa] : todas;
  const ruta = rutaEn(base, "/hoy");
  const masNueva = [...todas].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];

  return (
    <Tablero
      ruta="/hoy"
      base={base}
      icono="alerta"
      titulo="Lo último"
      bajada="Lo más reciente de cada fuente, con su fecha. Para saber qué cambió sin recorrer todo el sitio."
      cifras={todas.slice(0, 4).map((n) => ({ valor: n.cifra, etiqueta: n.cuenta, tono: n.tono as Tono }))}
      navTitulo="Qué tema ver"
      nav={[
        { href: ruta, texto: "Todo", icono: "explorar", activa: !activa },
        ...todas.map((n) => ({ href: `${ruta}?ver=${n.clave}`, texto: n.tema, icono: n.icono, cuenta: fechaCorta(n.fecha).replace(/ \d{4}$/, ""), activa: activa?.clave === n.clave })),
      ]}
      lateral={
        <div className="rounded-xl border border-line bg-paperSoft p-3">
          <p className="text-micro font-semibold text-inkSoft">Para un informe o un boletín</p>
          <p className="mt-1 text-micro leading-relaxed text-inkSoft">Copia todo como texto, con la fecha y la fuente de cada cifra.</p>
          <div className="mt-2">
            <CopiarTexto texto={novedadesComoTexto("https://naturaleza.gobserva.cloud")} etiqueta="Copiar el resumen" />
          </div>
          <p className="mt-3 border-t border-line pt-3 text-micro font-semibold text-inkSoft">Para seguirlo sin entrar</p>
          <p className="mt-1 text-micro leading-relaxed text-inkSoft">Agrega este canal a tu lector de RSS: avisa cuando una fuente trae un dato nuevo.</p>
          <a href={`${ruta}.xml`} className="nat-boton mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-meta font-semibold text-ink hover:border-granate/50">
            Canal RSS de lo último
          </a>
        </div>
      }
      pie={<>El dato más nuevo es del {fechaCorta(masNueva.fecha)}. Cada fuente publica a su ritmo: la fecha de cada caja dice hasta cuándo llega.</>}
    >
      <RecordarVista />
      <ResumenFrescura base={base} className="mb-4" />
      <div className="grid gap-4 xl:grid-cols-2">
        {visibles.map((n) => (
          <Caja key={n.clave} icono={n.icono} tono={n.tono as Tono} titulo={n.tema} meta={n.fuente} accion={<Fecha>{fechaCorta(n.fecha)}</Fecha>} className={activa ? "xl:col-span-2" : undefined}>
            <p className={`font-display text-cifra font-bold leading-none tabular-nums sm:text-titulo ${TEXTO[n.tono]}`}>{n.cifra}</p>
            <p className="mt-1.5 text-meta text-inkSoft">{n.cuenta}</p>
            <h3 className="mt-3 font-display text-cuerpo font-bold leading-snug text-ink">{n.titular}</h3>
            <dl className="mt-3 divide-y divide-line rounded-xl border border-line">
              {n.datos.map((d) => (
                <div key={d.texto} className="flex min-h-11 items-center justify-between gap-3 px-3 py-1.5">
                  <dt className="min-w-0 text-meta text-ink">
                    {d.ruta ? (
                      <Link href={rutaEn(base, `${d.ruta}${d.ruta.includes("?") ? "&" : "?"}desde=hoy`)} className="font-semibold underline-offset-2 hover:text-granate hover:underline">
                        {d.texto}
                      </Link>
                    ) : (
                      d.texto
                    )}
                  </dt>
                  <dd className="shrink-0 text-right font-mono text-rotulo tabular-nums text-ink">{d.valor}</dd>
                </div>
              ))}
            </dl>
            {n.ojo ? (
              <p className="mt-3 flex gap-2 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
                <IconoPixel nombre="alerta" tamano={13} className="mt-0.5 shrink-0 text-granate" />
                <span>{n.ojo}</span>
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link href={rutaEn(base, `${n.ruta}${n.ruta.includes("?") ? "&" : "?"}desde=hoy`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                {n.enlace} <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
              </Link>
              {!activa ? (
                <Link href={`${ruta}?ver=${n.clave}`} className="inline-flex min-h-11 items-center px-2 text-meta font-semibold text-granate hover:underline">
                  Sólo este tema
                </Link>
              ) : (
                <Chip tono="neutro">Fuente: {n.fuente}</Chip>
              )}
            </div>
          </Caja>
        ))}
      </div>
    </Tablero>
  );
}
