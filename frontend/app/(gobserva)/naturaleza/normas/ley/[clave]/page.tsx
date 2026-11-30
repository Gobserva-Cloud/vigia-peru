import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import votacionesJson from "@/data/naturaleza/votaciones.json";
import { Migas } from "@/components/patrones/Migas";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Caja, Chip, Fecha } from "@/components/naturaleza/piezas/ui";
import { Cifra } from "@/components/naturaleza/piezas/Cifra";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { diaMes } from "@/lib/naturaleza/datos";
import { GrafoLey, LineaDeTiempo } from "@/components/naturaleza/piezas/LeyInteractiva";
import { LEYES_DETALLE } from "@/lib/naturaleza/leyes";
import { metas } from "@/lib/naturaleza/resumen";

export const revalidate = 3600;

export function generateStaticParams() {
  return LEYES_DETALLE.map((l) => ({ clave: l.clave }));
}

function datos(clave: string) {
  const d = LEYES_DETALLE.find((x) => x.clave === clave);
  const ley = d ? metas.leyes.find((l) => l.numero === d.numero) : undefined;
  return d && ley ? { d, ley } : null;
}

export async function generateMetadata(props: { params: Promise<{ clave: string }> }): Promise<Metadata> {
  const params = await props.params;
  const x = datos(params.clave);
  if (!x) return { title: "Ley" };
  return {
    title: `${x.ley.numero}: ${x.ley.nombre}`,
    description: `${x.d.en_breve} Qué dice, su línea de tiempo, con qué normas y entidades se conecta y qué muestran los datos.`,
    alternates: { canonical: urlCanonica("naturaleza", `/normas/ley/${x.d.clave}`) },
  };
}

const votaciones = votacionesJson as unknown as {
  leyes: { ley: string; votaciones: { id: string; fecha: string; etapa: string; aprobado: boolean; resultado: { si: number; no: number; abstencion: number } }[] }[];
};
const fechaHito = (f: string) => (f.length === 4 ? f : `${diaMes(f)} de ${f.slice(0, 4)}`);
/**
 * La página de una ley clave (Gobserva Naturaleza, 2026-11-28, el usuario: «ni resume, ni se puede cliquear, ni hay un
 * histórico, línea de tiempo, qué sucedió, grafos»): qué dice en puntos, su línea de tiempo, el grafo de normas y
 * entidades, cómo se votó (si hay acta) y qué muestran los datos del sitio sobre lo que regula.
 */
export default async function PaginaLey(props: { params: Promise<{ clave: string }> }) {
  const params = await props.params;
  const x = datos(params.clave);
  if (!x) notFound();
  const { d, ley } = x;
  const base = await baseProducto("naturaleza");
  const anios = new Date().getFullYear() - Number(ley.fecha.slice(0, 4));
  const votos = votaciones.leyes.find((l) => `Ley ${l.ley}` === ley.numero)?.votaciones ?? [];
  const cambios = d.hitos.filter((h) => h.tipo === "despues" || (h.tipo === "conflicto" && h.fecha > ley.fecha)).length;
  const otras = LEYES_DETALLE.filter((l) => l.clave !== d.clave);

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Normas y metas", href: rutaEn(base, "/normas?ver=leyes") }, { etiqueta: ley.numero }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-granate-50 text-granate">
            <IconoPixel nombre="normas" tamano={28} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Chip tono="acento">{ley.numero}</Chip>
              <Fecha>{fechaHito(ley.fecha)}</Fecha>
              <Chip>Vigente</Chip>
            </div>
            <h1 className="mt-2.5 text-balance font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink sm:text-titulo">{ley.nombre}</h1>
            <p className="mt-2 max-w-[72ch] text-destacado leading-relaxed text-inkSoft">{d.en_breve}</p>
          </div>
          <a href={ley.url} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper">
            Texto oficial <IconoPixel nombre="flecha" tamano={11} />
          </a>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra base={base} procedencia="propia" icono="normas" valor={`${anios} ${anios === 1 ? "año" : "años"}`} etiqueta="en vigor" nota={`Desde ${ley.fecha.slice(0, 4)}`} />
        <Cifra base={base} procedencia="propia" icono="alerta" valor={d.claves.length} etiqueta="puntos clave, explicados abajo" />
        <Cifra base={base} procedencia="propia" icono="explorar" valor={d.hitos.length} etiqueta="momentos en su historia" nota={cambios ? `${cambios} después de publicarse` : undefined} />
        <Cifra base={base} procedencia="propia" icono="quien" tono={votos.length ? "acento" : "neutro"} valor={votos.length ? votos.length : d.red.length} etiqueta={votos.length ? "votaciones en el Congreso, con su acta" : "normas y entidades conectadas"} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          <Caja icono="normas" titulo="Qué dice, en sencillo" meta="Un resumen nuestro. Manda siempre el texto oficial.">
            <ol className="grid gap-3 sm:grid-cols-2">
              {d.claves.map((c, i) => (
                <li key={c.titulo} className="rounded-xl border border-line bg-paperSoft p-3.5">
                  <span className="flex items-center gap-2.5">
                    <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-granate font-mono text-micro font-bold text-paper">
                      {i + 1}
                    </span>
                    <b className="font-display text-cuerpo font-bold leading-snug text-ink">{c.titulo}</b>
                  </span>
                  <span className="mt-1.5 block text-meta leading-relaxed text-inkSoft">{c.texto}</span>
                </li>
              ))}
            </ol>
          </Caja>

          <Caja icono="quien" titulo="Con qué se conecta" meta="Toca una norma o una entidad para ver cómo se relaciona.">
            <GrafoLey centro={ley.numero} red={d.red} rutaLey={rutaEn(base, "/normas/ley/{clave}")} />
          </Caja>

          {votos.length ? (
            <Caja
              icono="alerta"
              titulo="Cómo se votó"
              meta="Según las actas del Pleno."
              accion={
                <Link href={rutaEn(base, "/normas?ver=votos")} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                  Voto por voto <IconoPixel nombre="flecha" tamano={10} />
                </Link>
              }
            >
              <ul className="space-y-2.5">
                {votos.map((v) => {
                  const total = v.resultado.si + v.resultado.no + v.resultado.abstencion;
                  return (
                    <li key={v.id} className="rounded-xl border border-line bg-paperSoft p-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Fecha>{fechaHito(v.fecha)}</Fecha>
                        <Chip>{v.etapa}</Chip>
                        <Chip tono={v.aprobado ? "acento" : "fuego"}>{v.aprobado ? "Aprobada" : "No aprobada"}</Chip>
                      </div>
                      <div aria-hidden className="mt-2.5 flex h-3 overflow-hidden rounded-sm bg-paperDeep">
                        <span className="bg-granate" style={{ width: `${(v.resultado.si / total) * 100}%` }} />
                        <span className="bg-[rgb(var(--nat-fuego))]" style={{ width: `${(v.resultado.no / total) * 100}%` }} />
                        <span className="bg-[rgb(var(--nat-oro))]" style={{ width: `${(v.resultado.abstencion / total) * 100}%` }} />
                      </div>
                      <p className="mt-1.5 font-mono text-rotulo text-ink">
                        {v.resultado.si} a favor, {v.resultado.no} en contra, {v.resultado.abstencion} abstenciones
                      </p>
                    </li>
                  );
                })}
              </ul>
            </Caja>
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          <Caja icono="explorar" titulo="Línea de tiempo" meta="Filtra por momento y toca cada uno para leerlo.">
            <LineaDeTiempo hitos={d.hitos.map((h) => ({ ...h, fechaTexto: fechaHito(h.fecha) }))} />
          </Caja>

          <Caja icono="satelite" titulo="Qué muestran los datos" meta="Lo que esta norma regula, hoy en los mapas.">
            <ul className="space-y-2">
              {d.en_los_datos.map((e) => (
                <li key={e.ruta}>
                  <Link href={rutaEn(base, `${e.ruta}${e.ruta.includes("?") ? "&" : "?"}desde=normas`)} className="nat-boton group flex min-h-12 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2.5 text-dato font-semibold text-ink hover:border-granate/50">
                    <span className="min-w-0 flex-1">{e.texto}</span>
                    <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </ul>
          </Caja>

          <Caja icono="normas" tono="neutro" titulo="Otras leyes clave" nivel={3} cuerpo="p-2">
            <ul>
              {otras.map((o) => {
                const l = metas.leyes.find((m) => m.numero === o.numero);
                return (
                  <li key={o.clave}>
                    <Link href={rutaEn(base, `/normas/ley/${o.clave}`)} className="group flex min-h-12 items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-paperSoft">
                      <span className="min-w-0">
                        <span className="block font-mono text-micro font-bold text-granate">{o.numero}</span>
                        <span className="block truncate text-dato font-semibold text-ink">{l?.nombre}</span>
                      </span>
                      <span className="shrink-0 font-mono text-micro text-inkSoft">{l?.fecha.slice(0, 4)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Caja>

          <p className="rounded-2xl border border-line bg-paper px-4 py-3 text-micro leading-relaxed text-mute">
            El resumen y la línea de tiempo son de Gobserva, a partir del texto de las normas y de las actas del Congreso. Si algo no coincide con el texto oficial, vale el texto oficial.
          </p>
        </div>
      </div>
    </div>
  );
}
