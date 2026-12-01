import { AccionesFicha } from "@/components/naturaleza/piezas/AccionesFicha";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { AntesAhoraLugar } from "@/components/naturaleza/satelite/AntesAhoraLugar";
import { FormaMapa } from "@/components/naturaleza/fichas/FormaMapa";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Relacionado, alrededorDe, type ItemRelacionado } from "@/components/naturaleza/fichas/Relacionado";
import { Caja, Chip, CifraCaja, Puntos } from "@/components/naturaleza/piezas/ui";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { FuenteDato, hectareas } from "@/components/naturaleza/marco/comun";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { aqui } from "@/lib/naturaleza/aqui";
import { concesiones, nombreTipo, titularDe } from "@/lib/naturaleza/concesiones";
import { derechosEn } from "@/lib/naturaleza/derechos";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";

export const revalidate = 86400;

const fila = (id: string) => (/^\d+$/.test(id) ? concesiones.concesiones.find((f) => f[0] === Number(id)) ?? null : null);
const titulo = (f: NonNullable<ReturnType<typeof fila>>) => `Concesión de ${nombreTipo(f[1]).toLowerCase()}${f[2] ? ` ${f[2]}` : ""}`;

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await props.params;
  const f = fila(id);
  if (!f) return { title: "Concesión forestal" };
  const region = f[3] ? DEPARTAMENTOS[f[3]] : null;
  return {
    title: `${titulo(f)}${region ? `, ${region}` : ""}`,
    description: `Una concesión forestal de ${hectareas(f[4])}${region ? ` en ${region}` : ""}: su vigencia, las comunidades y áreas protegidas con las que se cruza, los focos de calor adentro y su imagen de satélite.`,
    alternates: { canonical: urlCanonica("naturaleza", `/concesiones-forestales/${f[0]}`) },
  };
}

/**
 * La página de una concesión forestal (v2): cuánto mide, hasta cuándo rige, con qué se cruza y cómo se ve desde el satélite.
 * El titular sale del visor del SERFOR (concesiones_titulares.py): una empresa con su nombre, una persona con el apellido
 * materno tapado, como en Vigía.
 */
export default async function PaginaConcesion(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const f = fila(id);
  if (!f) notFound();
  const base = baseFija("naturaleza");
  const [num, tipo, contrato, dep, ha, inicio, fin, lon, lat, comunidades, areas, focos, anillos] = f;
  const region = dep ? DEPARTAMENTOS[dep] ?? null : null;
  const q = aqui(lon, lat);
  const d = derechosEn(lon, lat);
  const hoy = new Date().getFullYear();
  const visor = `/satelite?c=${lon.toFixed(3)},${lat.toFixed(3)},11&desde=concesiones`;
  const titular = titularDe(f[0]);
  const nombreArea = (c: string) => concesiones.areas.find((a) => a.codigo === c)?.nombre ?? c;
  const delTipo = concesiones.por_tipo.find((t) => t.clave === tipo);
  const mayores = concesiones.concesiones.filter((x) => x[4] > ha).length;

  const frase = `Es un bosque público de ${hectareas(ha)}${region ? ` en ${region}` : ""} que el Estado dio en concesión para ${nombreTipo(tipo).toLowerCase()}${inicio && fin ? `, del ${inicio} al ${fin}` : ""}. Es la ${numero(mayores + 1)}.ª más grande de las ${numero(concesiones.totales.n)} que registra el SERFOR.`;

  const cruces: ItemRelacionado[] = [
    ...areas.map((c): ItemRelacionado => ({ icono: "areas", titulo: nombreArea(c), texto: "Área protegida que se cruza con esta concesión.", href: `/areas-protegidas/${c}?desde=concesiones` })),
    ...(d.lote ? [{ icono: "satelite", titulo: `Lote ${d.lote.lote} de petróleo o gas`, texto: `El centro de la concesión cae dentro de este lote${d.lote.operador ? `, que opera ${d.lote.operador}` : ""}.`, href: `/petroleo/lotes/${encodeURIComponent(d.lote.lote)}?desde=concesiones` } satisfies ItemRelacionado] : []),
    ...(d.comunidad ? [{ icono: "lugar", titulo: `Comunidad ${d.comunidad.tipo} ${d.comunidad.nombre}`, texto: `La comunidad más cercana al centro, a ${d.comunidad.km.toLocaleString("es-PE")} km${d.comunidad.pueblo ? `, del pueblo ${d.comunidad.pueblo}` : ""}.`, href: `/territorios-indigenas/${d.comunidad.id}?desde=concesiones` } satisfies ItemRelacionado] : []),
    ...(q.distrito ? [{ icono: "deforestacion", titulo: `Distrito de ${q.distrito.nombre}`, texto: `${numero(q.distrito.alertas)} alertas de pérdida de bosque este año.`, href: `/distritos/${q.distrito.ubigeo}?desde=concesiones` } satisfies ItemRelacionado] : []),
    ...alrededorDe(q, "concesiones", hectareas).filter((x) => !areas.length || x.icono !== "areas"),
  ];

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Concesiones forestales", href: rutaEn(base, "/concesiones-forestales") }, { etiqueta: contrato ?? `Concesión ${num}` }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">{nombreTipo(tipo)}</Chip>
            {region ? <Chip tono="neutro">{region}</Chip> : null}
            {fin ? <Chip tono={fin < hoy ? "oro" : "acento"}>{fin < hoy ? `Venció en ${fin}` : `Vigente hasta ${fin}`}</Chip> : <Chip tono="neutro">Sin fecha de fin en el registro</Chip>}
            {areas.length ? <Chip tono="oro">Se cruza con área protegida</Chip> : null}
            {focos ? <Chip tono="fuego">Con fuego adentro</Chip> : null}
          </div>
          <h1 className="mt-2.5 break-words font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{titulo(f)}</h1>
          <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">{frase}</p>
          {titular ? (
            <p className="mt-3 flex items-start gap-2 text-meta leading-relaxed text-inkSoft">
              <IconoPixel nombre="quien" tamano={15} className="mt-0.5 shrink-0 text-granate" />
              <span className="min-w-0">
                <b className="font-semibold text-ink [overflow-wrap:anywhere]">{titular.nombre}</b>{" "}
                {titular.tipo === "e" ? "es su titular" : "es su titular (persona natural, con el apellido materno tapado)"}, según el SERFOR
                {titular.concesiones > 1 ? (
                  <>
                    . Tiene {numero(titular.concesiones)} concesiones:{" "}
                    <Link href={rutaEn(base, `/concesiones-forestales?p=buscar&desde=concesiones`)} className="font-semibold text-granate hover:underline">
                      búscalo en el mapa
                    </Link>
                    .
                  </>
                ) : (
                  "."
                )}
              </span>
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={rutaEn(base, visor)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              <IconoPixel nombre="satelite" tamano={14} /> Verla desde el satélite
            </Link>
            <Link href={rutaEn(base, `/concesiones-forestales?c=${lon.toFixed(3)},${lat.toFixed(3)},11`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              En el mapa de concesiones
            </Link>
            {region && dep ? (
              <Link href={rutaEn(base, `/regiones/${dep}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                La ficha de {region}
              </Link>
            ) : null}
            <AccionesFicha titulo={titulo(f)} que={titulo(f)} fuente={concesiones.fuente.nombre} url={concesiones.fuente.url} corte={concesiones.consultado} />
          </div>
        </div>
        <div className="border-t border-line bg-paperSoft p-3 md:border-l md:border-t-0">
          <FormaMapa anillos={anillos} minimo={1.2} descripcion={`El límite de la concesión${region ? ` en ${region}` : ""}`} className="aspect-[3/2] h-full w-full rounded-xl border border-line" />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="deforestacion" tono="acento" valor={hectareas(ha)} etiqueta="de bosque público en concesión" nota={delTipo ? `De ${hectareas(delTipo.ha)} que suman las de su tipo` : undefined} />
        <CifraCaja icono="normas" valor={inicio && fin ? `${fin - inicio} años` : "Sin dato"} etiqueta={inicio && fin ? `de contrato, del ${inicio} al ${fin}` : "de contrato: el registro no trae las fechas"} />
        <CifraCaja icono="lugar" tono={comunidades ? "oro" : "neutro"} valor={numero(comunidades)} etiqueta={comunidades === 1 ? "comunidad indígena con su centro adentro" : "comunidades indígenas con su centro adentro"} />
        <CifraCaja icono="incendios" tono={focos ? "fuego" : "neutro"} valor={numero(focos)} etiqueta="focos de calor adentro, en 7 días" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Caja icono="satelite" titulo="Desde el satélite" meta="El centro de la concesión en 2000 y en la imagen de 30 m más clara de los últimos meses. Arrastra la cortina.">
          <AntesAhoraLugar lon={lon} lat={lat} ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)} nombre={contrato ?? `Concesión ${num}`} enlaceVisor={rutaEn(base, visor)} />
        </Caja>
        <div className="min-w-0 space-y-4">
          <Caja icono="explorar" titulo="Con qué se cruza y qué tiene cerca">
            <Relacionado items={cruces} base={base} />
          </Caja>
          <Caja icono="fuentes" titulo="Cómo leer esta página">
            <Puntos columnas={1}>
              <li>
                <b>Una concesión es un permiso</b> El bosque sigue siendo del Estado: se da por un plazo y con un plan de manejo.
              </li>
              <li>
                <b>Sin titular</b> El registro público del SERFOR no trae quién la tiene, y aquí no se agrega.
              </li>
              <li>
                <b>Un cruce no es una falta</b> Que se superponga con una comunidad o un área protegida es una señal para revisar.
              </li>
            </Puntos>
            <FuenteDato className="mt-3" nombre={concesiones.fuente.nombre} url={concesiones.fuente.url} fecha={concesiones.consultado} />
          </Caja>
        </div>
      </div>
    </div>
  );
}
