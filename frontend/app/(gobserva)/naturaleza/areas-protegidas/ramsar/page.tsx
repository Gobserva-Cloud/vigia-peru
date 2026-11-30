import type { Metadata } from "next";
import Link from "next/link";
import { Migas } from "@/components/patrones/Migas";
import { FormaMapa } from "@/components/naturaleza/fichas/FormaMapa";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Caja, Chip, CifraCaja, Puntos } from "@/components/naturaleza/piezas/ui";
import { RecordarVista } from "@/components/naturaleza/piezas/Volver";
import { FuenteDato, hectareas } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { ramsar } from "@/lib/naturaleza/ramsar";

export const metadata: Metadata = {
  title: "Sitios Ramsar del Perú: los humedales de importancia internacional",
  description: "Los humedales que el Perú inscribió en la Convención de Ramsar, cada uno con su límite, su superficie, las comunidades que tiene adentro, los focos de calor y su imagen de satélite.",
  alternates: { canonical: urlCanonica("naturaleza", "/areas-protegidas/ramsar") },
};

export const revalidate = 86400;

/** Los sitios Ramsar (v2): una tarjeta por humedal, con su forma dibujada; cada una abre su ficha. */
export default async function PaginaRamsar() {
  const base = await baseProducto("naturaleza");
  const conComunidades = ramsar.sitios.filter((s) => s.comunidades).length;
  const conFuego = ramsar.sitios.filter((s) => s.focos).length;
  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Áreas protegidas", href: rutaEn(base, "/areas-protegidas") }, { etiqueta: "Sitios Ramsar" }]} />
      <RecordarVista />
      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <Chip tono="acento">Humedales de importancia internacional</Chip>
        <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">Sitios Ramsar del Perú</h1>
        <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">Lagos, pantanos, manglares y bosques inundables que el Perú se comprometió a cuidar ante el mundo. Toca uno para ver su límite, lo que tiene adentro y su imagen de satélite.</p>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="areas" tono="acento" valor={numero(ramsar.total)} etiqueta="sitios Ramsar en la capa oficial" />
        <CifraCaja icono="hoja" tono="acento" valor={hectareas(ramsar.ha)} etiqueta="de humedales, sumando sus límites" />
        <CifraCaja icono="lugar" tono={conComunidades ? "oro" : "neutro"} valor={numero(conComunidades)} etiqueta="tienen comunidades indígenas adentro" />
        <CifraCaja icono="incendios" tono={conFuego ? "fuego" : "neutro"} valor={numero(conFuego)} etiqueta="tuvieron focos de calor esta semana" />
      </div>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {ramsar.sitios.map((s) => (
          <li key={s.id}>
            <Link href={rutaEn(base, `/areas-protegidas/ramsar/${s.id}`)} className="nat-boton group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-paper hover:border-granate/60">
              <FormaMapa anillos={s.anillos} minimo={s.ha > 1_000_000 ? 8 : s.ha > 50_000 ? 3 : 1.2} descripcion={`El límite de ${s.nombre}`} className="aspect-[2/1] w-full border-b border-line" />
              <span className="flex flex-1 flex-col p-3.5">
                <span className="flex flex-wrap gap-1.5">
                  {s.donde ? <Chip tono="neutro">{s.donde}</Chip> : null}
                  {s.focos ? <Chip tono="fuego">{numero(s.focos)} {s.focos === 1 ? "foco" : "focos"}</Chip> : null}
                  {s.comunidades ? <Chip tono="oro">{numero(s.comunidades)} {s.comunidades === 1 ? "comunidad" : "comunidades"}</Chip> : null}
                </span>
                <span className="mt-2 block font-display text-bloque font-bold leading-tight text-ink group-hover:text-granate">{s.nombre}</span>
                <span className="mt-auto flex items-center justify-between gap-2 pt-2 text-meta text-inkSoft">
                  <span className="font-mono tabular-nums">{hectareas(s.ha)}</span>
                  <IconoPixel nombre="flecha" tamano={12} className="text-granate" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Caja className="mt-4" icono="fuentes" titulo="Cómo leer esta página">
        <Puntos>
          <li>
            <b>Qué es un sitio Ramsar</b> Un humedal que el país inscribe en un tratado internacional y se compromete a usar sin destruirlo.
          </li>
          <li>
            <b>No siempre es un área protegida</b> Varios coinciden con una, como Paracas o Pacaya Samiria; otros no tienen esa protección.
          </li>
          <li>
            <b>El límite es referencial</b> Sale de la capa del Ministerio del Ambiente, que no trae todos los sitios inscritos.
          </li>
          <li>
            <b>Foco no es incendio</b> Un foco de calor dentro de un humedal puede ser una quema agrícola en su borde.
          </li>
        </Puntos>
        <FuenteDato className="mt-3" nombre={ramsar.fuente.nombre} url={ramsar.fuente.url} fecha={ramsar.consultado} />
      </Caja>
    </div>
  );
}
