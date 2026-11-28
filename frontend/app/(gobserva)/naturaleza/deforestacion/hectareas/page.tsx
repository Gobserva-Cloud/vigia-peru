import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import { CopiarTexto } from "@/components/naturaleza/app/CopiarTexto";
import { PerdidaAnual } from "@/components/naturaleza/app/PerdidaAnual";
import { Caja, Chip, Tablero } from "@/components/naturaleza/app/ui";
import { hectareas } from "@/components/naturaleza/comun";
import { PieProcedencia } from "@/components/naturaleza/app/Cifra";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { CANCHA_HA, perdidaHa, resumenPerdida } from "@/lib/naturaleza-bosque";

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
export default function Hectareas({ searchParams }: { searchParams?: { orden?: string; departamento?: string } }) {
  const base = baseProducto("naturaleza");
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
          <PerdidaAnual
            anios={p.anios}
            elegir
            inicial={inicial}
            series={[{ clave: "pais", nombre: "Todo el Perú", lugar: "el Perú", ha: p.pais.ha, bosque: p.pais.bosque_2024 }, ...p.departamentos.map((d) => ({ clave: d.ubigeo, nombre: d.nombre, ha: d.ha, bosque: d.bosque_2024 }))]}
          />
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
          <ul className="space-y-2 text-meta leading-relaxed text-inkSoft">
            <li>Una hectárea es un cuadrado de 100 metros de lado; una cancha de fútbol reglamentaria mide 0,714 hectáreas.</li>
            <li>La tabla cuenta sólo bosque húmedo amazónico. No incluye el bosque seco de la costa norte ni los bosques andinos.</li>
            <li>La pérdida se mide con imágenes Landsat de 30 metros: un claro más chico que un píxel puede no contarse.</li>
            <li>Las alertas del año en curso son otra medida: avisan pronto, pero no son la cifra anual definitiva.</li>
          </ul>
        </Caja>
      </div>
    </Tablero>
  );
}
