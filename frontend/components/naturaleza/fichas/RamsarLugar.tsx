import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { ramsar } from "@/lib/naturaleza/ramsar";
import { FormaMapa } from "./FormaMapa";
import { IconoPixel } from "../pixel/IconoPixel";
import { Caja } from "../piezas/ui";
import { hectareas } from "../marco/comun";

const limpio = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Los humedales Ramsar de una región (v2), en la ficha de la región: su forma, su superficie y el enlace a su ficha. */
export function RamsarLugar({ region, base, className }: { region: string; base: string; className?: string }) {
  const sitios = ramsar.sitios.filter((s) => s.donde && limpio(s.donde).includes(limpio(region)));
  if (!sitios.length) return null;
  return (
    <Caja className={className} icono="hoja" titulo={sitios.length === 1 ? `Un humedal Ramsar en ${region}` : `${sitios.length} humedales Ramsar en ${region}`} meta="Humedales que el Perú inscribió como de importancia internacional.">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sitios.map((s) => (
          <li key={s.id}>
            <Link href={rutaEn(base, `/areas-protegidas/ramsar/${s.id}?desde=regiones`)} className="nat-boton group flex h-full items-center gap-3 overflow-hidden rounded-2xl border border-line bg-paperSoft pr-3 hover:border-granate/60">
              <FormaMapa anillos={s.anillos} minimo={s.ha > 1_000_000 ? 8 : s.ha > 50_000 ? 3 : 1.2} descripcion={`El límite de ${s.nombre}`} className="h-20 w-28 shrink-0 border-r border-line" />
              <span className="min-w-0 flex-1 py-2">
                <span className="block text-dato font-semibold leading-tight text-ink group-hover:text-granate">{s.nombre}</span>
                <span className="mt-0.5 block font-mono text-micro tabular-nums text-inkSoft">{hectareas(s.ha)}</span>
              </span>
              <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate" />
            </Link>
          </li>
        ))}
      </ul>
    </Caja>
  );
}
