import Link from "next/link";
import { Satellite, Search, TreePine } from "lucide-react";
import { EstadoVacio } from "@/components/gobserva/ui/Estados";
import { claseAccion } from "@/components/ui/EnlaceAccion";
import { rutaEn } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";

/** Lo que no está en Gobserva Naturaleza: qué pasó y lo que sí se puede ver aquí. */
export default async function NoEncontradoNaturaleza() {
  const base = await baseProducto("naturaleza");
  return (
    <div className="container-page py-10 sm:py-16">
      <div className="tarjeta mx-auto max-w-2xl rounded-2xl border border-line bg-paper">
        <EstadoVacio
          Icono={Search}
          titulo="No encontramos esa página"
          texto="El enlace puede estar incompleto. Desde aquí puedes ver el bosque que se pierde en el mapa o mirar cualquier lugar desde el satélite."
          acciones={
            <>
              <Link href={rutaEn(base, "/")} className={claseAccion("primario", "min-h-11")}>
                <TreePine size={16} aria-hidden /> El mapa
              </Link>
              <Link href={rutaEn(base, "/satelite")} className={claseAccion("secundario", "min-h-11")}>
                <Satellite size={16} aria-hidden /> El satélite
              </Link>
            </>
          }
        />
      </div>
    </div>
  );
}
