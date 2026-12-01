import type { Metadata } from "next";
import { ShieldQuestion } from "lucide-react";
import { Migas } from "@/components/patrones/Migas";
import { Ayuda } from "@/components/patrones/Ayuda";
import { PreguntaRapida } from "@/components/salud/asistente/PreguntaRapida";
import { FormColegiatura } from "@/components/salud/medico/FormColegiatura";
import { BotonEscuchar } from "@/components/salud/medico/Escuchar";
import { PreguntaGrande } from "@/components/salud/medico/PreguntaGrande";
import { SelloEjemplo } from "@/components/salud/medico/SelloEjemplo";
import { BotonLetra } from "@/components/gobserva/app/BotonLetra";
import type { NombreSprite } from "@/components/pixel/sprites";
import { Pixel } from "@/components/pixel/Pixel";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";

export const metadata: Metadata = {
  title: "Verifica a tu médico",
  description:
    "Con el número de colegiatura (CMP): revisamos lo que es público (dónde figura como responsable, si es especialista y si sus establecimientos tienen sanciones) y te dejamos en un toque el paso del Colegio Médico.",
  alternates: { canonical: urlCanonica("salud", "/medico") },
};

/** Cómo te ayudamos, en tres pasos cortos: lo que pones tú, lo que revisamos solos y el paso que queda. */
const PASOS: { titulo: string; texto: string; sprite: NombreSprite }[] = [
  { titulo: "Escribes su número", texto: "El de su sello o su receta. No hace falta su nombre.", sprite: "carnet" },
  { titulo: "Revisamos por ti", texto: "Si es especialista, dónde es responsable y si esos lugares tienen sanciones.", sprite: "clinica" },
  { titulo: "Queda un toque", texto: "Si está hábil hoy lo dice el Colegio Médico: te llevamos con el número copiado.", sprite: "escudoCheck" },
];

const LEER =
  "Verifica a tu médico. Escribe el número de su colegiatura: está en su sello y en sus recetas, después de las letras C M P. " +
  "Nosotros revisamos lo que es público: si es especialista, en qué establecimientos figura como responsable y si esos lugares tienen sanciones. " +
  "Si está habilitado hoy lo dice el Colegio Médico: te llevamos con el número copiado. Si no tienes el número, toca «Muéstrale esta pregunta» y enséñale la pantalla al médico.";

/**
 * «Verifica a tu médico» (Gobserva Salud). Rehecha el 2026-12-01 para que la use cualquiera, también quien ve o lee con
 * dificultad (el usuario: «adultos mayores difícilmente pueden hacer tantos pasos»): un solo campo grande, el sello de
 * ejemplo que muestra dónde está el número, «Muéstrale esta pregunta» para pedirlo sin hablar, letra grande y
 * «Escúchalo». La consulta del Colegio Médico no se automatiza (pide cuenta y captcha a propósito): docs/salud/datos.md §4.
 */
export default async function VerificarMedico() {
  const base = await baseProducto("salud");
  return (
    <div className="container-page pb-8 pt-5 sm:pt-8">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/inicio") }, { etiqueta: "Verifica a tu médico" }]} />

      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-balance font-display text-cifra font-bold leading-tight tracking-[-0.015em] text-ink sm:text-titulo">Verifica a tu médico</h1>
          <p className="mt-1.5 max-w-[58ch] text-pretty text-destacado leading-relaxed text-inkSoft">
            Escribe su número de colegiatura. Revisamos lo que es público y te decimos qué falta.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* En la computadora «Letra grande» ya está en la cabecera, con su nombre; en el celular allá es sólo «AA». */}
          <BotonLetra conTexto className="sm:hidden" />
          <BotonEscuchar texto={LEER} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <section aria-label="Escribe el número" className="tarjeta min-w-0 rounded-2xl border border-line bg-paper p-5 sm:p-7">
          <FormColegiatura base={base} grande />
          <div className="mt-6 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center">
            <p className="min-w-0 text-cuerpo text-inkSoft">
              <span className="font-semibold text-ink">¿No tienes el número?</span> Pídeselo al médico o en la recepción.
            </p>
            <PreguntaGrande className="shrink-0 whitespace-nowrap sm:ml-auto" />
          </div>
        </section>

        <section aria-labelledby="donde-t" className="min-w-0 rounded-2xl border border-line bg-paperSoft p-5 sm:p-6">
          <h2 id="donde-t" className="font-display text-bloque font-bold text-ink">
            ¿Dónde está el número?
          </h2>
          <SelloEjemplo className="mt-5" />
          <p className="mt-5 text-cuerpo leading-relaxed text-inkSoft">
            En su <b className="text-ink">sello</b>, en la <b className="text-ink">receta</b> y en su carnet: son las cifras después de «C.M.P.».
          </p>
        </section>
      </div>

      <section aria-labelledby="como-t" className="mt-8">
        <h2 id="como-t" className="flex items-center gap-1.5 font-display text-seccion font-bold leading-tight text-ink">
          Así te ayudamos
          <Ayuda titulo="¿Por qué el último paso no lo hacemos nosotros?">
            La consulta «Conoce a tu médico» del Colegio Médico pide una cuenta y un captcha, y limita las consultas: así lo decidió el
            colegio. No la hacemos con un robot ni copiamos sus datos; te llevamos a ella con el número listo.
          </Ayuda>
        </h2>
        <ol className="gs-lista mt-4 grid gap-3 sm:grid-cols-3">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className={i === 2 ? "flex gap-4 rounded-2xl border border-granate/30 bg-granate-50/60 p-4" : "flex gap-4 rounded-2xl border border-line bg-paper p-4"}>
              <span aria-hidden className="relative grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-paperSoft p-1.5">
                <Pixel nombre={p.sprite} escala={3} animado={false} className="max-h-full max-w-full" />
                <span className="absolute -left-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-granate font-mono text-dato font-bold text-paper">{i + 1}</span>
              </span>
              <div className="min-w-0">
                <h3 className="text-bloque font-bold leading-snug text-ink">{p.titulo}</h3>
                <p className="mt-1 text-cuerpo leading-relaxed text-inkSoft">{p.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-2 text-meta leading-snug text-mute">
          <ShieldQuestion size={15} aria-hidden className="mt-0.5 shrink-0" />
          No mostramos nombres ni documentos de los profesionales: sólo su colegio, su colegiatura y su RNE.
        </p>
        <PreguntaRapida base={base} pregunta="¿Cómo verifico si un médico está habilitado?" className="sm:max-w-sm" />
      </div>
    </div>
  );
}
