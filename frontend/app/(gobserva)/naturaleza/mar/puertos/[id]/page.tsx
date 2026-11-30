import { AccionesFicha } from "@/components/naturaleza/piezas/AccionesFicha";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { AntesAhoraLugar } from "@/components/naturaleza/satelite/AntesAhoraLugar";
import { FormaMapa } from "@/components/naturaleza/fichas/FormaMapa";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Capturable } from "@/components/naturaleza/piezas/Capturable";
import { Caja, Chip, CifraCaja, Puntos } from "@/components/naturaleza/piezas/ui";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { FuenteDato } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { fichasBarcos, mar, nombreBandera } from "@/lib/naturaleza/mar";
import { puerto, puertos } from "@/lib/naturaleza/puertos";

export const revalidate = 86400;

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const titulo = (t: string) => t.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await props.params;
  const p = puerto(id);
  if (!p) return { title: "Puerto pesquero" };
  return {
    title: `Puerto de ${titulo(p.nombre)}${p.paisNombre ? `, ${p.paisNombre}` : ""}: qué barcos de pesca entran`,
    description: `Los barcos de pesca con ficha que entraron al puerto de ${titulo(p.nombre)} en doce meses: ${numero(p.visitas)} visitas de ${numero(p.barcos.length)} barcos, por bandera y mes a mes.`,
    alternates: { canonical: urlCanonica("naturaleza", `/mar/puertos/${p.id}`) },
  };
}

/**
 * La página de un puerto (v2): qué barcos de pesca con ficha entraron, de qué bandera y en qué meses. Sale de las visitas
 * a puerto que registra la señal de cada barco (Global Fishing Watch): es una muestra, no todo el movimiento del puerto.
 */
export default async function PaginaPuerto(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const p = puerto(id);
  if (!p) notFound();
  const base = await baseProducto("naturaleza");
  const nombre = titulo(p.nombre);
  const todos = puertos();
  const puesto = todos.findIndex((x) => x.id === p.id) + 1;
  const maxMes = Math.max(1, ...p.meses.map((m) => m.visitas));
  const maxBandera = Math.max(1, p.banderas[0]?.visitas ?? 1);
  const extranjeros = p.barcos.filter((b) => b.bandera !== p.pais).length;
  const enPeru = p.pais === "PER";

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "El mar", href: rutaEn(base, "/mar") }, { etiqueta: "Barcos de pesca", href: rutaEn(base, "/mar?ver=entran") }, { etiqueta: nombre }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">Puerto</Chip>
            {p.paisNombre ? <Chip tono="neutro">{p.paisNombre}</Chip> : null}
            {extranjeros ? <Chip tono="oro">Entran barcos de otra bandera</Chip> : null}
          </div>
          <h1 className="mt-2.5 break-words font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{nombre}</h1>
          <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">
            {numero(p.barcos.length)} {p.barcos.length === 1 ? "barco de pesca con ficha entró" : "barcos de pesca con ficha entraron"} a este puerto {numero(p.visitas)} {p.visitas === 1 ? "vez" : "veces"} entre el {fechaCorta(fichasBarcos.desde)} y el {fechaCorta(fichasBarcos.hasta)}. Es el {numero(puesto)}.º con más visitas de los {numero(todos.length)} puertos que tocaron.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={rutaEn(base, `/satelite?c=${p.lon.toFixed(3)},${p.lat.toFixed(3)},13&desde=mar`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              <IconoPixel nombre="satelite" tamano={14} /> Verlo desde el satélite
            </Link>
            <Link href={rutaEn(base, "/mar?ver=entran")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              Todos los barcos, en el mapa
            </Link>
            <AccionesFicha titulo={`Puerto de ${nombre}`} que={`Visitas de barcos de pesca al puerto de ${nombre}`} fuente="Global Fishing Watch (CC BY-NC)" url={fichasBarcos.fuente.url} corte={fichasBarcos.hasta} />
          </div>
        </div>
        <div className="border-t border-line bg-paperSoft p-3 md:border-l md:border-t-0">
          <FormaMapa mar lineas={[mar.limite.anillo]} puntos={[{ lon: p.lon, lat: p.lat, color: "rgb(120 235 160)", lado: 14, titulo: nombre }]} minimo={enPeru ? 30 : 60} margen={0.1} descripcion={`Dónde está el puerto de ${nombre}`} className="aspect-[3/2] h-full w-full rounded-xl border border-line" />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="lugar" tono="acento" valor={numero(p.visitas)} etiqueta="visitas de barcos con ficha, en doce meses" />
        <CifraCaja icono="satelite" valor={numero(p.barcos.length)} etiqueta="barcos distintos" />
        <CifraCaja icono="quien" tono={extranjeros ? "oro" : "neutro"} valor={numero(extranjeros)} etiqueta={enPeru ? "de ellos, sin bandera peruana" : "de ellos, de otra bandera que la del puerto"} />
        <CifraCaja icono="explorar" valor={`${numero(Math.round(p.horas / Math.max(1, p.visitas)))} h`} etiqueta="dura, en promedio, cada visita" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Caja icono="incendios" titulo="Cuándo entran" meta="Visitas por mes de los barcos con ficha.">
          <Capturable nombre={`puerto-${p.id}-meses`} titulo={`Puerto de ${nombre}: visitas de barcos de pesca por mes`} fuente={`Global Fishing Watch, ${fechaCorta(fichasBarcos.desde)} a ${fechaCorta(fichasBarcos.hasta)}. Sólo barcos con ficha.`}>
            <div className="flex h-32 items-end gap-1" role="img" aria-label={`Visitas por mes: ${p.meses.map((m) => `${MES[Number(m.mes.slice(5)) - 1]} ${m.visitas}`).join(", ")}`}>
              {p.meses.map((m) => (
                <span key={m.mes} title={`${MES[Number(m.mes.slice(5)) - 1]} ${m.mes.slice(0, 4)}: ${numero(m.visitas)} visitas`} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                  <span className="block w-full rounded-t-sm bg-granate" style={{ height: `${Math.max(3, (m.visitas / maxMes) * 100)}%` }} />
                </span>
              ))}
            </div>
            <div aria-hidden className="mt-1 flex gap-1 font-mono text-micro text-mute">
              {p.meses.map((m) => (
                <span key={m.mes} className="min-w-0 flex-1 truncate text-center">
                  {MES[Number(m.mes.slice(5)) - 1]}
                </span>
              ))}
            </div>
          </Capturable>
        </Caja>
        <Caja icono="quien" titulo="De qué bandera" meta="Barcos y visitas de cada bandera.">
          <ol className="space-y-2">
            {/* recorte: las seis banderas con más visitas. */}
            {p.banderas.slice(0, 6).map((b) => (
              <li key={b.bandera}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-dato font-semibold text-ink">{b.nombre}</span>
                  <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">
                    {numero(b.visitas)} visitas, {numero(b.barcos)} {b.barcos === 1 ? "barco" : "barcos"}
                  </span>
                </span>
                <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                  <span className="block h-full bg-granate" style={{ width: `${Math.max(1.5, (b.visitas / maxBandera) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ol>
        </Caja>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Caja icono="satelite" titulo="Los barcos que más entran" meta="Toca uno para abrir su página.">
          <ol className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {/* recorte: los diez barcos con más visitas a este puerto. */}
            {p.barcos.slice(0, 10).map((b) => (
              <li key={b.id}>
                <Link href={rutaEn(base, `/mar/barcos/${b.id}?desde=mar`)} className="nat-boton flex min-h-12 items-center gap-2 rounded-xl border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-dato font-semibold text-ink">{b.nombre ?? "Barco sin nombre"}</span>
                    <span className="block text-micro text-inkSoft">
                      {nombreBandera(b.bandera ?? "SIN")}, última vez el {fechaCorta(b.ultima)}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{numero(b.visitas)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Caja>
        <Caja icono="satelite" titulo="Desde el satélite" meta="El puerto en 2000 y en la imagen de 30 m más clara de los últimos meses. Arrastra la cortina.">
          <AntesAhoraLugar lon={p.lon} lat={p.lat} ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)} nombre={`Puerto de ${nombre}`} enlaceVisor={rutaEn(base, `/satelite?c=${p.lon.toFixed(3)},${p.lat.toFixed(3)},13&desde=mar`)} />
        </Caja>
      </div>

      <Caja className="mt-4" icono="fuentes" titulo="Cómo leer esta página">
        <Puntos>
          <li>
            <b>Es una muestra</b> Sólo cuentan los {numero(fichasBarcos.fichas.length)} barcos con ficha, y hasta cien visitas de cada uno: el puerto mueve muchos más.
          </li>
          <li>
            <b>Qué es una visita</b> La señal del barco se queda quieta en un fondeadero del puerto. No dice qué descargó.
          </li>
          <li>
            <b>El lugar es aproximado</b> Es el promedio de dónde fondearon los barcos, no la ubicación oficial del muelle.
          </li>
          <li>
            <b>Sólo la nave</b> Aquí no hay dueños ni armadores.
          </li>
        </Puntos>
        <FuenteDato className="mt-3" nombre={`${fichasBarcos.fuente.nombre}. Powered by Global Fishing Watch, licencia CC BY-NC`} url={fichasBarcos.fuente.url} fecha={fichasBarcos.consultado} />
      </Caja>
    </div>
  );
}
