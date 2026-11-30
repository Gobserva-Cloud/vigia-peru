import type { Responsable } from "@/lib/naturaleza/responsables";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * «Quién responde»: las entidades del Estado a las que les toca cada tema, en tarjetas (la sigla en una placa, el nombre,
 * qué les toca, su página oficial y, si reciben denuncias, el botón). Sirve en un panel de mapa o en una caja. Server-safe.
 */
export function Responsables({ lista, nota, votos, ancho = false }: { lista: Responsable[]; nota?: string; /** Un enlace a cómo votó el Congreso la ley del tema. */ votos?: { href: string; texto: string }; /** En una página ancha: tarjetas en cuadrícula en vez de una columna (que es para los paneles de mapa). */ ancho?: boolean }) {
  return (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">{nota ?? "Las entidades del Estado a las que les toca este tema, según su ley. Aquí van instituciones, no personas."}</p>
      {votos ? (
        <a href={votos.href} className="nat-boton mt-3 flex min-h-12 items-center gap-3 rounded-xl border border-granate/40 bg-granate-50 px-3 py-2 text-dato font-semibold text-ink">
          <IconoPixel nombre="quien" tamano={18} className="shrink-0 text-granate" />
          <span className="min-w-0 flex-1">{votos.texto}</span>
          <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate" />
        </a>
      ) : null}
      <ul className={ancho ? "mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "mt-3 space-y-2"}>
        {lista.map((r) => (
          <li key={r.sigla} className={ancho ? "flex min-w-0 flex-col rounded-xl border border-line bg-paperSoft p-3.5" : "rounded-xl border border-line bg-paperSoft p-3"}>
            <div className={ancho ? "flex h-full flex-col gap-2.5" : "flex items-start gap-3"}>
              <span className={ancho ? "inline-grid min-h-10 w-fit place-items-center rounded-lg bg-granate px-3 font-mono text-dato font-bold text-paper" : "grid min-h-9 min-w-[4.25rem] shrink-0 place-items-center rounded-lg bg-granate-50 px-2 font-mono text-micro font-bold text-granate"}>{r.sigla}</span>
              <div className={ancho ? "flex min-w-0 flex-1 flex-col" : "min-w-0"}>
                <p className="text-dato font-semibold leading-snug text-ink">{r.nombre}</p>
                <p className={ancho ? "mb-2.5 mt-0.5 text-meta leading-snug text-inkSoft" : "mt-0.5 text-meta leading-snug text-inkSoft"}>{r.rol}</p>
                <p className={ancho ? "mt-auto flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2" : "mt-1.5 flex flex-wrap gap-x-4 gap-y-1"}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                    Página oficial <IconoPixel nombre="flecha" tamano={10} />
                  </a>
                  {r.denuncia ? (
                    <a href={r.denuncia.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-ink hover:underline">
                      <IconoPixel nombre="alerta" tamano={11} className="text-[rgb(var(--nat-fuego))]" /> {r.denuncia.texto}
                    </a>
                  ) : null}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
