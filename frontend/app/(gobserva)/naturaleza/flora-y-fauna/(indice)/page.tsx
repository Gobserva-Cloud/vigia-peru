import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { CriaturaPixel } from "@/components/naturaleza/pixel/CriaturaPixel";
import { EstadoEspecie, FotoEspecie, TarjetaEspecie } from "@/components/naturaleza/fichas/Especie";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { Caja, Chip, Fecha, Tablero } from "@/components/naturaleza/piezas/ui";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { AMENAZA, catalogoGrupos, catalogoTotal, especies, especiesDeGrupo, especiesPorId, legalFuentes, legalTotales, proteccionDe, type Especie } from "@/lib/naturaleza/especies";

type Params = { q?: string; ver?: string; pagina?: string };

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

/** El ícono de cada vista (los que hay en pixel art: el ave, la hoja, la huella). */
function iconoDe(clave: string): NombreIconoPixel {
  if (clave === "amenazadas") return "alerta";
  if (clave === "endemicas") return "lugar";
  if (clave === "ley") return "normas";
  if (clave === "aves") return "ave";
  if (clave === "plantas" || clave === "hongos") return "hoja";
  if (clave === "peces" || clave === "moluscos") return "ave";
  return "flora";
}

/**
 * Flora y fauna (Gobserva Naturaleza), rehecha como app el 2026-11-27 (el usuario: «¿por qué sigue habiendo texto plano con
 * fondo plano?… idea cards, box»): a la izquierda las cifras oficiales del país y las vistas (amenazadas, endémicas y cada
 * grupo) con cuántas especies tiene cada una; a la derecha, en la primera página, la especie que abre la vista en una caja
 * grande (foto, estado, resumen y registros) y, debajo, las demás en tarjetas con su foto real, de doce en doce.
 */
export default async function FloraYFauna(props: { searchParams?: Promise<Params> }) {
  const searchParams = await props.searchParams;
  const base = baseFija("naturaleza");
  const ruta = rutaEn(base, "/flora-y-fauna");
  const o = especies.oficiales;
  const vistas: { clave: string; texto: string; lista: Especie[]; intro: string }[] = [
    {
      clave: "amenazadas",
      texto: "Amenazadas",
      lista: [...especiesPorId().values()].filter((e) => AMENAZA.has(e.estado?.codigo ?? "")).sort((a, b) => b.observaciones - a.observaciones),
      intro: "Especies en peligro crítico, en peligro o vulnerables (según el Perú o la UICN) que la gente sigue viendo en el país.",
    },
    {
      clave: "endemicas",
      texto: "Sólo viven aquí",
      lista: especies.endemicas,
      intro: "Especies endémicas: no viven en ningún otro país. Si desaparecen del Perú, desaparecen del planeta.",
    },
    // Las que la ley peruana declara amenazadas (especies_legal.py, 2026-12-01), entre las que tienen ficha.
    {
      clave: "ley",
      texto: "Protegidas por ley",
      lista: [...especiesPorId().values()].filter((e) => proteccionDe(e.cientifico)?.ds),
      intro: `Especies con ficha que la ley peruana declara amenazadas. En total, los decretos supremos protegen ${numero(Object.values(legalTotales.fauna_ds004).reduce((a, b) => a + b, 0))} animales y ${numero(Object.values(legalTotales.flora_ds043).reduce((a, b) => a + b, 0))} plantas.`,
    },
    // Cada grupo con TODAS sus especies con foto libre (2026-12-01, el usuario: «no debe tener sólo 200 aves y ya»).
    ...Object.entries(catalogoGrupos).map(([clave, g]) => {
      const c = conocidas(clave);
      const lista = especiesDeGrupo(clave);
      return {
        clave,
        texto: g.nombre,
        lista,
        intro: `${numero(lista.length)} especies de ${g.nombre.toLowerCase()} registradas en el Perú en iNaturalist (${numero(g.con_foto)} con foto libre)${
          c ? `. El MINAM reconoce ${clave === "plantas" ? "más de " : ""}${numero(c)} en el país` : ""
        }. De la más vista a la menos.`,
      };
    }),
  ];
  // Buscar por nombre (común o científico) entre todas las especies con ficha (2026-12-01: ya son unas 2 000).
  const q = (searchParams?.q ?? "").trim().slice(0, 60);
  const sinT = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (q) {
    const qq = sinT(q);
    const halladas = [...especiesPorId().values()].filter((e) => sinT(`${e.nombre} ${e.cientifico}`).includes(qq)).sort((a, b) => b.observaciones - a.observaciones);
    vistas.unshift({ clave: "buscar", texto: `«${q}»`, lista: halladas, intro: halladas.length ? `${numero(halladas.length)} ${halladas.length === 1 ? "especie" : "especies"} con «${q}» en su nombre común o científico.` : `Ninguna especie con ficha tiene «${q}» en su nombre. Prueba con otra palabra o con su nombre científico.` });
  }
  const activa = q ? vistas[0] : (vistas.find((p) => p.clave === searchParams?.ver) ?? vistas[0]);
  const paginas = Math.max(1, Math.ceil(activa.lista.length / TAMANO));
  const pag = Math.min(Math.max(1, Number(searchParams?.pagina) || 1), paginas);
  const visibles = activa.lista.slice((pag - 1) * TAMANO, pag * TAMANO);
  // La que abre la vista: en la primera página, la primera con resumen y foto tomada en el Perú (si no, la primera).
  const destacada = pag === 1 ? (visibles.find((e) => e.resumen && e.foto.en_peru) ?? visibles.find((e) => e.foto.medio) ?? visibles[0]) : null;
  const resto = destacada ? visibles.filter((e) => e.id !== destacada.id) : visibles;
  const url = (p: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return q.size ? `${ruta}?${q}` : ruta;
  };
  const amenazadasAqui = activa.lista.filter((e) => AMENAZA.has(e.estado?.codigo ?? "")).length;

  return (
    <Tablero
      icono="flora"
      titulo="Flora y fauna"
      bajada="Las especies del Perú con fotos reales de quienes las vieron, con licencia libre."
      cifras={[
        { valor: numero(o.aves), etiqueta: "especies de aves", tono: "acento" },
        { valor: numero(o.mamiferos), etiqueta: "de mamíferos" },
        { valor: numero(o.anfibios), etiqueta: "de anfibios" },
        { valor: `+${numero(o.plantas)}`, etiqueta: "de plantas" },
      ]}
      navTitulo="Qué especies ver"
      nav={vistas.filter((v) => v.clave !== "buscar").map((v) => ({
        href: url({ ver: v.clave === "amenazadas" ? undefined : v.clave }),
        texto: v.texto,
        icono: iconoDe(v.clave),
        cuenta: numero(v.lista.length),
        activa: v.clave === activa.clave,
      }))}
      lateral={
        <>
        <form action={ruta} method="get" role="search" className="relative mb-3">
          <label htmlFor="especie-buscar" className="sr-only">
            Buscar una especie por su nombre
          </label>
          <IconoPixel nombre="explorar" tamano={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-granate" />
          <input id="especie-buscar" name="q" type="search" defaultValue={q} placeholder={`Busca entre ${numero(especiesPorId().size)} especies`} className="min-h-11 w-full rounded-xl border-2 border-line bg-paper pl-9 pr-3 text-meta text-ink placeholder:text-mute focus:border-granate focus:outline-none" />
        </form>
        <div className="flex items-end gap-3 rounded-xl border border-line bg-paperSoft p-3">
          <CriaturaPixel nombre="gallito" escala={2} duracion={2200} className="shrink-0" />
          <p className="text-micro leading-relaxed text-inkSoft">
            Cifras del país:{" "}
            <a href={o.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              Ministerio del Ambiente
            </a>
            . En iNaturalist, la gente registró {numero(especies.especies_registradas)} especies en el Perú: aquí están las {numero(catalogoTotal)}.
          </p>
        </div>
        </>
      }
      pie={
        <>
          <a href={especies.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
            {especies.fuente.nombre}
          </a>
          , consultado el {fechaCorta(especies.consultado)}.
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">{activa.texto}</h2>
            <p className="mt-1 max-w-[72ch] text-meta leading-relaxed text-inkSoft">{activa.intro}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">{numero(activa.lista.length)} especies</Chip>
            {amenazadasAqui ? <Chip tono="fuego">{numero(amenazadasAqui)} amenazadas</Chip> : null}
          </div>
        </div>

        {destacada ? (
          <article className="grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
            <figure className="relative min-w-0">
              <FotoEspecie especie={destacada} grande prioridad className="block aspect-[4/3] h-full w-full md:aspect-auto md:min-h-[22rem]" />
              <EstadoEspecie especie={destacada} className="absolute left-3 top-3" />
              {destacada.foto.medio ? (
                <figcaption className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-2 py-1 text-micro text-white/90">
                  Foto: {destacada.foto.autor}, {destacada.foto.licencia}
                </figcaption>
              ) : null}
            </figure>
            <div className="flex min-w-0 flex-col p-5 sm:p-6">
              <div className="flex flex-wrap gap-1.5">
                <Chip tono="acento">
                  <IconoPixel nombre={iconoDe(activa.clave)} tamano={12} /> {activa.texto}
                </Chip>
                {destacada.estado ? (
                  <Chip tono={AMENAZA.has(destacada.estado.codigo) ? "fuego" : "neutro"}>
                    {destacada.estado.nombre}
                    {destacada.estado.ambito === "Perú" ? " en el Perú" : " (UICN)"}
                  </Chip>
                ) : null}
              </div>
              <h3 className="mt-3 font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">{destacada.nombre}</h3>
              <p className="mt-0.5 text-cuerpo italic text-inkSoft">{destacada.cientifico}</p>
              {destacada.resumen ? <p className="mt-4 line-clamp-6 text-cuerpo leading-relaxed text-ink">{destacada.resumen}</p> : null}
              <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
                <div className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
                  <p className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{numero(destacada.observaciones)}</p>
                  <p className="mt-1 text-micro text-inkSoft">registros en el Perú</p>
                </div>
                <div className="flex flex-col justify-center gap-0.5 rounded-xl border border-line px-3 py-1.5">
                  <a href={rutaEn(base, `/flora-y-fauna/${destacada.id}`)} className="inline-flex min-h-9 items-center gap-1 text-meta font-semibold text-granate hover:underline">
                    Dónde y cuándo se la ve <IconoPixel nombre="flecha" tamano={10} />
                  </a>
                  <a href={destacada.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 text-meta font-semibold text-granate hover:underline">
                    Ver en iNaturalist <ArrowUpRight size={13} aria-hidden />
                  </a>
                  {destacada.wikipedia ? (
                    <a href={destacada.wikipedia} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 text-meta font-semibold text-granate hover:underline">
                      Wikipedia <ArrowUpRight size={13} aria-hidden />
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          </article>
        ) : null}

        <Caja
          titulo={paginas > 1 ? `${activa.texto}: página ${pag} de ${paginas}` : activa.texto}
          icono={iconoDe(activa.clave)}
          meta="Cada una con su foto real, su estado de conservación y su resumen."
          accion={<Fecha>{fechaCorta(especies.consultado)}</Fecha>}
          cuerpo="p-3 sm:p-4"
        >
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {resto.map((e) => (
              <li key={e.id}>
                <TarjetaEspecie especie={e} larga href={rutaEn(base, `/flora-y-fauna/${e.id}`)} />
              </li>
            ))}
          </ul>
          {paginas > 1 ? (
            <div className="mt-3 border-t border-line px-1 pt-3">
              <Paginacion
                pagina={pag}
                paginas={paginas}
                total={activa.lista.length}
                tamano={TAMANO}
                nombre="especies"
                href={(n) => url({ q: q || undefined, ver: q || activa.clave === "amenazadas" ? undefined : activa.clave, pagina: n > 1 ? String(n) : undefined })}
              />
            </div>
          ) : null}
        </Caja>

        <Caja titulo="Lo que protege la ley" icono="normas" tono="fuego" meta="Las listas oficiales del Perú y los listados CITES. Cazar, extraer o comerciar una especie protegida sin autorización está penado.">
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                ["Animales, DS 004-2014-MINAGRI", legalTotales.fauna_ds004],
                ["Plantas, DS 043-2006-AG", legalTotales.flora_ds043],
              ] as const
            ).map(([titulo, cats]) => {
              const total = Object.values(cats).reduce((a, b) => a + b, 0);
              return (
                <div key={titulo} className="min-w-0">
                  <p className="flex items-baseline justify-between gap-2">
                    <span className="text-dato font-semibold text-ink">{titulo}</span>
                    <span className="font-display text-bloque font-bold tabular-nums text-ink">{numero(total)}</span>
                  </p>
                  <div className="mt-2 flex h-4 overflow-hidden rounded-md" aria-hidden>
                    {(["CR", "EN", "VU", "NT", "DD"] as const).map((c) =>
                      cats[c] ? <span key={c} className={c === "CR" ? "bg-[rgb(var(--nat-fuego))]" : c === "EN" ? "bg-[rgb(var(--nat-brasa))]" : c === "VU" ? "bg-[rgb(var(--nat-oro))]" : c === "NT" ? "bg-granate/60" : "bg-paperDeep"} style={{ width: `${(cats[c] / total) * 100}%` }} /> : null,
                    )}
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-micro text-inkSoft">
                    {(
                      [
                        ["CR", "en peligro crítico"],
                        ["EN", "en peligro"],
                        ["VU", "vulnerables"],
                        ["NT", "casi amenazadas"],
                        ["DD", "con datos insuficientes"],
                      ] as const
                    ).map(([c, t]) =>
                      cats[c] ? (
                        <li key={c}>
                          <b className="font-semibold tabular-nums text-ink">{numero(cats[c])}</b> {t}
                        </li>
                      ) : null,
                    )}
                  </ul>
                </div>
              );
            })}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                [numero(legalTotales.cites_fauna.I ?? 0), "animales en CITES apéndice I: comercio prohibido"],
                [numero((legalTotales.cites_fauna.II ?? 0) + (legalTotales.cites_fauna.III ?? 0)), "animales en CITES II y III: con permiso"],
                [numero(legalTotales.cites_flora.I ?? 0), "plantas en CITES apéndice I"],
                [numero(legalTotales.cites_flora.II ?? 0), "plantas en CITES II, casi todas orquídeas y cactus"],
              ] as const
            ).map(([v, e]) => (
              <div key={e} className="rounded-xl border border-line bg-paperSoft px-3 py-2">
                <dd className="font-display text-bloque font-bold tabular-nums text-ink">{v}</dd>
                <dt className="mt-0.5 text-micro leading-snug text-inkSoft">{e}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-micro leading-relaxed text-mute">
            Fuentes:{" "}
            {legalFuentes.map((f, i) => (
              <span key={f.nombre}>
                {i ? "; " : ""}
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
                  {f.nombre}
                </a>
              </span>
            ))}
            .
          </p>
        </Caja>

        <Caja titulo="Sobre estos datos" icono="fuentes" tono="neutro" nivel={3}>
          <p className="max-w-[80ch] text-meta leading-relaxed text-inkSoft">{especies.nota}</p>
        </Caja>
      </div>
    </Tablero>
  );
}
