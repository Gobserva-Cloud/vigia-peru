import type { Metadata } from "next";
import Link from "next/link";
import { Frescura } from "@/components/naturaleza/app/Cifra";
import { Caja, Tablero } from "@/components/naturaleza/app/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { fechaCorta } from "@/lib/naturaleza-datos";
import { LECTURA } from "@/lib/naturaleza-lectura";
import { FRECUENCIA_TEXTO } from "@/lib/naturaleza-procedencia";
import { PROCEDENCIAS } from "@/lib/naturaleza-procedencia-servidor";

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

/**
 * «Cómo leer los datos» (v2, Fase 4): qué mide cada cifra, con qué detalle y qué no puede decir, junto a su fecha y su
 * frescura. Reúne los avisos que estaban repartidos por el sitio y un glosario corto.
 */
export default async function ComoLeer() {
  const base = await baseProducto("naturaleza");
  const filas = PROCEDENCIAS.filter((p) => LECTURA[p.clave]);
  return (
    <Tablero
      icono="fuentes"
      titulo="Cómo leer los datos"
      bajada="Qué mide cada cifra, con qué detalle y qué no puede decir."
      cifras={[
        { valor: filas.length, etiqueta: "cifras explicadas", tono: "acento" },
        { valor: GLOSARIO.length, etiqueta: "palabras en el glosario" },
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
        <Caja id="cifras" icono="fuentes" titulo="Cada cifra" meta="Qué mide, con qué detalle y su límite. A la derecha, hasta qué fecha llega y si va al día." cuerpo="p-2" className="scroll-mt-24">
          <ul>
            {filas.map((p) => {
              const l = LECTURA[p.clave]!;
              return (
                <li key={p.clave} id={p.clave} className="scroll-mt-24 rounded-xl px-3 py-3 target:bg-granate-50">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="font-display text-bloque font-bold text-ink">{p.que}</h3>
                    <span className="flex flex-wrap items-center gap-1.5 font-mono text-micro text-inkSoft">
                      al {fechaCorta(p.corte)} <Frescura clave={p.clave} />
                    </span>
                  </div>
                  <dl className="mt-1.5 grid gap-x-4 gap-y-1 text-meta leading-relaxed sm:grid-cols-[7rem_minmax(0,1fr)]">
                    <dt className="font-semibold text-ink">Qué mide</dt>
                    <dd className="text-inkSoft">{l.mide}</dd>
                    <dt className="font-semibold text-ink">Con qué detalle</dt>
                    <dd className="text-inkSoft">
                      {l.detalle} Se actualiza {FRECUENCIA_TEXTO[p.frecuencia]}.
                    </dd>
                    <dt className="font-semibold text-ink">Su límite</dt>
                    <dd className="text-inkSoft">{l.limite}</dd>
                  </dl>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center text-micro font-semibold text-granate underline-offset-2 hover:underline">
                    {p.fuente}
                  </a>
                </li>
              );
            })}
          </ul>
        </Caja>

        <Caja id="glosario" icono="normas" titulo="Glosario" className="scroll-mt-24">
          <dl className="grid gap-3 sm:grid-cols-2">
            {GLOSARIO.map(([t, d]) => (
              <div key={t} className="rounded-xl border border-line bg-paperSoft p-3.5">
                <dt className="font-display text-bloque font-bold text-ink">{t}</dt>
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
