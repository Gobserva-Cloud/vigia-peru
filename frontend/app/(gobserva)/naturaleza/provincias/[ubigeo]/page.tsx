import { DerechosLugar } from "@/components/naturaleza/fichas/DerechosLugar";
import { AQuienAcudir } from "@/components/naturaleza/fichas/AQuienAcudir";
import type { Metadata } from "next";
import siluetaJson from "@/data/naturaleza/silueta.json";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { AntesAhoraLugar } from "@/components/naturaleza/satelite/AntesAhoraLugar";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Cifra } from "@/components/naturaleza/piezas/Cifra";
import { MapaRegiones } from "@/components/naturaleza/apps/MapaRegiones";
import { Caja, Chip, Puntos } from "@/components/naturaleza/piezas/ui";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { TablaDatos } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes } from "@/lib/naturaleza/datos";
import { provincia, provincias } from "@/lib/naturaleza/provincias";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";

export const revalidate = 3600;

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number };
const x = (lon: number) => (lon - silueta.oeste) * silueta.escala;
const y = (lat: number) => (silueta.norte - lat) * silueta.escala;

export async function generateMetadata(props: { params: Promise<{ ubigeo: string }> }): Promise<Metadata> {
  const params = await props.params;
  const p = provincia(params.ubigeo);
  if (!p) return { title: "Provincia" };
  return {
    title: `Provincia de ${p.nombre}, ${p.region}: alertas de bosque y focos de calor`,
    description: `La provincia de ${p.nombre} (${p.region}) sumó ${numero(p.alertas)} alertas de pérdida de bosque en ${alertas.anio.anio}, en ${numero(p.distritos.length)} distritos. Es la ${p.puestoPais}.ª del país.`,
    alternates: { canonical: urlCanonica("naturaleza", `/provincias/${p.ubigeo}`) },
  };
}

/**
 * La ficha de una provincia (v2, Fase 2): la suma de sus distritos, sólo con lo que ya se tiene (alertas de bosque y
 * focos de calor). Sirve de escalón entre la región y el distrito.
 */
export default async function FichaProvincia(props: { params: Promise<{ ubigeo: string }> }) {
  const params = await props.params;
  const p = provincia(params.ubigeo);
  if (!p) notFound();
  const base = await baseProducto("naturaleza");
  const deRegion = provincias().filter((q) => q.ubigeoRegion === p.ubigeoRegion);
  const alertasRegion = deRegion.reduce((s, q) => s + q.alertas, 0);
  const max = Math.max(1, ...p.distritos.map((d) => d.alertas));
  const maxProv = Math.max(1, ...deRegion.map((q) => q.alertas));
  const [lon, lat] = p.centro;

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas
        items={[
          { etiqueta: "Inicio", href: rutaEn(base, "/") },
          { etiqueta: "Regiones", href: rutaEn(base, "/regiones") },
          { etiqueta: p.region, href: rutaEn(base, `/regiones/${p.ubigeoRegion}`) },
          { etiqueta: p.nombre },
        ]}
      />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">Provincia</Chip>
            <Chip tono="perdida">{p.puestoPais}.ª del país en alertas de bosque</Chip>
            <Chip tono="neutro">
              {p.puestoRegion}.ª de {numero(p.deRegion)} en {p.region}
            </Chip>
          </div>
          <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{p.nombre}</h1>
          <p className="mt-1 text-dato text-inkSoft">Provincia de {p.region}</p>
          <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">
            En {alertas.anio.anio}, {p.nombre} sumó {numero(p.alertas)} alertas de pérdida de bosque en {numero(p.distritos.length)} {p.distritos.length === 1 ? "distrito" : "distritos"}: el{" "}
            {Math.round((p.alertas / Math.max(1, alertasRegion)) * 100)} % de las de {p.region}.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={rutaEn(base, `/satelite?c=${lon.toFixed(3)},${lat.toFixed(3)},9&desde=provincias`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              <IconoPixel nombre="satelite" tamano={14} /> Verla desde el satélite
            </Link>
            <Link href={rutaEn(base, `/regiones/${p.ubigeoRegion}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              La ficha de {p.region}
            </Link>
          </div>
        </div>
        <div className="grid place-items-center border-t border-line bg-paperSoft p-4 md:border-l md:border-t-0">
          <MapaRegiones base={base} elegido={p.ubigeoRegion} nombres={DEPARTAMENTOS} puntos={p.distritos.map((d) => [x(d.centro[0]), y(d.centro[1]), 2 + Math.sqrt(d.alertas / max) * 4])} className="h-52 w-auto" />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra base={base} procedencia="alertas" icono="deforestacion" tono="perdida" valor={numero(p.alertas)} etiqueta={`alertas de bosque en ${alertas.anio.anio}`} nota={`Hasta el ${diaMes(alertas.anio.hasta)}`} />
        <Cifra base={base} procedencia="alertas" icono="alerta" tono={p.ultima ? "perdida" : "neutro"} valor={numero(p.ultima)} etiqueta="alertas en la última entrega" />
        <Cifra base={base} procedencia="focos" icono="incendios" tono={p.focos7d ? "fuego" : "neutro"} valor={numero(p.focos7d)} etiqueta="focos de calor en 7 días" />
        <Cifra base={base} procedencia="alertas" icono="lugar" valor={numero(p.distritos.length)} etiqueta={p.distritos.length === 1 ? "distrito con alertas" : "distritos con alertas"} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Caja icono="deforestacion" tono="perdida" titulo="Sus distritos" meta={`Por alertas de bosque en ${alertas.anio.anio}. Cada uno abre su ficha.`} cuerpo="p-2">
          <ol>
            {p.distritos.map((d, i) => (
              <li key={d.ubigeo}>
                <Link href={rutaEn(base, `/distritos/${d.ubigeo}?desde=provincias`)} className="group flex min-h-12 items-center gap-3 rounded-xl px-3 py-1.5 hover:bg-paperSoft">
                  <span className="w-6 shrink-0 text-right font-mono text-micro text-mute">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{d.nombre}</span>
                    <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                      <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${Math.max(2, (d.alertas / max) * 100)}%` }} />
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">{numero(d.alertas)}</span>
                  <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-mute group-hover:text-granate" />
                </Link>
              </li>
            ))}
          </ol>
          <div className="px-3 pb-1">
            <TablaDatos titulo={`Alertas de pérdida de bosque en los distritos de ${p.nombre}`} columnas={["Distrito", `Alertas en ${alertas.anio.anio}`, "En la última entrega"]} filas={p.distritos.map((d) => [d.nombre, d.alertas, d.ultima])} />
          </div>
        </Caja>

        <div className="min-w-0 space-y-4">
          <Caja icono="satelite" titulo="Desde el satélite" meta={`Donde más alertas tiene: ${p.distritos[0].nombre}. En 2000 y en la imagen de 30 m más clara de los últimos meses. Arrastra la cortina.`}>
            <AntesAhoraLugar lon={p.distritos[0].centro[0]} lat={p.distritos[0].centro[1]} ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)} nombre={p.nombre} enlaceVisor={rutaEn(base, `/satelite?c=${p.distritos[0].centro[0].toFixed(3)},${p.distritos[0].centro[1].toFixed(3)},11&desde=provincias`)} />
          </Caja>
          <Caja icono="lugar" titulo={`Las provincias de ${p.region}`} meta="Las que tienen alertas de bosque este año." cuerpo="p-2">
            <ol>
              {/* recorte: las diez con más alertas de la región; la ficha de la región tiene el resto. */}
              {deRegion.slice(0, 10).map((q) => (
                <li key={q.ubigeo}>
                  <Link
                    href={rutaEn(base, `/provincias/${q.ubigeo}`)}
                    aria-current={q.ubigeo === p.ubigeo ? "page" : undefined}
                    className={`group flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 ${q.ubigeo === p.ubigeo ? "bg-granate-50 ring-1 ring-inset ring-granate/35" : "hover:bg-paperSoft"}`}
                  >
                    <span className="w-6 shrink-0 text-right font-mono text-micro text-mute">{q.puestoRegion}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{q.nombre}</span>
                      <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                        <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${Math.max(2, (q.alertas / maxProv) * 100)}%` }} />
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">{numero(q.alertas)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Caja>

          <Caja icono="fuentes" titulo="Cómo leer esta ficha">
            <Puntos columnas={1}>
              <li><b>Suma de distritos</b> Sólo cuentan los distritos donde Geobosques marcó alertas este año.</li>
              <li><b>Alerta no es hectárea</b> Es un punto donde el satélite vio desaparecer el bosque, no una medida de superficie.</li>
              <li><b>Foco no es incendio</b> Un foco de calor también puede ser una quema agrícola.</li>
            </Puntos>
          </Caja>
        </div>
      </div>

      <DerechosLugar className="mt-4" ubigeo={p.ubigeo} lugar={`la provincia de ${p.nombre}`} base={base} desde="provincias" />
      <AQuienAcudir className="mt-4" ubigeo={p.ubigeoRegion} region={p.region} base={base} />
    </div>
  );
}
