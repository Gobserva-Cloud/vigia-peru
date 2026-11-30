import type { Metadata } from "next";
import Link from "next/link";
import { CopiarTexto } from "@/components/naturaleza/app/CopiarTexto";
import { Elegir } from "@/components/naturaleza/app/Elegir";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import { Fecha, Tablero } from "@/components/naturaleza/app/ui";
import { RecordarVista } from "@/components/naturaleza/app/Volver";
import { ResumenFrescura } from "@/components/naturaleza/app/Cifra";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { fechaCorta } from "@/lib/naturaleza-datos";
import { novedades, novedadesComoTexto, type Novedad } from "@/lib/naturaleza-hoy";
import { hoyLima } from "@/lib/naturaleza-procedencia-servidor";
import { cn } from "@/lib/utils";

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
const PLACA: Record<string, string> = {
  acento: "bg-granate-50 text-granate",
  fuego: "bg-[rgb(var(--nat-fuego)/0.12)] text-[rgb(var(--nat-fuego))]",
  oro: "bg-[rgb(var(--nat-oro)/0.14)] text-[rgb(var(--nat-oro))]",
  perdida: "bg-[rgb(var(--nat-perdida-3)/0.12)] text-[rgb(var(--nat-perdida-3))]",
};

/** Cuánto hace que llegó un dato, en palabras, y en cuántos de cinco cuadros de frescura. */
function haceCuanto(fecha: string, hoy: string): { texto: string; cuadros: number } {
  const d = Math.max(0, Math.round((Date.parse(hoy) - Date.parse(fecha)) / 864e5));
  const texto = d === 0 ? "hoy" : d === 1 ? "ayer" : d < 14 ? `hace ${d} días` : d < 60 ? `hace ${Math.round(d / 7)} semanas` : `hace ${Math.round(d / 30)} meses`;
  return { texto, cuadros: d <= 2 ? 5 : d <= 7 ? 4 : d <= 31 ? 3 : d <= 90 ? 2 : 1 };
}

function Frescor({ cuadros }: { cuadros: number }) {
  return (
    <span aria-hidden className="flex gap-[2px]">
      {Array.from({ length: 5 }, (_, k) => (
        <span key={k} className={cn("h-2 w-2 rounded-[1px]", k < cuadros ? (cuadros <= 2 ? "bg-[rgb(var(--nat-fuego))]" : "bg-granate") : "bg-paperDeep")} />
      ))}
    </span>
  );
}

/**
 * Lo último (Gobserva Naturaleza; rehecha el 2026-11-30, el usuario: «que dé feedback visual… que permita explorar»): a la
 * izquierda una baldosa por tema con su cifra y cuánto hace que llegó (cinco cuadros de frescura); a la derecha, el tema
 * elegido entero: su titular, los datos que llevan a su ficha, la advertencia para no leerla mal y a dónde ir. «Anterior»
 * y «Siguiente» recorren los temas. En la barra, copiar todo como texto y el canal RSS.
 */
export default async function Hoy(props: { searchParams?: Promise<{ ver?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const hoy = hoyLima();
  const todas = novedades();
  const porFecha = [...todas].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const masNueva = porFecha[0];
  const ruta = rutaEn(base, "/hoy");
  const enlace = (n: Novedad, r: string) => rutaEn(base, `${r}${r.includes("?") ? "&" : "?"}desde=hoy`);

  return (
    <Tablero
      ruta="/hoy"
      base={base}
      icono="alerta"
      titulo="Lo último"
      bajada="Lo más reciente de cada fuente, con su fecha. Para saber qué cambió sin recorrer todo el sitio."
      lateral={
        <div className="space-y-3">
          <ResumenFrescura base={base} />
          <div className="rounded-xl border border-line bg-paperSoft p-3">
            <p className="text-meta font-semibold text-ink">Para un informe o un boletín</p>
            <p className="mt-1 text-micro leading-relaxed text-inkSoft">Copia todos los temas como texto, con la fecha y la fuente de cada cifra.</p>
            <div className="mt-2">
              <CopiarTexto texto={novedadesComoTexto("https://naturaleza.gobserva.cloud")} etiqueta="Copiar el resumen" />
            </div>
            <p className="mt-3 border-t border-line pt-3 text-meta font-semibold text-ink">Para seguirlo sin entrar</p>
            <p className="mt-1 text-micro leading-relaxed text-inkSoft">Agrega este canal a tu lector de RSS: avisa cuando una fuente trae un dato nuevo.</p>
            <a href={`${ruta}.xml`} className="nat-boton mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-meta font-semibold text-ink hover:border-granate/50">
              Canal RSS de lo último
            </a>
          </div>
        </div>
      }
      pie={<>El dato más nuevo es del {fechaCorta(masNueva.fecha)}. Cada fuente publica a su ritmo: cada tema dice hasta cuándo llega.</>}
    >
      <RecordarVista />
      <h2 className="font-display text-seccion font-bold leading-tight text-ink">{todas.length} temas, del más fresco al más viejo</h2>
      <p className="mb-3 mt-0.5 text-meta text-inkSoft">Los cuadros de cada tema dicen cuánto hace que llegó su dato. Elige uno.</p>
      <Elegir
        param="ver"
        inicial={searchParams?.ver ?? masNueva.clave}
        nombre="Los temas"
        pasos
        claseRaiz="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"
        claseLista="grid grid-cols-2 content-start gap-2"
        claseDetalle="xl:sticky xl:top-24 xl:self-start"
        opciones={porFecha.map((n) => {
          const h = haceCuanto(n.fecha, hoy);
          return {
            clave: n.clave,
            etiqueta: n.tema,
            boton: (
              <span className="flex h-full flex-col p-3">
                <span className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-md", PLACA[n.tono])}>
                      <IconoPixel nombre={n.icono} tamano={14} />
                    </span>
                    <span className="truncate text-meta font-semibold text-ink">{n.tema}</span>
                  </span>
                  <Frescor cuadros={h.cuadros} />
                </span>
                <span className={cn("mt-2.5 block font-display text-cifra font-bold leading-none tabular-nums", TEXTO[n.tono])}>{n.cifra}</span>
                <span className="mt-1 line-clamp-2 text-micro leading-snug text-inkSoft">{n.cuenta}</span>
                <span className="mt-auto pt-2 font-mono text-micro text-inkSoft">{h.texto}</span>
              </span>
            ),
            detalle: (
              <article className="overflow-hidden rounded-2xl border border-line bg-paper">
                <header className="flex items-start gap-3 border-b border-line px-4 py-3.5 sm:px-5">
                  <span aria-hidden className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", PLACA[n.tono])}>
                    <IconoPixel nombre={n.icono} tamano={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-bloque font-bold leading-snug text-ink">{n.tema}</h3>
                    <p className="text-micro text-inkSoft">{n.fuente}</p>
                  </div>
                  <Fecha>{fechaCorta(n.fecha)}</Fecha>
                </header>
                <div className="p-4 sm:p-5">
                  <p className={cn("font-display text-titulo font-bold leading-none tabular-nums", TEXTO[n.tono])}>{n.cifra}</p>
                  <p className="mt-1.5 text-meta text-inkSoft">{n.cuenta}</p>
                  <p className="mt-4 font-display text-bloque font-bold leading-snug text-ink">{n.titular}</p>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {n.datos.map((d) => {
                      const dentro = (
                        <>
                          <span className="block font-mono text-dato font-semibold tabular-nums text-ink">{d.valor}</span>
                          <span className="mt-0.5 flex items-center justify-between gap-2 text-micro leading-snug text-inkSoft">
                            <span className="min-w-0">{d.texto}</span>
                            {d.ruta ? <IconoPixel nombre="flecha" tamano={10} className="shrink-0 text-granate transition-transform duration-150 group-hover:translate-x-0.5" /> : null}
                          </span>
                        </>
                      );
                      return (
                        <li key={d.texto} className="min-w-0">
                          {d.ruta ? (
                            <Link href={enlace(n, d.ruta)} className="nat-boton gs-mira group block h-full rounded-xl border border-line bg-paperSoft px-3 py-2.5 hover:border-granate/60">
                              {dentro}
                            </Link>
                          ) : (
                            <div className="h-full rounded-xl border border-line px-3 py-2.5">{dentro}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {n.ojo ? (
                    <p className="mt-3 flex gap-2 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
                      <IconoPixel nombre="alerta" tamano={13} className="mt-0.5 shrink-0 text-granate" />
                      <span>{n.ojo}</span>
                    </p>
                  ) : null}
                  <Link href={enlace(n, n.ruta)} className="nat-boton group mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
                    {n.enlace} <IconoPixel nombre="flecha" tamano={11} className="transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </article>
            ),
          };
        })}
      />
    </Tablero>
  );
}
