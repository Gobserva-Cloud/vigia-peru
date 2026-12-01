import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Check, CircleDashed, Minus, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export type TonoRevision = "bien" | "ojo" | "pendiente" | "neutro";

const TONO: Record<TonoRevision, { caja: string; chip: string; texto: string; Marca: LucideIcon }> = {
  bien: { caja: "bg-moss/10 text-mossTexto", chip: "bg-moss/10 text-mossTexto", texto: "Bien", Marca: Check },
  ojo: { caja: "bg-crimson-soft text-crimsonTexto", chip: "bg-crimson-soft text-crimsonTexto", texto: "Ojo", Marca: TriangleAlert },
  pendiente: { caja: "bg-amber-soft text-amberTexto", chip: "bg-amber-soft text-amberTexto", texto: "Falta un paso", Marca: CircleDashed },
  neutro: { caja: "bg-paperSoft text-inkSoft", chip: "bg-paperSoft text-inkSoft", texto: "Sin dato", Marca: Minus },
};

export interface FilaRevision {
  clave: string;
  Icono: LucideIcon;
  tono: TonoRevision;
  pregunta: string;
  respuesta: ReactNode;
  detalle?: ReactNode;
}

/**
 * La revisión de una colegiatura (Gobserva Salud, 2026-12-01; el usuario quería que alguien mayor no tenga que hacer
 * «tantos pasos»): lo que revisamos solos en las fuentes abiertas, fila por fila, como una lista que se va marcando.
 * Cada fila espera su turno con tres píxeles que titilan y su marca (bien, ojo, falta un paso, sin dato) aparece con un
 * salto; arriba, la barra se llena a pasos. Las respuestas ya están en la página desde el servidor: el movimiento sólo
 * cuenta el recorrido (globals.css, «Salud para todos») y con movimiento reducido se ve todo quieto.
 */
export function Revision({ titulo, filas, acciones, className }: { titulo: ReactNode; filas: FilaRevision[]; acciones?: ReactNode; className?: string }) {
  const hechas = filas.filter((f) => f.tono !== "pendiente").length;
  const faltan = filas.length - hechas;
  return (
    <section
      aria-labelledby="revision-t"
      className={cn("sal-revisa min-w-0 overflow-hidden rounded-2xl border border-line bg-paper", className)}
      style={{ "--n": filas.length } as CSSProperties}
    >
      <header className="border-b border-line px-4 pb-3 pt-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h2 id="revision-t" className="min-w-0 font-display text-bloque font-bold leading-snug text-ink">
            {titulo}
          </h2>
          {acciones}
        </div>
        <p className="relative mt-1 text-meta font-semibold text-inkSoft" aria-live="polite">
          <span className="sal-estado-a">Revisando las fuentes abiertas…</span>
          <span className="sal-estado-b absolute left-0 top-0 text-mossTexto">
            Revisión lista: {hechas === 1 ? "1 respuesta" : `${hechas} respuestas`}
            {faltan ? `, ${faltan === 1 ? "falta 1 paso tuyo" : `faltan ${faltan} pasos tuyos`}` : ""}
          </span>
        </p>
        <div aria-hidden className="mt-2.5 h-2 overflow-hidden rounded-sm bg-paperDeep">
          <div className="sal-barra h-full" />
        </div>
      </header>
      <ol className="divide-y divide-line">
        {filas.map((f, i) => {
          const t = TONO[f.tono];
          return (
            <li key={f.clave} className="sal-fila flex gap-3.5 px-4 py-4 sm:px-5" style={{ "--i": i } as CSSProperties}>
              <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-paperSoft text-inkSoft">
                <span aria-hidden className="sal-espera text-granate">
                  <span />
                  <span />
                  <span />
                </span>
                <span className={cn("sal-hecho grid h-full w-full place-items-center rounded-xl", t.caja)}>
                  <f.Icono size={19} aria-hidden />
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <p className="text-meta font-semibold text-inkSoft">{f.pregunta}</p>
                  <span className={cn("sal-hecho inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-rotulo font-bold", t.chip)}>
                    <t.Marca size={12} aria-hidden strokeWidth={3} />
                    {t.texto}
                  </span>
                </div>
                <div className="sal-respuesta">
                  <p className="mt-0.5 text-cuerpo font-bold leading-snug text-ink">{f.respuesta}</p>
                  {f.detalle}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
