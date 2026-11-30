import type { CSSProperties } from "react";
import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { CriaturaPixel } from "./CriaturaPixel";

/**
 * El Perú de lado, en pixel art (2026-11-29, el usuario: «las animaciones son demasiado simples y no están donde
 * deberían»): un corte del país del mar a la selva, con cada criatura en su sitio. En el mar, el barco pesquero y el
 * cardumen de anchoveta; en los Andes, el cóndor que planea y el oso de anteojos; en la Amazonía, el jaguar, el guacamayo,
 * el delfín rosado en el río y la draga de la minería. Arriba pasa Obi, el satélite, barriendo con su haz: es lo que hace
 * el sitio. Cada zona recorta lo suyo: nadie camina sobre el agua. Decorativa (aria-hidden); los rótulos de abajo sí son
 * enlaces. Server-safe; con movimiento reducido queda quieta.
 */
const v = (o: Record<string, string>) => o as CSSProperties;

export function PaisajePeru({ base, className }: { base: string; className?: string }) {
  const rotulo = "nat-boton flex min-h-11 flex-col justify-center px-3 py-2 text-white/85 hover:text-white";
  return (
    <div className={cn("overflow-hidden bg-[rgb(var(--nat-negro))]", className)}>
      <div aria-hidden className="relative h-44 origin-bottom sm:h-52 xl:h-64 xl:[&_svg.nat-criatura]:scale-125 xl:[&_svg.nat-criatura]:origin-bottom">
        {/* El cielo: Obi cruza de lado a lado y su haz barre el suelo. */}
        <div className="nat-camina absolute inset-x-0 top-2 z-10" style={v({ "--nat-vuelta": "46s", "--nat-desde": "-8%", "--nat-hasta": "100%" })}>
          <div className="relative inline-block">
            <CriaturaPixel nombre="obi" escala={2} duracion={2400} className="nat-flota" />
            <CriaturaPixel nombre="haz" escala={3} duracion={900} className="absolute left-1/2 top-[1.4rem] -translate-x-1/2 opacity-70" />
          </div>
        </div>

        {/* El mar: 30 % del ancho. */}
        <div className="absolute inset-y-0 left-0 w-[30%] overflow-hidden">
          <div className="absolute inset-x-0 bottom-0 h-14 bg-[rgb(31_71_149)]" />
          <div className="absolute inset-x-0 bottom-[3.5rem] flex h-[18px]">
            {Array.from({ length: 8 }, (_, i) => (
              <CriaturaPixel key={i} nombre="mar" escala={3} duracion={1200} className="shrink-0" />
            ))}
          </div>
          <div className="nat-flota absolute bottom-[2.4rem] left-[18%]">
            <CriaturaPixel nombre="barco" escala={3} duracion={1600} />
          </div>
          <div className="nat-camina absolute inset-x-0 bottom-2 hidden sm:block" style={v({ "--nat-vuelta": "22s", "--nat-desde": "-40%", "--nat-hasta": "110%" })}>
            <CriaturaPixel nombre="cardumen" escala={2} duracion={700} />
          </div>
        </div>

        {/* Los Andes: del 30 al 58 %. */}
        <div className="absolute inset-y-0 left-[30%] w-[28%] overflow-hidden">
          <div className="absolute inset-x-0 bottom-0 h-3 bg-[rgb(63_163_77)]" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-center">
            <CriaturaPixel nombre="andes" escala={4} className="shrink-0 sm:hidden" />
            <CriaturaPixel nombre="andes" escala={6} className="hidden shrink-0 sm:block" />
          </div>
          <div className="nat-camina absolute inset-x-0 top-10" style={v({ "--nat-vuelta": "30s", "--nat-desde": "-30%", "--nat-hasta": "110%" })}>
            <CriaturaPixel nombre="condor" escala={2} duracion={1800} />
          </div>
          <div className="nat-camina absolute inset-x-0 bottom-1 hidden md:block" style={v({ "--nat-vuelta": "52s", "--nat-desde": "110%", "--nat-hasta": "-30%" })}>
            <CriaturaPixel nombre="oso" escala={2} duracion={900} className="-scale-x-100" />
          </div>
        </div>

        {/* La Amazonía: del 58 % al final. */}
        <div className="absolute inset-y-0 left-[58%] right-0 overflow-hidden">
          <div className="absolute inset-x-0 bottom-0 h-3 bg-[rgb(31_98_54)]" />
          <CriaturaPixel nombre="arbol" escala={3} duracion={2600} className="absolute bottom-1 left-[2%]" />
          <CriaturaPixel nombre="arbol" escala={4} duracion={3100} className="absolute bottom-1 left-[20%] hidden sm:block" />
          <CriaturaPixel nombre="arbol" escala={3} duracion={2900} className="absolute bottom-1 left-[44%]" />
          <div className="nat-vuela absolute left-0 top-6" style={v({ "--nat-vuelta": "38s", animationDelay: "-9s" })}>
            <CriaturaPixel nombre="guacamayo" escala={2} duracion={420} />
          </div>
          <div className="nat-camina absolute inset-x-0 bottom-1" style={v({ "--nat-vuelta": "34s", "--nat-desde": "-25%", "--nat-hasta": "62%" })}>
            <CriaturaPixel nombre="jaguar" escala={2} duracion={520} />
          </div>
          {/* El río, a la derecha: el delfín rosado salta y la draga trabaja, enturbiando el agua. */}
          <div className="absolute bottom-0 right-0 w-[34%] min-w-[7rem]">
            <div className="flex h-[18px] overflow-hidden">
              {Array.from({ length: 4 }, (_, i) => (
                <CriaturaPixel key={i} nombre="rio" escala={3} duracion={1400} className="shrink-0" />
              ))}
            </div>
            <CriaturaPixel nombre="delfin" escala={2} duracion={1500} className="absolute bottom-[14px] left-0 hidden lg:block" />
            <CriaturaPixel nombre="draga" escala={2} duracion={800} className="absolute bottom-[6px] right-1" />
          </div>
        </div>
      </div>

      {/* Qué es cada franja: tres puertas. */}
      <ul className="grid grid-cols-3 border-t border-white/10 text-center">
        {[
          { ruta: "/mar", titulo: "El mar", texto: "Barcos, anchoveta y manchas de petróleo", ancho: "" },
          { ruta: "/areas-protegidas", titulo: "Los Andes", texto: "Áreas protegidas, cóndor y oso de anteojos", ancho: "border-x border-white/10" },
          { ruta: "/deforestacion", titulo: "La Amazonía", texto: "Bosque, fuego y minería", ancho: "" },
        ].map((x) => (
          <li key={x.ruta} className={x.ancho}>
            <Link href={rutaEn(base, x.ruta)} className={rotulo}>
              <span className="font-display text-dato font-bold">{x.titulo}</span>
              <span className="hidden text-micro leading-snug text-white/60 sm:block">{x.texto}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
