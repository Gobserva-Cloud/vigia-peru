import { AccionesFicha } from "@/components/naturaleza/piezas/AccionesFicha";
import { Insertar } from "@/components/naturaleza/fichas/Insertar";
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
import { fechaCorta } from "@/lib/naturaleza/datos";
import { etapa, lote as buscarLote, petroleo } from "@/lib/naturaleza/petroleo";

export const revalidate = 86400;

/** «2005-09-1» viene así del registro: se completa para poder escribir la fecha. */
const fechaLarga = (iso: string | null) => {
  const m = iso?.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  return m ? fechaCorta(`${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`) : null;
};

export async function generateMetadata(props: { params: Promise<{ lote: string }> }): Promise<Metadata> {
  const params = await props.params;
  const l = buscarLote(decodeURIComponent(params.lote));
  if (!l) return { title: "Lote de petróleo o gas" };
  return {
    title: `Lote ${l.lote}: petróleo y gas${l.zona ? ` en la ${l.zona.toLowerCase()}` : ""}`,
    description: `El lote ${l.lote}${l.operador ? `, que opera ${l.operador}` : ""}: ${hectareas(l.ha)}, su contrato, las comunidades y áreas protegidas que tiene adentro, los focos de calor y su imagen de satélite.`,
    alternates: { canonical: urlCanonica("naturaleza", `/petroleo/lotes/${encodeURIComponent(l.lote)}`) },
  };
}

/**
 * La página de un lote de petróleo o gas (v2): quién lo opera, con qué contrato, qué tiene adentro y cómo se ve desde el
 * satélite. El operador es una empresa; aquí no hay nombres de personas.
 */
export default async function PaginaLote(props: { params: Promise<{ lote: string }> }) {
  const params = await props.params;
  const l = buscarLote(decodeURIComponent(params.lote));
  if (!l) notFound();
  const base = await baseProducto("naturaleza");
  const q = aqui(l.lon, l.lat);
  const enMar = !q.region;
  const comunidades = l.nativas + l.campesinas;
  const visor = `/satelite?c=${l.lon.toFixed(3)},${l.lat.toFixed(3)},10&desde=petroleo`;
  const mayores = petroleo.lotes.filter((x) => x.ha > l.ha).length;
  const suscrito = fechaLarga(l.suscrito);
  const hermanos = l.operador ? petroleo.lotes.filter((x) => x.operador === l.operador && x.lote !== l.lote).sort((a, b) => b.ha - a.ha) : [];

  const frase = `El lote ${l.lote} mide ${hectareas(l.ha)}${l.zona ? ` y está en la ${l.zona.toLowerCase()}` : ""}.${l.operador ? ` Lo opera ${l.operador}` : " El registro no trae a su operador"}${l.contrato ? `, con un contrato de ${etapa(l.contrato)?.toLowerCase()}` : ""}${suscrito ? ` firmado el ${suscrito}` : ""}.`;

  const adentro: ItemRelacionado[] = [
    ...l.areas.map((a): ItemRelacionado => ({ icono: "areas", titulo: a.nombre, texto: "Área protegida que se cruza con el lote.", href: `/areas-protegidas/${a.codigo}?desde=petroleo` })),
    ...(q.region ? [{ icono: "explorar", titulo: q.region.nombre, texto: "La región donde cae el centro del lote.", href: `/regiones/${q.region.ubigeo}?desde=petroleo` } satisfies ItemRelacionado] : []),
    ...(q.distrito ? [{ icono: "deforestacion", titulo: `Distrito de ${q.distrito.nombre}`, texto: `${numero(q.distrito.alertas)} alertas de pérdida de bosque este año.`, href: `/distritos/${q.distrito.ubigeo}?desde=petroleo` } satisfies ItemRelacionado] : []),
    ...(enMar ? [{ icono: "satelite", titulo: "Es un lote en el mar", texto: "El mapa del mar trae las posibles manchas de petróleo que ve el radar.", href: "/mar?ver=manchas&desde=petroleo" } satisfies ItemRelacionado] : alrededorDe(q, "petroleo", hectareas).filter((x) => !l.areas.length || x.icono !== "areas")),
  ];

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Petróleo y gas", href: rutaEn(base, "/petroleo") }, { etiqueta: `Lote ${l.lote}` }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">Lote de petróleo o gas</Chip>
            {l.contrato ? <Chip tono={/explot/i.test(l.contrato) ? "oro" : "neutro"}>{etapa(l.contrato)}</Chip> : null}
            {l.zona ? <Chip tono="neutro">{l.zona}</Chip> : null}
            {comunidades ? <Chip tono="oro">Con comunidades adentro</Chip> : null}
            {l.areas.length ? <Chip tono="oro">Se cruza con área protegida</Chip> : null}
          </div>
          <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">Lote {l.lote}</h1>
          <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">{frase}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={rutaEn(base, visor)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              <IconoPixel nombre="satelite" tamano={14} /> Verlo desde el satélite
            </Link>
            <Link href={rutaEn(base, `/petroleo?c=${l.lon.toFixed(3)},${l.lat.toFixed(3)},9`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              En el mapa de lotes
            </Link>
            <AccionesFicha titulo={`Lote ${l.lote}`} que={`Lote ${l.lote} de petróleo o gas`} fuente={petroleo.fuente.nombre} url={petroleo.fuente.url} corte={petroleo.consultado} />
          </div>
        </div>
        <div className="border-t border-line bg-paperSoft p-3 md:border-l md:border-t-0">
          <FormaMapa anillos={l.anillos} minimo={4} descripcion={`El límite del lote ${l.lote}`} className="aspect-[3/2] h-full w-full rounded-xl border border-line" />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="satelite" tono="acento" valor={hectareas(l.ha)} etiqueta="mide el lote" nota={`El ${numero(mayores + 1)}.º más grande de ${numero(petroleo.lotes.length)} con contrato`} />
        <CifraCaja icono="lugar" tono={comunidades ? "oro" : "neutro"} valor={numero(comunidades)} etiqueta="comunidades indígenas con su centro adentro" nota={comunidades ? `${numero(l.nativas)} nativas y ${numero(l.campesinas)} campesinas` : undefined} />
        <CifraCaja icono="areas" tono={l.areas.length ? "oro" : "neutro"} valor={numero(l.areas.length)} etiqueta={l.areas.length === 1 ? "área protegida que se cruza" : "áreas protegidas que se cruzan"} />
        <CifraCaja icono="incendios" tono={l.focos ? "fuego" : "neutro"} valor={numero(l.focos)} etiqueta="focos de calor adentro, en 7 días" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          {enMar ? null : (
            <Caja icono="satelite" titulo="Desde el satélite" meta="El centro del lote en 2000 y en la imagen de 30 m más clara de los últimos meses. Arrastra la cortina.">
              <AntesAhoraLugar lon={l.lon} lat={l.lat} ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)} nombre={`Lote ${l.lote}`} enlaceVisor={rutaEn(base, visor)} />
            </Caja>
          )}
          <Caja icono="normas" titulo="El contrato" meta="Lo que publica Perupetro, la empresa estatal que firma los contratos.">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
              {(
                [
                  ["Operador", l.operador ?? "Sin dato"],
                  ["Etapa", etapa(l.contrato) ?? "Sin dato"],
                  ["Modalidad", l.tipo ? `Contrato de ${l.tipo.toLowerCase()}` : "Sin dato"],
                  ["Firmado", suscrito ?? "Sin dato"],
                  ["Decreto supremo", l.decreto ?? "Sin dato"],
                  ["Zona", l.zona ?? "Sin dato"],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-micro text-inkSoft">{k}</dt>
                  <dd className="break-words text-dato font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Caja>
        </div>
        <div className="min-w-0 space-y-4">
          <Caja icono="explorar" titulo="Qué tiene adentro y alrededor">
            <Relacionado items={adentro} base={base} />
          </Caja>
          {hermanos.length ? (
            <Caja icono="quien" titulo="Otros lotes de la misma empresa" meta={`${l.operador} opera ${hermanos.length + 1} lotes.`}>
              <ul className="flex flex-wrap gap-1.5">
                {/* recorte: hasta doce lotes, los más grandes. */}
                {hermanos.slice(0, 12).map((x) => (
                  <li key={x.lote}>
                    <Link href={rutaEn(base, `/petroleo/lotes/${encodeURIComponent(x.lote)}?desde=petroleo`)} className="nat-boton inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-paperSoft px-3 text-meta font-semibold text-ink hover:border-granate/60">
                      Lote {x.lote} <span className="font-mono text-micro font-normal text-inkSoft">{hectareas(x.ha)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Caja>
          ) : null}
          <Caja icono="fuentes" titulo="Cómo leer esta página">
            <Puntos columnas={1}>
              <li>
                <b>Un lote es un derecho</b> Dice dónde una empresa puede explorar o extraer; no que haya pozos en toda el área.
              </li>
              <li>
                <b>Un cruce no es una falta</b> Que tenga comunidades o áreas protegidas adentro es lo que la ley manda consultar y cuidar.
              </li>
              <li>
                <b>Derrames</b> Los reporta el OEFA y el OSINERGMIN; esta página todavía no los trae lote por lote.
              </li>
            </Puntos>
            <FuenteDato className="mt-3" nombre={petroleo.fuente.nombre} url={petroleo.fuente.url} fecha={petroleo.consultado} />
          </Caja>
        </div>
      </div>
      <Insertar className="mt-4" ruta={`/embeber/lote/${encodeURIComponent(l.lote)}`} titulo={`Lote ${l.lote}`} />
    </div>
  );
}
