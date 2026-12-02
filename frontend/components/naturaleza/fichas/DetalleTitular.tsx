"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { rutaEn } from "@/lib/gobserva";
import { consultarCentros } from "@/lib/naturaleza/catastro-minero";
import { hectareas } from "@/lib/naturaleza/formato";
import { ESTADO_TITULAR, frasePolitica, familia as leerFamilia, titular as leerTitular, titularesDe, type Familia, type Titular } from "@/lib/naturaleza/titulares";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { FormaMapa, LeyendaForma } from "./FormaMapa";

const n = (v: number) => v.toLocaleString("es-PE");
const COLOR: Record<string, string> = { T: "bg-[rgb(255_200_60)]", R: "bg-[rgb(120_200_255)]", E: "bg-inkSoft/40", O: "bg-inkSoft/40" };
const POR_PAGINA = 25;

/** El nombre de un titular con lo que es: empresa, o persona natural con el apellido materno tapado. */
export function NombreTitular({ t, className }: { t: Pick<Titular, "nombre" | "tipo">; className?: string }) {
  return (
    <span className={cn("min-w-0", className)}>
      <span className="font-semibold text-ink [overflow-wrap:anywhere]">{t.nombre}</span>{" "}
      <span className="whitespace-nowrap text-micro font-normal text-inkSoft">{t.tipo === "e" ? "empresa" : "persona natural, apellido materno tapado"}</span>
    </span>
  );
}

/**
 * Un titular de concesiones mineras, entero (Gobserva Naturaleza, 2026-11-30; el usuario: «la idea es capturar cuántas
 * concesiones pide, si hay clanes familiares»): cuántas tiene y en qué estado, cuántas hectáreas vigentes, cuándo las pidió
 * (año por año), en qué regiones, su familia si la hay y la lista de sus concesiones, cada una con su ficha.
 */
export function DetalleTitular({ id, base, departamentos }: { id: number; base: string; departamentos: Record<string, string> }) {
  const [t, setT] = useState<Titular | null | "cargando" | "error">("cargando");
  const [fam, setFam] = useState<Familia | null>(null);
  const [pagina, setPagina] = useState(1);
  const [estado, setEstado] = useState<"todas" | "T" | "R" | "E">("todas");
  useEffect(() => {
    let vivo = true;
    setT("cargando");
    setFam(null);
    setPagina(1);
    leerTitular(id)
      .then((x) => {
        if (!vivo) return;
        setT(x);
        if (x?.familia) leerFamilia(x.familia).then((f) => vivo && setFam(f)).catch(() => undefined);
      })
      .catch(() => vivo && setT("error"));
    return () => {
      vivo = false;
    };
  }, [id]);

  const cs = useMemo(() => (typeof t === "object" && t ? (t.concesiones ?? []) : []), [t]);
  // Dónde están: el centro de cada concesión, pedido al catastro (hasta 400, las más nuevas).
  const [centros, setCentros] = useState<Record<string, [number, number]> | null>(null);
  useEffect(() => {
    setCentros(null);
    if (!cs.length) return;
    let vivo = true;
    consultarCentros(cs.map((c) => c[0]))
      .then((x) => vivo && setCentros(x))
      .catch(() => vivo && setCentros({}));
    return () => {
      vivo = false;
    };
  }, [cs]);
  const anios = useMemo(() => {
    const m = new Map<number, Record<string, number>>();
    for (const c of cs) if (c[3]) m.set(c[3], { ...(m.get(c[3]) ?? {}), [c[1]]: (m.get(c[3])?.[c[1]] ?? 0) + 1 });
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [cs]);
  if (t === "cargando") return <p className="animate-pulse text-meta text-inkSoft">Leyendo el catastro de este titular…</p>;
  if (t === "error" || !t) return <p className="text-meta text-inkSoft">No se encontró este titular en el catastro de hoy. Los números de titular cambian cuando se actualizan los datos.</p>;

  const filtradas = cs.filter((c) => estado === "todas" || c[1] === estado);
  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const pag = Math.min(pagina, paginas);
  const max = Math.max(1, ...anios.map(([, v]) => Object.values(v).reduce((s, x) => s + x, 0)));

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-paper">
      <header className="flex items-start gap-3 border-b border-line p-4 sm:p-5">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
          <IconoPixel nombre={t.tipo === "e" ? "mineria" : "quien"} tamano={22} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-seccion font-bold leading-tight text-ink [overflow-wrap:anywhere]">{t.nombre}</h3>
          <p className="mt-0.5 text-meta text-inkSoft">{t.tipo === "e" ? "Empresa o entidad (persona jurídica)" : "Persona natural: el apellido materno va tapado, como en Vigía"}</p>
        </div>
      </header>
      <dl className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4 sm:p-5">
        {(
          [
            [n(t.n), "concesiones en el catastro"],
            [n(t.tituladas), "tituladas"],
            [n(t.en_tramite), "pedidos en trámite"],
            [hectareas(t.ha), "vigentes, entre las dos"],
          ] as const
        ).map(([v, k]) => (
          <div key={k} className="rounded-xl border border-line bg-paperSoft px-3 py-2">
            <dd className="font-display text-bloque font-bold leading-tight tabular-nums text-ink">{v}</dd>
            <dt className="text-micro leading-snug text-inkSoft">{k}</dt>
          </div>
        ))}
      </dl>

      {anios.length ? (
        <section className="border-t border-line px-4 py-3.5 sm:px-5">
          <p className="text-dato font-semibold text-ink">Cuándo las pidió</p>
          <ol className="mt-2 flex h-24 items-end gap-[3px]">
            {anios.map(([a, v]) => {
              const total = Object.values(v).reduce((s, x) => s + x, 0);
              return (
                <li key={a} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${a}: ${total} pedidos`}>
                  <span className="sr-only">
                    {a}: {total} pedidos
                  </span>
                  <span aria-hidden className="flex w-full flex-col-reverse overflow-hidden rounded-t-[2px]" style={{ height: `${Math.max(5, (total / max) * 100)}%` }}>
                    {(["T", "R", "E", "O"] as const).map((k) => (v[k] ? <span key={k} className={cn("block w-full", COLOR[k])} style={{ height: `${(v[k] / total) * 100}%` }} /> : null))}
                  </span>
                </li>
              );
            })}
          </ol>
          <div aria-hidden className="mt-1 flex justify-between font-mono text-micro tabular-nums text-inkSoft">
            <span>{anios[0][0]}</span>
            <span>{anios[anios.length - 1][0]}</span>
          </div>
          {t.departamentos.length ? <p className="mt-2 text-micro text-inkSoft">Sobre todo en {t.departamentos.map((d) => departamentos[d] ?? d).join(", ")}.</p> : null}
        </section>
      ) : null}

      {centros && Object.keys(centros).length ? (
        <section className="border-t border-line px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-dato font-semibold text-ink">Dónde están</p>
            <Link href={rutaEn(base, `/mineria-ilegal?p=buscar&titular=${t.id}&desde=titulares`)} className="nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-granate px-3 text-micro font-semibold text-paper">
              <IconoPixel nombre="satelite" tamano={12} /> Verlas todas en el mapa
            </Link>
          </div>
          <FormaMapa
            descripcion={`Las concesiones de ${t.nombre} en el mapa del Perú`}
            minimo={8}
            margen={0.25}
            puntos={cs
              .filter((c) => centros[c[0]])
              .map((c) => ({ lon: centros[c[0]][0], lat: centros[c[0]][1], color: c[1] === "T" ? "rgb(255 200 60)" : c[1] === "R" ? "rgb(120 200 255)" : "rgb(190 190 190)", lado: 7, titulo: `${c[0]}: ${ESTADO_TITULAR[c[1]]}, ${Math.round(c[2])} ha` }))}
            className="mt-2 aspect-[3/2] w-full rounded-xl border border-line"
          />
          <LeyendaForma
            className="mt-2"
            items={[
              { color: "rgb(255 200 60)", texto: "titulada" },
              { color: "rgb(120 200 255)", texto: "en trámite" },
              { color: "rgb(190 190 190)", texto: "extinguida" },
            ]}
          />
          {cs.length > 400 ? <p className="mt-1 text-micro text-mute">Las 400 más nuevas de {n(cs.length)}.</p> : null}
        </section>
      ) : null}

      {t.politica ? (
        <section className="border-t border-line px-4 py-3.5 sm:px-5">
          <p className="flex items-center gap-2 text-dato font-semibold text-ink">
            <IconoPixel nombre="normas" tamano={14} className="text-granate" /> En la política
          </p>
          <p className="mt-1 text-meta leading-relaxed text-inkSoft">{frasePolitica(t.politica)}.</p>
          <p className="mt-1 text-micro leading-relaxed text-mute">Según lo declarado a la ONPE, cruzado por el nombre completo (descartados los nombres que la ONPE tiene con más de un documento). Aportar y postular son legales.</p>
        </section>
      ) : null}

      {t.sancion ? (
        <section className="border-t border-line px-4 py-3.5 sm:px-5">
          <p className="flex items-center gap-2 text-dato font-semibold text-ink">
            <IconoPixel nombre="alerta" tamano={14} className="text-[rgb(var(--nat-fuego))]" /> También fue sancionada
          </p>
          <p className="mt-1 text-meta leading-relaxed text-inkSoft">
            {(
              [
                ["oefa", "por el OEFA (fiscalización ambiental, datos hasta abril de 2024)"],
                ["osinfor", "por el OSINFOR (bosques)"],
                ["serfor", "en el registro del SERFOR"],
              ] as const
            )
              .filter(([k]) => t.sancion![k])
              .map(([k, txt]) => `${n(t.sancion![k])} ${t.sancion![k] === 1 ? "vez" : "veces"} ${txt}`)
              .join("; ")}
            . Se cruzan por el nombre.
          </p>
          <Link href={rutaEn(base, `/quien-incumple?q=${encodeURIComponent(t.sancion.nombre)}&ver=${t.sancion.oefa ? "contaminacion" : t.sancion.osinfor ? "bosques" : "forestal"}`)} className="nat-boton mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60">
            Ver sus sanciones <IconoPixel nombre="flecha" tamano={10} className="text-granate" />
          </Link>
        </section>
      ) : null}

      {fam ? (
        <section className="border-t border-line px-4 py-3.5 sm:px-5">
          <p className="flex items-center gap-2 text-dato font-semibold text-ink">
            <IconoPixel nombre="quien" tamano={14} className="text-granate" /> Su familia en el catastro
          </p>
          <p className="mt-1 text-meta leading-relaxed text-inkSoft">
            {fam.personas - 1 === 1 ? "Otra persona tiene" : `Otras ${n(fam.personas - 1)} personas tienen`} sus mismos dos apellidos: entre todos, {n(fam.n)} concesiones y {hectareas(fam.ha)} vigentes. Casi siempre son hermanos; puede ser coincidencia.
          </p>
          <Link href={rutaEn(base, `/concesiones-mineras/titulares?f=${fam.id}`)} scroll={false} className="nat-boton mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60">
            Ver la familia {fam.rotulo} <IconoPixel nombre="flecha" tamano={10} className="text-granate" />
          </Link>
        </section>
      ) : null}

      <section className="border-t border-line px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-dato font-semibold text-ink">Sus concesiones, una por una</p>
          <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1">
            {(
              [
                ["todas", "Todas"],
                ["T", "Tituladas"],
                ["R", "En trámite"],
                ["E", "Extinguidas"],
              ] as const
            ).map(([k, txt]) => (
              <button key={k} type="button" aria-pressed={estado === k} onClick={() => (setEstado(k), setPagina(1))} className={cn("nat-boton min-h-9 rounded-lg px-2.5 text-micro font-semibold", estado === k ? "bg-granate text-paper" : "border border-line text-ink hover:border-granate/60")}>
                {txt}
              </button>
            ))}
          </div>
        </div>
        <ul key={`${estado}-${pag}`} className="nat-entra mt-2 grid gap-1.5 md:grid-cols-2">
          {filtradas.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA).map((c) => (
            <li key={c[0]}>
              <Link href={rutaEn(base, `/concesiones-mineras/${c[0]}?desde=titulares`)} className="nat-boton gs-mira group flex min-h-12 items-center gap-2.5 rounded-xl border border-line bg-paper px-3 py-2 hover:border-granate/60">
                <span aria-hidden className={cn("h-3 w-3 shrink-0 rounded-[2px]", COLOR[c[1]])} />
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-dato font-semibold tabular-nums text-ink group-hover:text-granate">{c[0]}</span>
                  <span className="block truncate text-micro text-inkSoft">
                    {ESTADO_TITULAR[c[1]]}
                    {c[3] ? `, ${c[3]}` : ""}
                    {c[4] && departamentos[c[4]] ? `, ${departamentos[c[4]]}` : ""}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{n(Math.round(c[2]))} ha</span>
              </Link>
            </li>
          ))}
        </ul>
        {paginas > 1 ? (
          <nav aria-label="Páginas" className="mt-2 flex items-center justify-between gap-2">
            <button type="button" disabled={pag === 1} onClick={() => setPagina(pag - 1)} className="nat-boton inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-meta font-semibold text-ink disabled:opacity-40">
              <IconoPixel nombre="flecha" tamano={11} className="rotate-180 text-granate" /> Anteriores
            </button>
            <span className="font-mono text-micro tabular-nums text-inkSoft">
              {pag} de {paginas}
            </span>
            <button type="button" disabled={pag === paginas} onClick={() => setPagina(pag + 1)} className="nat-boton inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-meta font-semibold text-ink disabled:opacity-40">
              Siguientes <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
            </button>
          </nav>
        ) : null}
      </section>
    </article>
  );
}

/** Una familia: las personas con los mismos dos apellidos, cada una con cuántas concesiones tiene. */
export function DetalleFamilia({ id, base }: { id: number; base: string }) {
  const [f, setF] = useState<Familia | null | "cargando" | "error">("cargando");
  useEffect(() => {
    let vivo = true;
    setF("cargando");
    leerFamilia(id)
      .then((x) => vivo && setF(x))
      .catch(() => vivo && setF("error"));
    return () => {
      vivo = false;
    };
  }, [id]);
  if (f === "cargando") return <p className="animate-pulse text-meta text-inkSoft">Leyendo la familia…</p>;
  if (f === "error" || !f) return <p className="text-meta text-inkSoft">No se encontró esta familia en el catastro de hoy.</p>;
  const max = Math.max(1, ...f.miembros.map((m) => m.n));
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-paper">
      <header className="flex items-start gap-3 border-b border-line p-4 sm:p-5">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
          <IconoPixel nombre="quien" tamano={22} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-seccion font-bold leading-tight text-ink">Familia {f.rotulo}</h3>
          <p className="mt-0.5 text-meta text-inkSoft">
            {n(f.personas)} personas con los mismos dos apellidos: {n(f.n)} concesiones, {hectareas(f.ha)} vigentes y {n(f.en_tramite)} pedidos en trámite.
          </p>
        </div>
      </header>
      <ul className="space-y-1.5 p-4 sm:p-5">
        {f.miembros.map((m) => (
          <li key={m.id}>
            <Link href={rutaEn(base, `/concesiones-mineras/titulares?t=${m.id}`)} scroll={false} className="nat-boton gs-mira group block rounded-xl border border-line bg-paper px-3 py-2 hover:border-granate/60">
              <span className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-meta font-semibold text-ink group-hover:text-granate">{m.nombre}</span>
                <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{n(m.n)}</span>
              </span>
              <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                <span className="block h-full rounded-sm bg-[rgb(var(--nat-oro))]" style={{ width: `${(m.n / max) * 100}%` }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="border-t border-line px-4 py-3 text-micro leading-relaxed text-inkSoft sm:px-5">
        Se agrupan por los dos apellidos, pero sólo se muestra el paterno. Casi siempre son hermanos; dos personas pueden compartir apellidos por coincidencia. Tener concesiones es legal.
      </p>
    </article>
  );
}

/** Quién pidió una concesión: su titular o titulares, cuántas tiene cada uno y su familia. Para la ficha de la concesión. */
export function TitularesDeConcesion({ codigo, base }: { codigo: string; base: string }) {
  const [ts, setTs] = useState<Titular[] | null | "error">(null);
  const [fams, setFams] = useState<Record<number, Familia>>({});
  useEffect(() => {
    let vivo = true;
    titularesDe(codigo)
      .then(async (x) => {
        if (!vivo) return;
        setTs(x);
        const fs = await Promise.all(x.filter((t) => t.familia).map((t) => leerFamilia(t.familia!)));
        if (vivo) setFams(Object.fromEntries(fs.filter((f): f is Familia => !!f).map((f) => [f.id, f])));
      })
      .catch(() => vivo && setTs("error"));
    return () => {
      vivo = false;
    };
  }, [codigo]);
  if (ts === null) return <p className="animate-pulse text-meta text-inkSoft">Buscando al titular…</p>;
  if (ts === "error" || !ts.length) return <p className="text-meta text-inkSoft">El catastro no trae el titular de esta concesión.</p>;
  return (
    <ul className="space-y-2.5">
      {ts.map((t) => {
        const f = t.familia ? fams[t.familia] : null;
        return (
          <li key={t.id} className="rounded-xl border border-line bg-paperSoft p-3">
            <p className="text-meta leading-snug">
              <NombreTitular t={t} />
            </p>
            <p className="mt-1 text-micro leading-relaxed text-inkSoft">
              Tiene {n(t.n)} {t.n === 1 ? "concesión" : "concesiones"} en el catastro ({n(t.tituladas)} tituladas, {n(t.en_tramite)} en trámite), {hectareas(t.ha)} vigentes
              {t.desde && t.hasta && t.desde !== t.hasta ? `, pedidas de ${t.desde} a ${t.hasta}` : t.desde ? `, pedida en ${t.desde}` : ""}.
              {f ? ` ${f.personas - 1 === 1 ? "Otra persona comparte" : `Otras ${n(f.personas - 1)} personas comparten`} sus dos apellidos: ${n(f.n)} concesiones entre todos.` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {t.n > 1 ? (
                <Link href={rutaEn(base, `/concesiones-mineras/titulares?t=${t.id}`)} className="nat-boton inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-granate px-3 text-micro font-semibold text-paper">
                  Ver sus {n(t.n)} concesiones <IconoPixel nombre="flecha" tamano={10} />
                </Link>
              ) : null}
              {f ? (
                <Link href={rutaEn(base, `/concesiones-mineras/titulares?f=${f.id}`)} className="nat-boton inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-micro font-semibold text-ink hover:border-granate/60">
                  Su familia ({n(f.personas)} personas) <IconoPixel nombre="flecha" tamano={10} className="text-granate" />
                </Link>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
