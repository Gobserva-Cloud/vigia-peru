import type { Metadata } from "next";
import { CriaturaPixel } from "@/components/naturaleza/CriaturaPixel";
import { Migas } from "@/components/patrones/Migas";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { EstadoEspecie, TarjetaEspecie } from "@/components/naturaleza/Especie";
import { FuenteDato, Pestanas } from "@/components/naturaleza/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { AMENAZA, especies, type Especie } from "@/lib/naturaleza-especies";

type Params = { ver?: string; pagina?: string };

export const metadata: Metadata = {
  title: "Flora y fauna del Perú",
  description:
    "Las especies del Perú con fotos reales: las amenazadas, las que sólo viven aquí y las más vistas de aves, mamíferos, anfibios, reptiles, peces, insectos, plantas y hongos.",
  alternates: { canonical: urlCanonica("naturaleza", "/flora-y-fauna") },
};

export const revalidate = 3600;
const TAMANO = 12;

/** Lo que dice el MINAM de cada grupo, para contrastar con lo registrado en iNaturalist. */
function conocidas(clave: string): number | null {
  const o = especies.oficiales;
  return clave === "aves" ? o.aves : clave === "anfibios" ? o.anfibios : clave === "mamiferos" ? o.mamiferos : clave === "plantas" ? o.plantas : null;
}

/**
 * Flora y fauna (Gobserva Naturaleza, 2026-11-27, el usuario: «flora, fauna, etc.»): la especie que abre la página a todo
 * color, las cifras oficiales del país y, en pestañas, las amenazadas, las endémicas y las más vistas de cada grupo en
 * iNaturalist, de doce en doce, con su foto (licencia libre), su estado y su resumen.
 */
export default function FloraYFauna({ searchParams }: { searchParams?: Params }) {
  const base = baseProducto("naturaleza");
  const ruta = rutaEn(base, "/flora-y-fauna");
  const o = especies.oficiales;
  const pestanas: { clave: string; texto: string; lista: Especie[]; intro: string }[] = [
    {
      clave: "amenazadas",
      texto: "Amenazadas",
      lista: especies.amenazadas,
      intro: "Especies en peligro crítico, en peligro o vulnerables (según el Perú o la UICN) que la gente sigue viendo en el país.",
    },
    {
      clave: "endemicas",
      texto: "Sólo viven aquí",
      lista: especies.endemicas,
      intro: "Especies endémicas: no viven en ningún otro país. Si desaparecen del Perú, desaparecen del planeta.",
    },
    ...especies.grupos.map((g) => {
      const c = conocidas(g.clave);
      return {
        clave: g.clave,
        texto: g.nombre,
        lista: g.especies,
        intro: `${numero(g.especies_registradas)} especies de ${g.nombre.toLowerCase()} registradas por la gente en el Perú${
          c ? ` (el MINAM reconoce ${g.clave === "plantas" ? "más de " : ""}${numero(c)})` : ""
        }. Aquí, las más vistas.`,
      };
    }),
  ];
  const activa = pestanas.find((p) => p.clave === searchParams?.ver) ?? pestanas[0];
  const paginas = Math.max(1, Math.ceil(activa.lista.length / TAMANO));
  const pag = Math.min(Math.max(1, Number(searchParams?.pagina) || 1), paginas);
  const visibles = activa.lista.slice((pag - 1) * TAMANO, pag * TAMANO);
  // La foto grande: la primera especie «en peligro» (o «en peligro crítico») fotografiada en el Perú; si no hay, la primera amenazada.
  const portada =
    especies.amenazadas.find((e) => e.foto.en_peru && (e.estado?.codigo === "EN" || e.estado?.codigo === "CR")) ??
    especies.amenazadas.find((e) => AMENAZA.has(e.estado?.codigo ?? "")) ??
    especies.amenazadas[0];
  const url = (p: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return q.size ? `${ruta}?${q}` : ruta;
  };

  return (
    <div className="container-page pb-16 pt-5 sm:pt-8">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Flora y fauna" }]} />

      <section aria-labelledby="ff-t" className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center">
        <div className="min-w-0">
          <div aria-hidden className="mb-4 flex flex-wrap items-end gap-4">
            <CriaturaPixel nombre="guacamayo" escala={3} duracion={560} className="nat-flota" />
            <CriaturaPixel nombre="gallito" escala={3} duracion={2200} />
            <CriaturaPixel nombre="oso" escala={3} duracion={900} />
            <CriaturaPixel nombre="delfin" escala={2} duracion={1200} className="hidden sm:block" />
          </div>
          <h1 id="ff-t" className="text-balance font-display text-portada font-bold leading-[1.02] tracking-[-0.025em] text-ink sm:text-vitrina">
            Un territorio extraordinario.
          </h1>
          <p className="mt-4 max-w-[56ch] text-destacado leading-relaxed text-inkSoft">
            El Perú es uno de los países más diversos del mundo: {numero(o.aves)} especies de aves, {numero(o.anfibios)} de anfibios, {numero(o.mamiferos)} de
            mamíferos y más de {numero(o.plantas)} de plantas. Cada hectárea de bosque que se pierde se lleva parte de esta lista.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            {[
              [o.aves, "aves"],
              [o.anfibios, "anfibios"],
              [o.mamiferos, "mamíferos"],
              [o.plantas, "plantas, y más"],
            ].map(([n, t]) => (
              <div key={t as string} className="border-t border-line pt-2">
                <dt className="sr-only">{t}</dt>
                <dd className="font-display text-cifra font-bold tabular-nums leading-none text-ink">{numero(n as number)}</dd>
                <dd className="mt-1 text-meta text-inkSoft">{t}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-micro text-mute">
            Especies conocidas en el país, según el{" "}
            <a href={o.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              Ministerio del Ambiente
            </a>
            .
          </p>
        </div>
        {portada ? (
          <figure className="relative min-w-0 overflow-hidden rounded-2xl border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={portada.foto.grande} alt={`${portada.nombre} (${portada.cientifico})`} className="block aspect-[4/3] w-full object-cover" />
            <figcaption className="absolute inset-x-0 bottom-0 bg-black/70 px-4 py-3 text-white">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-display text-bloque font-bold">{portada.nombre}</span>
                <EstadoEspecie especie={portada} />
              </span>
              <span className="block text-meta italic text-white/85">{portada.cientifico}</span>
              <span className="mt-1 block text-micro text-white/75">
                Foto: {portada.foto.autor}, {portada.foto.licencia}, en iNaturalist
              </span>
            </figcaption>
          </figure>
        ) : null}
      </section>

      <div className="mt-12">
        <Pestanas etiqueta="Qué especies ver" activa={activa.clave} items={pestanas.map((p) => ({ clave: p.clave, texto: p.texto, href: url({ ver: p.clave === pestanas[0].clave ? undefined : p.clave }) }))} />
      </div>
      <p className="mt-4 max-w-[70ch] text-cuerpo leading-relaxed text-inkSoft">{activa.intro}</p>

      <ul className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {visibles.map((e) => (
          <li key={e.id}>
            <TarjetaEspecie especie={e} larga />
          </li>
        ))}
      </ul>
      {paginas > 1 ? (
        <div className="mt-4">
          <Paginacion
            pagina={pag}
            paginas={paginas}
            total={activa.lista.length}
            tamano={TAMANO}
            nombre="especies"
            href={(n) => url({ ver: activa.clave === pestanas[0].clave ? undefined : activa.clave, pagina: n > 1 ? String(n) : undefined })}
          />
        </div>
      ) : null}

      <FuenteDato className="mt-8" nombre={especies.fuente.nombre} url={especies.fuente.url} fecha={especies.consultado} />
      <p className="mt-1 max-w-[70ch] text-meta text-inkSoft">{especies.nota}</p>
    </div>
  );
}
