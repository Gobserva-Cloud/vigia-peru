"use client";

import { useEffect, useState } from "react";
import { fechaLarga, haceCuanto } from "@/lib/naturaleza/formato";
import { CALIFICACION, SIDEMCAT_FICHA, SIDEMCAT_PDF, SIDEMCAT_PDF_VIGENCIA, expediente, resoluciones, vigencia, type Expediente, type Resolucion, type Vigencia } from "@/lib/naturaleza/sidemcat";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { Chip, type Tono } from "../piezas/ui";

const VISIBLES = 10;

/** «TIT-TITULADO(CONCESION)» → «Titulado (concesión)»; «PETITORIO (D.LEG. 708)» → «Petitorio (D. Leg. 708)». */
function bonito(s: string | null): string | null {
  if (!s) return null;
  const sin = s.replace(/^[A-Z]{2,4}\s*-\s*/, "").replace(/\s*\(\s*/g, " (").replace(/\s*\)/g, ")");
  // El SIDEMCAT escribe sin tildes: se ponen las de las palabras que más salen en sus estados y resoluciones.
  const t = sin
    .toLowerCase()
    .replace(/([a-z])([cs])ion(es)?\b/g, (_, a: string, cs: string, es?: string) => `${a}${cs}${es ? "iones" : "ión"}`)
    .replace(/\btramite/g, "trámite")
    .replace(/\btitulo\b/g, "título")
    .replace(/\btecnic/g, "técnic")
    .replace(/\bjuridic/g, "jurídic")
    .replace(/\bpublic(a|o|as|os)\b/g, "públic$1")
    .replace(/\bexpidase/g, "expídase")
    .replace(/\bremitase/g, "remítase")
    .replace(/\bpubliquese/g, "publíquese")
    .replace(/\bnotifiquese/g, "notifíquese")
    .replace(/\barchivese/g, "archívese")
    .replace(/\bdeclarese/g, "declárese")
    .replace(/\bcomuniquese/g, "comuníquese")
    .replace(/\bminimo/g, "mínimo")
    .replace(/\bultim/g, "últim")
    .replace(/\bareas?\b/g, (x) => (x === "areas" ? "áreas" : "área"))
    .replace(/d\.\s*leg\.\s*/g, "D. Leg. ")
    .replace(/d\.\s*s\.\s*/g, "D. S. ");
  const u = t.charAt(0).toUpperCase() + t.slice(1);
  return u === "Trámite" ? "En trámite" : u;
}

/** Lo que hace cada unidad del INGEMMET con el expediente, en palabras. */
const UNIDADES: [RegExp, string, string][] = [
  [/^DCM\s*-\s*UNIDAD LEGAL/i, "Unidad Legal de Concesiones Mineras", "Revisa que el pedido cumpla la ley: plazos, publicaciones, oposiciones."],
  [/^DCM\s*-\s*UNIDAD T[EÉ]CNICA/i, "Unidad Técnica de Concesiones Mineras", "Revisa el área pedida en el mapa: coordenadas y superposiciones."],
  [/^DCM/i, "Dirección de Concesiones Mineras", "La que tramita y otorga las concesiones."],
  [/^DDV/i, "Dirección de Derecho de Vigencia", "La que lleva los pagos anuales y las penalidades."],
  [/^DC\b|CATASTRO/i, "Dirección de Catastro Minero", "La que lleva el mapa oficial de las concesiones."],
  [/^UADA|ARCHIVO/i, "Archivo central", "El expediente está archivado: el trámite de esta etapa terminó."],
  [/^PRES|PRESIDENCIA/i, "Presidencia del INGEMMET", "Firma las resoluciones que cierran el trámite."],
  [/CONSEJO DE MINER/i, "Consejo de Minería", "Resuelve las apelaciones contra lo que decidió el INGEMMET."],
];
function unidadEnPalabras(u: string | null): { nombre: string; que: string | null } | null {
  if (!u) return null;
  const m = UNIDADES.find(([r]) => r.test(u));
  return m ? { nombre: m[1], que: m[2] } : { nombre: bonito(u) ?? u, que: null };
}

/** «US$      2,700.00» → { moneda: "US$", valor: 2700 }. */
function monto(s: string | null): { moneda: string; valor: number } | null {
  if (!s) return null;
  const m = /^\s*([^\d\s-]+)?\s*(-?[\d,]+(?:\.\d+)?)/.exec(s);
  return m ? { moneda: (m[1] ?? "").trim() || "US$", valor: Number(m[2].replace(/,/g, "")) } : null;
}
const dinero = (x: { moneda: string; valor: number } | null) => (x ? `${x.moneda} ${x.valor.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "Sin dato");
const numeroResolucion = (s: string) => (/\d/.test(s) ? s : null);

interface Datos {
  exp: Expediente | null | "error";
  res: Resolucion[] | "error";
  vig: Vigencia[] | "error";
}

function Cargando() {
  return (
    <div aria-live="polite" className="grid gap-2 sm:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl border border-line bg-paperSoft" />
      ))}
      <p className="text-meta text-inkSoft sm:col-span-3">Preguntando al SIDEMCAT del INGEMMET…</p>
    </div>
  );
}

function Tarjeta({ valor, etiqueta, nota, tono = "neutro", icono }: { valor: string; etiqueta: string; nota?: string | null; tono?: Tono; icono: "normas" | "ubicacion" | "mineria" }) {
  return (
    <div className={cn("min-w-0 rounded-xl border p-3", tono === "acento" ? "border-granate/40 bg-granate-50" : tono === "oro" ? "border-[rgb(var(--nat-oro)/0.45)] bg-[rgb(var(--nat-oro)/0.08)]" : tono === "fuego" ? "border-[rgb(var(--nat-fuego)/0.45)] bg-[rgb(var(--nat-fuego)/0.08)]" : "border-line bg-paperSoft")}>
      <p className="flex items-center gap-1.5 text-micro font-semibold text-inkSoft">
        <IconoPixel nombre={icono} tamano={12} className="text-granate" /> {etiqueta}
      </p>
      <p className="mt-1 font-display text-dato font-bold leading-snug text-ink [overflow-wrap:anywhere]">{valor}</p>
      {nota ? <p className="mt-1 text-micro leading-snug text-inkSoft">{nota}</p> : null}
    </div>
  );
}

function Resoluciones({ lista }: { lista: Resolucion[] }) {
  const [todas, setTodas] = useState(false);
  if (!lista.length) return <p className="mt-2 text-meta text-inkSoft">Todavía no tiene resoluciones publicadas. Un pedido nuevo recibe la primera cuando el INGEMMET lo evalúa.</p>;
  const ver = todas ? lista : lista.slice(0, VISIBLES);
  return (
    <>
      <ol className="relative mt-3 space-y-3">
        <span aria-hidden className="absolute bottom-2 left-[0.55rem] top-2 w-px bg-line" />
        {ver.map((r, i) => {
          const num = numeroResolucion(r.numero);
          return (
            <li key={`${r.numero}-${r.fecha}-${i}`} className="relative flex gap-3">
              <span aria-hidden className={cn("relative z-[1] mt-1 h-[1.15rem] w-[1.15rem] shrink-0 rounded-full border-2", i === 0 ? "border-granate bg-granate" : "border-granate/50 bg-paper")} />
              <div className="min-w-0">
                <p className="text-dato font-semibold leading-snug text-ink">{bonito(r.decision) ?? "Resolución"}</p>
                <p className="mt-0.5 text-micro text-inkSoft">
                  {r.fecha ? <span className="font-mono tabular-nums text-ink">{fechaLarga(r.fecha)}</span> : "Sin fecha"}
                  {num ? <span className="ml-2 font-mono">{num}</span> : null}
                </p>
                {r.notificacion || r.publicacion ? (
                  <p className="mt-0.5 text-micro text-mute">
                    {r.notificacion ? `Notificada el ${fechaLarga(r.notificacion)}` : ""}
                    {r.notificacion && r.publicacion ? "; " : ""}
                    {r.publicacion ? `${r.notificacion ? "p" : "P"}ublicada el ${fechaLarga(r.publicacion)}` : ""}.
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {lista.length > VISIBLES ? (
        <button type="button" onClick={() => setTodas((v) => !v)} className="nat-boton mt-3 inline-flex min-h-9 items-center rounded-lg border border-line px-3 text-micro font-semibold text-ink hover:border-granate/60">
          {todas ? "Ver menos" : `Ver las ${lista.length}`}
        </button>
      ) : null}
    </>
  );
}

function PagosVigencia({ lista }: { lista: Vigencia[] }) {
  if (!lista.length) return <p className="mt-2 text-meta text-inkSoft">El INGEMMET no registra pagos de vigencia para este código.</p>;
  const filas = lista.map((v) => ({ ...v, d: monto(v.deuda), p: monto(v.pagado), s: monto(v.saldo) }));
  const debe = filas.filter((f) => (f.s?.valor ?? 0) > 0.004);
  const deuda = debe.reduce((a, f) => a + (f.s?.valor ?? 0), 0);
  const moneda = filas[0].d?.moneda ?? "US$";
  // Si paga todos los años con la misma calificación, se dice una vez arriba; si cambió, va en cada año.
  const califs = [...new Set(filas.map((f) => f.calificacion).filter(Boolean))] as string[];
  const unaCalif = califs.length === 1 ? califs[0] : null;
  return (
    <>
      <p className={cn("mt-2 inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-meta font-semibold", debe.length ? "bg-[rgb(var(--nat-fuego)/0.12)] text-[rgb(var(--nat-fuego))]" : "bg-granate-50 text-granate")}>
        {debe.length ? <IconoPixel nombre="alerta" tamano={13} /> : null}
        {debe.length ? `Debe ${dinero({ moneda, valor: deuda })} de ${debe.length} ${debe.length === 1 ? "año" : "años"}` : `Al día en ${filas.length === 1 ? "el año registrado" : `los ${filas.length} años registrados`}`}
      </p>
      {unaCalif ? <p className="mt-2 text-micro text-inkSoft">Paga como {CALIFICACION[unaCalif] ?? unaCalif}.</p> : null}
      <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-paper">
        {filas.map((f) => {
          const frac = f.d && f.d.valor > 0 ? Math.min(1, (f.p?.valor ?? 0) / f.d.valor) : 1;
          const falta = (f.s?.valor ?? 0) > 0.004;
          return (
            <li key={f.anio} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2">
              <span className="font-mono text-dato font-bold tabular-nums text-ink">{f.anio}</span>
              <span className="min-w-0">
                <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-[rgb(var(--nat-fuego)/0.22)]">
                  <span className="block h-full rounded-full bg-granate" style={{ width: `${frac * 100}%` }} />
                </span>
                <span className="mt-0.5 block truncate text-micro tabular-nums text-inkSoft">
                  Pagó {dinero(f.p)} de {dinero(f.d)}
                  {f.calificacion && !unaCalif ? `, ${CALIFICACION[f.calificacion] ?? f.calificacion}` : ""}
                </span>
              </span>
              <span className={cn("text-right font-mono text-micro font-semibold tabular-nums", falta ? "text-[rgb(var(--nat-fuego))]" : "text-granate")}>{falta ? `debe ${dinero(f.s)}` : "pagado"}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-micro leading-relaxed text-mute">
        Cada año el titular paga por hectárea para mantener su derecho: US$ 3 en el régimen general, US$ 1 si es pequeño productor y US$ 0.50 si es artesanal. Si deja de pagar dos años, la concesión puede caducar. El INGEMMET muestra los últimos cinco años.
      </p>
    </>
  );
}

/**
 * El expediente de una concesión en el INGEMMET (Gobserva Naturaleza, 2026-12-01; el usuario, con el ejemplo de otro
 * sitio: «¿podemos expandir esta información?»): situación, estado, dónde está el expediente y desde cuándo, sus
 * resoluciones y sus pagos de derecho de vigencia, de la API pública del SIDEMCAT (lib/naturaleza/sidemcat.ts), preguntada
 * desde el navegador al abrir la ficha. Los PDF oficiales se enlazan: traen el nombre y el domicilio del titular.
 */
export function ExpedienteIngemmet({ codigo, hoy }: { codigo: string; hoy: string }) {
  const [d, setD] = useState<Datos | null>(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    let vivo = true;
    setD(null);
    Promise.allSettled([expediente(codigo), resoluciones(codigo), vigencia(codigo)]).then(([a, b, c]) => {
      if (!vivo) return;
      setD({ exp: a.status === "fulfilled" ? a.value : "error", res: b.status === "fulfilled" ? b.value : "error", vig: c.status === "fulfilled" ? c.value : "error" });
    });
    return () => {
      vivo = false;
    };
  }, [codigo, vuelta]);

  const enlaces = (
    <div className="mt-4 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2">
        <a href={SIDEMCAT_FICHA(codigo)} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60 hover:bg-paperSoft">
          <IconoPixel nombre="explorar" tamano={13} className="text-granate" /> Ver el expediente en el SIDEMCAT
        </a>
        <a href={SIDEMCAT_PDF(codigo)} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60 hover:bg-paperSoft">
          <IconoPixel nombre="descargar" tamano={13} className="text-granate" /> Resumen oficial (PDF)
        </a>
        <a href={SIDEMCAT_PDF_VIGENCIA(codigo)} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60 hover:bg-paperSoft">
          <IconoPixel nombre="descargar" tamano={13} className="text-granate" /> Pagos y penalidades (PDF)
        </a>
      </div>
      <p className="mt-2 text-micro leading-relaxed text-mute">Los PDF son copias informativas del INGEMMET y traen el nombre y el domicilio del titular; por eso aquí sólo están enlazados.</p>
    </div>
  );

  if (!d) return <Cargando />;
  const todoFallo = d.exp === "error" && d.res === "error" && d.vig === "error";
  if (todoFallo)
    return (
      <div>
        <p className="text-meta text-inkSoft">El SIDEMCAT del INGEMMET no respondió. A veces se demora; vuelve a intentarlo en un momento.</p>
        <button type="button" onClick={() => setVuelta((v) => v + 1)} className="nat-boton mt-2 inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60">
          <IconoPixel nombre="flecha" tamano={11} className="text-granate" /> Volver a preguntar
        </button>
        {enlaces}
      </div>
    );

  const exp = d.exp !== "error" ? d.exp : null;
  const u = unidadEnPalabras(exp?.unidad ?? null);
  const desde = exp?.desde ? haceCuanto(exp.desde, hoy) : null;
  const estado = bonito(exp?.estado ?? null);
  const tonoEstado: Tono = /TIT/i.test(exp?.estado ?? "") ? "oro" : /TRA/i.test(exp?.estado ?? "") ? "acento" : /EXT|CAD|ARCH|CANC/i.test(exp?.estado ?? "") ? "fuego" : "neutro";

  return (
    <div>
      {exp ? (
        <div className="grid gap-2 sm:grid-cols-3">
          <Tarjeta icono="mineria" etiqueta="Estado del derecho" valor={estado ?? "Sin dato"} nota={exp.situacion ? `Situación: ${bonito(exp.situacion)?.toLowerCase()}` : null} tono={tonoEstado} />
          <Tarjeta icono="ubicacion" etiqueta="Dónde está el expediente" valor={u?.nombre ?? "Sin dato"} nota={u?.que ?? null} />
          <Tarjeta icono="normas" etiqueta="Ahí desde" valor={exp.desde ? fechaLarga(exp.desde) : "Sin dato"} nota={desde ? `${desde.texto[0].toUpperCase()}${desde.texto.slice(1)}${exp.tipo ? `. Tipo: ${bonito(exp.tipo)?.toLowerCase().replace("d. leg.", "D. Leg.")}` : ""}.` : null} />
        </div>
      ) : (
        <p className="text-meta text-inkSoft">{d.exp === "error" ? "El SIDEMCAT no devolvió el estado del expediente." : "El SIDEMCAT no encuentra un expediente con este código."}</p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="min-w-0">
          <p className="flex items-center gap-2 text-dato font-semibold text-ink">
            <IconoPixel nombre="normas" tamano={14} className="text-granate" /> Sus resoluciones
            {Array.isArray(d.res) && d.res.length ? <Chip>{d.res.length}</Chip> : null}
          </p>
          {d.res === "error" ? <p className="mt-2 text-meta text-inkSoft">No llegaron las resoluciones.</p> : <Resoluciones lista={d.res} />}
        </section>
        <section className="min-w-0">
          <p className="flex items-center gap-2 text-dato font-semibold text-ink">
            <IconoPixel nombre="fuentes" tamano={14} className="text-granate" /> Derecho de vigencia
          </p>
          {d.vig === "error" ? <p className="mt-2 text-meta text-inkSoft">No llegaron los pagos de vigencia.</p> : <PagosVigencia lista={d.vig} />}
        </section>
      </div>
      {enlaces}
    </div>
  );
}
