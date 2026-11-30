import { CriaturaPixel } from "@/components/naturaleza/pixel/CriaturaPixel";

/**
 * Lo que se ve al instante al navegar dentro de Gobserva Naturaleza: el jaguar en pixel art que camina en su sitio sobre la
 * línea del suelo y los tres cuadros de la carga. Con movimiento reducido, quieto.
 */
export default function Cargando() {
  return (
    <div role="status" className="container-page grid min-h-[60vh] place-items-center py-16">
      <div className="flex flex-col items-center">
        <CriaturaPixel nombre="jaguar" escala={3} duracion={560} />
        <span aria-hidden className="mt-1 block h-0.5 w-56 bg-[repeating-linear-gradient(90deg,rgb(var(--line))_0_6px,transparent_6px_10px)]" />
        <span className="mt-5 inline-flex items-center gap-2.5 font-mono text-rotulo text-inkSoft">
          <span aria-hidden className="nat-cargando inline-flex gap-[3px]">
            <i />
            <i />
            <i />
          </span>
          Cargando
        </span>
      </div>
    </div>
  );
}
