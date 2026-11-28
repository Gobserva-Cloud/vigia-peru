import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import { Cifra, PieProcedencia } from "@/components/naturaleza/app/Cifra";
import { Caja, Tablero } from "@/components/naturaleza/app/ui";
import { TablaDatos } from "@/components/naturaleza/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { mineria, nombreLugar } from "@/lib/naturaleza-mineria";

export const metadata: Metadata = {
  title: "Aportes a la política de mineros en formalización",
  description: "Cuántas personas inscritas en el REINFO figuran como aportantes en lo que los partidos declararon a la ONPE, a qué organizaciones y desde qué regiones. Sólo totales, sin nombres.",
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

/**
 * Aportes políticos (v2, Fase 2): la página completa de lo que en Minería es una pestaña. Cruza las personas del REINFO con
 * los aportes declarados a la ONPE y muestra sólo totales; una organización o una región se nombra únicamente si tiene el
 * mínimo de aportantes (con menos, la lista pública de la ONPE dejaría reconocer a la persona).
 */
export default function Aportes() {
  const f = mineria.financia;
  if (!f) notFound();
  const base = baseProducto("naturaleza");
  const parte = (f.aportantes / Math.max(1, f.inscritos_personas)) * 100;
  const maxOrg = Math.max(1, ...f.organizaciones.map((o) => o.monto), f.otras.monto);
  const maxDep = Math.max(1, ...f.por_departamento.map((d) => d.aportantes));

  return (
    <Tablero
      icono="mineria"
      titulo="Aportes políticos"
      bajada="¿Los mineros en formalización financian campañas? En lo declarado, muy poco."
      cifras={[
        { valor: numero(f.aportantes), etiqueta: `de ${numero(f.inscritos_personas)} personas del REINFO aportaron`, tono: "oro" },
        { valor: soles.format(f.monto), etiqueta: `en ${numero(f.aportes)} aportes declarados` },
      ]}
      navTitulo="Sigue por aquí"
      nav={[
        { href: rutaEn(base, "/quien-responde"), texto: "Quién responde", icono: "quien" },
        { href: rutaEn(base, "/mineria-ilegal"), texto: "El mapa de la minería", icono: "mineria" },
        { href: rutaEn(base, "/normas?ver=votos"), texto: "Cómo votó el Congreso", icono: "normas" },
      ]}
      pie={<>Estar en el REINFO es estar en formalización: no prueba minería ilegal, y aportar a un partido es legal.</>}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Cifra base={base} procedencia="aportes" icono="quien" tono="oro" valor={numero(f.aportantes)} etiqueta="personas del REINFO figuran como aportantes" />
          <Cifra base={base} procedencia="aportes" icono="mineria" valor={soles.format(f.monto)} etiqueta="aportaron en total, según lo declarado" />
          <Cifra base={base} procedencia="aportes" icono="normas" valor={numero(f.organizaciones_total)} etiqueta="organizaciones políticas recibieron esos aportes" />
          <Cifra base={base} procedencia="aportes" icono="alerta" valor={`${parte.toLocaleString("es-PE", { maximumFractionDigits: 2 })} %`} etiqueta="de los inscritos del REINFO figura como aportante" />
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Caja icono="normas" titulo="A quién aportaron" meta={`Sólo se nombran las organizaciones con ${f.minimo} aportantes o más; las demás van juntas.`}>
            <ul className="space-y-3">
              {f.organizaciones.map((o) => (
                <li key={o.organizacion}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 text-dato font-semibold text-ink [overflow-wrap:anywhere]">{o.organizacion}</span>
                    <span className="shrink-0 font-mono text-rotulo font-bold tabular-nums text-ink">{soles.format(o.monto)}</span>
                  </div>
                  <p className="text-micro text-inkSoft">
                    {o.aportantes} aportantes. {o.procesos.map(proceso).join(", ")}
                  </p>
                  <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full bg-[rgb(var(--nat-oro))]" style={{ width: `${Math.max(1.5, (o.monto / maxOrg) * 100)}%` }} />
                  </span>
                </li>
              ))}
              {f.otras.organizaciones ? (
                <li>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-dato font-semibold text-ink">Otras {numero(f.otras.organizaciones)} organizaciones</span>
                    <span className="shrink-0 font-mono text-rotulo font-bold tabular-nums text-ink">{soles.format(f.otras.monto)}</span>
                  </div>
                  <p className="text-micro text-inkSoft">Con uno o dos aportantes cada una: van juntas para no señalar a nadie.</p>
                  <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full bg-[rgb(var(--nat-oro)/0.55)]" style={{ width: `${Math.max(1.5, (f.otras.monto / maxOrg) * 100)}%` }} />
                  </span>
                </li>
              ) : null}
            </ul>
            <TablaDatos
              titulo="Aportes de personas del REINFO, por organización política"
              columnas={["Organización", "Aportantes", "Soles"]}
              filas={[...f.organizaciones.map((o) => [o.organizacion, o.aportantes, Math.round(o.monto)]), [`Otras ${f.otras.organizaciones} organizaciones`, "1 o 2 cada una", Math.round(f.otras.monto)]]}
            />
            <PieProcedencia clave="aportes" base={base} valor={`${numero(f.aportantes)} aportantes, ${soles.format(f.monto)}`} className="mt-2" />
          </Caja>

          <div className="min-w-0 space-y-4">
            {f.por_departamento.length ? (
              <Caja icono="lugar" titulo="De dónde son" meta="La región donde cada uno tiene su inscripción minera.">
                <ul className="space-y-2.5">
                  {f.por_departamento.map((d) => (
                    <li key={d.nombre}>
                      <div className="flex items-baseline justify-between gap-3 text-meta">
                        <span className="font-semibold text-ink">{nombreLugar(d.nombre)}</span>
                        <span className="shrink-0 tabular-nums text-inkSoft">
                          {d.aportantes} aportantes, {soles.format(d.monto)}
                        </span>
                      </div>
                      <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                        <span className="block h-full bg-[rgb(var(--nat-oro))]" style={{ width: `${(d.aportantes / maxDep) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </Caja>
            ) : null}

            <Caja icono="fuentes" titulo="Cómo leerlo">
              <ul className="space-y-2 text-meta leading-relaxed text-inkSoft">
                <li>El REINFO es el registro de quienes están en proceso de formalizarse. Estar ahí no prueba minería ilegal.</li>
                <li>Aportar a un partido es legal. Aquí sólo se cuenta cuántos lo hicieron y cuánto.</li>
                <li>El cruce sólo ve lo que los partidos declararon a la ONPE ({f.procesos.map(proceso).join(", ")}). El dinero que no se declara no aparece, ni los aportes de empresas.</li>
                <li>No mostramos nombres. Un mismo aporte declarado en la campaña y en el informe anual se cuenta una vez.</li>
              </ul>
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
        </div>
      </div>
    </Tablero>
  );
}
