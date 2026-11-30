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
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { aqui } from "@/lib/naturaleza/aqui";
import { derechosEn } from "@/lib/naturaleza/derechos";
import { ramsar, sitioRamsar } from "@/lib/naturaleza/ramsar";

export const revalidate = 86400;

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await props.params;
  const s = sitioRamsar(id);
  if (!s) return { title: "Sitio Ramsar" };
  return {
    title: `${s.nombre}: sitio Ramsar${s.donde ? ` en ${s.donde}` : ""}`,
    description: `${s.nombre}, humedal de importancia internacional${s.donde ? ` en ${s.donde}` : ""}: ${hectareas(s.ha)}, su límite, las comunidades que tiene adentro, los focos de calor y su imagen de satélite.`,
    alternates: { canonical: urlCanonica("naturaleza", `/areas-protegidas/ramsar/${s.id}`) },
  };
}

/** La ficha de un sitio Ramsar (v2): su límite, lo que tiene adentro y alrededor, y cómo se ve desde el satélite. */
export default async function FichaRamsar(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const s = sitioRamsar(id);
  if (!s) notFound();
  const base = await baseProducto("naturaleza");
  const q = aqui(s.lon, s.lat);
  const d = derechosEn(s.lon, s.lat);
  const visor = `/satelite?c=${s.lon.toFixed(3)},${s.lat.toFixed(3)},${s.ha > 500_000 ? 8 : s.ha > 20_000 ? 10 : 12}&capa=ramsar&desde=areas`;
  const puesto = ramsar.sitios.filter((x) => x.ha > s.ha).length + 1;

  const alrededor: ItemRelacionado[] = [
    ...(q.area ? [{ icono: "areas", titulo: q.area.nombre, texto: `${q.area.categoria}: el centro del humedal está dentro de esta área protegida.`, href: `/areas-protegidas/${q.area.codigo}?desde=areas` } satisfies ItemRelacionado] : []),
    ...(q.region ? [{ icono: "explorar", titulo: q.region.nombre, texto: "La región donde cae el centro del humedal.", href: `/regiones/${q.region.ubigeo}?desde=areas` } satisfies ItemRelacionado] : []),
    ...(d.lote ? [{ icono: "satelite", titulo: `Lote ${d.lote.lote} de petróleo o gas`, texto: `El centro del humedal cae dentro de este lote${d.lote.operador ? `, que opera ${d.lote.operador}` : ""}.`, href: `/petroleo/lotes/${encodeURIComponent(d.lote.lote)}?desde=areas` } satisfies ItemRelacionado] : []),
    ...(d.comunidad ? [{ icono: "lugar", titulo: `Comunidad ${d.comunidad.tipo} ${d.comunidad.nombre}`, texto: `La más cercana al centro, a ${d.comunidad.km.toLocaleString("es-PE")} km.`, href: `/territorios-indigenas/${d.comunidad.id}?desde=areas` } satisfies ItemRelacionado] : []),
    ...alrededorDe(q, "areas", hectareas).filter((x) => !q.area || x.icono !== "areas"),
  ];

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Áreas protegidas", href: rutaEn(base, "/areas-protegidas") }, { etiqueta: "Sitios Ramsar", href: rutaEn(base, "/areas-protegidas/ramsar") }, { etiqueta: s.nombre }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">Sitio Ramsar</Chip>
            {s.donde ? <Chip tono="neutro">{s.donde}</Chip> : null}
            {s.comunidades ? <Chip tono="oro">Con comunidades adentro</Chip> : null}
            {s.focos ? <Chip tono="fuego">Con fuego adentro</Chip> : null}
          </div>
          <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{s.nombre}</h1>
          <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">
            Es un humedal de importancia internacional{s.donde ? ` en ${s.donde}` : ""}: {hectareas(s.ha)}
            {s.ha_calculada ? " según su límite" : ""}. Es el {numero(puesto)}.º más grande de los {numero(ramsar.total)} sitios Ramsar de la capa oficial.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={rutaEn(base, visor)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              <IconoPixel nombre="satelite" tamano={14} /> Verlo desde el satélite
            </Link>
            <Link href={rutaEn(base, "/areas-protegidas/ramsar")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              Todos los sitios Ramsar
            </Link>
            <AccionesFicha titulo={s.nombre} que={`Sitio Ramsar ${s.nombre}`} fuente={ramsar.fuente.nombre} url={ramsar.fuente.url} corte={ramsar.consultado} />
          </div>
        </div>
        <div className="border-t border-line bg-paperSoft p-3 md:border-l md:border-t-0">
          <FormaMapa anillos={s.anillos} minimo={s.ha > 1_000_000 ? 8 : s.ha > 50_000 ? 3 : 1.2} descripcion={`El límite de ${s.nombre}`} className="aspect-[3/2] h-full w-full rounded-xl border border-line" />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="hoja" tono="acento" valor={hectareas(s.ha)} etiqueta="de humedal" nota={s.ha_calculada ? "Calculado del límite: el registro no trae la superficie" : undefined} />
        <CifraCaja icono="lugar" tono={s.comunidades ? "oro" : "neutro"} valor={numero(s.comunidades)} etiqueta="comunidades indígenas con su centro adentro" />
        <CifraCaja icono="incendios" tono={s.focos ? "fuego" : "neutro"} valor={numero(s.focos)} etiqueta="focos de calor adentro, en 7 días" />
        <CifraCaja icono="flora" valor={numero(q.especies.length)} etiqueta="especies con ficha vistas cerca de su centro" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Caja icono="satelite" titulo="Desde el satélite" meta="El centro del humedal en 2000 y en la imagen de 30 m más clara de los últimos meses. Arrastra la cortina.">
          <AntesAhoraLugar lon={s.lon} lat={s.lat} ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)} nombre={s.nombre} enlaceVisor={rutaEn(base, visor)} />
        </Caja>
        <div className="min-w-0 space-y-4">
          <Caja icono="explorar" titulo="Qué tiene adentro y alrededor">
            <Relacionado items={alrededor} base={base} />
          </Caja>
          <Caja icono="fuentes" titulo="Cómo leer esta ficha">
            <Puntos columnas={1}>
              <li>
                <b>Un compromiso internacional</b> Inscribirlo obliga al país a conservarlo y a usarlo sin destruirlo.
              </li>
              <li>
                <b>Límite referencial</b> Es el de la capa del Ministerio del Ambiente{s.norma ? `, según el ${s.norma}` : ""}.
              </li>
              <li>
                <b>Foco no es incendio</b> Un foco de calor puede ser una quema agrícola en el borde del humedal.
              </li>
            </Puntos>
            <FuenteDato className="mt-3" nombre={ramsar.fuente.nombre} url={ramsar.fuente.url} fecha={ramsar.consultado} />
          </Caja>
        </div>
      </div>
    </div>
  );
}
