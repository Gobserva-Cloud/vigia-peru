import { cn } from "@/lib/utils";

/**
 * Dónde está el número (2026-12-01): un sello de médico de EJEMPLO, como los que van en una receta, con el número de la
 * colegiatura enmarcado a pasos (globals.css, `.sal-sello-numero`). El nombre va tapado y los números son inventados.
 */
export function SelloEjemplo({ className }: { className?: string }) {
  return (
    <figure className={cn("min-w-0", className)}>
      <div className="relative mx-auto max-w-sm rotate-[-2deg] rounded-2xl border-[3px] border-double border-granate/70 bg-paper px-5 py-4 text-center font-mono text-granate shadow-[0_10px_24px_-18px_rgb(var(--ink)/0.5)]">
        <p className="text-cuerpo font-bold tracking-wide">Dra. Apellido •••</p>
        <p className="mt-0.5 text-meta font-semibold uppercase tracking-[0.12em]">Médico cirujano</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-destacado font-bold">
          <span className="sal-sello-numero whitespace-nowrap px-1.5 py-0.5">C.M.P. 39054</span>
          <span className="whitespace-nowrap text-dato font-semibold opacity-70">R.N.E. 21877</span>
        </div>
        <span aria-hidden className="absolute -right-2 -top-3 rounded-full bg-granate px-2.5 py-1 font-sans text-rotulo font-bold text-paper">
          Este número
        </span>
      </div>
      <figcaption className="sr-only">Ejemplo de sello de un médico: el número de colegiatura va después de «C.M.P.».</figcaption>
    </figure>
  );
}
