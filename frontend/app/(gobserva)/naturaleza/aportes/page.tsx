import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/iconosPixel";
import { Cifra, PieProcedencia } from "@/components/naturaleza/app/Cifra";
import { CopiarTexto } from "@/components/naturaleza/app/CopiarTexto";
import { Caja, Tablero } from "@/components/naturaleza/app/ui";
import { RecordarVista } from "@/components/naturaleza/app/Volver";
import { TablaDatos } from "@/components/naturaleza/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { mineria, nombreLugar } from "@/lib/naturaleza-mineria";

export const metadata: Metadata = {
  title: "Aportes a la política de mineros en formalización",
  description: "Cuántas personas inscritas en el REINFO figuran como aportantes en lo que los partidos declararon a la ONPE, a qué organizaciones, desde qué regiones y en qué años. Sólo totales, sin nombres.",
  alternates: { canonical: urlCanonica("naturaleza", "/aportes") },
};

export const revalidate = 3600;

const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", maximumFractionDigits: 0 });
const TIPO_PROCESO: Record<string, string> = { EG: "Generales", ERM: "Regionales y municipales", ECE: "Congresales 2020", EMC: "Municipales complementarias", IFA: "Informe anual" };
const proceso = (codigo: string) => {
  const m = /^([A-Z]+)(\d{4})$/.exec(codigo);
  if (!m) return codigo;
  return m[1] === "ECE" ? TIPO_PROCESO.ECE : `${TIPO_PROCESO[m[1]] ?? m[1]} ${m[2]}`;
};

type Vista = "resumen" | "organizaciones" | "regiones" | "anios" | "leer";
const VISTAS: { clave: Vista; texto: string; icono: NombreIconoPixel }[] = [
  { clave: "resumen", texto: "Resumen", icono: "explorar" },
  { clave: "organizaciones", texto: "A quién aportaron", icono: "normas" },
  { clave: "regiones", texto: "De dónde son", icono: "lugar" },
  { clave: "anios", texto: "En qué años", icono: "alerta" },
  { clave: "leer", texto: "Cómo leerlo", icono: "fuentes" },
];

/** Una fila «nombre, detalle, barra, monto». */
function Fila({ nombre, detalle, monto, parte, suave }: { nombre: string; detalle: string; monto: number; parte: number; suave?: boolean }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-dato font-semibold text-ink [overflow-wrap:anywhere]">{nombre}</span>
        <span className="shrink-0 font-mono text-rotulo font-bold tabular-nums text-ink">{soles.format(monto)}</span>
      </div>
      <p className="text-micro text-inkSoft">{detalle}</p>
      <span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-sm bg-paperDeep">
        <span className={suave ? "block h-full bg-[rgb(var(--nat-oro)/0.5)]" : "block h-full bg-[rgb(var(--nat-oro))]"} style={{ width: `${Math.max(1.5, parte * 100)}%` }} />
      </span>
    </li>
  );
}

/**
 * Aportes políticos (v2, Fase 2): una miniapp propia, fuera del mapa de Minería (el usuario: «¿por qué está dentro del
 * mapa? que tenga una sección aparte»). A la izquierda, las cifras y las vistas; a la derecha, una vista por pantalla:
 * resumen, a quién aportaron, de dónde son, en qué años y cómo leerlo. Cruza las personas del REINFO con los aportes
 * declarados a la ONPE y muestra sólo totales: una organización, una región o un año se desglosa únicamente con el mínimo
 * de aportantes (con menos, la lista pública de la ONPE dejaría reconocer a la persona).
 */
export default function Aportes({ searchParams }: { searchParams?: { ver?: string } }) {
  const f = mineria.financia;
  if (!f) notFound();
  const base = baseProducto("naturaleza");
  const vista: Vista = VISTAS.some((v) => v.clave === searchParams?.ver) ? (searchParams!.ver as Vista) : "resumen";
  const ruta = (v: Vista) => rutaEn(base, v === "resumen" ? "/aportes" : `/aportes?ver=${v}`);
  const parte = (f.aportantes / Math.max(1, f.inscritos_personas)) * 100;
  const maxOrg = Math.max(1, ...f.organizaciones.map((o) => o.monto), f.otras.monto);
  const maxDep = Math.max(1, ...f.por_departamento.map((d) => d.aportantes));
  const anios = f.por_anio ?? [];
  const maxAnio = Math.max(1, ...anios.map((a) => a.monto));
  const mayor = f.organizaciones[0];
  const promedio = f.monto / Math.max(1, f.aportes);

  const resumen = [
    "Aportes a la política de personas inscritas en el REINFO (Gobserva Naturaleza)",
    "",
    `${numero(f.aportantes)} de ${numero(f.inscritos_personas)} personas del REINFO figuran como aportantes (${parte.toLocaleString("es-PE", { maximumFractionDigits: 2 })} %).`,
    `${numero(f.aportes)} aportes por ${soles.format(f.monto)} a ${numero(f.organizaciones_total)} organizaciones políticas.`,
    "",
    ...f.organizaciones.map((o) => `${o.organizacion}: ${o.aportantes} aportantes, ${soles.format(o.monto)}.`),
    `Otras ${f.otras.organizaciones} organizaciones (con uno o dos aportantes cada una): ${soles.format(f.otras.monto)}.`,
    "",
    "Estar en el REINFO es estar en formalización: no prueba minería ilegal. Aportar a un partido es legal. Sólo se cuenta lo declarado a la ONPE.",
    `Fuentes: ${f.fuentes.map((x) => `${x.nombre} (${x.url})`).join("; ")}. Datos al ${f.consultado}.`,
  ].join("\n");

  return (
    <Tablero
      icono="mineria"
      titulo="Aportes políticos"
      bajada="¿Los mineros en formalización financian campañas? En lo declarado, muy poco."
      cifras={[
        { valor: numero(f.aportantes), etiqueta: `de ${numero(f.inscritos_personas)} personas del REINFO aportaron`, tono: "oro" },
        { valor: soles.format(f.monto), etiqueta: `en ${numero(f.aportes)} aportes declarados` },
        { valor: numero(f.organizaciones_total), etiqueta: "organizaciones los recibieron" },
        { valor: `${parte.toLocaleString("es-PE", { maximumFractionDigits: 2 })} %`, etiqueta: "de los inscritos aportó" },
      ]}
      navTitulo="Qué ver"
      nav={VISTAS.map((v) => ({ href: ruta(v.clave), texto: v.texto, icono: v.icono, activa: v.clave === vista, cuenta: v.clave === "organizaciones" ? f.organizaciones_total : v.clave === "regiones" ? f.por_departamento.length : v.clave === "anios" ? anios.length : undefined }))}
      lateral={
        <div className="space-y-2">
          <CopiarTexto texto={resumen} etiqueta="Copiar el resumen" />
          <Link href={rutaEn(base, "/mineria-ilegal?desde=aportes")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            El mapa de la minería <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
          <Link href={rutaEn(base, "/quien-responde")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Quién responde <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
        </div>
      }
      pie={<>Estar en el REINFO es estar en formalización: no prueba minería ilegal, y aportar a un partido es legal. No mostramos nombres.</>}
    >
      <RecordarVista />
      {vista === "resumen" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Cifra base={base} procedencia="aportes" icono="quien" tono="oro" valor={numero(f.aportantes)} etiqueta="personas del REINFO figuran como aportantes" />
            <Cifra base={base} procedencia="aportes" icono="mineria" valor={soles.format(f.monto)} etiqueta="aportaron en total, según lo declarado" />
            <Cifra base={base} procedencia="aportes" icono="normas" valor={soles.format(promedio)} etiqueta="fue el aporte promedio" />
            <Cifra base={base} procedencia="reinfo" icono="lugar" valor={numero(mineria.reinfo.total)} etiqueta="inscritos en el REINFO, entre personas y empresas" />
          </div>
          <Caja icono="explorar" titulo="Lo que sale del cruce" meta="Tres cosas, cada una con su vista.">
            <ul className="grid gap-3 md:grid-cols-3">
              {[
                { v: "organizaciones" as Vista, cifra: mayor ? soles.format(mayor.monto) : "Sin dato", texto: mayor ? `recibió ${mayor.organizacion}, la organización con más aportantes del REINFO (${mayor.aportantes}).` : "", boton: "A quién aportaron" },
                { v: "regiones" as Vista, cifra: `${f.por_departamento.length} regiones`, texto: `tienen ${f.minimo} aportantes o más: ${f.por_departamento.map((d) => nombreLugar(d.nombre)).join(", ").replace(/, ([^,]*)$/, " y $1")}.`, boton: "De dónde son" },
                { v: "anios" as Vista, cifra: anios.length ? String([...anios].sort((x, y) => y.monto - x.monto)[0].anio) : "Sin dato", texto: "fue el año con más dinero aportado por personas del REINFO.", boton: "En qué años" },
              ].map((x) => (
                <li key={x.v} className="flex min-w-0 flex-col rounded-2xl border border-line bg-paperSoft p-4">
                  <p className="font-display text-bloque font-bold leading-tight tabular-nums text-ink">{x.cifra}</p>
                  <p className="mt-1 flex-1 text-meta leading-relaxed text-inkSoft">{x.texto}</p>
                  <Link href={ruta(x.v)} className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                    {x.boton} <IconoPixel nombre="flecha" tamano={10} />
                  </Link>
                </li>
              ))}
            </ul>
          </Caja>
          <p className="rounded-2xl border border-line bg-paper px-4 py-3 text-meta leading-relaxed text-inkSoft">
            <b className="font-semibold text-ink">Antes de sacar conclusiones:</b> el REINFO es el registro de quienes están formalizándose, no una lista de mineros ilegales; y aquí sólo aparece el dinero que los partidos declararon.{" "}
            <Link href={ruta("leer")} className="font-semibold text-granate underline-offset-2 hover:underline">
              Cómo leerlo
            </Link>
          </p>
        </div>
      ) : null}

      {vista === "organizaciones" ? (
        <Caja icono="normas" titulo="A quién aportaron" meta={`Las ${numero(f.organizaciones_total)} organizaciones que recibieron aportes. Sólo se nombran las que tienen ${f.minimo} aportantes o más; las demás van juntas.`}>
          <ul className="space-y-3.5">
            {f.organizaciones.map((o) => (
              <Fila key={o.organizacion} nombre={o.organizacion} detalle={`${o.aportantes} aportantes, ${o.aportes} aportes. ${o.procesos.map(proceso).join(", ")}`} monto={o.monto} parte={o.monto / maxOrg} />
            ))}
            {f.otras.organizaciones ? <Fila nombre={`Otras ${numero(f.otras.organizaciones)} organizaciones`} detalle="Con uno o dos aportantes cada una: van juntas para no señalar a nadie." monto={f.otras.monto} parte={f.otras.monto / maxOrg} suave /> : null}
          </ul>
          <TablaDatos
            titulo="Aportes de personas del REINFO, por organización política"
            columnas={["Organización", "Aportantes", "Soles"]}
            filas={[...f.organizaciones.map((o) => [o.organizacion, o.aportantes, Math.round(o.monto)]), [`Otras ${f.otras.organizaciones} organizaciones`, "1 o 2 cada una", Math.round(f.otras.monto)]]}
          />
          <PieProcedencia clave="aportes" base={base} valor={`${numero(f.aportantes)} aportantes, ${soles.format(f.monto)}`} className="mt-2" />
        </Caja>
      ) : null}

      {vista === "regiones" ? (
        <Caja icono="lugar" titulo="De dónde son" meta={`La región donde cada aportante tiene su inscripción minera. Sólo las que tienen ${f.minimo} o más; cada una abre su ficha.`}>
          <ul className="space-y-3">
            {f.por_departamento.map((d) => (
              <li key={d.nombre}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-dato font-semibold text-ink">{nombreLugar(d.nombre)}</span>
                  <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">
                    {d.aportantes} aportantes, {soles.format(d.monto)}
                  </span>
                </div>
                <span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-sm bg-paperDeep">
                  <span className="block h-full bg-[rgb(var(--nat-oro))]" style={{ width: `${(d.aportantes / maxDep) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-micro leading-relaxed text-mute">
            Las demás regiones tienen uno o dos aportantes y no se nombran. La región es la de la inscripción minera, no la del partido.
          </p>
          <TablaDatos titulo="Aportantes del REINFO por región" columnas={["Región", "Aportantes", "Soles"]} filas={f.por_departamento.map((d) => [nombreLugar(d.nombre), d.aportantes, Math.round(d.monto)])} />
          <PieProcedencia clave="aportes" base={base} className="mt-2" />
        </Caja>
      ) : null}

      {vista === "anios" ? (
        <Caja icono="alerta" titulo="En qué años" meta={`El año de cada aporte, por su fecha. Sólo los años con ${f.minimo} aportantes o más.`}>
          <div className="flex h-44 items-end gap-2" aria-hidden>
            {anios.map((a) => (
              <div key={a.anio} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                <span className="font-mono text-micro tabular-nums text-inkSoft">{soles.format(a.monto)}</span>
                <span className="block w-full rounded-t-sm bg-[rgb(var(--nat-oro))]" style={{ height: `${Math.max(3, (a.monto / maxAnio) * 78)}%` }} />
                <span className="font-mono text-rotulo font-bold tabular-nums text-ink">{a.anio}</span>
              </div>
            ))}
          </div>
          <ul className="mt-3 space-y-1 text-meta text-inkSoft">
            {anios.map((a) => (
              <li key={a.anio}>
                <b className="font-semibold text-ink">{a.anio}:</b> {a.aportantes} aportantes, {a.aportes} aportes, {soles.format(a.monto)}.
              </li>
            ))}
            {f.otros_anios?.aportes ? (
              <li>
                <b className="font-semibold text-ink">Otros años:</b> {f.otros_anios.aportes} aportes, {soles.format(f.otros_anios.monto)} (con uno o dos aportantes por año, van juntos).
              </li>
            ) : null}
          </ul>
          <p className="mt-3 text-micro leading-relaxed text-mute">2018 y 2022 fueron años de elecciones regionales y municipales. Una persona que aportó en dos años cuenta en los dos.</p>
          <TablaDatos titulo="Aportes de personas del REINFO por año" columnas={["Año", "Aportantes", "Aportes", "Soles"]} filas={anios.map((a) => [a.anio, a.aportantes, a.aportes, Math.round(a.monto)])} />
          <PieProcedencia clave="aportes" base={base} className="mt-2" />
        </Caja>
      ) : null}

      {vista === "leer" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Caja icono="fuentes" titulo="Qué dice y qué no">
            <ul className="space-y-2.5 text-meta leading-relaxed text-inkSoft">
              <li>
                <b className="font-semibold text-ink">El REINFO</b> es el registro de quienes están en proceso de formalizarse. Estar ahí no prueba minería ilegal.
              </li>
              <li>
                <b className="font-semibold text-ink">Aportar a un partido es legal.</b> Aquí sólo se cuenta cuántos lo hicieron y cuánto.
              </li>
              <li>
                <b className="font-semibold text-ink">Sólo lo declarado.</b> El cruce ve lo que los partidos informaron a la ONPE. El dinero que no se declara no aparece, ni los aportes de empresas.
              </li>
              <li>
                <b className="font-semibold text-ink">Sin nombres.</b> Una organización, una región o un año se desglosa sólo con {f.minimo} aportantes o más: con menos, la lista pública de la ONPE dejaría reconocer a la persona.
              </li>
            </ul>
          </Caja>
          <Caja icono="normas" titulo="Cómo se hizo">
            <ol className="list-decimal space-y-2 pl-5 text-meta leading-relaxed text-inkSoft">
              <li>Se tomaron las personas naturales inscritas en el REINFO: {numero(f.inscritos_personas)}.</li>
              <li>Se cruzaron con los aportantes que las organizaciones políticas declararon a la ONPE en: {f.procesos.map(proceso).join(", ")}.</li>
              <li>Un mismo aporte declarado en la campaña y en el informe anual se contó una vez.</li>
              <li>Se publican sólo los totales. Los datos son del {f.consultado}.</li>
            </ol>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
              {f.fuentes.map((x) => (
                <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                  {x.nombre} <IconoPixel nombre="flecha" tamano={10} />
                </a>
              ))}
            </p>
            <Link href={rutaEn(base, "/datos")} className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-ink hover:underline">
              Descargar la tabla <IconoPixel nombre="flecha" tamano={10} className="text-granate" />
            </Link>
          </Caja>
        </div>
      ) : null}
    </Tablero>
  );
}
