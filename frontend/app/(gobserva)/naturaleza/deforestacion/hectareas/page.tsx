import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { CopiarTexto } from "@/components/naturaleza/piezas/CopiarTexto";
import { Capturable } from "@/components/naturaleza/piezas/Capturable";
import { PerdidaAnual } from "@/components/naturaleza/apps/PerdidaAnual";
import { Caja, Chip, Tablero, Puntos } from "@/components/naturaleza/piezas/ui";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { PieProcedencia } from "@/components/naturaleza/piezas/Cifra";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { CANCHA_HA, perdidaHa, resumenPerdida } from "@/lib/naturaleza/bosque";

export const metadata: Metadata = {
  title: "El bosque perdido en hectáreas, 2001–2024",
  description: "Cuántas hectáreas de bosque amazónico perdió el Perú cada año de 2001 a 2024, por departamento, según Geobosques: el año más alto, cuánto queda en pie y qué regiones pierden más.",
  alternates: { canonical: urlCanonica("naturaleza", "/deforestacion/hectareas") },
};

export const revalidate = 3600;

type Orden = "total" | "ultimo" | "parte";

/**
 * El bosque perdido en hectáreas (Gobserva Naturaleza, 2026-11-28): la tabla oficial de Geobosques, 2001–2024, para tocar.
 * Arriba, el gráfico del país o de un departamento (cada año o acumulado); abajo, los 15 departamentos con bosque
 * amazónico, ordenables por lo perdido en total, en el último año o como parte de su bosque.
 */
export default async function Hectareas(
  props: { searchParams?: Promise<{ orden?: string; departamento?: string }> }
) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const p = perdidaHa;
  const ultimo = p.anios[p.anios.length - 1];
  const pais = resumenPerdida(p.pais.ha);
  const orden: Orden = searchParams?.orden === "ultimo" || searchParams?.orden === "parte" ? searchParams.orden : "total";
  const parte = (d: (typeof p.departamentos)[number]) => (d.total / (d.bosque_2024 + d.total)) * 100;
  const valor = (d: (typeof p.departamentos)[number]) => (orden === "total" ? d.total : orden === "ultimo" ? d.ha[d.ha.length - 1] : parte(d));
  const lista = [...p.departamentos].sort((a, b) => valor(b) - valor(a));
  const max = Math.max(1, ...lista.map(valor));
  const inicial = p.departamentos.some((d) => d.ubigeo === searchParams?.departamento) ? searchParams!.departamento! : "pais";
  const porDia = Math.round(pais.ultimo.ha / CANCHA_HA / 366);
  const tres = p.departamentos.slice(0, 3);
  // Dónde baja y dónde sube: el promedio de los tres últimos años frente al de los tres anteriores, de la misma tabla.
  const prom = (ha: number[], desde: number) => ha.slice(desde, desde + 3).reduce((s, v) => s + v, 0) / 3;
  const k = p.anios.length;
  const tendencias = p.departamentos
    .map((d) => ({ d, antes: prom(d.ha, k - 6), ahora: prom(d.ha, k - 3) }))
    .filter((x) => x.antes >= 500)
    .map((x) => ({ ...x, cambio: Math.round(((x.ahora - x.antes) / x.antes) * 100) }))
    .sort((a, b) => a.cambio - b.cambio);
  const bajan = tendencias.filter((x) => x.cambio < 0).slice(0, 3);
  const suben = tendencias.filter((x) => x.cambio > 0).slice(-3).reverse();
  const tramo = (i: number) => `${p.anios[i]} a ${p.anios[i + 2]}`;
  const parteTres = Math.round((tres.reduce((s, d) => s + d.total, 0) / p.pais.total) * 100);

  const resumen = [
    `Bosque húmedo amazónico perdido en el Perú, ${p.anios[0]}–${ultimo} (Geobosques, MINAM)`,
    "",
    `Total: ${numero(p.pais.total)} hectáreas. En ${ultimo}: ${numero(pais.ultimo.ha)} ha. Año más alto: ${pais.pico.anio}, con ${numero(pais.pico.ha)} ha.`,
    `Bosque en pie en ${ultimo}: ${numero(p.pais.bosque_2024)} ha.`,
    "",
    ...p.departamentos.map((d, i) => `${i + 1}. ${d.nombre}: ${numero(d.total)} ha de ${p.anios[0]} a ${ultimo}; ${numero(d.ha[d.ha.length - 1])} ha en ${ultimo}.`),
    "",
    `Fuente: ${p.fuente.url} (consultado el ${p.consultado}).`,
  ].join("\n");

  const ordenes: { clave: Orden; texto: string }[] = [
    { clave: "total", texto: `Por lo perdido desde ${p.anios[0]}` },
    { clave: "ultimo", texto: `Por lo perdido en ${ultimo}` },
    { clave: "parte", texto: "Por la parte de su bosque" },
  ];

  return (
    <Tablero
      icono="deforestacion"
      titulo="Bosque perdido"
      bajada={`En hectáreas, año por año, de ${p.anios[0]} a ${ultimo}.`}
      cifras={[
        { valor: `${(p.pais.total / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} M ha`, etiqueta: `perdidas de ${p.anios[0]} a ${ultimo}`, tono: "perdida" },
        { valor: hectareas(pais.ultimo.ha), etiqueta: `perdidas en ${ultimo}` },
        { valor: pais.pico.anio, etiqueta: `el año más alto: ${hectareas(pais.pico.ha)}` },
        { valor: `${(p.pais.bosque_2024 / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} M ha`, etiqueta: `de bosque en pie en ${ultimo}`, tono: "acento" },
      ]}
      navTitulo="Ordenar los departamentos"
      nav={ordenes.map((o) => ({ href: rutaEn(base, o.clave === "total" ? "/deforestacion/hectareas" : `/deforestacion/hectareas?orden=${o.clave}`), texto: o.texto, icono: "deforestacion" as const, activa: o.clave === orden }))}
      lateral={
        <div className="space-y-2">
          <Link href={rutaEn(base, "/deforestacion?ver=historia")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Verlo en el mapa, año por año <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
          <Link href={rutaEn(base, "/regiones/comparar")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Comparar dos regiones <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
          <CopiarTexto texto={resumen} etiqueta="Copiar la tabla en texto" />
        </div>
      }
      pie={<>{p.nota}</>}
    >
      <div className="space-y-4">
        <Caja icono="deforestacion" tono="perdida" titulo="Año por año" meta="Elige el país o un departamento y toca un año. «Acumulado» suma lo perdido hasta ese año.">
          <Capturable nombre="bosque-perdido-por-anio" titulo="Bosque húmedo amazónico perdido cada año" fuente={`Fuente: Geobosques, Ministerio del Ambiente. Hectáreas de ${p.anios[0]} a ${ultimo}.`}>
          <PerdidaAnual
            anios={p.anios}
            elegir
            inicial={inicial}
            series={[{ clave: "pais", nombre: "Todo el Perú", lugar: "el Perú", ha: p.pais.ha, bosque: p.pais.bosque_2024 }, ...p.departamentos.map((d) => ({ clave: d.ubigeo, nombre: d.nombre, ha: d.ha, bosque: d.bosque_2024 }))]}
          />
          </Capturable>
          <PieProcedencia clave="bosque-ha" base={base} valor={`${numero(p.pais.total)} hectáreas de ${p.anios[0]} a ${ultimo}`} className="mt-3" />
        </Caja>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            [`${numero(porDia)} canchas de fútbol`, `se perdieron cada día de ${ultimo}, en promedio.`],
            [`${parteTres} %`, `de todo lo perdido está en ${tres.map((d) => d.nombre).join(", ").replace(/, ([^,]*)$/, " y $1")}.`],
            [pais.cambio == null ? "Sin dato" : `${pais.cambio > 0 ? "+" : ""}${pais.cambio} %`, `cambió ${ultimo} frente al promedio de los cinco años anteriores.`],
          ].map(([cifra, texto]) => (
            <div key={texto} className="rounded-2xl border border-line bg-paper p-4">
              <p className="font-display text-bloque font-bold leading-tight tabular-nums text-ink">{cifra}</p>
              <p className="mt-1 text-meta leading-relaxed text-inkSoft">{texto}</p>
            </div>
          ))}
        </div>

        <Caja icono="deforestacion" titulo="Dónde baja y dónde sube" meta={`El promedio anual de ${tramo(k - 3)} frente al de ${tramo(k - 6)}, por departamento. Cada tarjeta abre su año por año.`}>
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              { titulo: "Donde se pierde menos que antes", lista: bajan, tono: "acento" as const, vacio: "Ningún departamento perdió menos bosque que en el trienio anterior." },
              { titulo: "Donde se pierde más que antes", lista: suben, tono: "fuego" as const, vacio: "Ningún departamento perdió más bosque que en el trienio anterior." },
            ].map((g) => (
              <section key={g.titulo} className="min-w-0">
                <h3 className="font-display text-cuerpo font-bold text-ink">{g.titulo}</h3>
                {g.lista.length ? (
                  <ul className="mt-2 grid gap-2">
                    {g.lista.map((x) => (
                      <li key={x.d.ubigeo}>
                        <Link href={rutaEn(base, `/deforestacion/hectareas?departamento=${x.d.ubigeo}`)} className="nat-boton flex items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-3 hover:border-granate/50">
                          <span className="min-w-0 flex-1">
                            <span className="block text-dato font-semibold text-ink">{x.d.nombre}</span>
                            <span className="block text-micro leading-relaxed text-inkSoft">
                              De {hectareas(Math.round(x.antes))} a {hectareas(Math.round(x.ahora))} al año
                            </span>
                          </span>
                          <Chip tono={g.tono}>
                            {x.cambio > 0 ? "+" : ""}
                            {x.cambio} %
                          </Chip>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">{g.vacio}</p>
                )}
              </section>
            ))}
          </div>
          <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">Sólo entran los departamentos que perdían al menos 500 hectáreas al año. Perder menos que antes no es recuperar bosque: lo perdido sigue perdido, y un año seco o lluvioso también mueve la cifra.</p>
        </Caja>

        <Caja icono="lugar" titulo="Los 15 departamentos con bosque amazónico" meta={`${ordenes.find((o) => o.clave === orden)!.texto}. Cada fila abre la ficha de la región.`} cuerpo="p-2">
          <ol>
            {lista.map((d, i) => {
              const r = resumenPerdida(d.ha);
              return (
                <li key={d.ubigeo}>
                  <Link href={rutaEn(base, `/regiones/${d.ubigeo}?desde=hectareas`)} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 hover:bg-paperSoft">
                    <span className="w-6 shrink-0 text-right font-mono text-micro text-mute">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-dato font-semibold text-ink group-hover:text-granate">{d.nombre}</span>
                        <Chip tono="neutro">más alto en {r.pico.anio}</Chip>
                        {r.cambio != null && Math.abs(r.cambio) >= 10 ? <Chip tono={r.cambio > 0 ? "perdida" : "acento"}>{`${r.cambio > 0 ? "+" : ""}${r.cambio} % en ${ultimo}`}</Chip> : null}
                      </span>
                      <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                        <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${Math.max(1.5, (valor(d) / max) * 100)}%` }} />
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-mono text-rotulo font-bold tabular-nums text-ink">{orden === "parte" ? `${parte(d).toLocaleString("es-PE", { maximumFractionDigits: 1 })} %` : hectareas(valor(d))}</span>
                      <span className="block font-mono text-micro tabular-nums text-inkSoft">{orden === "total" ? `${hectareas(d.ha[d.ha.length - 1])} en ${ultimo}` : `${hectareas(d.total)} en total`}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </Caja>

        <Caja icono="fuentes" titulo="Cómo leer estas cifras">
          <Puntos>
            <li><b>Qué es una hectárea</b> Un cuadrado de 100 metros de lado. Una cancha de fútbol reglamentaria mide 0,714 hectáreas.</li>
            <li><b>Sólo bosque amazónico</b> No incluye el bosque seco de la costa norte ni los bosques andinos.</li>
            <li><b>Con qué detalle</b> Se mide con imágenes Landsat de 30 metros: un claro más chico que un píxel puede no contarse.</li>
            <li><b>No son las alertas</b> Las alertas del año en curso avisan pronto, pero no son la cifra anual definitiva.</li>
          </Puntos>
        </Caja>
      </div>
    </Tablero>
  );
}
