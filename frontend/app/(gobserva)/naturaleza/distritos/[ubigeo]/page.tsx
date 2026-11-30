import { DerechosLugar } from "@/components/naturaleza/fichas/DerechosLugar";
import { AQuienAcudir } from "@/components/naturaleza/fichas/AQuienAcudir";
import { ConcesionesDelDistrito } from "@/components/naturaleza/fichas/ConcesionesDelDistrito";
import { catastro } from "@/lib/naturaleza/catastro";
import type { Metadata } from "next";
import siluetaJson from "@/data/naturaleza/silueta.json";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { AntesAhoraLugar } from "@/components/naturaleza/satelite/AntesAhoraLugar";
import { MiniaturasEspecies } from "@/components/naturaleza/fichas/Especie";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { MapaRegiones } from "@/components/naturaleza/apps/MapaRegiones";
import { Caja, Chip } from "@/components/naturaleza/piezas/ui";
import { Cifra } from "@/components/naturaleza/piezas/Cifra";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { aqui } from "@/lib/naturaleza/aqui";
import { alertas, diaMes } from "@/lib/naturaleza/datos";
import { distrito, distritos } from "@/lib/naturaleza/distritos";
import { especiesPorId } from "@/lib/naturaleza/especies";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";

export const revalidate = 3600;

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number };

export async function generateMetadata(props: { params: Promise<{ ubigeo: string }> }): Promise<Metadata> {
  const params = await props.params;
  const d = distrito(params.ubigeo);
  if (!d) return { title: "Distrito" };
  return {
    title: `${d.nombre}, ${d.region}: bosque, fuego y minería`,
    description: `${d.nombre} (${[d.provincia, d.region].filter(Boolean).join(", ")}): ${numero(d.alertas)} alertas de pérdida de bosque en ${alertas.anio.anio}, ${d.puestoPais}.º del país. Qué área protegida tiene cerca, focos de calor, minería y especies vistas.`,
    alternates: { canonical: urlCanonica("naturaleza", `/distritos/${d.ubigeo}`) },
  };
}

/**
 * La ficha de un distrito (Gobserva Naturaleza, 2026-11-28): los 397 distritos con alertas de pérdida de bosque del año,
 * cada uno con su puesto, lo que hay a 25 km de su centro (área protegida, focos de calor, minería, especies), su imagen
 * de satélite de 2000 y de ahora, y sus vecinos de región. El «qué hay aquí» del visor, en una página con dirección propia.
 */
export default async function FichaDistrito(props: { params: Promise<{ ubigeo: string }> }) {
  const params = await props.params;
  const d = distrito(params.ubigeo);
  if (!d) notFound();
  const base = await baseProducto("naturaleza");
  const [lon, lat] = d.centro;
  const q = aqui(lon, lat);
  const todos = distritos();
  const vecinos = todos.filter((x) => x.ubigeoRegion === d.ubigeoRegion);
  // Diez de su región alrededor de su puesto, para que siempre se vea a sí mismo en la lista.
  const desde = Math.max(0, Math.min(d.puestoRegion - 5, vecinos.length - 10));
  const tramo = vecinos.slice(desde, desde + 10);
  const maxVecino = Math.max(1, ...tramo.map((x) => x.alertas));
  const parteRegion = Math.round((d.alertas / Math.max(1, vecinos.reduce((s, x) => s + x.alertas, 0))) * 100);
  const porId = especiesPorId();
  const vida = q.especies.flatMap((e) => (porId.get(e.id) ? [{ especie: porId.get(e.id)!, n: e.n }] : []));
  const anterior = todos[d.puestoPais - 2] ?? null;
  const siguiente = todos[d.puestoPais] ?? null;
  const visor = `/satelite?c=${lon.toFixed(3)},${lat.toFixed(3)},11&desde=distritos`;

  const alrededor: { icono: NombreIconoPixel; titulo: string; texto: string; href?: string }[] = [
    q.area
      ? { icono: "areas", titulo: q.area.nombre, texto: `${q.area.categoria}. El centro del distrito está dentro de sus límites.${q.area.perdidaHa ? ` Perdió ${hectareas(q.area.perdidaHa)} de bosque adentro en ${q.area.perdidaAnio}.` : ""}`, href: `/areas-protegidas/${q.area.codigo}?desde=distritos` }
      : q.areaCercana
        ? { icono: "areas", titulo: q.areaCercana.nombre, texto: `El área protegida más cercana, a unos ${numero(q.areaCercana.km)} km hacia el ${q.areaCercana.hacia}.`, href: `/areas-protegidas/${q.areaCercana.codigo}?desde=distritos` }
        : { icono: "areas", titulo: "Sin área protegida cerca", texto: "El SERNANP no registra ninguna alrededor." },
    {
      icono: "incendios",
      titulo: q.focos.n ? `${numero(q.focos.n)} ${q.focos.n === 1 ? "foco de calor" : "focos de calor"} esta semana` : "Sin focos de calor esta semana",
      texto: q.focos.n ? `A 25 km del centro; el más cercano, a ${q.focos.masCercanoKm?.toLocaleString("es-PE")} km.` : "El satélite no vio fuego a 25 km del centro en los últimos 7 días.",
      href: q.focos.n ? "/incendios?desde=distritos" : undefined,
    },
    {
      icono: "mineria",
      titulo: q.mineria.sitios ? `${numero(q.mineria.sitios)} ${q.mineria.sitios === 1 ? "sitio" : "sitios"} de minería ilegal cerca` : q.mineria.zona ? "Zona minera cerca" : "Sin minería registrada cerca",
      texto: q.mineria.sitios
        ? `Registrados por el SERNANP a 25 km; ${numero(q.mineria.activos)} ${q.mineria.activos === 1 ? "activo" : "activos"}.${q.mineria.zona ? ` El satélite ve ${hectareas(q.mineria.zona.ha)} de minería en ${q.mineria.zona.provincia}.` : ""}`
        : q.mineria.zona
          ? `El satélite ve ${hectareas(q.mineria.zona.ha)} de minería en ${q.mineria.zona.provincia}, a unos ${numero(q.mineria.zona.km)} km.`
          : "Ni el SERNANP ni el satélite registran minería a 25 km del centro.",
      href: q.mineria.sitios || q.mineria.zona ? "/mineria-ilegal?desde=distritos" : undefined,
    },
  ];

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas
        items={[
          { etiqueta: "Inicio", href: rutaEn(base, "/") },
          { etiqueta: "Distritos", href: rutaEn(base, "/distritos") },
          { etiqueta: d.region, href: rutaEn(base, `/distritos?region=${d.ubigeoRegion}`) },
          { etiqueta: d.nombre },
        ]}
      />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">Distrito</Chip>
            <Chip tono="perdida">{d.puestoPais}.º del país en alertas de bosque</Chip>
            <Chip tono="neutro">
              {d.puestoRegion}.º de {numero(d.deRegion)} en {d.region}
            </Chip>
          </div>
          <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{d.nombre}</h1>
          <p className="mt-1 text-dato text-inkSoft">
            {d.provincia ? (
              <>
                <Link href={rutaEn(base, `/provincias/${d.ubigeo.slice(0, 4)}?desde=distritos`)} className="font-semibold text-granate underline-offset-2 hover:underline">
                  Provincia de {d.provincia}
                </Link>
                ,{" "}
              </>
            ) : null}
            {d.region}
          </p>
          <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">
            En {alertas.anio.anio} el satélite marcó {numero(d.alertas)} alertas de pérdida de bosque aquí, el {parteRegion} % de las de {d.region}.{" "}
            {d.ultima ? `En la última entrega hubo ${numero(d.ultima)} más.` : "En la última entrega no hubo nuevas."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={rutaEn(base, visor)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              <IconoPixel nombre="satelite" tamano={14} /> Verlo desde el satélite
            </Link>
            <Link href={rutaEn(base, `/deforestacion?departamento=${d.ubigeoRegion}&p=distritos&desde=distritos`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              Sus alertas en el mapa
            </Link>
            <Link href={rutaEn(base, `/regiones/${d.ubigeoRegion}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              La ficha de {d.region}
            </Link>
          </div>
        </div>
        <div className="grid place-items-center border-t border-line bg-paperSoft p-4 md:border-l md:border-t-0">
          <MapaRegiones base={base} elegido={d.ubigeoRegion} nombres={DEPARTAMENTOS} puntos={[[(lon - silueta.oeste) * silueta.escala, (silueta.norte - lat) * silueta.escala, 7]]} className="h-52 w-auto" />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra base={base} procedencia="alertas" icono="deforestacion" tono="perdida" valor={numero(d.alertas)} etiqueta={`alertas de bosque en ${alertas.anio.anio}`} nota={`Hasta el ${diaMes(alertas.anio.hasta)}`} />
        <Cifra base={base} procedencia="alertas" icono="alerta" tono={d.ultima ? "perdida" : "neutro"} valor={numero(d.ultima)} etiqueta="alertas en la última entrega" nota={`Del ${diaMes(alertas.ultima.desde)} al ${diaMes(alertas.ultima.hasta)}`} />
        <Cifra base={base} procedencia="focos" icono="incendios" tono={q.focos.n ? "fuego" : "neutro"} valor={numero(q.focos.n)} etiqueta="focos de calor a 25 km, en 7 días" />
        <Cifra base={base} procedencia="mineria-sitios" icono="mineria" tono={q.mineria.sitios ? "oro" : "neutro"} valor={numero(q.mineria.sitios)} etiqueta="sitios de minería ilegal a 25 km" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          <Caja icono="satelite" titulo="Desde el satélite" meta="El centro del distrito en 2000 y en la imagen de 30 m más clara de los últimos meses. Arrastra la cortina.">
            <AntesAhoraLugar lon={lon} lat={lat} ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)} nombre={d.nombre} enlaceVisor={rutaEn(base, visor)} />
          </Caja>

          {vida.length ? (
            <Caja icono="flora" titulo="Flora y fauna vistas cerca" meta="Especies con ficha registradas a unos 15 km del centro; las amenazadas primero." cuerpo="p-3 sm:p-4">
              <MiniaturasEspecies items={vida} href={(id) => rutaEn(base, `/flora-y-fauna/${id}?desde=distritos`)} />
            </Caja>
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          <Caja icono="explorar" titulo="Qué hay alrededor" meta="A 25 km del centro del distrito.">
            <ul className="space-y-2">
              {alrededor.map((x) => {
                const dentro = (
                  <>
                    <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-granate-50 text-granate">
                      <IconoPixel nombre={x.icono} tamano={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-dato font-semibold text-ink">{x.titulo}</span>
                      <span className="block text-micro leading-relaxed text-inkSoft">{x.texto}</span>
                    </span>
                    {x.href ? <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate" /> : null}
                  </>
                );
                return (
                  <li key={x.icono}>
                    {x.href ? (
                      <Link href={rutaEn(base, x.href)} className="nat-boton flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2.5 hover:border-granate/50">
                        {dentro}
                      </Link>
                    ) : (
                      <div className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2.5">{dentro}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Caja>

          <Caja icono="lugar" titulo={`Entre los distritos de ${d.region}`} meta={`Por alertas de bosque en ${alertas.anio.anio}; del puesto ${desde + 1} al ${desde + tramo.length} de ${numero(vecinos.length)}.`} cuerpo="p-2">
            <ol>
              {tramo.map((x) => (
                <li key={x.ubigeo}>
                  <Link
                    href={rutaEn(base, `/distritos/${x.ubigeo}`)}
                    aria-current={x.ubigeo === d.ubigeo ? "page" : undefined}
                    className={`group flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 ${x.ubigeo === d.ubigeo ? "bg-granate-50 ring-1 ring-inset ring-granate/35" : "hover:bg-paperSoft"}`}
                  >
                    <span className="w-6 shrink-0 text-right font-mono text-micro text-mute">{x.puestoRegion}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{x.nombre}</span>
                      <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                        <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${Math.max(2, (x.alertas / maxVecino) * 100)}%` }} />
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">{numero(x.alertas)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Caja>

          <Caja icono="deforestacion" titulo="En el país" meta={`El distrito anterior y el siguiente entre los ${numero(todos.length)} con alertas.`}>
            <div className="grid gap-2 sm:grid-cols-2">
              {[anterior, siguiente].map((x, i) =>
                x ? (
                  <Link key={x.ubigeo} href={rutaEn(base, `/distritos/${x.ubigeo}`)} className="nat-boton flex min-h-14 flex-col justify-center rounded-xl border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
                    <span className="font-mono text-micro text-inkSoft">
                      {x.puestoPais}.º, {i === 0 ? "con más alertas" : "con menos"}
                    </span>
                    <span className="truncate text-dato font-semibold text-ink">
                      {x.nombre}, {x.region}
                    </span>
                  </Link>
                ) : null,
              )}
            </div>
          </Caja>
        </div>
      </div>

      <DerechosLugar className="mt-4" ubigeo={d.ubigeo} lugar={d.nombre} base={base} desde="distritos" />
      {(() => {
        // Las concesiones mineras del distrito, una por una: sólo si el catastro registra alguna.
        const c = catastro.distritos.find((x) => x[0] === d.ubigeo);
        return c && c[1] + c[3] > 0 ? (
          <Caja className="mt-4" icono="mineria" tono="oro" titulo={`Las concesiones mineras de ${d.nombre}, una por una`} meta={`${numero(c[1])} tituladas y ${numero(c[3])} en trámite según el catastro. Toca un estado o un año para filtrar; cada una abre su ficha.`}>
            <ConcesionesDelDistrito ubigeo={d.ubigeo} lugar={d.nombre} base={base} />
          </Caja>
        ) : null;
      })()}
      <AQuienAcudir className="mt-4" ubigeo={d.ubigeoRegion} region={d.region} base={base} />
    </div>
  );
}
