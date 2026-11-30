import { Insertar } from "@/components/naturaleza/fichas/Insertar";
import { DerechosArea } from "@/components/naturaleza/fichas/DerechosArea";
import { catastroDeArea } from "@/lib/naturaleza/catastro";
import type { Metadata } from "next";
import especiesAnpJson from "@/data/naturaleza/anp_especies.json";
import { MiniaturasEspecies } from "@/components/naturaleza/fichas/Especie";
import { especiesDeArea } from "@/lib/naturaleza/especies";
import siluetaJson from "@/data/naturaleza/silueta.json";
import { CATEGORIAS } from "@/lib/naturaleza/categorias";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { BarrasAnios, hectareas } from "@/components/naturaleza/marco/comun";
import { AntesAhoraLugar } from "@/components/naturaleza/satelite/AntesAhoraLugar";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Caja, Chip, Fecha } from "@/components/naturaleza/piezas/ui";
import { Cifra } from "@/components/naturaleza/piezas/Cifra";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { diaMes } from "@/lib/naturaleza/datos";
import { anp, anpExtra, incendios } from "@/lib/naturaleza/resumen";

export const revalidate = 3600;

const AMBITO: Record<string, string> = { nacional: "Área nacional", regional: "Área de conservación regional", privada: "Área de conservación privada", zona_reservada: "Zona reservada" };

export async function generateMetadata(props: { params: Promise<{ codigo: string }> }): Promise<Metadata> {
  const params = await props.params;
  const a = anp.areas.find((x) => x.codigo === params.codigo);
  if (!a) return { title: "Área protegida" };
  return {
    title: a.nombre,
    description: `${a.categoria} en ${a.departamentos.join(", ")}: ${hectareas(a.hectareas)}, la deforestación detectada dentro desde 2001 y la minería ilegal, según el SERNANP.`,
    alternates: { canonical: urlCanonica("naturaleza", `/areas-protegidas/${a.codigo}`) },
  };
}

interface VidaAnp {
  especies: number;
  destacadas: { nombre: string; cientifico: string; grupo: string; n: number; foto: string; autor: string; licencia: string; url: string }[];
}
const especiesAnp = (especiesAnpJson as unknown as { areas: Record<string, VidaAnp> }).areas;
const silueta = siluetaJson as { ancho: number; alto: number; camino: string; oeste: number; norte: number; escala: number };
/** «un parque nacional», «una reserva nacional». */
const articulo = (categoria: string) => (/^(Reserva|Zona|Área)/.test(categoria) ? "una" : "un");

const fechaLarga = (iso: string) => `${diaMes(iso)} de ${iso.slice(0, 4)}`;

/**
 * La ficha de un área protegida (Gobserva Naturaleza), rehecha el 2026-11-27 con cajas (el usuario: «¿por qué sigue
 * habiendo texto plano con fondo plano?»): el encabezado con su categoría y ámbito, cuatro cifras, el antes y ahora desde el
 * satélite, el bosque perdido adentro año por año, la minería ilegal, los focos de calor y la norma que la creó.
 */
export default async function FichaArea(props: { params: Promise<{ codigo: string }> }) {
  const params = await props.params;
  const base = await baseProducto("naturaleza");
  const a = anp.areas.find((x) => x.codigo === params.codigo);
  if (!a) notFound();
  const def = a.deforestacion;
  const extra = anpExtra[a.codigo];
  const vida = especiesAnp[a.codigo];
  const conFicha = especiesDeArea(a.codigo);
  // Un resumen de Wikipedia de una sola frase («es un área protegida del Perú») no dice nada: se usa lo que protege su categoría.
  const wiki = extra?.wikipedia && extra.wikipedia.resumen.length >= 140 ? extra.wikipedia : null;
  const cat = CATEGORIAS[a.categoria];
  const puesto = anp.areas.filter((x) => x.hectareas > a.hectareas).length + 1;
  const pctPais = (a.hectareas / 128_521_560) * 100;
  const edad = a.fecha_norma ? Math.floor((Date.now() - new Date(a.fecha_norma).getTime()) / (365.25 * 86_400_000)) : null;
  const km = (p: [number, number], q: [number, number]) => {
    const r = Math.PI / 180;
    const h = Math.sin(((q[1] - p[1]) * r) / 2) ** 2 + Math.cos(p[1] * r) * Math.cos(q[1] * r) * Math.sin(((q[0] - p[0]) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  };
  const largoKm = km([a.bbox[0], a.bbox[1]], [a.bbox[2], a.bbox[3]]);
  const vecinas = anp.areas
    .filter((x) => x.codigo !== a.codigo)
    .map((x) => ({ codigo: x.codigo, nombre: x.nombre, km: km(a.centro, x.centro) }))
    .sort((x, y) => x.km - y.km)
    .slice(0, 3);
  const px = (a.centro[0] - silueta.oeste) * silueta.escala;
  const py = (silueta.norte - a.centro[1]) * silueta.escala;
  const anios = def?.por_anio ? Object.entries(def.por_anio).map(([anio, valor]) => ({ anio, valor })) : [];
  const minas = anp.mineria_ilegal.filter((m) => m.area === a.codigo);
  const concesionesMineras = catastroDeArea(a.codigo);
  const activas = minas.filter((m) => m.estado === "Activo").length;
  const focos = incendios.por_anp_7d.find((f) => f.codigo === a.codigo)?.n ?? 0;
  const peor = anios.length ? anios.reduce((m, x) => (x.valor > m.valor ? x : m), anios[0]) : null;

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Áreas protegidas", href: rutaEn(base, "/areas-protegidas") }, { etiqueta: a.nombre }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      {/* El encabezado: qué es y dónde, con las acciones. */}
      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-granate-50 text-granate">
            <IconoPixel nombre="areas" tamano={28} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">
              <Chip tono="acento">{a.categoria}</Chip>
              <Chip>{AMBITO[a.ambito] ?? a.ambito}</Chip>
              {a.departamentos.map((d) => (
                <Chip key={d}>{d}</Chip>
              ))}
            </div>
            <h1 className="mt-2.5 text-balance font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink sm:text-titulo">{a.nombre}</h1>
            {a.norma ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-meta text-inkSoft">
                Creada por <span className="font-semibold text-ink">{a.norma}</span>
                {a.fecha_norma ? <Fecha>{fechaLarga(a.fecha_norma)}</Fecha> : null}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
            <Link
              href={rutaEn(base, `/satelite?anp=${a.codigo}&desde=areas`)}
              className="nat-boton inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper"
            >
              <IconoPixel nombre="satelite" tamano={15} /> Ver en el satélite
            </Link>
            <Link
              href={rutaEn(base, `/areas-protegidas?area=${a.codigo}`)}
              className="nat-boton inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 text-dato font-semibold text-ink hover:bg-paperSoft"
            >
              <IconoPixel nombre="explorar" tamano={15} className="text-granate" /> En el mapa
            </Link>
          </div>
        </div>
      </header>

      {/* La foto y qué es, si Wikipedia y Commons la tienen. */}
      {extra?.imagen || wiki || cat ? (
        <div className={`mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper ${extra?.imagen ? "md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : ""}`}>
          {extra?.imagen ? (
            <figure className="relative min-h-[12rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={extra.imagen.url} alt={a.nombre} className="absolute inset-0 h-full w-full object-cover" />
              <figcaption className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-2 py-0.5 text-micro text-white/90">
                <a href={extra.imagen.pagina} target="_blank" rel="noopener noreferrer" className="hover:underline">
                  Foto: {extra.imagen.autor}, {extra.imagen.licencia}
                </a>
              </figcaption>
            </figure>
          ) : null}
          {wiki || cat ? (
            <div className="p-4 sm:p-6">
              <h2 className="font-display text-bloque font-bold text-ink">Qué protege</h2>
              <p className="mt-2 max-w-[70ch] text-cuerpo leading-relaxed text-inkSoft">{wiki ? wiki.resumen : cat?.que}</p>
              {vida?.destacadas.length ? (
                <p className="mt-2 max-w-[70ch] text-meta leading-relaxed text-inkSoft">
                  Aquí se han visto, entre otras especies, {vida.destacadas.slice(0, 3).map((e) => e.nombre.toLowerCase()).join(", ")}.
                </p>
              ) : null}
              <a href={(wiki ?? extra?.wikipedia)?.url ?? anp.fuente.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-2 text-dato font-semibold text-granate hover:underline">
                {wiki || extra?.wikipedia ? "Seguir leyendo en Wikipedia" : "Ver en el SERNANP"} <IconoPixel nombre="flecha" tamano={12} />
              </a>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Las cuatro cifras: lo que hay, no lo que falta. */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra base={base} procedencia="areas" icono="areas" valor={hectareas(a.hectareas)} etiqueta="de superficie protegida" nota={`La ${puesto}.ª más grande de las ${numero(anp.areas.length)}${pctPais >= 0.1 ? `; ${pctPais.toLocaleString("es-PE", { maximumFractionDigits: 1 })} % del tamaño del país` : ""}`} />
        {edad != null ? <Cifra base={base} procedencia="propia" icono="normas" valor={`${edad} ${edad === 1 ? "año" : "años"}`} etiqueta="protegida" nota={a.fecha_norma ? `Desde el ${fechaLarga(a.fecha_norma)}` : undefined} /> : null}
        {vida?.especies ? <Cifra base={base} procedencia="especies" icono="flora" tono="acento" valor={numero(vida.especies)} etiqueta="especies registradas" nota="Por la gente, en iNaturalist" /> : null}
        {def?.ha_desde_2001 ? (
          <Cifra base={base} procedencia="areas" icono="deforestacion" tono="perdida" valor={hectareas(def.ha_desde_2001)} etiqueta="de bosque perdido adentro desde 2001" nota={`${hectareas(def.ha)} en ${def.anio}`} />
        ) : minas.length ? (
          <Cifra base={base} procedencia="mineria-sitios" icono="mineria" tono="oro" valor={numero(minas.length)} etiqueta="sitios de minería ilegal" nota={`${numero(activas)} ${activas === 1 ? "activo" : "activos"}`} />
        ) : (
          <Cifra base={base} procedencia="mineria-sitios" icono="areas" tono="acento" valor="Sin hallazgos" etiqueta={focos ? "de minería ilegal" : "de minería ilegal ni focos de calor esta semana"} />
        )}
      </div>
      {concesionesMineras ? (
        <Link href={rutaEn(base, "/mineria-ilegal?desde=areas")} className="nat-boton mt-3 flex items-center gap-3 rounded-2xl border border-line bg-paper p-4 hover:border-granate/50">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
            <IconoPixel nombre="mineria" tamano={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-dato font-semibold text-ink">
              {numero(concesionesMineras.tituladas + concesionesMineras.en_tramite)} concesiones mineras caen dentro: {hectareas(concesionesMineras.ha)}, el {concesionesMineras.pct.toLocaleString("es-PE")} % del área
            </span>
            <span className="mt-0.5 block text-micro leading-relaxed text-inkSoft">
              {numero(concesionesMineras.tituladas)} tituladas y {numero(concesionesMineras.en_tramite)} en trámite, según el catastro del INGEMMET. No es por sí sola una falta: la concesión puede ser anterior al área, y su categoría decide qué se permite.
            </span>
          </span>
          <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate" />
        </Link>
      ) : null}
      <DerechosArea className="mt-4" codigo={a.codigo} nombre={a.nombre} base={base} />
      <Insertar className="mt-4" ruta={`/embeber/area/${a.codigo}`} titulo={a.nombre} />

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          {vida?.destacadas.length ? (
            <Caja
              icono="flora"
              titulo="Qué vive aquí"
              meta={`Las más registradas de ${numero(vida.especies)} especies con observaciones confirmadas en iNaturalist, en el rectángulo que encierra el área.`}
              accion={
                <a
                  href={`https://www.inaturalist.org/observations?swlng=${a.bbox[0]}&swlat=${a.bbox[1]}&nelng=${a.bbox[2]}&nelat=${a.bbox[3]}&quality_grade=research&view=species`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline"
                >
                  Todas <IconoPixel nombre="flecha" tamano={10} />
                </a>
              }
            >
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {vida.destacadas.map((e) => (
                  <li key={e.cientifico} className="min-w-0">
                    <a href={e.url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-xl border border-line bg-paperSoft">
                      <span className="relative block overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={e.foto} alt={`${e.nombre} (${e.cientifico})`} loading="lazy" className="block aspect-square w-full bg-paperDeep object-cover transition-transform duration-500 group-hover:scale-105" />
                        <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-micro font-semibold text-white">{e.grupo}</span>
                        <span className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-1.5 py-0.5 text-micro text-white/90">
                          {e.autor}, {e.licencia}
                        </span>
                      </span>
                      <span className="block p-2.5">
                        <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{e.nombre}</span>
                        <span className="block truncate text-micro italic text-inkSoft">{e.cientifico}</span>
                        <span className="mt-0.5 block font-mono text-micro text-mute">{numero(e.n)} registros</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </Caja>
          ) : null}

          {conFicha.length ? (
            <Caja icono="alerta" tono="fuego" titulo="Especies con ficha vistas aquí" meta="Amenazadas, endémicas y de las más vistas del país con registros dentro del rectángulo del área. Cada una abre su mapa y sus meses." cuerpo="p-3 sm:p-4">
              {/* recorte: ocho especies, las amenazadas primero. */}
              <MiniaturasEspecies items={conFicha.slice(0, 8)} href={(id) => rutaEn(base, `/flora-y-fauna/${id}?desde=areas`)} />
            </Caja>
          ) : null}

          <Caja icono="satelite" titulo="Desde el satélite" meta="El centro del área en 2000 y en la imagen de 30 m más clara de los últimos meses.">
            <AntesAhoraLugar
              lon={a.centro[0]}
              lat={a.centro[1]}
              ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)}
              nombre={a.nombre}
              enlaceVisor={rutaEn(base, `/satelite?anp=${a.codigo}&desde=areas`)}
            />
          </Caja>

          {anios.length ? (
            <Caja icono="deforestacion" tono="perdida" titulo="Bosque perdido adentro, año por año" meta={peor && peor.valor > 0 ? `El peor año: ${peor.anio}, con ${hectareas(peor.valor)}.` : "Monitoreo del SERNANP desde 2001."}>
              <BarrasAnios
                valores={anios}
                unidad="hectáreas"
                ultimoParcial={def ? `${def.anio}: ${hectareas(def.ha)} hasta el ${diaMes(def.ultima_fecha ?? anp.totales.deforestacion.hasta)}; el año aún no termina.` : undefined}
              />
            </Caja>
          ) : null}

          {minas.length ? (
            <Caja icono="mineria" tono="oro" titulo="Minería ilegal adentro" meta={`${numero(minas.length)} ${minas.length === 1 ? "sitio registrado" : "sitios registrados"} por el SERNANP, ${numero(activas)} ${activas === 1 ? "activo" : "activos"}.`} cuerpo="p-0">
              <ul className="divide-y divide-line">
                {/* recorte: los diez primeros; la última fila dice cuántos faltan. */}
                {minas.slice(0, 10).map((m, i) => (
                  <li key={i} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                    <span className="min-w-0">
                      <span className="block truncate text-dato font-semibold text-ink">{m.lugar ?? "Sin nombre"}</span>
                      <span className="block truncate text-micro text-inkSoft">{m.tipo}</span>
                    </span>
                    <Chip tono={m.estado === "Activo" ? "fuego" : "neutro"}>{m.estado}</Chip>
                  </li>
                ))}
                {minas.length > 10 ? <li className="px-4 py-2.5 text-micro text-inkSoft sm:px-5">Y {numero(minas.length - 10)} sitios más.</li> : null}
              </ul>
            </Caja>
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          <Caja icono="lugar" titulo="Dónde está" meta={a.departamentos.join(", ")}>
            <div className="flex items-center gap-4">
              <svg viewBox={`-14 -6 ${silueta.ancho + 28} ${silueta.alto + 12}`} className="h-40 w-28 shrink-0 overflow-visible" role="img" aria-label={`${a.nombre}, en el mapa del Perú`}>
                <path d={silueta.camino} fill="rgb(var(--granate) / 0.12)" stroke="rgb(var(--granate) / 0.7)" strokeWidth="1.5" strokeLinejoin="round" />
                <rect x={px - 5} y={py - 5} width="10" height="10" fill="rgb(var(--granate))" stroke="rgb(var(--paper))" strokeWidth="2" />
              </svg>
              <dl className="min-w-0 flex-1 space-y-2 text-meta">
                <div>
                  <dt className="text-micro text-inkSoft">Centro</dt>
                  <dd className="font-mono text-ink">
                    {Math.abs(a.centro[1]).toFixed(2).replace(".", ",")}° S, {Math.abs(a.centro[0]).toFixed(2).replace(".", ",")}° O
                  </dd>
                </div>
                <div>
                  <dt className="text-micro text-inkSoft">De punta a punta</dt>
                  <dd className="font-mono text-ink">unos {numero(Math.round(largoKm))} km</dd>
                </div>
              </dl>
            </div>
            {vecinas.length ? (
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-micro font-semibold text-inkSoft">Las áreas protegidas más cercanas</p>
                <ul className="mt-1.5 space-y-0.5">
                  {vecinas.map((v) => (
                    <li key={v.codigo}>
                      <Link href={rutaEn(base, `/areas-protegidas/${v.codigo}`)} className="group flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 hover:bg-paperSoft">
                        <span className="min-w-0 truncate text-dato font-semibold text-ink group-hover:text-granate">{v.nombre}</span>
                        <span className="shrink-0 font-mono text-micro text-inkSoft">a {numero(Math.round(v.km))} km</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Caja>

          <Caja
            icono="areas"
            titulo={`Qué es ${articulo(a.categoria)} ${a.categoria.toLowerCase()}`}
            meta={cat ? (cat.uso === "indirecto" ? "De uso indirecto: no se extrae nada." : cat.uso === "directo" ? "De uso directo: se aprovecha con reglas." : "Categoría transitoria.") : undefined}
          >
            {cat ? (
              <>
                <p className="text-cuerpo leading-relaxed text-inkSoft">{cat.que}</p>
                <p className="mt-3 rounded-xl bg-paperSoft p-3 text-meta leading-relaxed text-ink">
                  <b className="font-semibold">Qué se puede hacer adentro:</b> {cat.permite}
                </p>
              </>
            ) : null}
            <dl className="mt-4 grid gap-2.5 border-t border-line pt-3 text-meta">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-inkSoft">Quién la administra</dt>
                <dd className="text-right font-semibold text-ink">{a.ambito === "regional" ? "El gobierno regional" : a.ambito === "privada" ? "Su propietario" : "El SERNANP"}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-inkSoft">Norma de creación</dt>
                <dd className="text-right font-semibold text-ink">{a.norma ?? "Sin dato"}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-inkSoft">Código SERNANP</dt>
                <dd className="text-right font-mono text-ink">{a.codigo_sernanp}</dd>
              </div>
            </dl>
            <p className="mt-3 text-micro text-mute">Según la Ley 26834 de Áreas Naturales Protegidas.</p>
          </Caja>

          <Caja icono="alerta" tono={focos || minas.length || def?.ha ? "fuego" : "acento"} titulo="Qué la amenaza hoy" meta="Lo que registran el SERNANP y la NASA.">
            <ul className="space-y-2">
              {[
                {
                  ok: !(def?.ha ?? 0),
                  neutro: !def,
                  texto: def ? (def.ha ? `${hectareas(def.ha)} de bosque perdido adentro en ${def.anio}` : `Sin bosque perdido adentro en ${def.anio}`) : "Fuera del monitoreo de deforestación del SERNANP, que cubre las áreas con bosque amazónico",
                },
                { ok: !minas.length, neutro: false, texto: minas.length ? `${numero(minas.length)} sitios de minería ilegal, ${numero(activas)} activos` : "Sin sitios de minería ilegal registrados" },
                { ok: !focos, neutro: false, texto: focos ? `${numero(focos)} focos de calor en los últimos 7 días` : "Sin focos de calor en los últimos 7 días" },
              ].map((x) => (
                <li key={x.texto} className="flex items-start gap-2.5 rounded-xl bg-paperSoft px-3 py-2.5 text-meta leading-snug text-ink">
                  <span aria-hidden className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-[2px] ${x.neutro ? "bg-paperEdge" : x.ok ? "bg-granate" : "bg-[rgb(var(--nat-fuego))]"}`} />
                  {x.texto}
                </li>
              ))}
            </ul>
            {focos ? (
              <Link href={rutaEn(base, "/incendios?ver=areas&desde=areas")} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate hover:underline">
                Ver los focos en el mapa <IconoPixel nombre="flecha" tamano={11} />
              </Link>
            ) : null}
          </Caja>

          <p className="rounded-2xl border border-line bg-paper px-4 py-3 text-micro leading-relaxed text-mute">
            Fuentes:{" "}
            <a href={anp.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              SERNANP, geoservicios
            </a>{" "}
            (datos al {fechaLarga(anp.actualizado)}), NASA FIRMS e iNaturalist.
          </p>
        </div>
      </div>
    </div>
  );
}
