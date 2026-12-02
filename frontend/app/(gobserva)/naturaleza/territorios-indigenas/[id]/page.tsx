import { derechosEn } from "@/lib/naturaleza/derechos";
import type { Metadata } from "next";
import siluetaJson from "@/data/naturaleza/silueta.json";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { AntesAhoraLugar } from "@/components/naturaleza/satelite/AntesAhoraLugar";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { Cifra } from "@/components/naturaleza/piezas/Cifra";
import { MapaRegiones } from "@/components/naturaleza/apps/MapaRegiones";
import { Caja, Chip, Puntos } from "@/components/naturaleza/piezas/ui";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { aqui } from "@/lib/naturaleza/aqui";
import { distrito } from "@/lib/naturaleza/distritos";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";
import { anp } from "@/lib/naturaleza/resumen";
import { comunidad, territorios } from "@/lib/naturaleza/territorios";

export const revalidate = 3600;

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number };

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const params = await props.params;
  const c = comunidad(Number(params.id));
  if (!c) return { title: "Comunidad" };
  return {
    title: `Comunidad ${c.tipo} ${c.nombre}${c.region ? `, ${c.region}` : ""}`,
    description: `La comunidad ${c.tipo} ${c.nombre}${c.pueblo ? `, del pueblo ${c.pueblo}` : ""}: ${hectareas(c.ha)}, y lo que hay adentro y alrededor: focos de calor, minería, áreas protegidas.`,
    alternates: { canonical: urlCanonica("naturaleza", `/territorios-indigenas/${c.id}`) },
  };
}

/**
 * La ficha de una comunidad (v2, Fase 4): su pueblo, su superficie, lo que cae adentro (focos de calor, minería ilegal) y
 * lo que hay alrededor, con su imagen de satélite de 2000 y de ahora. Sólo el nombre de la comunidad: nunca personas.
 */
export default async function FichaComunidad(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const c = /^\d+$/.test(params.id) ? comunidad(Number(params.id)) : null;
  if (!c) notFound();
  const base = baseFija("naturaleza");
  const q = aqui(c.lon, c.lat);
  const dis = c.ubigeo ? distrito(c.ubigeo) : null;
  const area = c.anp ? anp.areas.find((a) => a.codigo === c.anp) ?? null : null;
  const delPueblo = c.pueblo ? territorios.por_pueblo.find((p) => p.pueblo === c.pueblo) ?? null : null;
  const visor = `/satelite?c=${c.lon.toFixed(3)},${c.lat.toFixed(3)},12&desde=territorios`;
  const frase = `${c.nombre} es una comunidad ${c.tipo}${c.pueblo ? ` del pueblo ${c.pueblo}` : ""}${c.region ? `, en ${c.region}` : ""}. Su polígono mide ${hectareas(c.ha)}${c.focos ? ` y esta semana tuvo ${numero(c.focos)} ${c.focos === 1 ? "foco" : "focos"} de calor adentro` : ""}.`;

  const dd = derechosEn(c.lon, c.lat);
  const relacionado: { icono: NombreIconoPixel; titulo: string; texto: string; href?: string }[] = [
    ...(dd.lote ? [{ icono: "satelite" as const, titulo: `Lote ${dd.lote.lote} de petróleo o gas`, texto: `El centro de la comunidad cae dentro de este lote${dd.lote.operador ? `, que opera ${dd.lote.operador}` : ""}.`, href: `/petroleo/lotes/${encodeURIComponent(dd.lote.lote)}?desde=territorios` }] : []),
    ...(dd.concesion ? [{ icono: "hoja" as const, titulo: `Concesión de ${dd.concesion.tipo.toLowerCase()}`, texto: `El centro de la comunidad cae dentro de una concesión forestal de ${hectareas(dd.concesion.ha)}${dd.concesion.contrato ? ` (${dd.concesion.contrato})` : ""}.`, href: "/concesiones-forestales?desde=territorios" }] : []),
    dis ? { icono: "deforestacion", titulo: `Distrito de ${dis.nombre}`, texto: `${numero(dis.alertas)} alertas de pérdida de bosque este año, ${dis.puestoPais}.º del país.`, href: `/distritos/${dis.ubigeo}?desde=territorios` } : { icono: "deforestacion", titulo: "Su distrito no tiene alertas de bosque", texto: "Geobosques no marcó alertas ahí este año." },
    area
      ? { icono: "areas", titulo: area.nombre, texto: `${area.categoria}. El centro de la comunidad está dentro de sus límites.`, href: `/areas-protegidas/${area.codigo}?desde=territorios` }
      : q.areaCercana
        ? { icono: "areas", titulo: q.areaCercana.nombre, texto: `El área protegida más cercana, a unos ${numero(q.areaCercana.km)} km hacia el ${q.areaCercana.hacia}.`, href: `/areas-protegidas/${q.areaCercana.codigo}?desde=territorios` }
        : { icono: "areas", titulo: "Sin área protegida cerca", texto: "El SERNANP no registra ninguna alrededor." },
    { icono: "incendios", titulo: q.focos.n ? `${numero(q.focos.n)} focos de calor a 25 km` : "Sin focos de calor a 25 km", texto: q.focos.n ? `En los últimos 7 días; el más cercano, a ${q.focos.masCercanoKm?.toLocaleString("es-PE")} km.` : "El satélite no vio fuego cerca en los últimos 7 días.", href: q.focos.n ? "/incendios?desde=territorios" : undefined },
    { icono: "mineria", titulo: q.mineria.sitios ? `${numero(q.mineria.sitios)} sitios de minería ilegal a 25 km` : q.mineria.cerca.ha ? "Minería cerca" : "Sin minería registrada cerca", texto: q.mineria.cerca.ha ? `El satélite ve unas ${hectareas(q.mineria.cerca.ha)} de minería a unos 25 km a la redonda (Amazon Mining Watch).` : "El SERNANP no registra sitios a 25 km, y Amazon Mining Watch, que mide la Amazonía, no ve minería cerca.", href: q.mineria.sitios || q.mineria.cerca.ha ? "/mineria-ilegal?desde=territorios" : undefined },
  ];

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Territorios indígenas", href: rutaEn(base, "/territorios-indigenas") }, { etiqueta: c.nombre }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">Comunidad {c.tipo}</Chip>
            {c.pueblo ? <Chip tono="neutro">Pueblo {c.pueblo}</Chip> : null}
            <Chip tono={c.titulada ? "acento" : "oro"}>{c.titulada ? "Con título" : "Sin título registrado"}</Chip>
            {c.focos || c.sitios ? <Chip tono="fuego">Con fuego o minería adentro</Chip> : null}
          </div>
          <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{c.nombre}</h1>
          <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">{frase}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={rutaEn(base, visor)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              <IconoPixel nombre="satelite" tamano={14} /> Verla desde el satélite
            </Link>
            {c.ubigeo && DEPARTAMENTOS[c.ubigeo.slice(0, 2)] ? (
              <Link href={rutaEn(base, `/regiones/${c.ubigeo.slice(0, 2)}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                La ficha de {c.region}
              </Link>
            ) : null}
          </div>
        </div>
        <div className="grid place-items-center border-t border-line bg-paperSoft p-4 md:border-l md:border-t-0">
          <MapaRegiones base={base} elegido={c.ubigeo?.slice(0, 2)} nombres={DEPARTAMENTOS} puntos={[[(c.lon - silueta.oeste) * silueta.escala, (silueta.norte - c.lat) * silueta.escala, 7]]} className="h-52 w-auto" />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra base={base} procedencia="territorios" icono="lugar" tono="acento" valor={hectareas(c.ha)} etiqueta="mide su polígono" nota="Calculado del límite publicado; puede diferir del título" />
        <Cifra base={base} procedencia="focos" icono="incendios" tono={c.focos ? "fuego" : "neutro"} valor={numero(c.focos)} etiqueta="focos de calor adentro, en 7 días" />
        <Cifra base={base} procedencia="mineria-sitios" icono="mineria" tono={c.sitios ? "oro" : "neutro"} valor={numero(c.sitios)} etiqueta="sitios de minería ilegal adentro" />
        <Cifra base={base} procedencia="territorios" icono="quien" valor={delPueblo ? numero(delPueblo.n) : "Sin dato"} etiqueta={c.pueblo ? `comunidades del pueblo ${c.pueblo} en el país` : "comunidades de su pueblo"} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Caja icono="satelite" titulo="Desde el satélite" meta="El centro de la comunidad en 2000 y en la imagen de 30 m más clara de los últimos meses. Arrastra la cortina.">
          <AntesAhoraLugar lon={c.lon} lat={c.lat} ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)} nombre={c.nombre} enlaceVisor={rutaEn(base, visor)} />
        </Caja>
        <div className="min-w-0 space-y-4">
          <Caja icono="explorar" titulo="Alrededor y relacionado">
            <ul className="space-y-2">
              {relacionado.map((x) => {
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
                  <li key={x.titulo}>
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
          <Caja icono="fuentes" titulo="Cómo leer esta ficha">
            <Puntos columnas={1}>
              <li>
                <b>Referencial</b> El Ministerio de Cultura advierte que este registro no constituye derechos: el límite legal es el del título.
              </li>
              <li>
                <b>Foco no es incendio</b> Muchos focos de calor son quemas agrícolas de la propia comunidad.
              </li>
              <li>
                <b>Sólo la comunidad</b> Aquí va el nombre de la comunidad y de su pueblo, nunca el de personas.
              </li>
            </Puntos>
          </Caja>
        </div>
      </div>
    </div>
  );
}
