import { MarMasDatos } from "@/components/naturaleza/fichas/MarMasDatos";
import { VisorImagen } from "@/components/naturaleza/piezas/VisorImagen";
import type { Metadata } from "next";
import siluetaJson from "@/data/naturaleza/silueta.json";
import marVidaJson from "@/data/naturaleza/mar_vida.json";
import { especiesPorId } from "@/lib/naturaleza/especies";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import AppMar, { type DatosMar } from "@/components/naturaleza/apps/AppMar";
import { Cifra, PieProcedencia } from "@/components/naturaleza/piezas/Cifra";
import { Caja, Chip, Fecha, Tablero, Puntos } from "@/components/naturaleza/piezas/ui";
import { RecordarVista } from "@/components/naturaleza/piezas/Volver";
import { TablaDatos, hectareas } from "@/components/naturaleza/marco/comun";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { AREAS_MARINAS, barcos, imagenRadar, mar, nombreBandera, barcosDetalle } from "@/lib/naturaleza/mar";
import { anp } from "@/lib/naturaleza/resumen";

export const metadata: Metadata = {
  title: "El mar del Perú: posibles manchas de petróleo, pesca y temperatura",
  description: "El mar peruano en datos abiertos: las 200 millas, las posibles manchas de petróleo que ve el radar, las áreas marinas protegidas, la anchoveta descargada en cada puerto y la temperatura del mar desde 1970.",
  alternates: { canonical: urlCanonica("naturaleza", "/mar") },
};

export const revalidate = 3600;

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number; camino: string };
const px = (lon: number) => (lon - silueta.oeste) * silueta.escala;
const py = (lat: number) => (silueta.norte - lat) * silueta.escala;

type Vista = "resumen" | "barcos" | "manchas" | "areas" | "pesca" | "temperatura" | "leer";
const VISTAS: { clave: Vista; texto: string; icono: NombreIconoPixel }[] = [
  { clave: "resumen", texto: "El mapa del mar", icono: "satelite" },
  { clave: "barcos", texto: "Barcos, en tabla", icono: "lugar" },
  { clave: "manchas", texto: "Manchas: la galería", icono: "alerta" },
  { clave: "areas", texto: "Áreas marinas protegidas", icono: "areas" },
  { clave: "pesca", texto: "Anchoveta por puerto", icono: "ave" },
  { clave: "temperatura", texto: "Temperatura del mar", icono: "incendios" },
  { clave: "leer", texto: "Cómo leerlo y qué falta", icono: "fuentes" },
];

/** El mar en un dibujo: la costa, el límite de las 200 millas y un cuadro por cada posible mancha. */
function MapaMar({ className }: { className?: string }) {
  const a = mar.limite.anillo;
  let camino = "";
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < a.length; i += 2) {
    const x = px(a[i]);
    const y = py(a[i + 1]);
    camino += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const ultimo = Math.max(...mar.manchas.puntos.map((p) => p[3]));
  return (
    <svg viewBox={`${minX - 3} ${minY - 3} ${maxX - minX + 6} ${maxY - minY + 6}`} className={className} role="img" aria-label={`Mapa del mar del Perú con ${mar.manchas.total} posibles manchas de petróleo dentro de las 200 millas`}>
      <path d={`${camino}Z`} fill="rgb(var(--granate) / 0.07)" stroke="rgb(var(--granate) / 0.55)" strokeWidth={0.5} strokeDasharray="2 1.5" />
      <path d={silueta.camino} fill="rgb(var(--paper-deep))" stroke="rgb(var(--line))" strokeWidth={0.5} />
      <g shapeRendering="crispEdges">
        {mar.manchas.puntos.map(([lon, lat, km2, anio], i) => {
          const lado = 1.6 + Math.sqrt(km2) * 0.45;
          return <rect key={i} x={px(lon) - lado / 2} y={py(lat) - lado / 2} width={lado} height={lado} fill={anio === ultimo ? "rgb(var(--nat-fuego))" : "rgb(var(--nat-oro))"} stroke="rgb(var(--ink))" strokeWidth={0.2} />;
        })}
      </g>
    </svg>
  );
}

/**
 * Mar (Gobserva Naturaleza, 2026-11-28): una miniapp con barra lateral y una vista por pantalla. Todo sale de fuentes
 * abiertas y sin clave. Las manchas son «posibles»: las ve un modelo en imágenes de radar y no son derrames confirmados;
 * el sitio no dice qué barco o instalación sería el origen. Los barcos por AIS no están: su fuente pide clave.
 */
export default async function Mar(
  props: { searchParams?: Promise<{ ver?: string; lab?: string; anio?: string; pagina?: string; orden?: string; barco?: string }> }
) {
  const searchParams = await props.searchParams;
  const base = baseFija("naturaleza");
  // El mapa es la entrada: «/mar», «?ver=barcos» y «?ver=manchas» abren la app de mapa en esa pestaña. Las tablas y lo que
  // no es de mapa (anchoveta, temperatura, cómo leerlo) van en páginas de tablero: «?ver=barcos-tabla», «?ver=pesca»…
  const ver = searchParams?.ver ?? "";
  const enMapa = ver === "" || ver === "resumen" || ver === "barcos" || ver === "manchas" || ver === "entran" || ver === "buscar" || ver === "mapa";
  const alias: Record<string, Vista> = { "barcos-tabla": "barcos", "manchas-tabla": "manchas" };
  const vista: Vista = alias[ver] ?? (VISTAS.some((v) => v.clave === ver) ? (ver as Vista) : "resumen");
  const ruta = (v: Vista, extra = "") => rutaEn(base, v === "resumen" ? "/mar" : `/mar?ver=${v === "barcos" ? "barcos-tabla" : v === "manchas" ? "manchas-tabla" : v}${extra}`);
  const m = mar.manchas;
  const areas = anp.areas.filter((a) => AREAS_MARINAS.test(a.nombre)).sort((x, y) => y.hectareas - x.hectareas);
  const haMarinas = areas.reduce((s, a) => s + a.hectareas, 0);
  const pesca = mar.anchoveta;
  const anioPesca = pesca.por_anio[pesca.por_anio.length - 1];
  const maxPuerto = Math.max(1, ...pesca.puertos.map((p) => p.total));
  const labs = mar.temperatura.laboratorios;
  const lab = labs.find((l) => l.laboratorio === searchParams?.lab) ?? labs.find((l) => l.laboratorio === "Paita") ?? labs[0];
  const temps = lab.anios;
  const minT = Math.min(...temps.map((t) => t.c));
  const maxT = Math.max(...temps.map((t) => t.c));
  const caliente = [...temps].sort((x, y) => y.c - x.c)[0];
  const ultimoAnio = m.por_anio[m.por_anio.length - 1];
  const maxAnio = Math.max(1, ...m.por_anio.map((x) => x.n));
  // La galería de manchas: de nueve en nueve, por fecha o por tamaño.
  const ordenManchas = searchParams?.orden === "grandes" ? "grandes" : "";
  const todasManchas = ordenManchas ? [...m.lista].sort((x, y) => y.km2 - x.km2) : m.lista;
  const paginasManchas = Math.max(1, Math.ceil(todasManchas.length / 9));
  const paginaManchas = Math.min(paginasManchas, Math.max(1, Number.parseInt(searchParams?.pagina ?? "1", 10) || 1));
  const tramoManchas = todasManchas.slice((paginaManchas - 1) * 9, paginaManchas * 9);
  // Barcos: el último año completo (el penúltimo de la serie; el último va a medias) y sus banderas.
  const anioBarcos = /^\d{4}$/.test(searchParams?.anio ?? "") && barcos.franja.some((x) => x.anio === Number(searchParams!.anio)) ? Number(searchParams!.anio) : barcos.franja[barcos.franja.length - 2].anio;
  const afuera = barcos.franja.find((x) => x.anio === anioBarcos)!;
  const adentro = barcos.dentro.find((x) => x.anio === anioBarcos)!;
  const horasAfuera = afuera.banderas.reduce((t, b) => t + b.horas, 0);
  const primera = afuera.banderas[0];
  const maxAfuera = Math.max(1, ...afuera.banderas.map((b) => b.horas));
  const maxAdentro = Math.max(1, ...adentro.banderas.map((b) => b.horas));
  const meses = barcos.franja_mensual.map((x) => ({ mes: x.mes, horas: Object.values(x.horas).reduce((t, v) => t + v, 0) }));
  const maxMes = Math.max(1, ...meses.map((x) => x.horas));
  const radarAnio = barcos.radar.dentro.find((x) => x.anio === anioBarcos);

  if (enMapa) {
    const dia = new Date(Date.now() - 5 * 3600_000 - 3 * 86_400_000).toISOString().slice(0, 10);
    const ultimoBarcos = barcos.franja[barcos.franja.length - 2];
    const chn = ultimoBarcos.banderas.find((x) => x.bandera === "CHN");
    const datos: DatosMar = {
      limite: { anillo: mar.limite.anillo, km2: mar.limite.km2 },
      celdas: barcos.celdas,
      mensual: barcos.franja_mensual,
      banderas: Object.fromEntries([...new Set([...barcos.celdas.filas.map((f) => f[5]).filter((x): x is string => !!x), ...barcos.franja_mensual.flatMap((x) => Object.keys(x.horas))])].map((c) => [c, nombreBandera(c)])),
      manchas: {
        total: m.total,
        desde: m.desde.slice(0, 4),
        conImagen: m.lista.filter((x) => x.escena).length,
        fuenteImagen: m.imagen.fuente,
        lista: m.lista.map((x) => ({ id: x.id, anio: Number(x.fecha.slice(0, 4)), fechaCorta: fechaCorta(x.fecha), km2: x.km2, lon: x.lon, lat: x.lat, url: x.url, imagen: imagenRadar(x, 600), contorno: x.contorno ?? [] })),
      },
      detalle: (() => {
        const d = barcosDetalle;
        const chinaDentro = d.dentro.por_bandera.find((x) => x.bandera === "CHN");
        return {
          desde: fechaCorta(d.desde),
          hasta: fechaCorta(d.hasta),
          dentroTotal: d.dentro.total,
          dentroPeru: d.dentro.por_bandera.find((x) => x.bandera === "PER")?.barcos ?? 0,
          dentroPorBandera: d.dentro.por_bandera.map((x) => ({ nombre: nombreBandera(x.bandera), barcos: x.barcos, horas: x.horas })),
          chinaDentro: chinaDentro?.barcos ?? 0,
          chinaDentroPorAnio: barcos.dentro.map((a) => ({ anio: a.anio, barcos: a.banderas.find((b) => b.bandera === "CHN")?.barcos ?? 0, horas: a.banderas.find((b) => b.bandera === "CHN")?.horas ?? 0 })),
          franjaTotal: d.franja.total,
          chinaFranja: d.franja.por_bandera.find((x) => x.bandera === "CHN")?.barcos ?? 0,
          franjaPorBandera: d.franja.por_bandera.slice(0, 6).map((x) => ({ nombre: nombreBandera(x.bandera), barcos: x.barcos, horas: x.horas })),
        };
      })(),
      barcos: barcos.franja.map((x) => ({
        anio: x.anio,
        afuera: x.banderas.map((b) => ({ nombre: nombreBandera(b.bandera), horas: b.horas, barcos: b.barcos })),
        adentro: (barcos.dentro.find((d) => d.anio === x.anio)?.banderas ?? []).map((b) => ({ nombre: nombreBandera(b.bandera), horas: b.horas, barcos: b.barcos })),
        radar: barcos.radar.dentro.find((d) => d.anio === x.anio)?.detecciones ?? null,
      })),
      franjaMillas: barcos.franja_millas,
      areas: areas.map((a) => ({ codigo: a.codigo, nombre: a.nombre, ha: hectareas(a.hectareas), centro: a.centro as [number, number] })),
      diaNasa: dia,
      diaNasaCorto: fechaCorta(dia),
      cifras: [
        { valor: chn ? numero(chn.barcos) : "Sin dato", etiqueta: `barcos de China pescaron junto a las 200 millas en ${ultimoBarcos.anio}`, tono: "fuego" },
        { valor: numero(m.total), etiqueta: `posibles manchas de petróleo desde ${m.desde.slice(0, 4)}` },
        { valor: numero(areas.length), etiqueta: "áreas protegidas de mar y costa", tono: "acento" },
      ],
      atribucion: { texto: barcos.atribucion, url: barcos.fuente.url },
      consultado: fechaCorta(barcos.consultado),
      // La vida del mar (OBIS, mar_vida.py; 2026-12-01): cifras, amenazadas, las más registradas y la grilla del mapa.
      vida: (() => {
        type Ser = { cientifico: string; nombre?: string | null; categoria?: string; registros: number; grupo: string; inat?: number; foto?: { m: string; a: string | null; l: string } };
        const v = marVidaJson as unknown as { consultado: string; fuente: { nombre: string; url: string }; nota: string; totales: { registros: number; especies: number; bases: number; desde: number; hasta: number }; categorias: Record<string, string>; amenazadas: Ser[]; mas_registradas: Ser[]; grilla: { lado: number; celdas: [number, number, number][] } };
        const conFicha = especiesPorId();
        const uno = (x: Ser) => ({
          cientifico: x.cientifico,
          nombre: x.nombre ?? null,
          categoria: x.categoria ?? null,
          registros: x.registros,
          grupo: x.grupo,
          foto: x.foto ?? null,
          enlace: x.inat ? (conFicha.has(x.inat) ? rutaEn(base, `/flora-y-fauna/${x.inat}?desde=mar`) : `https://www.inaturalist.org/taxa/${x.inat}`) : null,
          propia: !!x.inat && conFicha.has(x.inat),
        });
        return { totales: v.totales, categorias: v.categorias, amenazadas: v.amenazadas.map(uno), mas: v.mas_registradas.map(uno), grilla: v.grilla, fuente: v.fuente, nota: v.nota, consultado: fechaCorta(v.consultado) };
      })(),
    };
    return <AppMar datos={datos} base={base} pestanaInicial={ver === "entran" || ver === "buscar" ? "buscar" : ver === "barcos" || ver === "manchas" ? ver : "resumen"} barcoInicial={/^\d+$/.test(searchParams?.barco ?? "") ? Number(searchParams!.barco) : null} />;
  }

  return (
    <Tablero
      icono="satelite"
      titulo="Mar"
      bajada="Las 200 millas del Perú: lo que el radar ve, lo que se protege y lo que se pesca."
      cifras={[
        { valor: `${numero(Math.round(mar.limite.km2 / 1000))} mil km²`, etiqueta: "de mar hasta las 200 millas", tono: "acento" },
        { valor: numero(m.total), etiqueta: `posibles manchas de petróleo desde ${m.desde.slice(0, 4)}`, tono: "fuego" },
        { valor: numero(areas.length), etiqueta: "áreas protegidas de mar y costa" },
        { valor: `${numero(Math.round(anioPesca.tm / 1000))} mil t`, etiqueta: `de anchoveta descargada en ${anioPesca.anio}` },
      ]}
      navTitulo="Qué ver"
      nav={VISTAS.map((v) => ({ href: ruta(v.clave), texto: v.texto, icono: v.icono, activa: v.clave === vista, cuenta: v.clave === "barcos" ? barcos.franja.length : v.clave === "manchas" ? m.total : v.clave === "areas" ? areas.length : v.clave === "pesca" ? pesca.puertos.length : v.clave === "temperatura" ? labs.length : undefined }))}
      pie={<>Una mancha en el radar no es un derrame confirmado. Este sitio no señala a ningún barco ni empresa como origen.</>}
    >
      <RecordarVista />

      {vista === "resumen" ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Caja icono="satelite" titulo="El mar, de un vistazo" meta="La línea punteada es el límite de las 200 millas. Cada cuadro, una posible mancha de petróleo; en rojo, las de este año.">
            <MapaMar className="mx-auto h-[24rem] w-auto max-w-full xl:h-[30rem]" />
            <p className="mt-2 text-micro leading-relaxed text-mute">{mar.limite.nota} Límite: Marine Regions (VLIZ), CC BY.</p>
          </Caja>
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Cifra base={base} procedencia="mar-manchas" icono="alerta" tono="fuego" valor={numero(ultimoAnio.n)} etiqueta={`posibles manchas en ${ultimoAnio.anio}`} />
              <Cifra base={base} procedencia="areas" icono="areas" tono="acento" valor={hectareas(haMarinas)} etiqueta="en áreas protegidas de mar y costa" />
              <Cifra base={base} procedencia="mar-anchoveta" icono="ave" valor={`${numero(anioPesca.tm)} t`} etiqueta={`de anchoveta descargada en ${anioPesca.anio}`} />
              <Cifra base={base} procedencia="mar-temperatura" icono="incendios" valor={`${caliente.c.toLocaleString("es-PE", { maximumFractionDigits: 1 })} °C`} etiqueta={`promedio de ${caliente.anio} en ${lab.laboratorio}, su año más caliente`} />
            </div>
            <Caja icono="explorar" titulo="Sigue por aquí">
              <ul className="grid gap-2 sm:grid-cols-2">
                {VISTAS.slice(1).map((v) => (
                  <li key={v.clave}>
                    <Link href={ruta(v.clave)} className="nat-boton group flex min-h-12 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
                      <IconoPixel nombre={v.icono} tamano={16} className="shrink-0 text-granate" />
                      <span className="min-w-0 flex-1 text-dato font-semibold text-ink">{v.texto}</span>
                      <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Caja>
          </div>
        </div>
      ) : null}

      {vista === "barcos" ? (
        <div className="space-y-4">
          <nav aria-label="Año" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {barcos.franja.map((x) => (
              <Link
                key={x.anio}
                href={ruta("barcos", `&anio=${x.anio}`)}
                aria-current={x.anio === anioBarcos ? "page" : undefined}
                className={`inline-flex min-h-10 shrink-0 items-center rounded-xl px-3 font-mono text-meta font-semibold ${x.anio === anioBarcos ? "bg-granate text-paper" : "border border-line bg-paperSoft text-ink hover:border-granate/60"}`}
              >
                {x.anio}
              </Link>
            ))}
          </nav>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Cifra base={base} procedencia="mar-barcos" icono="lugar" tono="fuego" valor={numero(horasAfuera)} etiqueta={`horas de pesca en ${anioBarcos}, justo afuera de las 200 millas`} />
            <Cifra base={base} procedencia="mar-barcos" icono="satelite" valor={`${Math.round((primera.horas / Math.max(1, horasAfuera)) * 100)} %`} etiqueta={`de esas horas son de barcos de ${nombreBandera(primera.bandera)}`} />
            <Cifra base={base} procedencia="mar-barcos" icono="ave" valor={numero(primera.barcos)} etiqueta={`barcos de ${nombreBandera(primera.bandera)} pescaron ahí en ${anioBarcos}`} />
            <Cifra base={base} procedencia="mar-barcos" icono="alerta" valor={radarAnio ? numero(radarAnio.detecciones) : "Sin dato"} etiqueta="veces el radar vio un barco sin señal dentro de las 200 millas" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Caja icono="lugar" tono="fuego" titulo="Justo afuera de las 200 millas" meta={`Horas de pesca en ${anioBarcos} en la franja de alta mar pegada al límite (hasta ${barcos.franja_millas} millas mar adentro), por bandera.`}>
              <ol className="space-y-2.5">
                {/* recorte: las seis banderas con más horas; la tabla de abajo las trae todas. */}
                {afuera.banderas.slice(0, 6).map((b) => (
                  <li key={b.bandera}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-dato font-semibold text-ink">{nombreBandera(b.bandera)}</span>
                      <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">
                        {numero(b.horas)} h, {numero(b.barcos)} {b.barcos === 1 ? "barco" : "barcos"}
                      </span>
                    </div>
                    <span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-sm bg-paperDeep">
                      <span className="block h-full bg-[rgb(var(--nat-fuego)/0.8)]" style={{ width: `${Math.max(1, (b.horas / maxAfuera) * 100)}%` }} />
                    </span>
                  </li>
                ))}
              </ol>
              <TablaDatos titulo={`Horas de pesca en la franja de alta mar, ${anioBarcos}`} columnas={["Bandera", "Horas de pesca", "Barcos"]} filas={afuera.banderas.map((b) => [nombreBandera(b.bandera), b.horas, b.barcos])} />
              <p className="mt-2 text-micro leading-relaxed text-mute">Pescar ahí es legal: son aguas internacionales. Lo que importa es si un barco cruza el límite, y eso se ve en la otra caja.</p>
            </Caja>
            <Caja icono="areas" titulo="Dentro de las 200 millas" meta={`Horas de pesca en ${anioBarcos} de los barcos que transmiten su posición, por bandera.`}>
              <ol className="space-y-2.5">
                {/* recorte: las seis banderas con más horas; la tabla de abajo las trae todas. */}
                {adentro.banderas.slice(0, 6).map((b) => (
                  <li key={b.bandera}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-dato font-semibold text-ink">{nombreBandera(b.bandera)}</span>
                      <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">
                        {numero(b.horas)} h, {numero(b.barcos)} {b.barcos === 1 ? "barco" : "barcos"}
                      </span>
                    </div>
                    <span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-sm bg-paperDeep">
                      <span className="block h-full bg-granate" style={{ width: `${Math.max(1, (b.horas / maxAdentro) * 100)}%` }} />
                    </span>
                  </li>
                ))}
              </ol>
              <TablaDatos titulo={`Horas de pesca dentro de las 200 millas, ${anioBarcos}`} columnas={["Bandera", "Horas de pesca", "Barcos"]} filas={adentro.banderas.map((b) => [nombreBandera(b.bandera), b.horas, b.barcos])} />
              <p className="mt-2 text-micro leading-relaxed text-mute">La mayor parte de la flota peruana usa otro sistema de seguimiento (SISESAT) y aquí se ve poco: no compares estas horas con las de afuera.</p>
            </Caja>
          </div>
          <MarMasDatos base={base} />
          <Caja icono="alerta" titulo="La temporada, mes a mes" meta={`Horas de pesca de todas las banderas en la franja de alta mar, en los últimos ${meses.length} meses.`}>
            <div className="flex h-32 items-end gap-1" aria-hidden>
              {meses.map((x) => (
                <span key={x.mes} title={`${x.mes}: ${numero(x.horas)} horas`} className="block min-w-0 flex-1 rounded-t-[2px] bg-[rgb(var(--nat-fuego)/0.75)]" style={{ height: `${Math.max(2, (x.horas / maxMes) * 100)}%` }} />
              ))}
            </div>
            <div className="mt-1 flex justify-between font-mono text-micro tabular-nums text-mute" aria-hidden>
              <span>{meses[0]?.mes}</span>
              <span>{meses[meses.length - 1]?.mes}</span>
            </div>
            <TablaDatos titulo="Horas de pesca en la franja de alta mar, por mes" columnas={["Mes", "Horas de pesca"]} filas={meses.map((x) => [x.mes, x.horas])} />
            <p className="mt-2 text-micro leading-relaxed text-mute">
              {barcos.nota} Un barco puede apagar su señal; por eso también se cuentan las veces que el radar vio un barco que no transmitía. El radar mira sobre todo cerca de la costa.
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <a href={barcos.fuente.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                {barcos.atribucion} <IconoPixel nombre="flecha" tamano={10} />
              </a>
              <span className="text-micro text-mute">Licencia CC BY-NC 4.0: uso no comercial.</span>
            </p>
            <PieProcedencia clave="mar-barcos" base={base} valor={`${numero(horasAfuera)} horas de pesca en ${anioBarcos}`} className="mt-1" />
          </Caja>
        </div>
      ) : null}

      {vista === "manchas" ? (
        <div className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <p className="rounded-2xl border border-[rgb(var(--nat-fuego)/0.4)] bg-[rgb(var(--nat-fuego)/0.08)] px-4 py-3 text-meta leading-relaxed text-ink">
              <b className="font-semibold">Cómo leer estas fotos.</b> Son imágenes de radar, no fotos de color. El mar con olas se ve gris; el agua lisa, oscura. El petróleo aplana las olas, y por eso una mancha sale como una sombra. Un punto muy
              brillante es un barco o una plataforma. No son derrames confirmados: el viento en calma o las algas dan la misma sombra.
            </p>
            <div className="flex items-end gap-2 rounded-2xl border border-line bg-paper px-4 py-3" aria-hidden>
              {m.por_anio.map((x) => (
                <div key={x.anio} className="flex h-20 min-w-0 flex-1 flex-col items-center justify-end gap-0.5">
                  <span className="font-mono text-micro tabular-nums text-inkSoft">{x.n}</span>
                  <span className="block w-full rounded-t-sm bg-[rgb(var(--nat-fuego)/0.75)]" style={{ height: `${Math.max(6, (x.n / maxAnio) * 60)}%` }} />
                  <span className="font-mono text-micro tabular-nums text-ink">{x.anio}</span>
                </div>
              ))}
            </div>
          </div>
          <nav aria-label="Ordenar" className="flex flex-wrap gap-2">
            {(
              [
                ["", "Las más recientes"],
                ["grandes", "Las más grandes"],
              ] as const
            ).map(([o, t]) => (
              <Link key={o} href={ruta("manchas", o ? `&orden=${o}` : "")} aria-current={ordenManchas === o ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-xl px-3 text-meta font-semibold ${ordenManchas === o ? "bg-granate text-paper" : "border border-line bg-paperSoft text-ink hover:border-granate/60"}`}>
                {t}
              </Link>
            ))}
            <span className="self-center font-mono text-micro text-inkSoft">
              {numero(m.total)} posibles manchas, del {fechaCorta(m.desde)} al {fechaCorta(m.hasta)}. Página {paginaManchas} de {paginasManchas}.
            </span>
          </nav>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {tramoManchas.map((x) => {
              const chica = imagenRadar(x, 600);
              const grande = imagenRadar(x, 1100);
              return (
                <li key={x.id} className="overflow-hidden rounded-2xl border border-line bg-paper">
                  {chica && grande ? (
                    <VisorImagen chica={chica} grande={grande} ancho={1100} alto={660} claseMiniatura="aspect-[5/3] bg-[rgb(17_17_17)]" alt={`Imagen de radar de la posible mancha del ${fechaCorta(x.fecha)}`} titulo={`Posible mancha del ${fechaCorta(x.fecha)}`} nombre={`mancha-radar-${x.fecha}-${x.id}`}>
                      <p className="text-meta leading-relaxed text-inkSoft">
                        Unos {x.km2.toLocaleString("es-PE", { maximumFractionDigits: 1 })} km², a {Math.abs(x.lat).toFixed(2)}° S y {Math.abs(x.lon).toFixed(2)}° O. Lo oscuro es agua lisa; un punto brillante, un barco o una plataforma. No es un derrame confirmado. Imagen: {m.imagen.fuente}.
                      </p>
                    </VisorImagen>
                  ) : (
                    <span className="grid aspect-[5/3] w-full place-items-center bg-paperDeep px-4 text-center text-micro text-inkSoft">La imagen de esta pasada no está en el catálogo abierto</span>
                  )}
                  <div className="p-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-display text-bloque font-bold text-ink">{fechaCorta(x.fecha)}</p>
                      <p className="shrink-0 font-mono text-rotulo font-bold tabular-nums text-[rgb(var(--nat-fuego))]">{x.km2.toLocaleString("es-PE", { maximumFractionDigits: 1 })} km²</p>
                    </div>
                    <p className="font-mono text-micro text-inkSoft">
                      {Math.abs(x.lat).toFixed(2)}° S, {Math.abs(x.lon).toFixed(2)}° O{x.hora ? `. ${x.hora} UTC` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1">
                      <Link href={rutaEn(base, `/satelite?c=${x.lon},${x.lat},10&desde=mar`)} className="inline-flex min-h-8 items-center rounded-md px-1.5 text-micro font-semibold text-granate underline-offset-2 hover:underline">
                        En el satélite
                      </Link>
                      <a href={x.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center rounded-md px-1.5 text-micro font-semibold text-ink underline-offset-2 hover:underline">
                        En Cerulean
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <nav aria-label="Páginas" className="flex items-center justify-between gap-2">
            {paginaManchas > 1 ? (
              <Link href={ruta("manchas", `${ordenManchas ? `&orden=${ordenManchas}` : ""}&pagina=${paginaManchas - 1}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                <IconoPixel nombre="flecha" tamano={11} className="rotate-180 text-granate" /> Anteriores
              </Link>
            ) : (
              <span />
            )}
            {paginaManchas < paginasManchas ? (
              <Link href={ruta("manchas", `${ordenManchas ? `&orden=${ordenManchas}` : ""}&pagina=${paginaManchas + 1}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                Siguientes <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
              </Link>
            ) : (
              <span />
            )}
          </nav>
          <PieProcedencia clave="mar-manchas" base={base} valor={`${numero(m.total)} posibles manchas`} />
        </div>
      ) : null}

      {vista === "areas" ? (
        <Caja icono="areas" titulo="Áreas protegidas de mar y costa" meta={`${numero(areas.length)} áreas del SERNANP, ${hectareas(haMarinas)} en total. Cada una abre su ficha.`} cuerpo="p-2">
          <ul>
            {areas.map((a) => (
              <li key={a.codigo}>
                <Link href={rutaEn(base, `/areas-protegidas/${a.codigo}?desde=mar`)} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 hover:bg-paperSoft">
                  <span className="min-w-0 flex-1">
                    <span className="block text-dato font-semibold text-ink group-hover:text-granate">{a.nombre}</span>
                    <span className="block text-micro text-inkSoft">
                      {a.departamentos.join(", ")}
                      {a.fecha_norma ? `. Desde ${a.fecha_norma.slice(0, 4)}` : ""}
                    </span>
                  </span>
                  <Chip tono="acento">{hectareas(a.hectareas)}</Chip>
                  <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-mute group-hover:text-granate" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="px-3 pt-2">
            <p className="text-micro leading-relaxed text-mute">
              Juntas cubren el {((haMarinas / 100 / mar.limite.km2) * 100).toLocaleString("es-PE", { maximumFractionDigits: 1 })} % del mar hasta las 200 millas (algunas incluyen tierra, así que es un máximo).
            </p>
            <PieProcedencia clave="areas" base={base} className="mt-1" />
          </div>
        </Caja>
      ) : null}

      {vista === "pesca" ? (
        <Caja icono="ave" titulo={`Anchoveta descargada por puerto, ${anioPesca.anio}`} meta={`${numero(anioPesca.tm)} toneladas en ${numero(pesca.puertos.length)} puertos${pesca.corte ? `, hasta el ${fechaCorta(pesca.corte)}` : ""}.`}>
          <ol className="space-y-2.5">
            {/* recorte: los diez puertos con más descarga; la tabla de abajo los trae todos. */}
            {pesca.puertos.slice(0, 10).map((p, i) => (
              <li key={p.puerto}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-dato font-semibold text-ink">
                    <span className="mr-2 font-mono text-micro font-normal text-mute">{i + 1}</span>
                    {p.puerto}
                    {p.localidad ? <span className="font-normal text-inkSoft">, {p.localidad.split(" - ")[0]}</span> : null}
                  </span>
                  <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">{numero(p.total)} t</span>
                </div>
                <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                  <span className="block h-full bg-granate" style={{ width: `${Math.max(1.5, (p.total / maxPuerto) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ol>
          <TablaDatos titulo="Toneladas de anchoveta descargadas por puerto" columnas={["Puerto", "Localidad", "Toneladas"]} filas={pesca.puertos.map((p) => [p.puerto, p.localidad ?? "Sin dato", p.total])} />
          <p className="mt-2 text-micro leading-relaxed text-mute">La anchoveta es la pesca más grande del Perú y casi toda va a harina y aceite. Aquí sólo están los totales por puerto: ni embarcaciones ni armadores.</p>
          <PieProcedencia clave="mar-anchoveta" base={base} valor={`${numero(anioPesca.tm)} toneladas`} className="mt-1" />
        </Caja>
      ) : null}

      {vista === "temperatura" ? (
        <Caja icono="incendios" titulo={`Temperatura del mar en ${lab.laboratorio}`} meta={`Promedio de cada año, medido en la orilla por el IMARPE. ${lab.normal_1991_2020 ? `Lo normal (1991 a 2020): ${lab.normal_1991_2020.toLocaleString("es-PE", { maximumFractionDigits: 1 })} °C.` : ""}`}>
          <nav aria-label="Laboratorio costero" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {labs.map((l) => (
              <Link
                key={l.laboratorio}
                href={ruta("temperatura", `&lab=${encodeURIComponent(l.laboratorio)}`)}
                aria-current={l.laboratorio === lab.laboratorio ? "page" : undefined}
                className={`inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-xl px-3 text-meta font-semibold ${l.laboratorio === lab.laboratorio ? "bg-granate text-paper" : "border border-line bg-paperSoft text-ink hover:border-granate/60"}`}
              >
                {l.laboratorio}
              </Link>
            ))}
          </nav>
          <div className="mt-2 flex h-40 items-end gap-px" aria-hidden>
            {temps.map((t) => {
              const sobre = lab.normal_1991_2020 != null && t.c > lab.normal_1991_2020 + 1;
              return <span key={t.anio} title={`${t.anio}: ${t.c} °C`} className={`block min-w-0 flex-1 rounded-t-[2px] ${sobre ? "bg-[rgb(var(--nat-fuego))]" : "bg-granate/60"}`} style={{ height: `${12 + ((t.c - minT) / Math.max(0.1, maxT - minT)) * 88}%` }} />;
            })}
          </div>
          <div className="mt-1 flex justify-between font-mono text-micro tabular-nums text-mute" aria-hidden>
            <span>{temps[0].anio}</span>
            <span>{temps[temps.length - 1].anio}</span>
          </div>
          <p className="mt-2 text-meta leading-relaxed text-inkSoft">
            El año más caliente fue {caliente.anio}, con {caliente.c.toLocaleString("es-PE", { maximumFractionDigits: 1 })} °C. En rojo, los años con más de un grado sobre lo normal: suelen ser años de El Niño. La última medición es del{" "}
            {fechaCorta(lab.ultima.fecha)}: {lab.ultima.c.toLocaleString("es-PE", { maximumFractionDigits: 1 })} °C.
          </p>
          <TablaDatos titulo={`Temperatura superficial del mar en ${lab.laboratorio}, promedio anual`} columnas={["Año", "°C"]} filas={temps.map((t) => [t.anio, t.c])} />
          <p className="mt-2 text-micro leading-relaxed text-mute">{mar.temperatura.nota}</p>
          <PieProcedencia clave="mar-temperatura" base={base} className="mt-1" />
        </Caja>
      ) : null}

      {vista === "leer" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Caja icono="fuentes" titulo="Cómo leerlo">
            <Puntos columnas={1}>
              <li>
                <b className="font-semibold text-ink">Posibles manchas.</b> {m.nota}
              </li>
              <li>
                <b className="font-semibold text-ink">Las 200 millas.</b> El límite es de Marine Regions y es referencial: no tiene valor legal.
              </li>
              <li>
                <b className="font-semibold text-ink">Anchoveta.</b> {pesca.nota}
              </li>
              <li>
                <b className="font-semibold text-ink">Temperatura.</b> Se mide en la orilla, en pocos puntos. No es la temperatura de todo el mar.
              </li>
            </Puntos>
          </Caja>
          <Caja icono="alerta" titulo="Lo que todavía no está, y por qué">
            <Puntos columnas={1}>
              <li>
                <b className="font-semibold text-ink">Barcos, uno por uno.</b> Aquí sólo hay totales por bandera. Los nombres y las rutas de cada barco están en el mapa de Global Fishing Watch.
              </li>
              <li>
                <b className="font-semibold text-ink">Derrames confirmados.</b> El OEFA no publica un registro abierto de emergencias y derrames.
              </li>
              <li>
                <b className="font-semibold text-ink">Basura marina y microplásticos.</b> No hay un conjunto de datos abierto para el Perú.
              </li>
              <li>
                <b className="font-semibold text-ink">Estado de las playas.</b> DIGESA lo publica, pero sin documentación: falta confirmar cómo se lee antes de mostrarlo.
              </li>
            </Puntos>
            <Link href={rutaEn(base, "/fuentes#frescura")} className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
              Las fuentes y su fecha <IconoPixel nombre="flecha" tamano={10} />
            </Link>
          </Caja>
        </div>
      ) : null}
    </Tablero>
  );
}
