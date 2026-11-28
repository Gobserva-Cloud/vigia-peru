import type { Responsable } from "@/lib/naturaleza-responsables";
import { IconoPixel } from "../IconoPixel";

/**
 * «Quién responde»: las entidades del Estado a las que les toca cada tema, en tarjetas (la sigla en una placa, el nombre,
 * qué les toca, su página oficial y, si reciben denuncias, el botón). Sirve en un panel de mapa o en una caja. Server-safe.
 */
export function Responsables({ lista, nota }: { lista: Responsable[]; nota?: string }) {
  return (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">{nota ?? "Las entidades del Estado a las que les toca este tema, según su ley. Aquí van instituciones, no personas."}</p>
      <ul className="mt-3 space-y-2">
        {lista.map((r) => (
          <li key={r.sigla} className="rounded-xl border border-line bg-paperSoft p-3">
            <div className="flex items-start gap-3">
              <span className="grid min-h-9 min-w-[4.25rem] shrink-0 place-items-center rounded-lg bg-granate-50 px-2 font-mono text-micro font-bold text-granate">{r.sigla}</span>
              <div className="min-w-0">
                <p className="text-dato font-semibold leading-snug text-ink">{r.nombre}</p>
                <p className="mt-0.5 text-meta leading-snug text-inkSoft">{r.rol}</p>
                <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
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
