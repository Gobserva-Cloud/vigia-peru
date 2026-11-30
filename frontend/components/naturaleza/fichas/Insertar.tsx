import { codigoIframe } from "@/lib/naturaleza/embeber";
import { CopiarTexto } from "../piezas/CopiarTexto";
import { Caja } from "../piezas/ui";

/**
 * «Ponla en tu web» (v2): el código para insertar la tarjeta de esta ficha en un blog, un medio o el sitio de una
 * organización. La tarjeta se actualiza sola con los datos del sitio y enlaza a la ficha completa.
 */
export function Insertar({ ruta, titulo, className }: { ruta: string; titulo: string; className?: string }) {
  const codigo = codigoIframe(ruta, `${titulo} en Gobserva Naturaleza`);
  return (
    <Caja className={className} icono="enlace" titulo="Ponla en tu web" meta="Una tarjeta con las cifras de esta ficha, que se actualiza sola. Pega el código en tu blog, tu medio o el sitio de tu organización.">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center">
        <pre className="max-h-24 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-line bg-paperSoft p-3 font-mono text-micro leading-relaxed text-inkSoft">{codigo}</pre>
        <div>
          <CopiarTexto texto={codigo} etiqueta="Copiar el código" />
          <a href={`https://naturaleza.gobserva.cloud${ruta}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 w-full items-center justify-center text-micro font-semibold text-granate hover:underline">
            Ver cómo queda la tarjeta
          </a>
        </div>
      </div>
    </Caja>
  );
}
