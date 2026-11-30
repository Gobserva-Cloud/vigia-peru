import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { Chip, Fecha } from "./ui";

/**
 * Cómo votó el Congreso una ley (Gobserva Naturaleza): el resultado en una barra de cuadros (un cuadro por congresista, a
 * favor, en contra, abstención), el voto de cada bancada en filas y, plegada, la lista nominal por bancada. Los datos salen
 * del documento oficial de asistencia y votación del Pleno (data/naturaleza/votaciones.json). Son actos públicos de
 * funcionarios elegidos: se nombran tal como figuran en el acta. Server-safe.
 */

export interface Voto {
  congresista: string;
  bancada: string;
  voto: "si" | "no" | "abstencion" | "otro";
}
export interface VotacionDatos {
  fecha: string;
  etapa: string;
  asunto: string;
  resultado: { si: number; no: number; abstencion: number; otros?: Record<string, number> };
  fuente: { nombre: string; url: string };
  votos?: Voto[];
}

const COLOR: Record<Voto["voto"], string> = {
  si: "rgb(var(--granate))",
  no: "rgb(var(--nat-fuego))",
  abstencion: "rgb(var(--nat-oro))",
  otro: "rgb(var(--paper-edge))",
};
const TEXTO: Record<Voto["voto"], string> = { si: "A favor", no: "En contra", abstencion: "Abstención", otro: "No votó" };
const ORDEN: Voto["voto"][] = ["si", "no", "abstencion", "otro"];

function Cuadros({ cuenta, className }: { cuenta: Record<Voto["voto"], number>; className?: string }) {
  return (
    <span aria-hidden className={cn("flex flex-wrap gap-[3px]", className)}>
      {ORDEN.flatMap((v) => Array.from({ length: cuenta[v] }, (_, i) => <span key={`${v}${i}`} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: COLOR[v] }} />))}
    </span>
  );
}

export function Votacion({ v, fechaTexto }: { v: VotacionDatos; fechaTexto: string }) {
  const votos = v.votos ?? [];
  const otros = Object.values(v.resultado.otros ?? {}).reduce((s, n) => s + n, 0);
  const total: Record<Voto["voto"], number> = { si: v.resultado.si, no: v.resultado.no, abstencion: v.resultado.abstencion, otro: votos.length ? votos.filter((x) => x.voto === "otro").length : otros };
  const bancadas = new Map<string, Voto[]>();
  for (const x of votos) bancadas.set(x.bancada, [...(bancadas.get(x.bancada) ?? []), x]);
  const filas = [...bancadas.entries()].sort((a, b) => b[1].length - a[1].length);
  return (
    <div className="rounded-xl border border-line bg-paperSoft p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tono="acento">{v.etapa.charAt(0).toUpperCase() + v.etapa.slice(1)}</Chip>
        <Fecha>{fechaTexto}</Fecha>
      </div>
      <p className="mt-2 text-meta leading-snug text-inkSoft">{v.asunto}</p>

      <dl className="mt-3 grid grid-cols-3 gap-2">
        {(["si", "no", "abstencion"] as const).map((k) => (
          <div key={k} className="rounded-lg border border-line bg-paper px-3 py-2">
            <dd className="font-display text-cifra font-bold leading-none tabular-nums" style={{ color: COLOR[k] }}>
              {total[k]}
            </dd>
            <dt className="mt-1 text-micro text-inkSoft">{TEXTO[k].toLowerCase()}</dt>
          </div>
        ))}
      </dl>
      <Cuadros cuenta={total} className="mt-3" />
      {total.otro > 0 ? <p className="mt-1.5 text-micro text-mute">En gris, {total.otro} que no votaron (ausentes, con licencia o sin respuesta).</p> : null}

      {filas.length ? (
        <details className="group mt-4 rounded-lg border border-line bg-paper">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-dato font-semibold text-ink [&::-webkit-details-marker]:hidden">
            <IconoPixel nombre="quien" tamano={14} className="text-granate" /> Cómo votó cada bancada y cada congresista
            <span aria-hidden className="ml-auto text-mute transition-transform group-open:rotate-180">▾</span>
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {filas.map(([bancada, lista]) => {
              const c: Record<Voto["voto"], number> = { si: 0, no: 0, abstencion: 0, otro: 0 };
              for (const x of lista) c[x.voto]++;
              return (
                <li key={bancada} className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="text-dato font-semibold text-ink">{bancada}</span>
                    <span className="font-mono text-micro tabular-nums text-inkSoft">
                      {c.si} a favor, {c.no} en contra, {c.abstencion} abst.
                    </span>
                  </div>
                  <Cuadros cuenta={c} className="mt-1.5" />
                  <ul className="mt-2 grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
                    {[...lista]
                      .sort((a, b) => ORDEN.indexOf(a.voto) - ORDEN.indexOf(b.voto) || a.congresista.localeCompare(b.congresista))
                      .map((x) => (
                        <li key={x.congresista} className="flex items-center gap-2 text-meta text-inkSoft">
                          <span aria-hidden className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: COLOR[x.voto] }} />
                          <span className="min-w-0 flex-1 truncate">{x.congresista}</span>
                          <span className="shrink-0 text-micro text-mute">{TEXTO[x.voto]}</span>
                        </li>
                      ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </details>
      ) : (
        <p className="mt-3 text-micro text-mute">El documento oficial sólo permite leer los totales de esta votación.</p>
      )}
      <a href={v.fuente.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
        {v.fuente.nombre} <IconoPixel nombre="flecha" tamano={10} />
      </a>
    </div>
  );
}
