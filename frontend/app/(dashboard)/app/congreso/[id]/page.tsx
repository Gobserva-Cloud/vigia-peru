import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase, CalendarRange, DoorOpen, ExternalLink, FileText, Flag, Landmark, Library, Vote } from "lucide-react";
import { LineaHitos, type Hito } from "@/components/charts/LineaHitos";
import { DeDiezEnDiez } from "@/components/congreso/DeDiezEnDiez";
import { FotoOficial } from "@/components/congreso/TarjetaCongresista";
import { BanderasFicha, CabeceraPestana, DatosClave, EncabezadoPagina, EnlaceFuente, FuenteDato, Migas, Nota, Pagina, Pestanas, type BanderaFicha } from "@/components/patrones";
import { DIA_ELECCION, VOTO, aniosDe, chipPeriodo, enlacesAntiguos, getFichaCongreso, getIndiceCongreso, porDistrito, rutaCongresista, votoPleno, type FichaCongreso } from "@/lib/congreso";
import { fechaConAnio, numero, plural, solesCompacto } from "@/lib/formato";
import { SENAL_POLITICO, type SenalPolitico } from "@/lib/politicos";
import { canonica } from "@/lib/seo";
import { cn, uno } from "@/lib/utils";

export const revalidate = 3600;

export async function generateMetadata(props: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await props.params;
  const f = await getFichaCongreso(id);
  if (!f) return { title: "Congreso" };
  const ultimo = f.periodos[0];
  return {
    title: `${f.nombre}, ${chipPeriodo(ultimo.clave)}`,
    description: `${f.nombre} en el Congreso del Perú (${f.periodos.map((p) => chipPeriodo(p.clave)).join(", ")}): periodos, proyectos de ley, votos, visitas y cruces con otros registros públicos.`,
    alternates: canonica(rutaCongresista(f.id)),
  };
}

const BLOQUE = "tarjeta space-y-3 rounded-2xl border border-line bg-paper p-4 sm:p-5";
const ENLACE = "font-semibold text-granate hover:underline";
const SEV_SENAL: Record<string, "alta" | "media" | "baja"> = {
  empresas_gobierno: "alta", ordenes_gobierno: "alta", inhabilitado: "alta", familia_su_entidad: "alta", control_penal: "alta",
  sancion: "media", empresa_inhabilitada: "media", empresas_estado: "media", familia_partido: "media", control: "media",
};
const RESULTADO: Record<string, string> = { electo: "Ganó", no_electo: "No ganó" };
const VERBO_VOTO: Record<string, string> = { si: "Votó a favor de", no: "Votó en contra de", abstencion: "Se abstuvo en", otro: "Figura sin voto en" };
const ESTADO_LEY = /^Ley publicada$/;
const nombrePartido = (clave: string) => clave.split("-").map((w, i) => (i > 0 && ["de", "del", "la", "el", "y", "para", "por"].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
const lugarDe = (camara: string) => (camara === "Senado" ? "el Senado" : camara === "Cámara de Diputados" ? "la Cámara de Diputados" : "el Congreso");

/** Los hechos fechados de su vida pública que Vigía tiene, para la línea de tiempo. */
function hitosDe(f: FichaCongreso): Hito[] {
  const hoy = new Date().toISOString().slice(0, 10);
  const h: Hito[] = [];
  for (const c of f.candidaturas) {
    const dia = DIA_ELECCION[c.anio];
    if (!dia) continue;
    const res = c.resultado === "electo" ? ", y ganó" : c.resultado === "no_electo" ? ", y no ganó" : "";
    h.push({ fecha: dia, texto: `Postuló a ${c.cargo.toLowerCase()} por ${c.partido}${res}`, destacado: c.resultado === "electo" });
  }
  for (const p of f.periodos) {
    if (p.inicio) h.push({ fecha: p.inicio, texto: `Empezó su periodo en ${lugarDe(p.camara)} ${aniosDe(p.clave)}${p.distrito ? `, ${porDistrito(p.distrito)}` : ""}`, destacado: true });
    if (p.termino && p.termino < hoy) h.push({ fecha: p.termino, texto: `Terminó su paso por ${lugarDe(p.camara)} ${aniosDe(p.clave)}` });
  }
  for (const pr of f.proyectos) {
    const orden = [...pr.lista].sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (orden[0]) h.push({ fecha: orden[0].fecha, texto: `Presentó su primer proyecto como autor en ${chipPeriodo(pr.periodo)}, el ${orden[0].codigo}`, href: orden[0].url });
    // recorte: las tres últimas leyes que salieron de sus proyectos; el resto, en la pestaña de proyectos.
    for (const l of orden.filter((x) => ESTADO_LEY.test(x.estado)).slice(-3))
      h.push({ fecha: l.fecha, texto: `Presentó el proyecto ${l.codigo}, que llegó a ley`, href: l.url, destacado: true });
  }
  const vistas = new Set<string>();
  for (const v of f.votaciones) {
    if (vistas.has(v.ley)) continue;
    vistas.add(v.ley);
    h.push({ fecha: v.fecha, texto: `${VERBO_VOTO[v.voto] ?? VERBO_VOTO.otro} la Ley ${v.ley} (${v.etapa ?? "votación"})`, href: v.acta });
  }
  if (f.visitas?.desde) h.push({ fecha: f.visitas.desde, texto: "Primera visita registrada en su despacho" });
  if (f.rastro?.ultima) h.push({ fecha: f.rastro.ultima, texto: "Su declaración jurada de intereses más reciente", href: `/app/personas/cargo/${f.rastro.codigo}` });
  return h;
}

export default async function FichaCongresoPage(props: { params: Promise<{ id: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, sp] = await Promise.all([props.params, props.searchParams]);
  const [f, indice] = await Promise.all([getFichaCongreso(id), getIndiceCongreso()]);
  if (!f) notFound();
  const ultimo = f.periodos[0];
  const hitos = hitosDe(f);
  const senales = [...new Set(f.cruces.flatMap((c) => c.senales))].filter((s): s is SenalPolitico => s in SENAL_POLITICO);
  const banderas: BanderaFicha[] = senales.map((s) => ({
    tipo: s,
    severidad: SEV_SENAL[s] ?? "baja",
    nombre: SENAL_POLITICO[s].corto,
    explica: SENAL_POLITICO[s].titulo,
    href: rutaCongresista(f.id, "vinculos"),
  }));
  const totalAutor = f.proyectos.reduce((a, p) => a + p.autor, 0);
  const totalLeyes = f.proyectos.reduce((a, p) => a + p.leyes, 0);
  const votos = f.periodos.find((p) => p.votos)?.votos;
  const antiguos = f.periodos.filter((p) => p.clave < "2021");
  const desde2021 = f.periodos.some((p) => p.clave >= "2021");
  const desde2020 = f.periodos.some((p) => p.clave >= "2016");
  const consultado = indice?.consultado ?? null;

  const lineaTiempo = (
    <div className="space-y-4">
      <CabeceraPestana>Lo que Vigía puede fechar de su vida pública: elecciones, periodos, proyectos, votos, visitas y declaraciones.</CabeceraPestana>
      {hitos.length >= 2 ? (
        <LineaHitos hitos={hitos} etiqueta={`Línea de tiempo de ${f.nombre}`} />
      ) : (
        <Nota>Por ahora sólo tenemos su paso por {ultimo.nombre}. Las candidaturas del JNE cargadas en Vigía empiezan en 2014.</Nota>
      )}
      {f.periodos.some((p) => p.clave < "2021") ? (
        <Nota>
          Los proyectos y los votos de antes de 2021 están en el sistema antiguo del Congreso, que no permite lectura automática: no los copiamos. Su ficha oficial de cada
          periodo está en la pestaña Periodos.
        </Nota>
      ) : null}
    </div>
  );

  const periodos = (
    <div className="space-y-3">
      <CabeceraPestana>Cada periodo, como lo publica el portal del Congreso: partido, bancada, distrito, votos y fechas.</CabeceraPestana>
      <ol className="grid gap-3 md:grid-cols-2">
        {f.periodos.map((p) => (
          <li key={`${p.clave}-${p.inicio ?? ""}`} className={BLOQUE}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-bloque font-bold text-ink">{p.nombre}</h3>
              {p.condicion ? <span className="rounded-md border border-line px-1.5 py-0.5 text-micro text-inkSoft">{p.condicion}</span> : null}
            </div>
            <DatosClave
              items={[
                { etiqueta: "Partido", valor: p.partido },
                { etiqueta: "Bancada", valor: p.bancada },
                { etiqueta: "Distrito electoral", valor: p.distrito },
                { etiqueta: "Votos preferenciales", valor: p.votos ? numero(p.votos) : null, mono: true },
                ...(p.inicio || p.termino
                  ? [
                      { etiqueta: "Desde", valor: p.inicio ? fechaConAnio(p.inicio) : null },
                      { etiqueta: "Hasta", valor: p.termino ? fechaConAnio(p.termino) : null },
                    ]
                  : [{ etiqueta: "Periodo de funciones", valor: aniosDe(p.clave) }]),
              ]}
            />
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-meta">
              {p.oficial ? <EnlaceFuente href={p.oficial}>Ficha oficial</EnlaceFuente> : null}
              {p.web ? <EnlaceFuente href={p.web}>Su página en el Congreso</EnlaceFuente> : null}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );

  const proyectos = (
    <div className="space-y-4">
      <CabeceraPestana>{desde2021 ? "Los proyectos de ley que firmó desde 2021, del portal de proyectos del Congreso." : "Sus proyectos y sus leyes, en la web oficial del Congreso de cada periodo."}</CabeceraPestana>
      {f.proyectos.length ? (
        f.proyectos.map((pr) => (
          <section key={pr.periodo} className={BLOQUE}>
            <h3 className="font-display text-bloque font-bold text-ink">{chipPeriodo(pr.periodo)}</h3>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Como autor", pr.autor],
                ["Como coautor", pr.coautor],
                ["Como adherente", pr.adherente],
                ["Llegaron a ley", pr.leyes],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-xl border border-line bg-paperSoft px-3 py-2">
                  <dt className="text-micro text-inkSoft">{k}</dt>
                  <dd className="font-display text-cifra font-bold tabular-nums text-ink">{numero(v as number)}</dd>
                </div>
              ))}
            </dl>
            {pr.estados.length ? (
              <p className="text-meta text-inkSoft">
                En qué quedaron los suyos:{" "}
                {pr.estados.map(([e, n], i) => (
                  <span key={e}>
                    {i > 0 ? ", " : ""}
                    {e.toLowerCase()} <span className="font-mono tabular-nums text-ink">{n}</span>
                  </span>
                ))}
                .
              </p>
            ) : null}
            {pr.lista.length ? (
              <DeDiezEnDiez etiqueta={`Proyectos como autor en ${chipPeriodo(pr.periodo)}`}>
                {pr.lista.map((x) => (
                  <li key={x.num} className="rounded-xl border border-line px-3 py-2">
                    <a href={x.url} target="_blank" rel="noopener noreferrer" className="group block">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="font-mono text-meta font-semibold text-granate group-hover:underline">{x.codigo}</span>
                        <span className="font-mono text-micro tabular-nums text-inkSoft">{fechaConAnio(x.fecha)}</span>
                      </span>
                      <span className="mt-0.5 block text-meta leading-snug text-ink">{x.titulo}</span>
                      <span className={cn("mt-1 inline-block rounded-md px-1.5 py-0.5 text-micro font-semibold", ESTADO_LEY.test(x.estado) ? "bg-granate/10 text-granate" : "bg-paperDeep text-inkSoft")}>
                        {x.estado}
                      </span>
                    </a>
                  </li>
                ))}
              </DeDiezEnDiez>
            ) : (
              <p className="text-meta text-inkSoft">No figura como autor de ningún proyecto en este periodo.</p>
            )}
          </section>
        ))
      ) : f.periodos.some((p) => p.clave >= "2021") ? (
        <Nota>No encontramos su nombre entre los autores del portal de proyectos.</Nota>
      ) : null}
      {antiguos.length ? (
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">Antes de 2021</h3>
          <p className="text-meta leading-relaxed text-inkSoft">
            Los proyectos, las leyes y los votos de esos periodos están en el sistema antiguo del Congreso, que no permite leerlos de forma automática: Vigía no
            los copia. Su web oficial de cada periodo los lista.
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {antiguos.map((p) => {
              const e = enlacesAntiguos(p.clave, p.web);
              return (
                <li key={`${p.clave}-${p.inicio ?? ""}`} className="rounded-xl border border-line px-3 py-2.5">
                  <p className="text-dato font-semibold text-ink">{p.nombre}</p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-meta">
                    {e.proyectos ? <EnlaceFuente href={e.proyectos}>Sus proyectos de ley</EnlaceFuente> : null}
                    {e.leyes ? <EnlaceFuente href={e.leyes}>Sus leyes</EnlaceFuente> : null}
                    {!e.proyectos && p.web ? <EnlaceFuente href={p.web}>Su web de ese periodo</EnlaceFuente> : null}
                    {p.oficial ? <EnlaceFuente href={p.oficial}>Ficha oficial</EnlaceFuente> : null}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );

  const pleno = f.pleno;
  const asistio = pleno ? pleno.sesiones.filter((x) => x.estado === "PRE").length : 0;
  const falto = pleno ? pleno.sesiones.filter((x) => x.estado === "AUS").length : 0;
  const licencia = pleno ? pleno.sesiones.filter((x) => /^L/.test(x.estado)).length : 0;
  const votaciones = (
    <div className="space-y-3">
      <CabeceraPestana>
        {pleno
          ? `Su asistencia y sus votos en el Pleno ${pleno.camara === "senado" ? "del Senado" : "de la Cámara de Diputados"}, leídos de las actas que publica su cámara.`
          : "Su voto en las leyes forestales y mineras que Vigía leyó de las actas del Pleno. El Congreso no publica los votos como datos abiertos: se leen acta por acta."}
      </CabeceraPestana>
      {pleno ? (
        <>
          <section className={BLOQUE}>
            <h3 className="font-display text-bloque font-bold text-ink">Asistencia al Pleno</h3>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Sesiones leídas", pleno.sesiones.length],
                ["Presente", asistio],
                ["Ausente", falto],
                ["Con licencia", licencia],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-xl border border-line bg-paperSoft px-3 py-2">
                  <dt className="text-micro text-inkSoft">{k}</dt>
                  <dd className="font-display text-cifra font-bold tabular-nums text-ink">{numero(v as number)}</dd>
                </div>
              ))}
            </dl>
            {pleno.sesiones.length ? (
              <div aria-hidden className="flex h-2.5 overflow-hidden rounded-full bg-paperDeep">
                <span className="bg-granate" style={{ width: `${(asistio / pleno.sesiones.length) * 100}%` }} />
                <span className="bg-amber" style={{ width: `${(licencia / pleno.sesiones.length) * 100}%` }} />
              </div>
            ) : null}
            <p className="text-micro text-inkSoft">
              La primera llamada de asistencia de cada sesión.
              {pleno.pendientes === 1
                ? " Otra sesión de su cámara sólo tiene el acta firmada escaneada: se suma cuando se lea."
                : pleno.pendientes
                  ? ` Otras ${numero(pleno.pendientes)} sesiones de su cámara sólo tienen el acta firmada escaneada: se suman cuando se lean.`
                  : ""}
            </p>
          </section>
          {pleno.votos.length ? (
            <section className={BLOQUE}>
              <h3 className="font-display text-bloque font-bold text-ink">{plural(pleno.votos.length, "votación nominal", "votaciones nominales")}</h3>
              <DeDiezEnDiez etiqueta="Sus votos en el Pleno">
                {pleno.votos.map((v, i) => {
                  const t = votoPleno(v.voto);
                  return (
                    <li key={`${v.fecha}-${i}`} className="grid gap-1.5 border-b border-line/70 pb-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                      <span className="min-w-0">
                        <span className="line-clamp-4 text-meta leading-snug text-ink">{v.asunto ?? "Votación sin asunto en el acta"}</span>
                        <span className="mt-0.5 flex flex-wrap gap-x-3 text-micro text-inkSoft">
                          <span className="font-mono tabular-nums">{fechaConAnio(v.fecha)}</span>
                          {v.resultado.si != null ? (
                            <span>
                              Resultado: {numero(v.resultado.si)} a favor, {numero(v.resultado.no ?? 0)} en contra, {plural(v.resultado.abst ?? 0, "abstención", "abstenciones")}
                            </span>
                          ) : null}
                          {!v.cuadra ? <span>nuestra lectura no coincide del todo con el total del acta</span> : null}
                          <EnlaceFuente href={v.acta}>Acta</EnlaceFuente>
                        </span>
                      </span>
                      <span
                        className={cn(
                          "justify-self-start rounded-full border px-3 py-1 text-meta font-bold sm:justify-self-end",
                          t.tono === "si" ? "border-granate/40 bg-granate/10 text-granate" : t.tono === "no" ? "border-ink bg-ink text-paper" : "border-line text-inkSoft",
                        )}
                      >
                        {t.texto}
                      </span>
                    </li>
                  );
                })}
              </DeDiezEnDiez>
            </section>
          ) : null}
        </>
      ) : null}
      {f.votaciones.length ? (
        <div className={BLOQUE}>
          <ol className="divide-y divide-line">
            {f.votaciones.map((v) => (
              <li key={`${v.ley}-${v.fecha}-${v.etapa}`} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                <span className="min-w-0">
                  <span className="block text-dato font-semibold text-ink">
                    Ley {v.ley}, {v.etapa ?? "votación"}
                  </span>
                  <span className="block text-meta leading-snug text-inkSoft">{v.titulo}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-micro">
                    <span className="font-mono tabular-nums text-inkSoft">{fechaConAnio(v.fecha)}</span>
                    {v.acta ? <EnlaceFuente href={v.acta}>Acta</EnlaceFuente> : null}
                    {v.urlLey ? <EnlaceFuente href={v.urlLey}>La ley</EnlaceFuente> : null}
                  </span>
                </span>
                <span
                  className={cn(
                    "justify-self-start rounded-full border px-3 py-1 text-meta font-bold sm:justify-self-end",
                    v.voto === "si" ? "border-granate/40 bg-granate/10 text-granate" : v.voto === "no" ? "border-ink bg-ink text-paper" : "border-line text-inkSoft",
                  )}
                >
                  {VOTO[v.voto] ?? VOTO.otro}
                </span>
              </li>
            ))}
          </ol>
          <p className="text-meta text-inkSoft">
            Las prórrogas del REINFO, con todas las bancadas, en{" "}
            <a href="https://naturaleza.gobserva.cloud/reinfo" className={ENLACE}>
              la sección REINFO de Gobserva Naturaleza
            </a>
            .
          </p>
        </div>
      ) : pleno ? null : (
        <Nota>
          {f.periodos.some((p) => p.clave === "2021-2026")
            ? "No figura en las actas leídas de esas leyes (pudo estar ausente o con licencia)."
            : f.periodos.some((p) => p.clave.startsWith("2026"))
              ? "No encontramos su nombre en las actas con texto de su cámara. Las actas firmadas son escaneos y se suman cuando se lean."
              : "Sus periodos son anteriores a 2021. El Congreso no publica esos votos como datos abiertos; están en las actas del Pleno de cada sesión, en el sistema antiguo, y la pestaña Proyectos enlaza su web oficial de cada periodo."}
        </Nota>
      )}
    </div>
  );

  const empresas = f.empresas ?? [];
  const aportes = f.aportes ?? [];
  const ordenes = f.ordenes ?? [];
  const dinero = (
    <div className="space-y-4">
      <CabeceraPestana>Sus empresas en el RNP, las órdenes que recibió del Estado como persona y sus aportes de campaña.</CabeceraPestana>
      {empresas.length ? (
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">{plural(empresas.length, "empresa suya", "empresas suyas")} en el RNP</h3>
          <p className="text-meta text-inkSoft">Figura como socio, representante o directivo. Lo vendido es todo lo que la empresa ganó u obtuvo del Estado, en cualquier entidad y año.</p>
          <DeDiezEnDiez etiqueta="Sus empresas">
            {empresas.map((x) => (
              <li key={x.ruc} className="rounded-xl border border-line px-3 py-2.5">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <Link href={`/empresa/${x.ruc}`} prefetch={false} className={cn(ENLACE, "min-w-0 text-dato")}>
                    {x.nombre ?? `RUC ${x.ruc}`}
                  </Link>
                  <span className="font-mono text-meta tabular-nums text-ink">{x.vendido ? solesCompacto(x.vendido) : "No le vendió al Estado"}</span>
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-micro text-inkSoft">
                  <span className="font-mono">RUC {x.ruc}</span>
                  {x.rol ? <span>{x.rol}</span> : null}
                  {x.desde ? <span>desde {fechaConAnio(x.desde)}</span> : null}
                  {x.entidades ? <span>{plural(x.entidades, "entidad le compró", "entidades le compraron")}</span> : null}
                  {x.inhabilitada ? <span className="font-semibold text-rust">Inhabilitada para contratar</span> : null}
                  {x.sunat && !/^activo$/i.test(x.sunat) ? <span>SUNAT: {x.sunat.toLowerCase()}</span> : null}
                </p>
              </li>
            ))}
          </DeDiezEnDiez>
        </section>
      ) : null}
      {ordenes.length ? (
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">Órdenes que recibió como persona</h3>
          <p className="text-meta text-inkSoft">Órdenes de servicio o de compra del Estado a su nombre (OECE, desde 2018), por entidad.</p>
          <DeDiezEnDiez etiqueta="Órdenes por entidad">
            {ordenes.map((x) => (
              <li key={x.entidadRuc} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-line/70 pb-2 text-meta">
                <Link href={`/entidad/${x.entidadRuc}`} prefetch={false} className={cn(ENLACE, "min-w-0")}>
                  {x.entidad}
                </Link>
                <span className="font-mono tabular-nums text-ink">
                  {solesCompacto(x.monto)} <span className="text-inkSoft">en {plural(x.ordenes, "orden", "órdenes")}</span>
                </span>
                {x.primera ? (
                  <span className="basis-full text-micro text-inkSoft">
                    {x.primera === x.ultima || !x.ultima ? fechaConAnio(x.primera) : `${fechaConAnio(x.primera)} a ${fechaConAnio(x.ultima)}`}
                  </span>
                ) : null}
              </li>
            ))}
          </DeDiezEnDiez>
        </section>
      ) : null}
      {aportes.length ? (
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">Sus aportes de campaña</h3>
          <p className="text-meta text-inkSoft">Lo que la ONPE registra que aportó a partidos y campañas.</p>
          <DeDiezEnDiez etiqueta="Sus aportes">
            {aportes.map((x, i) => (
              <li key={`${x.fecha ?? x.anio}-${x.partido}-${i}`} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-baseline gap-3 border-b border-line/70 pb-2 text-meta">
                <span className="font-mono tabular-nums text-inkSoft">{x.fecha ? fechaConAnio(x.fecha) : (x.anio ?? "")}</span>
                <span className="min-w-0 text-ink">
                  {x.partido}
                  {x.tipo ? <span className="text-inkSoft">, {x.tipo.toLowerCase()}</span> : null}
                </span>
                <span className="font-mono tabular-nums text-ink">{solesCompacto(x.monto)}</span>
              </li>
            ))}
          </DeDiezEnDiez>
        </section>
      ) : null}
      {!empresas.length && !ordenes.length && !aportes.length ? (
        <Nota>
          {f.empate
            ? "No encontramos empresas suyas en el RNP, órdenes a su nombre ni aportes en la ONPE."
            : "Para buscar sus empresas, órdenes y aportes hace falta empatarlo con el JNE, y no lo logramos: no figura en las candidaturas cargadas en Vigía (desde 2014) con su nombre completo. No lo empatamos a la fuerza."}
        </Nota>
      ) : (
        <Nota>
          {f.empate === "nombre"
            ? "Se empató por su nombre completo, idéntico y único en el JNE, y desde ahí por su documento (que no mostramos). Compruébalo en la fuente antes de citarlo."
            : "Se empató por su documento en el JNE, que no mostramos."}
        </Nota>
      )}
    </div>
  );

  const visitas = f.visitas ? (
    <div className="space-y-4">
      <CabeceraPestana>
        Las visitas registradas a su despacho en el Congreso. Nunca mostramos quién visitó: sólo la organización que dijo representar.
      </CabeceraPestana>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">{numero(f.visitas.total)} visitas</h3>
          <p className="text-meta text-inkSoft">
            {f.visitas.desde && f.visitas.hasta ? `Del ${fechaConAnio(f.visitas.desde)} al ${fechaConAnio(f.visitas.hasta)}.` : null}
          </p>
          <ol aria-label="Visitas por año" className="space-y-1.5">
            {f.visitas.anios.map((a) => {
              const max = Math.max(...f.visitas!.anios.map((x) => x.n));
              return (
                <li key={a.anio} className="grid grid-cols-[3rem_minmax(0,1fr)_4rem] items-center gap-2 text-meta">
                  <span className="font-mono tabular-nums text-inkSoft">{a.anio}</span>
                  <span aria-hidden className="h-2.5 rounded-full bg-paperDeep">
                    <span className="block h-2.5 rounded-full bg-granate" style={{ width: `${Math.max(2, (a.n / max) * 100)}%` }} />
                  </span>
                  <span className="text-right font-mono tabular-nums text-ink">{numero(a.n)}</span>
                </li>
              );
            })}
          </ol>
        </section>
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">Quiénes pidieron una cita</h3>
          {f.visitas.organizaciones.length ? (
            <DeDiezEnDiez etiqueta="Organizaciones que visitaron su despacho">
              {f.visitas.organizaciones.map((o) => (
                <li key={o.nombre} className="flex items-baseline justify-between gap-3 border-b border-line/70 pb-1.5 text-meta">
                  <span className="min-w-0 text-ink">{o.nombre}</span>
                  <span className="shrink-0 font-mono tabular-nums text-inkSoft">{plural(o.n, "visita", "visitas")}</span>
                </li>
              ))}
            </DeDiezEnDiez>
          ) : (
            <p className="text-meta text-inkSoft">Quienes visitaron su despacho fueron a título personal.</p>
          )}
        </section>
      </div>
      <FuenteDato fuente="Congreso de la República, registro de visitas" href="https://wb2server.congreso.gob.pe/regvisitastransparencia/" />
    </div>
  ) : null;

  const vinculos = (
    <div className="space-y-4">
      <CabeceraPestana>Sus candidaturas y lo que otros registros públicos dicen de esta persona. Un cruce es un hecho para revisar, no una acusación.</CabeceraPestana>
      {f.cruces.length ? (
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">Cruces por partido</h3>
          <ol className="space-y-3">
            {f.cruces.map((c) => (
              <li key={c.partido} className="rounded-xl border border-line p-3">
                <p className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/app/partidos/${encodeURIComponent(c.partido)}?seccion=politicos&kq=${encodeURIComponent(f.apellidos)}`} prefetch={false} className={cn(ENLACE, "text-dato")}>
                    {nombrePartido(c.partido)}
                  </Link>
                  <span className="text-micro text-inkSoft">{c.gano ? "Ganó una elección con este partido" : "Postuló o aportó"}</span>
                </p>
                {c.senales.length ? (
                  <ul className="mt-2 space-y-1.5">
                    {c.senales
                      .filter((s): s is SenalPolitico => s in SENAL_POLITICO)
                      .map((s) => (
                        <li key={s} className="flex gap-2 text-meta">
                          <Flag size={14} aria-hidden className={cn("mt-0.5 shrink-0", SEV_SENAL[s] === "alta" ? "text-rust" : SEV_SENAL[s] === "media" ? "text-amberTexto" : "text-mute")} />
                          <span>
                            <span className="font-semibold text-ink">{SENAL_POLITICO[s].titulo}.</span> <span className="text-inkSoft">{SENAL_POLITICO[s].explica}</span>
                          </span>
                        </li>
                      ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-meta text-inkSoft">Sin cruces con este partido.</p>
                )}
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-micro text-inkSoft">
                  {c.empresas ? <span>{plural(c.empresas, "empresa suya le vendió", "empresas suyas le vendieron")} al Estado: {solesCompacto(c.empresasMonto)}</span> : null}
                  {c.empresasGobiernoMonto ? <span>En gobiernos del partido: {solesCompacto(c.empresasGobiernoMonto)}</span> : null}
                  {c.ordenesMonto ? <span>Órdenes como persona: {solesCompacto(c.ordenesMonto)}</span> : null}
                  {c.familiares ? <span>{plural(c.familiares, "funcionario declaró parentesco con esta persona", "funcionarios declararon parentesco con esta persona")}</span> : null}
                  {c.sanciones ? <span>{plural(c.sanciones, "sanción del Tribunal", "sanciones del Tribunal")}</span> : null}
                  {c.aportesMonto ? <span>Aportó {solesCompacto(c.aportesMonto)} al partido</span> : null}
                </p>
              </li>
            ))}
          </ol>
          <p className="text-micro text-inkSoft">El detalle de cada cruce, con sus contratos y órdenes, está en la ficha del partido (pestaña Políticos).</p>
        </section>
      ) : null}
      {f.candidaturas.length ? (
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">Sus candidaturas (JNE, desde 2014)</h3>
          <ol className="divide-y divide-line">
            {f.candidaturas.map((c, i) => (
              <li key={`${c.anio}-${c.cargo}-${i}`} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-baseline gap-3 py-2 text-meta">
                <span className="font-mono tabular-nums text-inkSoft">{c.anio}</span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{c.cargo}</span>
                  <span className="block text-inkSoft">
                    {c.partido}
                    {c.lugar ? `, ${c.lugar}` : ""}
                  </span>
                </span>
                <span className={cn("text-micro font-semibold", c.resultado === "electo" ? "text-granate" : "text-inkSoft")}>{RESULTADO[c.resultado ?? ""] ?? "Sin resultado"}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {f.rastro ? (
        <section className={BLOQUE}>
          <h3 className="font-display text-bloque font-bold text-ink">Su declaración jurada de intereses</h3>
          <p className="text-meta text-inkSoft">
            {plural(f.rastro.declaraciones, "declaración", "declaraciones")} a la Contraloría en {plural(f.rastro.entidades, "entidad", "entidades")}
            {f.rastro.cargo ? `; la última, como ${f.rastro.cargo.toLowerCase()}${f.rastro.entidad ? ` en ${f.rastro.entidad}` : ""}` : ""}.
          </p>
          <Link href={`/app/personas/cargo/${f.rastro.codigo}`} prefetch={false} className={cn(ENLACE, "text-meta")}>
            Ver su rastro: cargos, visitas que hizo, empresas, planilla e informes de control
          </Link>
        </section>
      ) : null}
      {!f.cruces.length && !f.candidaturas.length && !f.rastro ? (
        <Nota>
          No encontramos su nombre en las candidaturas del JNE cargadas en Vigía (desde 2014) ni en las declaraciones juradas de intereses. Puede ser un nombre escrito de otra
          forma: no lo empatamos a la fuerza.
        </Nota>
      ) : (
        <Nota>
          {f.empate === "nombre"
            ? "Sus candidaturas y cruces se empataron por su nombre completo, idéntico y único en el JNE. Compruébalo en la fuente antes de citarlo."
            : f.empate === "documento"
              ? "Sus candidaturas y cruces se empataron por su documento en el JNE, que no mostramos. La declaración jurada, por su nombre completo."
              : "La declaración jurada se empató por su nombre completo."}
        </Nota>
      )}
    </div>
  );

  const fuentes = (
    <div className="space-y-3">
      <CabeceraPestana>De dónde sale cada dato de esta ficha.</CabeceraPestana>
      <ul className={cn(BLOQUE, "space-y-2")}>
        {(indice?.fuentes ?? []).map((x) => (
          <li key={x.url} className="text-meta">
            <EnlaceFuente href={x.url}>{x.nombre}</EnlaceFuente>
          </li>
        ))}
      </ul>
      {consultado ? <p className="text-micro text-mute">Consultado el {fechaConAnio(consultado)}.</p> : null}
    </div>
  );

  return (
    <Pagina className="space-y-5">
      <Migas items={[{ etiqueta: "Inicio", href: "/app" }, { etiqueta: "Congreso", href: "/app/congreso" }, { etiqueta: f.nombre }]} />
      <div className="grid gap-4 sm:grid-cols-[6rem_minmax(0,1fr)] sm:items-start">
        <FotoOficial src={f.foto} nombre={f.nombre} className="h-28 w-[5.5rem] text-seccion sm:h-[7.5rem] sm:w-24" />
        <EncabezadoPagina
          titulo={f.nombre}
          bajada={`${chipPeriodo(ultimo.clave)}${ultimo.partido ? `, ${ultimo.partido}` : ""}${ultimo.distrito ? `, ${porDistrito(ultimo.distrito)}` : ""}. ${
            f.periodos.length > 1 ? `Estuvo en ${f.periodos.length} periodos: ${f.periodos.map((p) => chipPeriodo(p.clave)).join(", ")}.` : ""
          }`}
          banderas={banderas.length ? <BanderasFicha banderas={banderas} etiqueta={`Cruces de ${f.nombre}`} /> : undefined}
        />
      </div>

      <section aria-label="Lo esencial" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icono: <CalendarRange size={16} aria-hidden />, v: numero(f.periodos.length), e: f.periodos.length === 1 ? "periodo" : "periodos" },
          { icono: <Vote size={16} aria-hidden />, v: votos ? numero(votos) : "Sin dato", e: "votos preferenciales (último)" },
          desde2021
            ? { icono: <FileText size={16} aria-hidden />, v: numero(totalAutor), e: totalLeyes ? `proyectos como autor, ${totalLeyes} llegaron a ley` : "proyectos como autor (desde 2021)" }
            : { icono: <Briefcase size={16} aria-hidden />, v: numero(f.empresas?.length ?? 0), e: f.empate ? "empresas suyas en el RNP" : "empresas: sin empate con el JNE" },
          desde2020
            ? { icono: <DoorOpen size={16} aria-hidden />, v: numero(f.visitas?.total ?? 0), e: "visitas a su despacho (desde 2020)" }
            : { icono: <Landmark size={16} aria-hidden />, v: chipPeriodo(f.periodos[0].clave), e: "su último periodo; los proyectos y votos de antes de 2021 están en la web del Congreso" },
        ].map((x) => (
          <div key={x.e} className="rounded-2xl border border-line bg-paper p-3 sm:p-4">
            <span className="flex items-center gap-1.5 text-mute">{x.icono}</span>
            <span className="mt-1 block font-display text-cifra font-bold tabular-nums text-ink">{x.v}</span>
            <span className="block text-micro leading-snug text-inkSoft">{x.e}</span>
          </div>
        ))}
      </section>

      <Pestanas
        fija
        etiqueta="Secciones de la ficha"
        activa={uno(sp?.seccion)}
        pestanas={[
          { clave: "linea", etiqueta: "Línea de tiempo", icono: <CalendarRange size={15} aria-hidden />, conteo: hitos.length || null, contenido: lineaTiempo },
          { clave: "periodos", etiqueta: "Periodos", icono: <Landmark size={15} aria-hidden />, conteo: f.periodos.length, contenido: periodos },
          { clave: "proyectos", etiqueta: "Proyectos", icono: <FileText size={15} aria-hidden />, conteo: totalAutor || null, contenido: proyectos },
          { clave: "votos", etiqueta: "Votos", icono: <Vote size={15} aria-hidden />, conteo: f.votaciones.length + (f.pleno?.votos.length ?? 0) || null, contenido: votaciones },
          ...(visitas ? [{ clave: "visitas", etiqueta: "Visitas", icono: <DoorOpen size={15} aria-hidden />, conteo: f.visitas?.total ?? null, contenido: visitas }] : []),
          { clave: "dinero", etiqueta: "Empresas y dinero", icono: <Briefcase size={15} aria-hidden />, conteo: (f.empresas?.length ?? 0) + (f.ordenes?.length ?? 0) || null, contenido: dinero },
          { clave: "vinculos", etiqueta: "Candidaturas y cruces", icono: <Flag size={15} aria-hidden />, conteo: senales.length || null, contenido: vinculos },
          { clave: "fuentes", etiqueta: "Fuentes", icono: <Library size={15} aria-hidden />, contenido: fuentes },
        ]}
      />
      <p className="flex items-center gap-1.5 text-micro text-mute">
        <ExternalLink size={12} aria-hidden />
        La foto y la ficha oficial son del Congreso de la República: aquí se enlazan, no se copian.
      </p>
    </Pagina>
  );
}
