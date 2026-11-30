import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { Frescura } from "@/components/naturaleza/piezas/Cifra";
import { Caja, Tablero } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { LECTURA } from "@/lib/naturaleza/lectura";
import { FRECUENCIA_TEXTO, frescura } from "@/lib/naturaleza/procedencia";
import { PROCEDENCIAS, hoyLima } from "@/lib/naturaleza/procedencia-servidor";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Cómo leer los datos",
  description: "Qué mide cada cifra de Gobserva Naturaleza, con qué detalle, con cuánto retraso y qué no puede decir: alertas, hectáreas, focos de calor, minería, manchas de petróleo, barcos y más.",
  alternates: { canonical: urlCanonica("naturaleza", "/como-leer") },
};

export const revalidate = 3600;

const GLOSARIO: [string, string][] = [
  ["Hectárea", "Un cuadrado de 100 metros de lado. Una cancha de fútbol mide 0,714 hectáreas."],
  ["Fecha de corte", "Hasta qué día llegan los datos de una fuente. No es el día en que se consultó."],
  ["Al día o con retraso", "Compara la fecha de corte con lo que esa fuente suele tardar en actualizarse."],
  ["Ubigeo", "El código del INEI de un lugar: dos cifras para la región, cuatro para la provincia y seis para el distrito."],
  ["200 millas", "La franja de mar bajo dominio del Perú, unos 370 km desde la costa."],
  ["AIS", "La señal de radio con la que un barco transmite su posición. Es pública."],
  ["REINFO", "El registro de quienes están en proceso de formalizar su actividad minera."],
];

/** El tema de cada cifra, con su ícono y la sección del sitio donde se ve. */
const TEMA: Record<string, { tema: string; icono: NombreIconoPixel; ruta: string }> = {
  alertas: { tema: "Bosque", icono: "deforestacion", ruta: "/deforestacion" },
  "bosque-ha": { tema: "Bosque", icono: "deforestacion", ruta: "/deforestacion/hectareas" },
  caminos: { tema: "Bosque", icono: "deforestacion", ruta: "/deforestacion" },
  focos: { tema: "Fuego", icono: "incendios", ruta: "/incendios" },
  "mineria-satelite": { tema: "Minería", icono: "mineria", ruta: "/mineria-ilegal" },
  "mineria-sitios": { tema: "Minería", icono: "mineria", ruta: "/mineria-ilegal" },
  reinfo: { tema: "Minería", icono: "mineria", ruta: "/mineria-ilegal" },
  aportes: { tema: "Minería", icono: "mineria", ruta: "/aportes" },
  areas: { tema: "Áreas y territorios", icono: "areas", ruta: "/areas-protegidas" },
  territorios: { tema: "Áreas y territorios", icono: "lugar", ruta: "/territorios-indigenas" },
  especies: { tema: "Vida silvestre", icono: "flora", ruta: "/flora-y-fauna" },
  "especies-oficial": { tema: "Vida silvestre", icono: "flora", ruta: "/flora-y-fauna" },
  "mar-manchas": { tema: "Mar", icono: "satelite", ruta: "/mar?ver=manchas-tabla" },
  "mar-anchoveta": { tema: "Mar", icono: "ave", ruta: "/mar?ver=pesca" },
  "mar-temperatura": { tema: "Mar", icono: "satelite", ruta: "/mar?ver=temperatura" },
  "mar-barcos": { tema: "Mar", icono: "satelite", ruta: "/mar?ver=entran" },
  sanciones: { tema: "Sanciones y leyes", icono: "quien", ruta: "/quien-incumple" },
  normas: { tema: "Sanciones y leyes", icono: "normas", ruta: "/normas" },
  metas: { tema: "Sanciones y leyes", icono: "normas", ruta: "/normas" },
  votaciones: { tema: "Sanciones y leyes", icono: "normas", ruta: "/normas?ver=votos" },
};

/**
 * «Cómo leer los datos» (v2; rehecha el 2026-11-30, el usuario: «sólo apila texto arriba y abajo»): a la izquierda las
 * cifras del sitio agrupadas por tema, con un punto que dice si van al día; a la derecha la elegida, con qué mide, con qué
 * detalle y su límite lado a lado, su fecha y a dónde ir a verla. Abajo, el glosario en tarjetas.
 */
export default async function ComoLeer(props: { searchParams?: Promise<{ c?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const hoy = hoyLima();
  const filas = PROCEDENCIAS.filter((p) => LECTURA[p.clave]);
  const elegida = filas.find((p) => p.clave === searchParams?.c) ?? filas[0];
  const l = LECTURA[elegida.clave]!;
  const temaDe = (clave: string) => TEMA[clave] ?? { tema: "Otros", icono: "fuentes" as NombreIconoPixel, ruta: "/fuentes" };
  const grupos = [...new Set(filas.map((p) => temaDe(p.clave).tema))].map((tema) => ({ tema, filas: filas.filter((p) => temaDe(p.clave).tema === tema) }));
  const alDia = filas.filter((p) => frescura(p, hoy).estado === "al-dia").length;
  const te = temaDe(elegida.clave);

  return (
    <Tablero
      ruta="/como-leer"
      base={base}
      icono="fuentes"
      titulo="Cómo leer los datos"
      bajada="Qué mide cada cifra, con qué detalle y qué no puede decir. Elige una."
      cifras={[
        { valor: filas.length, etiqueta: "cifras explicadas", tono: "acento" },
        { valor: `${alDia} de ${filas.length}`, etiqueta: "van al día con su fuente" },
      ]}
      navTitulo="En esta página"
      nav={[
        { href: "#cifras", texto: "Cada cifra", icono: "fuentes" },
        { href: "#glosario", texto: "Glosario", icono: "normas" },
        { href: rutaEn(base, "/fuentes#frescura"), texto: "Qué tan al día está cada dato", icono: "alerta" },
        { href: rutaEn(base, "/aprende"), texto: "Para el aula", icono: "play" },
      ]}
      pie={<>Ninguna cifra del sitio está escrita a mano: cada una sale de un archivo generado desde su fuente, con su fecha.</>}
    >
      <div className="space-y-4">
        <section id="cifras" aria-label="Cada cifra" className="grid scroll-mt-24 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <nav aria-label="Las cifras del sitio" className="order-2 min-w-0 space-y-3 rounded-2xl border border-line bg-paper p-3 lg:order-none">
            {grupos.map((g) => (
              <div key={g.tema}>
                <p className="px-1.5 text-micro font-semibold text-inkSoft">{g.tema}</p>
                <ul className="mt-1 grid grid-cols-2 gap-1">
                  {g.filas.map((p) => {
                    const activa = p.clave === elegida.clave;
                    const ok = frescura(p, hoy).estado === "al-dia";
                    return (
                      <li key={p.clave} className="min-w-0">
                        <Link href={rutaEn(base, `/como-leer?c=${p.clave}#cifras`)} scroll={false} aria-current={activa ? "true" : undefined} className={cn("nat-boton flex h-full min-h-10 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-micro font-semibold leading-tight", activa ? "bg-granate text-paper" : "text-ink hover:bg-paperSoft")}>
                          <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-[1px]", ok ? (activa ? "bg-paper" : "bg-granate") : "bg-[rgb(var(--nat-fuego))]")} />
                          <span className="min-w-0">{p.que}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <p className="flex items-center gap-3 border-t border-line px-1.5 pt-2 text-micro text-inkSoft">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2 w-2 rounded-[1px] bg-granate" /> al día
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2 w-2 rounded-[1px] bg-[rgb(var(--nat-fuego))]" /> con retraso
              </span>
            </p>
          </nav>

          <article key={elegida.clave} className="nat-entra order-1 min-w-0 rounded-2xl border border-line bg-paper p-4 sm:p-5 lg:sticky lg:top-24 lg:order-none lg:self-start" aria-live="polite">
            <div className="flex flex-wrap items-start gap-3">
              <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
                <IconoPixel nombre={te.icono} tamano={22} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">{elegida.que}</h2>
                <p className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-micro text-inkSoft">
                  <span className="rounded-md bg-paperSoft px-1.5 py-0.5 font-sans font-semibold text-ink">{te.tema}</span> Datos al {fechaCorta(elegida.corte)} <Frescura clave={elegida.clave} /> <span>Se actualiza {FRECUENCIA_TEXTO[elegida.frecuencia]}</span>
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {(
                [
                  ["explorar", "Qué mide", l.mide, false],
                  ["satelite", "Con qué detalle", l.detalle, false],
                  ["alerta", "Lo que no dice", l.limite, true],
                ] as const
              ).map(([icono, titulo, texto, ojo]) => (
                <div key={titulo} className={cn("rounded-xl border p-3.5", ojo ? "border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)]" : "border-line bg-paperSoft")}>
                  <p className="flex items-center gap-2 text-dato font-semibold text-ink">
                    <IconoPixel nombre={icono} tamano={14} className={ojo ? "text-[rgb(var(--nat-fuego))]" : "text-granate"} /> {titulo}
                  </p>
                  <p className="mt-1.5 text-meta leading-relaxed text-inkSoft">{texto}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={rutaEn(base, te.ruta)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
                Verla en el sitio <IconoPixel nombre="flecha" tamano={11} />
              </Link>
              <a href={elegida.url} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                <span className="truncate">La fuente: {elegida.fuente}</span>
              </a>
            </div>
          </article>
        </section>

        <Caja id="glosario" icono="normas" titulo="Glosario" meta="Las palabras que más se repiten en el sitio." className="scroll-mt-24">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {GLOSARIO.map(([t2, d]) => (
              <div key={t2} className="rounded-xl border border-line bg-paperSoft p-3.5">
                <dt className="font-display text-bloque font-bold text-ink">{t2}</dt>
                <dd className="mt-1 text-meta leading-relaxed text-inkSoft">{d}</dd>
              </div>
            ))}
          </dl>
          <Link href={rutaEn(base, "/aprende")} className="mt-3 inline-flex min-h-9 items-center text-meta font-semibold text-granate underline-offset-2 hover:underline">
            Más palabras y actividades, en «Para el aula»
          </Link>
        </Caja>
      </div>
    </Tablero>
  );
}
