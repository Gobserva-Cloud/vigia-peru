import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import siluetaJson from "@/data/naturaleza/silueta.json";
import { Migas } from "@/components/patrones/Migas";
import { MapaRegiones } from "@/components/naturaleza/apps/MapaRegiones";
import { Caja, Chip, Puntos } from "@/components/naturaleza/piezas/ui";
import { Cifra } from "@/components/naturaleza/piezas/Cifra";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { fechaCorta, nombreMes } from "@/lib/naturaleza/datos";
import { AMENAZA, CATEGORIA_UICN, especiesPorId, lugaresConsultado, lugaresDe, mediosDe, proteccionDe } from "@/lib/naturaleza/especies";
import { CantoEspecie } from "@/components/naturaleza/fichas/CantoEspecie";
import { GaleriaEspecie, LaminasEspecie, ProteccionEspecie } from "@/components/naturaleza/fichas/MediosEspecie";
import { LupaImagen } from "@/components/naturaleza/piezas/LupaImagen";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";
import { anp } from "@/lib/naturaleza/resumen";

export const revalidate = 3600;

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number };
const lista = (xs: string[]) => xs.join(", ").replace(/, ([^,]*)$/, " y $1");

// Con unas 2 000 especies (2026-12-01), el build arma sólo las fichas de las más vistas; las demás se arman en su primera
// visita y quedan en caché (ISR y la caché de borde).
export function generateStaticParams() {
  return [...especiesPorId().values()]
    .sort((a, b) => b.observaciones - a.observaciones)
    .slice(0, 150)
    .map((e) => ({ id: String(e.id) }));
}

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const params = await props.params;
  const e = especiesPorId().get(Number(params.id));
  if (!e) return { title: "Especie" };
  return {
    title: `${e.nombre} (${e.cientifico}): dónde y cuándo se la ve en el Perú`,
    description: `${e.nombre}: ${numero(e.observaciones)} registros confirmados en el Perú, en qué regiones y áreas protegidas se la ha visto, en qué meses y su estado de conservación.`,
    alternates: { canonical: urlCanonica("naturaleza", `/flora-y-fauna/${e.id}`) },
  };
}

/**
 * La ficha de una especie (Gobserva Naturaleza, 2026-11-28): su foto, su estado de conservación explicado y, de las
 * observaciones confirmadas de iNaturalist, el mapa de dónde se la ha visto, las regiones y áreas protegidas, y en qué
 * meses del año. Cada región y cada área llevan a su ficha.
 */
export default async function FichaEspecie(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const todas = especiesPorId();
  const e = todas.get(Number(params.id));
  if (!e) notFound();
  const base = baseFija("naturaleza");
  const l = lugaresDe(e.id);
  // Lo que se sumó el 2026-12-01: su galería, su canto, sus láminas antiguas y qué la protege.
  const medios = mediosDe(e.id);
  const proteccion = proteccionDe(e.cientifico);
  const laminas = medios?.ilustraciones ?? [];
  const antiguas = laminas.length > 0 && laminas.every((x) => x.anio != null && x.anio < 1930);
  const amenazada = AMENAZA.has(e.estado?.codigo ?? "");
  const maxCelda = Math.max(1, ...(l?.celdas.map((c) => c[2]) ?? [1]));
  const puntos = (l?.celdas ?? []).map(([lon, lat, n]): [number, number, number] => [(lon - silueta.oeste) * silueta.escala, (silueta.norte - lat) * silueta.escala, 1.6 + Math.sqrt(n / maxCelda) * 2.6]);
  const deps = (l?.departamentos ?? []).filter(([u]) => DEPARTAMENTOS[u]);
  const maxDep = Math.max(1, ...deps.map((d) => d[1]));
  const intensidad = Object.fromEntries(deps.map(([u, n]) => [u, n / maxDep]));
  const areas = (l?.areas ?? []).map(([c, n]) => ({ area: anp.areas.find((a) => a.codigo === c), n })).filter((x): x is { area: (typeof anp.areas)[number]; n: number } => !!x.area);
  const meses = l?.meses ?? [];
  const maxMes = Math.max(1, ...meses);
  const mejor = meses.length ? meses.indexOf(maxMes) : -1;
  const peor = meses.length ? meses.indexOf(Math.min(...meses)) : -1;
  // Las vecinas de su grupo, para seguir mirando.
  const delGrupo = [...todas.values()].filter((x) => x.claveGrupo === e.claveGrupo);
  const k = delGrupo.findIndex((x) => x.id === e.id);
  const otras = [...delGrupo.slice(k + 1), ...delGrupo.slice(0, k)].slice(0, 4);

  const frase =
    l && deps.length
      ? `En el Perú tiene ${numero(e.observaciones)} registros confirmados. De los ${numero(l.leidas)} más recientes, la mayoría son de ${lista(deps.slice(0, 3).map(([u]) => DEPARTAMENTOS[u]))}${mejor >= 0 && meses[mejor] > 0 ? `, y el mes en que más se la registra es ${nombreMes(mejor + 1)}` : ""}.`
      : `En el Perú tiene ${numero(e.observaciones)} registros confirmados en iNaturalist.`;

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Flora y fauna", href: rutaEn(base, "/flora-y-fauna") }, { etiqueta: e.nombre }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <figure className="relative min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={e.foto.grande} alt={`${e.nombre} (${e.cientifico})`} className="block aspect-[4/3] h-full w-full bg-paperDeep object-cover md:aspect-auto md:max-h-[26rem] md:min-h-[20rem]" />
          <figcaption className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-2 py-1 text-micro text-white/90">
            Foto: {e.foto.autor}, {e.foto.licencia}
            {e.foto.en_peru ? ", tomada en el Perú" : ""}
          </figcaption>
        </figure>
        <div className="flex min-w-0 flex-col p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">{e.grupo}</Chip>
            {e.estado ? (
              <Chip tono={amenazada ? "fuego" : "neutro"}>
                {e.estado.nombre}
                {e.estado.ambito === "Perú" ? " en el Perú" : " (UICN)"}
              </Chip>
            ) : null}
            {e.endemica ? <Chip tono="oro">Sólo vive en el Perú</Chip> : null}
            {proteccion?.ds ? <Chip tono="fuego">Protegida por ley peruana</Chip> : null}
            {proteccion?.cites ? <Chip tono="neutro">CITES {proteccion.cites}</Chip> : null}
            {medios?.sonido ? (
              <a href="#escuchala" className="inline-flex">
                <Chip tono="acento">Escúchala</Chip>
              </a>
            ) : null}
          </div>
          <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{e.nombre}</h1>
          <p className="mt-0.5 text-destacado italic text-inkSoft">{e.cientifico}</p>
          {e.resumen ? <p className="mt-3 line-clamp-5 max-w-[68ch] text-cuerpo leading-relaxed text-ink">{e.resumen}</p> : null}
          <p className="mt-3 max-w-[68ch] text-meta leading-relaxed text-inkSoft">{frase}</p>
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <a href={e.url} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              Sus registros en iNaturalist <ArrowUpRight size={14} aria-hidden />
            </a>
            {e.wikipedia ? (
              <a href={e.wikipedia} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                Wikipedia <ArrowUpRight size={14} aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra base={base} procedencia="especies" icono="flora" tono="acento" valor={numero(e.observaciones)} etiqueta="registros confirmados en el Perú" />
        <Cifra base={base} procedencia="especies" icono="lugar" valor={deps.length ? numero(deps.length) : "Sin dato"} etiqueta={deps.length === 1 ? "región donde se la ha visto" : "regiones donde se la ha visto"} nota={deps.length ? `De 25. La primera: ${DEPARTAMENTOS[deps[0][0]]}` : undefined} />
        <Cifra base={base} procedencia="especies" icono="areas" valor={numero(areas.length)} etiqueta="áreas protegidas con registros" nota={areas[0] ? areas[0].area.nombre : "Ninguna entre sus registros recientes"} />
        <Cifra base={base} procedencia="especies" icono="alerta" tono={amenazada ? "fuego" : "neutro"} valor={e.estado?.codigo ?? "Sin evaluar"} etiqueta={e.estado ? `${e.estado.nombre}${e.estado.ambito === "Perú" ? ", lista del Perú" : ", Lista Roja de la UICN"}` : "sin categoría de conservación"} />
      </div>

      <LupaImagen />
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          {medios?.galeria.length ? (
            <Caja icono="flora" titulo="Fotos tomadas en el Perú" meta={`Las ${medios.galeria.length} con más votos en iNaturalist, todas con licencia libre. Toca una para verla grande o bajarla.`} cuerpo="p-2 sm:p-3">
              <GaleriaEspecie fotos={medios.galeria} nombre={e.nombre} />
            </Caja>
          ) : null}
          {l && deps.length ? (
            <Caja icono="lugar" titulo="Dónde se la ha visto" meta={`Sus ${numero(l.leidas)} registros más recientes. Cada cuadro junta los de unos 11 km a la redonda; toca una región para abrir su ficha.`} cuerpo="p-0">
              <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
                <div className="grid place-items-center border-b border-line bg-paperSoft p-4 md:border-b-0 md:border-r">
                  <MapaRegiones base={base} nombres={DEPARTAMENTOS} valores={intensidad} puntos={puntos} className="h-80 w-auto max-w-full" />
                </div>
                <ol className="space-y-2.5 p-4 sm:p-5">
                  {/* recorte: las diez regiones con más registros; el mapa las muestra todas. */}
                  {deps.slice(0, 10).map(([u, n]) => (
                    <li key={u}>
                      <Link href={rutaEn(base, `/regiones/${u}`)} className="group block">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate text-dato font-semibold text-ink group-hover:text-granate">{DEPARTAMENTOS[u]}</span>
                          <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">{numero(n)}</span>
                        </span>
                        <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                          <span className="block h-full bg-[rgb(var(--nat-oro))]" style={{ width: `${Math.max(2, (n / maxDep) * 100)}%` }} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
              {l.difusas ? (
                <p className="border-t border-line px-4 py-2.5 text-micro leading-relaxed text-mute sm:px-5">
                  {numero(l.difusas)} de estos registros llegan con el lugar corrido hasta 20 km: iNaturalist lo hace con las especies que alguien podría ir a cazar o colectar.
                </p>
              ) : null}
            </Caja>
          ) : (
            <Caja icono="lugar" titulo="Dónde se la ha visto">
              <p className="text-meta leading-relaxed text-inkSoft">
                Todavía no juntamos sus registros por región para esta especie.{" "}
                <a href={`https://www.inaturalist.org/observations?place_id=7513&taxon_id=${e.id}&subview=map`} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
                  Míralos en el mapa de iNaturalist
                </a>
                .
              </p>
            </Caja>
          )}

          {meses.some((m) => m > 0) ? (
            <Caja icono="fuentes" tono="oro" titulo="En qué meses se la ve" meta="Registros por mes del año, juntando todos los años.">
              <ol className="flex h-36 items-end gap-1 sm:gap-2">
                {meses.map((n, i) => (
                  <li key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${nombreMes(i + 1)}: ${n}`}>
                    <span className="font-mono text-micro tabular-nums text-inkSoft">{n}</span>
                    <span aria-hidden className={`w-full rounded-sm ${i === mejor ? "bg-granate" : "bg-[rgb(var(--nat-oro))]"}`} style={{ height: `${Math.max(4, (n / maxMes) * 84)}px` }} />
                    <span className="font-mono text-micro uppercase text-inkSoft">{nombreMes(i + 1).slice(0, 1)}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
                Más registros en {nombreMes(mejor + 1)} no siempre quiere decir más ejemplares: también hay meses en que sale más gente a mirar (vacaciones, temporada seca en la selva).
              </p>
            </Caja>
          ) : null}
          {laminas.length ? (
            <Caja icono="fuentes" tono="oro" titulo={antiguas ? "Cómo la dibujaron hace más de un siglo" : "Cómo la dibujaron"} meta="Láminas de libros de historia natural, de dominio público, en Wikimedia Commons.">
              <LaminasEspecie laminas={laminas} nombre={e.nombre} />
            </Caja>
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          {medios?.sonido ? (
            <div id="escuchala" className="scroll-mt-24">
              <Caja icono="ave" tono="acento" titulo="Escúchala" meta="Su canto o su llamada, grabados por alguien que la encontró.">
                <CantoEspecie url={medios.sonido.url} autor={medios.sonido.a} licencia={medios.sonido.l} enlace={medios.sonido.u} enPeru={medios.sonido.peru} nombre={e.nombre} />
              </Caja>
            </div>
          ) : null}
          {proteccion && (proteccion.ds || proteccion.cites || proteccion.lr) ? (
            <Caja icono="normas" tono="fuego" titulo="Qué la protege" meta="Las listas oficiales del Perú y el convenio CITES, que ordena su comercio entre países.">
              <ProteccionEspecie p={proteccion} />
            </Caja>
          ) : null}
          {e.estado ? (
            <Caja icono="alerta" tono={amenazada ? "fuego" : "neutro"} titulo="Su estado de conservación" meta={e.estado.ambito === "Perú" ? "Según la lista de especies amenazadas del Perú" : `Según ${e.estado.autoridad ?? "la Lista Roja de la UICN"}`}>
              <p className="text-meta leading-relaxed text-ink">{CATEGORIA_UICN[e.estado.codigo] ?? e.estado.nombre}</p>
              <ol className="mt-3 flex gap-1" aria-label="La escala de la Lista Roja, de menos a más riesgo">
                {["LC", "NT", "VU", "EN", "CR"].map((c) => (
                  <li
                    key={c}
                    className={`flex-1 rounded-md border py-1.5 text-center font-mono text-micro font-semibold ${
                      c === e.estado?.codigo ? (amenazada ? "border-transparent bg-[rgb(var(--nat-fuego))] text-paper" : "border-transparent bg-granate text-paper") : "border-line text-mute"
                    }`}
                  >
                    {c}
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-micro text-mute">De menos riesgo (LC) a más (CR).</p>
            </Caja>
          ) : null}

          <Caja icono="areas" titulo="En qué áreas protegidas" meta={areas.length ? "Áreas en cuyo rectángulo caen sus registros recientes." : undefined} cuerpo="p-2">
            {areas.length ? (
              <ul>
                {/* recorte: hasta diez áreas, las de más registros. */}
                {areas.slice(0, 10).map(({ area, n }) => (
                  <li key={area.codigo}>
                    <Link href={rutaEn(base, `/areas-protegidas/${area.codigo}`)} className="group flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 hover:bg-paperSoft">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{area.nombre}</span>
                        <span className="block truncate text-micro text-inkSoft">{area.departamentos.join(", ")}</span>
                      </span>
                      <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{numero(n)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-3 text-meta leading-relaxed text-inkSoft">Ninguno de sus registros recientes con lugar exacto cae dentro del rectángulo de un área protegida.</p>
            )}
          </Caja>

          <Caja icono="explorar" tono="oro" titulo="Para el aula" meta="Tres preguntas que se responden con esta ficha.">
            <Puntos numerados columnas={1}>
              <li>{deps.length ? `¿Qué tienen en común ${lista(deps.slice(0, 2).map(([u]) => DEPARTAMENTOS[u]))}, donde más se la ve: costa, sierra o selva?` : "¿En qué tipo de lugar vive esta especie?"}</li>
              <li>{mejor >= 0 && peor >= 0 && mejor !== peor ? `¿Por qué habrá más registros en ${nombreMes(mejor + 1)} que en ${nombreMes(peor + 1)}: cambia la especie o cambia quién sale a mirar?` : "¿En qué época del año sería más fácil verla?"}</li>
              <li>{amenazada ? "¿Qué la amenaza? Busca en los mapas de deforestación y de minería qué pasa donde vive." : "¿Que haya muchos registros quiere decir que hay muchos ejemplares? ¿Qué otra cosa podría explicarlo?"}</li>
            </Puntos>
          </Caja>
        </div>
      </div>

      {otras.length ? (
        <Caja className="mt-4" icono="flora" titulo={e.claveGrupo === "amenazadas" ? "Más especies amenazadas" : e.claveGrupo === "endemicas" ? "Más especies que sólo viven aquí" : `Más ${e.grupo.toLowerCase()}`} cuerpo="p-3 sm:p-4">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {otras.map((x) => (
              <li key={x.id}>
                <Link href={rutaEn(base, `/flora-y-fauna/${x.id}`)} className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-paper hover:border-granate/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.foto.medio} alt="" loading="lazy" className="block aspect-[4/3] w-full bg-paperDeep object-cover" />
                  <span className="p-3">
                    <span className="block text-dato font-semibold leading-snug text-ink group-hover:text-granate">{x.nombre}</span>
                    <span className="block text-micro italic text-inkSoft">{x.cientifico}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Caja>
      ) : null}

      <p className="mt-4 rounded-2xl border border-line bg-paper px-4 py-3 text-micro leading-relaxed text-inkSoft">
        Registros de personas en iNaturalist con «grado de investigación» (la identificación fue confirmada por otros), consultados el {fechaCorta(lugaresConsultado)}. Muestran dónde hay gente mirando, no toda el área donde vive la especie. Las fotos y los cantos tienen licencia libre y llevan su crédito; las láminas son de Wikimedia Commons. Qué la protege: los decretos supremos 004-2014-MINAGRI (fauna) y 043-2006-AG (flora), el Libro Rojo del SERFOR (2018) y los listados CITES del MINAM, en datos de Paul E. Santos.
      </p>
    </div>
  );
}
