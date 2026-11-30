import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { Cifra, PieProcedencia } from "@/components/naturaleza/piezas/Cifra";
import { CopiarTexto } from "@/components/naturaleza/piezas/CopiarTexto";
import { Caja, Tablero, Puntos } from "@/components/naturaleza/piezas/ui";
import { RecordarVista } from "@/components/naturaleza/piezas/Volver";
import { TablaDatos } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { mineria, nombreLugar } from "@/lib/naturaleza/mineria";

export const metadata: Metadata = {
  title: "Minería y política: aportes y candidaturas de inscritos en el REINFO",
  description: "Cuántos mineros en formalización aportaron a partidos o fueron candidatos, a qué organizaciones, desde qué regiones, en qué elecciones y con cuánto dinero, según lo declarado a la ONPE. Sólo totales, sin nombres.",
  alternates: { canonical: urlCanonica("naturaleza", "/aportes") },
};

export const revalidate = 3600;

const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", maximumFractionDigits: 0 });
const pct = (a: number, b: number, d = 2) => `${((a / Math.max(1, b)) * 100).toLocaleString("es-PE", { maximumFractionDigits: d })} %`;
const TIPO_PROCESO: Record<string, string> = { EG: "Generales", ERM: "Regionales y municipales", ECE: "Congresales", EMC: "Municipales complementarias", IFA: "Informe anual" };
const proceso = (codigo: string) => {
  const m = /^([A-Z]+)(\d{4})$/.exec(codigo);
  return m ? `${TIPO_PROCESO[m[1]] ?? m[1]} ${m[2]}` : codigo;
};

type Vista = "resumen" | "aportes" | "organizaciones" | "regiones" | "cuando" | "cuanto" | "candidatos" | "lista" | "empresas" | "leer";
const VISTAS: { clave: Vista; texto: string; icono: NombreIconoPixel }[] = [
  { clave: "resumen", texto: "Resumen", icono: "explorar" },
  { clave: "aportes", texto: "Cada aporte", icono: "mineria" },
  { clave: "organizaciones", texto: "A quién aportaron", icono: "normas" },
  { clave: "regiones", texto: "De dónde son", icono: "lugar" },
  { clave: "cuando", texto: "En qué años y elecciones", icono: "alerta" },
  { clave: "cuanto", texto: "Cuánto y cómo aportan", icono: "mineria" },
  { clave: "candidatos", texto: "Candidatos, en cifras", icono: "quien" },
  { clave: "lista", texto: "Cada candidato", icono: "quien" },
  { clave: "empresas", texto: "Empresas mineras", icono: "areas" },
  { clave: "leer", texto: "Cómo leerlo", icono: "fuentes" },
];

/** Una fila «nombre, detalle, barra, valor». */
function Fila({ nombre, detalle, valor, parte, suave, tono = "oro" }: { nombre: string; detalle?: string; valor: string; parte: number; suave?: boolean; tono?: "oro" | "acento" }) {
  const color = tono === "oro" ? (suave ? "bg-[rgb(var(--nat-oro)/0.5)]" : "bg-[rgb(var(--nat-oro))]") : suave ? "bg-granate/45" : "bg-granate";
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-dato font-semibold text-ink [overflow-wrap:anywhere]">{nombre}</span>
        <span className="shrink-0 font-mono text-rotulo font-bold tabular-nums text-ink">{valor}</span>
      </div>
      {detalle ? <p className="text-micro text-inkSoft">{detalle}</p> : null}
      <span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-sm bg-paperDeep">
        <span className={`block h-full ${color}`} style={{ width: `${Math.max(1.5, parte * 100)}%` }} />
      </span>
    </li>
  );
}

/**
 * Minería y política (v2): una miniapp propia, fuera del mapa de Minería. A la izquierda, las cifras y ocho vistas; a la
 * derecha, una vista por pantalla. Cruza a los inscritos del REINFO con los aportes y las candidaturas declarados a la
 * ONPE. De las personas sólo hay totales, y un grupo se desglosa únicamente con el mínimo de personas (con menos, las
 * listas públicas de la ONPE dejarían reconocerlas). Las empresas, que son personas jurídicas, sí se nombrarían.
 */
export default async function Aportes(
  props: { searchParams?: Promise<{ ver?: string; pagina?: string; org?: string }> }
) {
  const searchParams = await props.searchParams;
  const f = mineria.financia;
  if (!f) notFound();
  const base = await baseProducto("naturaleza");
  const vista: Vista = VISTAS.some((v) => v.clave === searchParams?.ver) ? (searchParams!.ver as Vista) : "resumen";
  const ruta = (v: Vista) => rutaEn(base, v === "resumen" ? "/aportes" : `/aportes?ver=${v}`);
  const c = f.candidatos;
  const ctx = f.contexto;
  const maxOrg = Math.max(1, ...f.organizaciones.map((o) => o.monto), f.otras.monto);
  const maxDep = Math.max(1, ...f.por_departamento.map((d) => d.aportantes));
  const anios = f.por_anio;
  const maxAnio = Math.max(1, ...anios.map((a) => a.monto));
  const maxProc = Math.max(1, ...f.por_proceso.map((p) => p.monto));
  const maxRango = Math.max(1, ...f.por_rango.map((r) => r.aportes));
  const maxTipo = Math.max(1, ...f.por_tipo.map((t) => t.monto));
  const promedio = f.monto / Math.max(1, f.aportes);
  const promedioTodos = ctx.monto / Math.max(1, ctx.aportes);
  const maxCandOrg = Math.max(1, ...c.organizaciones.map((o) => o.candidatos));
  const maxCandDep = Math.max(1, ...c.por_departamento.map((d) => d.candidatos));
  const maxCandProc = Math.max(1, ...c.por_proceso.map((p) => p.candidatos));
  // Las dos listas, de diez en diez; se pueden filtrar por organización.
  const POR_PAGINA = 10;
  const org = searchParams?.org ?? "";
  const listaAportes = org ? f.lista_aportes.filter((x) => x.organizacion === org) : f.lista_aportes;
  const listaCandidatos = org ? f.lista_candidatos.filter((x) => x.organizacion === org) : f.lista_candidatos;
  const enVista = vista === "lista" ? listaCandidatos.length : listaAportes.length;
  const paginas = Math.max(1, Math.ceil(enVista / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number.parseInt(searchParams?.pagina ?? "1", 10) || 1));
  const tramo = <T,>(l: T[]) => l.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const enlace = (v: Vista, pag: number, o = org) => {
    const q = new URLSearchParams({ ver: v });
    if (o) q.set("org", o);
    if (pag > 1) q.set("pagina", String(pag));
    return rutaEn(base, `/aportes?${q.toString()}`);
  };
  const orgsAportes = [...new Set(f.lista_aportes.map((x) => x.organizacion))].sort();
  const orgsCandidatos = [...new Set(f.lista_candidatos.map((x) => x.organizacion))].sort();
  const paginador = (v: Vista) =>
    paginas > 1 ? (
      <nav aria-label="Páginas" className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2.5">
        {pagina > 1 ? (
          <Link href={enlace(v, pagina - 1)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            <IconoPixel nombre="flecha" tamano={11} className="rotate-180 text-granate" /> Anteriores
          </Link>
        ) : (
          <span />
        )}
        <span className="font-mono text-micro text-inkSoft">
          {pagina} de {paginas}
        </span>
        {pagina < paginas ? (
          <Link href={enlace(v, pagina + 1)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Siguientes <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    ) : null;
  const filtro = (v: Vista, lista: string[]) => (
    <form method="get" action={rutaEn(base, "/aportes")} className="mb-3 flex flex-wrap items-end gap-2">
      <input type="hidden" name="ver" value={v} />
      <label className="min-w-0 flex-1">
        <span className="mb-1 block text-micro font-semibold text-inkSoft">Organización política</span>
        <select name="org" defaultValue={org} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 text-dato text-ink">
          <option value="">Todas ({lista.length})</option>
          {lista.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="nat-boton inline-flex min-h-11 items-center rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
        Filtrar
      </button>
    </form>
  );

  const resumen = [
    "Minería y política: inscritos en el REINFO en lo declarado a la ONPE (Gobserva Naturaleza)",
    "",
    `Aportes: ${numero(f.aportantes)} de ${numero(f.inscritos_personas)} personas del REINFO figuran como aportantes (${pct(f.aportantes, f.inscritos_personas)}). Son ${numero(f.aportes)} aportes por ${soles.format(f.monto)} a ${numero(f.organizaciones_total)} organizaciones.`,
    `Contexto: en esos procesos se declararon ${numero(ctx.aportes)} aportes por ${soles.format(ctx.monto)}. Los del REINFO son el ${pct(f.monto, ctx.monto)} del dinero.`,
    `Candidaturas: ${numero(c.total)} personas del REINFO fueron candidatas (${numero(c.candidaturas)} candidaturas en ${numero(c.organizaciones_total)} organizaciones). ${numero(c.tambien_aportaron)} de ellas también aportaron.`,
    `Empresas: ${f.empresas.length ? `${numero(f.empresas.length)} aportes de empresas inscritas en el REINFO.` : `ninguna de las ${numero(f.inscritos_empresas)} empresas inscritas en el REINFO figura como aportante.`}`,
    "",
    ...f.organizaciones.map((o) => `Aportes a ${o.organizacion}: ${o.aportantes} aportantes, ${soles.format(o.monto)}.`),
    ...c.organizaciones.map((o) => `Candidatos por ${o.organizacion}: ${o.candidatos}.`),
    "",
    "Estar en el REINFO es estar en formalización: no prueba minería ilegal. Aportar y postular son legales. Sólo se cuenta lo declarado a la ONPE.",
    `Fuentes: ${f.fuentes.map((x) => `${x.nombre} (${x.url})`).join("; ")}. Datos al ${f.consultado}.`,
  ].join("\n");

  return (
    <Tablero
      ruta="/aportes"
      base={base}
      icono="mineria"
      titulo="Minería y política"
      bajada="Los mineros en formalización, en el dinero y las candidaturas de la política."
      cifras={[
        { valor: numero(f.aportantes), etiqueta: "personas del REINFO aportaron a partidos", tono: "oro" },
        { valor: numero(c.total), etiqueta: "fueron candidatas", tono: "acento" },
        { valor: soles.format(f.monto), etiqueta: `en ${numero(f.aportes)} aportes declarados` },
        { valor: pct(f.monto, ctx.monto), etiqueta: "de todo el dinero declarado a la ONPE" },
      ]}
      navTitulo="Qué ver"
      nav={VISTAS.map((v) => ({
        href: ruta(v.clave),
        texto: v.texto,
        icono: v.icono,
        activa: v.clave === vista,
        cuenta: v.clave === "aportes" ? f.aportes : v.clave === "lista" ? c.candidaturas : v.clave === "organizaciones" ? f.organizaciones_total : v.clave === "regiones" ? f.por_departamento.length : v.clave === "cuando" ? f.por_proceso.length : v.clave === "candidatos" ? c.total : v.clave === "empresas" ? f.empresas.length : undefined,
      }))}
      lateral={
        <div className="space-y-2">
          <CopiarTexto texto={resumen} etiqueta="Copiar el resumen" />
          <Link href={rutaEn(base, "/datos?tema=mineria")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Descargar las tablas <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
          <Link href={rutaEn(base, "/mineria-ilegal?desde=aportes")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            El mapa de la minería <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
        </div>
      }
      pie={<>Estar en el REINFO es estar en formalización: no prueba minería ilegal. Aportar a un partido y postular son legales. Las personas salen con un apellido tapado y sin documento.</>}
    >
      <RecordarVista />

      {vista === "resumen" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Cifra base={base} procedencia="aportes" icono="quien" tono="oro" valor={numero(f.aportantes)} etiqueta={`de ${numero(f.inscritos_personas)} personas del REINFO figuran como aportantes: ${pct(f.aportantes, f.inscritos_personas)}`} />
            <Cifra base={base} procedencia="aportes" icono="normas" tono="acento" valor={numero(c.total)} etiqueta={`fueron candidatas, de ${numero(c.de)} candidatos en total: ${pct(c.total, c.de)}`} />
            <Cifra base={base} procedencia="aportes" icono="mineria" valor={soles.format(f.monto)} etiqueta={`de ${soles.format(ctx.monto)} declarados a la ONPE: ${pct(f.monto, ctx.monto)}`} />
            <Cifra base={base} procedencia="aportes" icono="areas" valor={numero(f.empresas.length)} etiqueta={`de ${numero(f.inscritos_empresas)} empresas inscritas en el REINFO figuran como aportantes`} />
          </div>
          <Caja icono="explorar" titulo="Lo que sale del cruce" meta="Seis hallazgos, cada uno con su vista.">
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {(
                [
                  { v: "organizaciones", cifra: `${numero(f.organizaciones_total)} organizaciones`, texto: `recibieron aportes de personas del REINFO. La que más: ${f.organizaciones[0]?.organizacion ?? ""}, con ${f.organizaciones[0]?.aportantes ?? 0} aportantes.`, boton: "A quién aportaron" },
                  { v: "regiones", cifra: f.por_departamento.map((d) => nombreLugar(d.nombre)).slice(0, 2).join(" y "), texto: `están entre las regiones con más aportantes: ${f.por_departamento[0]?.aportantes ?? 0} cada una.`, boton: "De dónde son" },
                  { v: "cuando", cifra: anios.length ? String([...anios].sort((x, y) => y.monto - x.monto)[0].anio) : "Sin dato", texto: "fue el año con más dinero aportado. 2018 y 2022 fueron años de elecciones regionales y municipales.", boton: "En qué años y elecciones" },
                  { v: "cuanto", cifra: soles.format(promedio), texto: `es el aporte promedio de una persona del REINFO. El promedio de todos los aportantes es ${soles.format(promedioTodos)}.`, boton: "Cuánto y cómo aportan" },
                  { v: "candidatos", cifra: `${numero(c.total)} candidatos`, texto: `inscritos en el REINFO postularon por ${numero(c.organizaciones_total)} organizaciones. ${numero(c.tambien_aportaron)} de ellos también aportaron dinero.`, boton: "Los que fueron candidatos" },
                  { v: "empresas", cifra: f.empresas.length ? `${numero(f.empresas.length)} aportes` : "Ninguna", texto: `de las ${numero(f.inscritos_empresas)} empresas inscritas en el REINFO figura como aportante en lo declarado.`, boton: "Empresas mineras" },
                ] as { v: Vista; cifra: string; texto: string; boton: string }[]
              ).map((x) => (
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
            <b className="font-semibold text-ink">Antes de sacar conclusiones:</b> el REINFO es el registro de quienes están formalizándose, no una lista de mineros ilegales; y aquí sólo aparece lo que los partidos declararon.{" "}
            <Link href={ruta("leer")} className="font-semibold text-granate underline-offset-2 hover:underline">
              Cómo leerlo
            </Link>
          </p>
        </div>
      ) : null}

      {vista === "aportes" ? (
        <Caja icono="mineria" tono="oro" titulo="Cada aporte" meta={`${numero(listaAportes.length)} aportes de personas inscritas en el REINFO, del más grande al más chico. El apellido materno va tapado.`}>
          {filtro("aportes", orgsAportes)}
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[40rem] text-left text-meta">
              <thead className="bg-paperSoft text-micro text-inkSoft">
                <tr>
                  {["Persona", "Organización", "Fecha", "Monto", "Tipo", "Región"].map((t) => (
                    <th key={t} scope="col" className="px-3 py-2 font-semibold">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tramo(listaAportes).map((x, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <th scope="row" className="px-3 py-2 font-semibold text-ink">{x.persona}</th>
                    <td className="px-3 py-2 text-inkSoft">
                      {x.organizacion}
                      <span className="block text-micro text-mute">{proceso(x.proceso)}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-micro text-inkSoft">{x.fecha}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono font-bold tabular-nums text-ink">{soles.format(x.monto)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-inkSoft">{x.tipo}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-inkSoft">{nombreLugar(x.region)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {paginador("aportes")}
          <p className="mt-2 text-micro leading-relaxed text-mute">La región es la de la inscripción minera de la persona. Aportar a un partido es legal; estar en el REINFO no prueba minería ilegal.</p>
          <PieProcedencia clave="aportes" base={base} valor={`${numero(f.aportes)} aportes por ${soles.format(f.monto)}`} className="mt-1" />
        </Caja>
      ) : null}

      {vista === "lista" ? (
        <Caja icono="quien" tono="acento" titulo="Cada candidato" meta={`${numero(listaCandidatos.length)} candidaturas de personas inscritas en el REINFO, por organización. El apellido materno va tapado.`}>
          {filtro("lista", orgsCandidatos)}
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[36rem] text-left text-meta">
              <thead className="bg-paperSoft text-micro text-inkSoft">
                <tr>
                  {["Persona", "Organización", "Elección", "Región", "También aportó"].map((t) => (
                    <th key={t} scope="col" className="px-3 py-2 font-semibold">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tramo(listaCandidatos).map((x, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <th scope="row" className="px-3 py-2 font-semibold text-ink">{x.persona}</th>
                    <td className="px-3 py-2 text-inkSoft">{x.organizacion}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-inkSoft">{proceso(x.proceso)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-inkSoft">{nombreLugar(x.region)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-inkSoft">{x.aporto ? "Sí" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {paginador("lista")}
          <p className="mt-2 text-micro leading-relaxed text-mute">La región es donde postuló. Postular estando en el REINFO es legal.</p>
          <PieProcedencia clave="aportes" base={base} valor={`${numero(c.total)} candidatos inscritos en el REINFO`} className="mt-1" />
        </Caja>
      ) : null}

      {vista === "organizaciones" ? (
        <Caja icono="normas" titulo="A quién aportaron" meta={`${numero(f.organizaciones_total)} organizaciones recibieron aportes de personas del REINFO, de la que más recibió a la que menos.`}>
          <ul className="space-y-3.5">
            {f.organizaciones.map((o) => (
              <Fila key={o.organizacion} nombre={o.organizacion} detalle={`${o.aportantes} aportantes, ${o.aportes} aportes, ${soles.format(o.monto / o.aportes)} en promedio. ${o.procesos.map(proceso).join(", ")}`} valor={soles.format(o.monto)} parte={o.monto / maxOrg} />
            ))}
            {f.otras.organizaciones ? <Fila nombre={`Otras ${numero(f.otras.organizaciones)} organizaciones`} detalle="Con uno o dos aportantes cada una: van juntas para no señalar a nadie." valor={soles.format(f.otras.monto)} parte={f.otras.monto / maxOrg} suave /> : null}
          </ul>
          <TablaDatos
            titulo="Aportes de personas del REINFO, por organización política"
            columnas={["Organización", "Aportantes", "Aportes", "Soles", "Elecciones"]}
            filas={[...f.organizaciones.map((o) => [o.organizacion, o.aportantes, o.aportes, Math.round(o.monto), o.procesos.map(proceso).join(", ")]), [`Otras ${f.otras.organizaciones} organizaciones`, "1 o 2 cada una", "Sin desglose", Math.round(f.otras.monto), "Sin desglose"]]}
          />
          <Link href={enlace("aportes", 1, "")} className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
            Ver cada aporte <IconoPixel nombre="flecha" tamano={10} />
          </Link>
          <PieProcedencia clave="aportes" base={base} valor={`${numero(f.aportantes)} aportantes, ${soles.format(f.monto)}`} className="mt-1" />
        </Caja>
      ) : null}

      {vista === "regiones" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Caja icono="lugar" titulo="De dónde son los aportantes" meta={`La región de su inscripción minera.`}>
            <ul className="space-y-3">
              {f.por_departamento.map((d) => (
                <Fila key={d.nombre} nombre={nombreLugar(d.nombre)} detalle={`${soles.format(d.monto)} en total, ${soles.format(d.monto / d.aportantes)} por aportante`} valor={`${d.aportantes} aportantes`} parte={d.aportantes / maxDep} />
              ))}
            </ul>
            <TablaDatos titulo="Aportantes del REINFO por región" columnas={["Región", "Aportantes", "Soles"]} filas={f.por_departamento.map((d) => [nombreLugar(d.nombre), d.aportantes, Math.round(d.monto)])} />
            <PieProcedencia clave="aportes" base={base} className="mt-2" />
          </Caja>
          <Caja icono="quien" tono="acento" titulo="Dónde postularon los candidatos" meta={`La región de la candidatura.`}>
            <ul className="space-y-3">
              {c.por_departamento.map((d) => (
                <Fila key={d.nombre} nombre={nombreLugar(d.nombre)} valor={`${d.candidatos} candidatos`} parte={d.candidatos / maxCandDep} tono="acento" />
              ))}
            </ul>
            <TablaDatos titulo="Candidatos inscritos en el REINFO, por región" columnas={["Región", "Candidatos"]} filas={c.por_departamento.map((d) => [nombreLugar(d.nombre), d.candidatos])} />
            <p className="mt-2 text-micro leading-relaxed text-mute">La región del aportante es la de su inscripción minera; la del candidato, donde postuló.</p>
          </Caja>
        </div>
      ) : null}

      {vista === "cuando" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Caja icono="alerta" titulo="Por año" meta="El año de cada aporte, por su fecha.">
            <div className="flex h-44 items-end gap-2" aria-hidden>
              {anios.map((a) => (
                <div key={a.anio} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className="font-mono text-micro tabular-nums text-inkSoft">{soles.format(a.monto)}</span>
                  <span className="block w-full rounded-t-sm bg-[rgb(var(--nat-oro))]" style={{ height: `${Math.max(3, (a.monto / maxAnio) * 78)}%` }} />
                  <span className="font-mono text-rotulo font-bold tabular-nums text-ink">{a.anio}</span>
                </div>
              ))}
            </div>
            <TablaDatos titulo="Aportes de personas del REINFO por año" columnas={["Año", "Aportantes", "Aportes", "Soles"]} filas={[...anios.map((a) => [a.anio, a.aportantes, a.aportes, Math.round(a.monto)]), ["Otros años", "1 o 2 por año", f.otros_anios.aportes, Math.round(f.otros_anios.monto)]]} />
            <p className="mt-2 text-micro leading-relaxed text-mute">2018 y 2022 fueron años de elecciones regionales y municipales. Una persona que aportó en dos años cuenta en los dos.</p>
          </Caja>
          <Caja icono="normas" titulo="Por elección o informe" meta="En qué proceso se declaró cada aporte. El «informe anual» es lo que el partido reporta fuera de campaña.">
            <ul className="space-y-3">
              {f.por_proceso.map((p) => (
                <Fila key={p.proceso} nombre={proceso(p.proceso)} detalle={`${p.aportantes} aportantes, ${p.aportes} aportes`} valor={soles.format(p.monto)} parte={p.monto / maxProc} />
              ))}
              {f.otros_procesos.aportes ? <Fila nombre="Otros procesos" detalle={`${f.otros_procesos.aportes} aportes, con uno o dos aportantes por proceso`} valor={soles.format(f.otros_procesos.monto)} parte={f.otros_procesos.monto / maxProc} suave /> : null}
            </ul>
            <TablaDatos titulo="Aportes de personas del REINFO por proceso" columnas={["Proceso", "Aportantes", "Aportes", "Soles"]} filas={f.por_proceso.map((p) => [proceso(p.proceso), p.aportantes, p.aportes, Math.round(p.monto)])} />
            <PieProcedencia clave="aportes" base={base} className="mt-2" />
          </Caja>
        </div>
      ) : null}

      {vista === "cuanto" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Cifra base={base} procedencia="aportes" icono="mineria" tono="oro" valor={soles.format(promedio)} etiqueta="el aporte promedio de una persona del REINFO" />
            <Cifra base={base} procedencia="aportes" icono="normas" valor={soles.format(promedioTodos)} etiqueta="el aporte promedio de todos los aportantes" />
            <Cifra base={base} procedencia="aportes" icono="alerta" valor={soles.format(f.aporte_mayor)} etiqueta="el aporte más grande de una persona del REINFO" />
            <Cifra base={base} procedencia="aportes" icono="quien" valor={(f.aportes / Math.max(1, f.aportantes)).toLocaleString("es-PE", { maximumFractionDigits: 1 })} etiqueta="aportes por persona, en promedio" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Caja icono="mineria" titulo="De qué tamaño" meta="Cada aporte, según su monto.">
              <ul className="space-y-3">
                {f.por_rango.map((r) => (
                  <Fila key={r.rango} nombre={r.rango} detalle={`${soles.format(r.monto)} en total, de ${r.aportantes} personas`} valor={`${r.aportes} aportes`} parte={r.aportes / maxRango} />
                ))}
              </ul>
              <TablaDatos titulo="Aportes de personas del REINFO por tamaño" columnas={["Tamaño", "Aportes", "Aportantes", "Soles"]} filas={f.por_rango.map((r) => [r.rango, r.aportes, r.aportantes, Math.round(r.monto)])} />
              <p className="mt-2 text-micro leading-relaxed text-mute">La mayoría son aportes chicos; los pocos grandes concentran el dinero.</p>
            </Caja>
            <Caja icono="normas" titulo="En dinero o en especie" meta="«En especie» es dar bienes o servicios en vez de dinero: un local, publicidad, transporte.">
              <ul className="space-y-3">
                {f.por_tipo.map((t) => (
                  <Fila key={t.tipo} nombre={t.tipo} detalle={`${t.aportes} aportes de ${t.aportantes} personas`} valor={soles.format(t.monto)} parte={t.monto / maxTipo} />
                ))}
              </ul>
              <TablaDatos titulo="Aportes de personas del REINFO por tipo" columnas={["Tipo", "Aportes", "Aportantes", "Soles"]} filas={f.por_tipo.map((t) => [t.tipo, t.aportes, t.aportantes, Math.round(t.monto)])} />
              <PieProcedencia clave="aportes" base={base} className="mt-2" />
            </Caja>
          </div>
        </div>
      ) : null}

      {vista === "candidatos" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Cifra base={base} procedencia="aportes" icono="quien" tono="acento" valor={numero(c.total)} etiqueta="personas del REINFO fueron candidatas" />
            <Cifra base={base} procedencia="aportes" icono="normas" valor={numero(c.candidaturas)} etiqueta="candidaturas en total (algunas postularon más de una vez)" />
            <Cifra base={base} procedencia="aportes" icono="lugar" valor={numero(c.organizaciones_total)} etiqueta="organizaciones políticas las llevaron" />
            <Cifra base={base} procedencia="aportes" icono="mineria" tono="oro" valor={numero(c.tambien_aportaron)} etiqueta="de esos candidatos también aportaron dinero" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Caja icono="normas" tono="acento" titulo="Por qué organización postularon" meta="De la que llevó más candidatos del REINFO a la que menos.">
              <ul className="space-y-3">
                {c.organizaciones.map((o) => (
                  <Fila key={o.organizacion} nombre={o.organizacion} valor={`${o.candidatos} candidatos`} parte={o.candidatos / maxCandOrg} tono="acento" />
                ))}
                {c.otras.organizaciones ? <Fila nombre={`Otras ${numero(c.otras.organizaciones)} organizaciones`} detalle="Con uno o dos candidatos cada una." valor={`${c.otras.candidaturas} candidaturas`} parte={c.otras.candidaturas / Math.max(maxCandOrg, c.otras.candidaturas)} suave tono="acento" /> : null}
              </ul>
              <TablaDatos titulo="Candidatos inscritos en el REINFO, por organización" columnas={["Organización", "Candidatos"]} filas={c.organizaciones.map((o) => [o.organizacion, o.candidatos])} />
            </Caja>
            <Caja icono="alerta" titulo="En qué elección" meta="La mayoría postuló a cargos regionales y municipales.">
              <ul className="space-y-3">
                {c.por_proceso.map((p) => (
                  <Fila key={p.proceso} nombre={proceso(p.proceso)} valor={`${p.candidatos} candidatos`} parte={p.candidatos / maxCandProc} tono="acento" />
                ))}
              </ul>
              <TablaDatos titulo="Candidatos inscritos en el REINFO, por elección" columnas={["Elección", "Candidatos"]} filas={c.por_proceso.map((p) => [proceso(p.proceso), p.candidatos])} />
              <p className="mt-2 text-micro leading-relaxed text-mute">
                Son {numero(c.total)} de {numero(c.de)} candidatos que declararon sus ingresos de campaña a la ONPE: el {pct(c.total, c.de)}. Postular estando en el REINFO es legal.
              </p>
              <PieProcedencia clave="aportes" base={base} valor={`${numero(c.total)} candidatos inscritos en el REINFO`} className="mt-1" />
            </Caja>
          </div>
        </div>
      ) : null}

      {vista === "empresas" ? (
        <Caja icono="areas" titulo="Empresas mineras que aportaron" meta={`Las ${numero(f.inscritos_empresas)} empresas inscritas en el REINFO, cruzadas por su RUC con los aportes declarados.`}>
          {f.empresas.length ? (
            <ul className="space-y-3">
              {f.empresas.map((e, i) => (
                <li key={i} className="rounded-xl border border-line bg-paperSoft p-3">
                  <p className="text-dato font-semibold text-ink">{e.razon_social}</p>
                  <p className="text-micro text-inkSoft">
                    RUC {e.ruc}. Aportó {soles.format(e.monto)} a {e.organizacion} ({e.procesos.map(proceso).join(", ")}).
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-line bg-paperSoft p-4">
              <p className="font-display text-bloque font-bold text-ink">Ninguna figura como aportante.</p>
              <p className="mt-1 text-meta leading-relaxed text-inkSoft">
                De {numero(ctx.aportes)} aportes declarados a la ONPE, ninguno viene de una empresa inscrita en el REINFO. Casi todo lo declarado es de personas: la ley peruana restringe los aportes de empresas a los partidos.
              </p>
            </div>
          )}
          <p className="mt-3 text-micro leading-relaxed text-mute">Las empresas son personas jurídicas: si alguna apareciera, aquí saldría con su razón social y su RUC. Lo que este cruce no ve: el dinero que no se declara.</p>
          <PieProcedencia clave="aportes" base={base} className="mt-1" />
        </Caja>
      ) : null}

      {vista === "leer" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Caja icono="fuentes" titulo="Qué dice y qué no">
            <Puntos>
              <li>
                <b className="font-semibold text-ink">El REINFO</b> es el registro de quienes están en proceso de formalizarse. Estar ahí no prueba minería ilegal.
              </li>
              <li>
                <b className="font-semibold text-ink">Aportar y postular son legales.</b> Aquí sólo se cuenta cuántos lo hicieron.
              </li>
              <li>
                <b className="font-semibold text-ink">Sólo lo declarado.</b> El cruce ve lo que los partidos informaron a la ONPE. El dinero que no se declara no aparece.
              </li>
              <li>
                <b className="font-semibold text-ink">Un apellido tapado.</b> Cada persona sale con su apellido paterno, el materno tapado y sus nombres, como en Vigía. Nunca su DNI ni su RUC.
              </li>
            </Puntos>
          </Caja>
          <Caja icono="normas" titulo="Cómo se hizo">
            <Puntos numerados columnas={1}>
              <li>
                Se tomaron los inscritos del REINFO: {numero(f.inscritos_personas)} personas y {numero(f.inscritos_empresas)} empresas.
              </li>
              <li>
                Se cruzaron con los {numero(ctx.aportes)} aportes y los {numero(c.de)} candidatos declarados a la ONPE en: {f.procesos.map(proceso).join(", ")}.
              </li>
              <li>Un mismo aporte declarado en la campaña y en el informe anual se contó una vez.</li>
              <li>De cada persona se publica el nombre con un apellido tapado, nunca su documento. Los datos son del {f.consultado}.</li>
            </Puntos>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
              {f.fuentes.map((x) => (
                <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                  {x.nombre} <IconoPixel nombre="flecha" tamano={10} />
                </a>
              ))}
            </p>
          </Caja>
        </div>
      ) : null}
    </Tablero>
  );
}
