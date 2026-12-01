import Link from "next/link";
import extraJson from "@/data/naturaleza/mar_extra.json";
import { rutaEn } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { fichasBarcos, nombreBandera } from "@/lib/naturaleza/mar";
import { permisos } from "@/lib/naturaleza/permisos";
import { IconoPixel } from "../pixel/IconoPixel";
import { Capturable } from "../piezas/Capturable";
import { Caja, Chip } from "../piezas/ui";

interface Arte {
  arte: string;
  horas: number;
  barcos: number;
}
const extra = extraJson as unknown as { desde: string; hasta: string; radar_celdas: [number, number, number][]; artes: { dentro: Arte[]; franja: Arte[] } };

function Barras({ lista, tono }: { lista: Arte[]; tono: "granate" | "fuego" }) {
  const max = Math.max(1, lista[0]?.horas ?? 1);
  return (
    <ol className="space-y-2">
      {/* recorte: las cinco artes con más horas. */}
      {lista.slice(0, 5).map((x) => (
        <li key={x.arte}>
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-dato font-semibold text-ink">{x.arte}</span>
            <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{numero(x.horas)} h</span>
          </span>
          <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
            <span className={tono === "fuego" ? "block h-full bg-[rgb(var(--nat-fuego))]" : "block h-full bg-granate"} style={{ width: `${Math.max(1.5, (x.horas / max) * 100)}%` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Más del mar, de las mismas fuentes (v2): si los barcos de otra bandera que pescaron dentro tienen un permiso de PRODUCE
 * publicado, con qué arte se pesca adentro y afuera, y los barcos que tienen página propia. Server-safe.
 */
export function MarMasDatos({ base }: { base: string }) {
  const con = permisos.barcos.filter((b) => b.resoluciones.some((r) => r.tipo === "otorga" || r.tipo === "renueva"));
  const idDe = new Map(fichasBarcos.fichas.map((f) => [f.mmsi, f.id]));
  const porBandera = new Map<string, number>();
  for (const f of fichasBarcos.fichas) porBandera.set(f.bandera ?? "SIN", (porBandera.get(f.bandera ?? "SIN") ?? 0) + 1);
  const banderas = [...porBandera].sort((a, b) => b[1] - a[1]);
  const masHoras = [...fichasBarcos.fichas].filter((f) => f.bandera !== "PER" && f.horas_dentro > 0).sort((a, b) => b.horas_dentro - a.horas_dentro);
  const sinSenal = extra.radar_celdas.reduce((s, f) => s + f[2], 0);
  // Los encuentros en altamar, por pareja de banderas. El mismo encuentro lo cuentan los dos barcos: se junta por día y lugar.
  const vistos = new Set<string>();
  const parejas = new Map<string, { a: string; b: string; n: number; horas: number }>();
  let encuentros = 0;
  for (const f of fichasBarcos.fichas)
    for (const e of f.encuentros.lista) {
      const k = `${e.dia}|${e.lon.toFixed(1)}|${e.lat.toFixed(1)}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      encuentros++;
      const [a, b] = [f.bandera ?? "SIN", e.bandera_con ?? "SIN"].sort();
      const x = parejas.get(`${a}|${b}`) ?? { a, b, n: 0, horas: 0 };
      x.n++;
      x.horas += e.horas;
      parejas.set(`${a}|${b}`, x);
    }
  const topParejas = [...parejas.values()].sort((x, y) => y.n - x.n);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Caja icono="normas" titulo="¿Tienen permiso los barcos de otra bandera?" meta="Los que pescaron dentro de las 200 millas, cruzados con las resoluciones de pesca que publica el Ministerio de la Producción.">
        <div className="flex items-center gap-3 rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
          <p className="font-display text-portada font-bold leading-none tabular-nums text-ink">
            {con.length}
            <span className="text-bloque text-inkSoft"> de {permisos.consultados}</span>
          </p>
          <p className="min-w-0 flex-1 text-meta leading-snug text-inkSoft">barcos de otra bandera que pescaron dentro tienen una resolución de PRODUCE publicada que les otorga o renueva el permiso.</p>
        </div>
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {/* recorte: doce barcos, primero los que tienen resolución; la tabla descargable los trae todos. */}
          {[...permisos.barcos]
            .sort((a, b) => b.resoluciones.length - a.resoluciones.length)
            .slice(0, 12)
            .map((b) => {
              const id = idDe.get(b.mmsi);
              const tiene = b.resoluciones.some((r) => r.tipo === "otorga" || r.tipo === "renueva");
              const dentro = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-dato font-semibold text-ink">{b.nombre}</span>
                    <span className="block text-micro text-inkSoft">{nombreBandera(b.bandera ?? "SIN")}</span>
                  </span>
                  <Chip tono={tiene ? "acento" : "oro"}>{tiene ? `${b.resoluciones.length} resoluciones` : "Sin resolución hallada"}</Chip>
                </>
              );
              return (
                <li key={b.mmsi ?? b.nombre}>
                  {id ? (
                    <Link href={rutaEn(base, `/mar/barcos/${id}?desde=mar`)} className="nat-boton flex min-h-12 items-center gap-2 rounded-xl border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
                      {dentro}
                    </Link>
                  ) : (
                    <div className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-paperSoft px-3 py-2">{dentro}</div>
                  )}
                </li>
              );
            })}
        </ul>
        <p className="mt-2 text-micro leading-relaxed text-mute">Que no se halle una resolución no prueba pesca sin permiso: puede estar publicada con otro nombre, o ser un barco peruano que transmite un código de otro país.</p>
        <Link href={rutaEn(base, "/datos/mar-permisos-de-pesca-produce")} className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
          <IconoPixel nombre="descargar" tamano={11} /> Bajar todas las resoluciones (CSV)
        </Link>
      </Caja>

      <div className="min-w-0 space-y-4">
        {topParejas.length ? (
          <Caja icono="quien" titulo="Quién se encuentra con quién" meta={`${numero(encuentros)} encuentros en altamar de los barcos con ficha: dos barcos juntos y casi quietos, lo que puede ser un trasbordo.`}>
            <ol className="space-y-2">
              {/* recorte: las cinco parejas de banderas con más encuentros. */}
              {topParejas.slice(0, 5).map((x) => (
                <li key={`${x.a}${x.b}`}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-dato font-semibold text-ink">{x.a === x.b ? `Dos barcos de ${nombreBandera(x.a)}` : `${nombreBandera(x.a)} con ${nombreBandera(x.b)}`}</span>
                    <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">
                      {numero(x.n)} veces, {numero(Math.round(x.horas))} h
                    </span>
                  </span>
                  <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full bg-granate" style={{ width: `${Math.max(1.5, (x.n / topParejas[0].n) * 100)}%` }} />
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-micro leading-relaxed text-mute">Un encuentro no prueba un trasbordo: puede ser paso de combustible, de tripulación o una ayuda. Se listan uno por uno en la tabla de encuentros.</p>
          </Caja>
        ) : null}
        <Caja icono="ave" titulo="Con qué pescan" meta="Horas de pesca por arte en el último año. Afuera casi todo es potera, que busca pota; adentro, muchos barcos no declaran su arte.">
          <Capturable nombre="mar-artes-de-pesca" titulo="Con qué se pesca dentro y junto a las 200 millas del Perú" fuente="Global Fishing Watch (CC BY-NC). Horas de pesca aparente por arte, últimos doce meses.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-micro font-semibold text-inkSoft">Dentro de las 200 millas</p>
              <Barras lista={extra.artes.dentro} tono="granate" />
            </div>
            <div>
              <p className="mb-2 text-micro font-semibold text-inkSoft">En la franja de afuera</p>
              <Barras lista={extra.artes.franja} tono="fuego" />
            </div>
          </div>
          </Capturable>
        </Caja>

        <Caja icono="satelite" titulo="Barco por barco" meta={`${numero(fichasBarcos.fichas.length)} barcos tienen página propia: dónde pescaron, sus puertos, sus encuentros y los vacíos de su señal.`}>
          <ul className="flex flex-wrap gap-1.5">
            {/* recorte: las seis banderas con más barcos con ficha. */}
            {banderas.slice(0, 6).map(([c, n]) => (
              <li key={c}>
                <Chip tono="neutro">
                  {nombreBandera(c)}: {numero(n)}
                </Chip>
              </li>
            ))}
          </ul>
          <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {/* recorte: los seis de otra bandera con más horas dentro. */}
            {masHoras.slice(0, 6).map((f) => (
              <li key={f.id}>
                <Link href={rutaEn(base, `/mar/barcos/${f.id}?desde=mar`)} className="nat-boton flex min-h-12 items-center gap-2 rounded-xl border border-line bg-paperSoft px-3 py-2 hover:border-granate/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-dato font-semibold text-ink">{f.nombre ?? "Barco sin nombre"}</span>
                    <span className="block text-micro text-inkSoft">{nombreBandera(f.bandera ?? "SIN")}</span>
                  </span>
                  <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{numero(f.horas_dentro)} h dentro</span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href={rutaEn(base, "/mar?ver=buscar")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              Verlos en el mapa <IconoPixel nombre="flecha" tamano={11} />
            </Link>
            <Link href={rutaEn(base, "/mar/flota")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              Toda la flota, en tarjetas
            </Link>
            <span className="text-micro text-inkSoft">Y el radar vio {numero(sinSenal)} veces un barco sin señal dentro de las 200 millas en el último año.</span>
          </div>
        </Caja>
      </div>
    </div>
  );
}
