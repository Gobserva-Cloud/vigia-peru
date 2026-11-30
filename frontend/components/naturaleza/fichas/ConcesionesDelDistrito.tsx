"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { rutaEn } from "@/lib/gobserva";
import { VISOR_INGEMMET, consultarConcesionesLugar, estadoConcesion, sustanciaTexto, type ConcesionEnLista } from "@/lib/naturaleza/catastro-minero";
import { quienPideEn, type QuienPide } from "@/lib/naturaleza/titulares";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";

type Estado = "todas" | "tituladas" | "tramite" | "extinguidas";
const ES: Record<Exclude<Estado, "todas">, (l: string) => boolean> = {
  tituladas: (l) => /TITUL/.test(l),
  tramite: (l) => /TR[AÁ]MITE/.test(l),
  extinguidas: (l) => /EXTIN/.test(l),
};
// Los colores del mapa de minería (mapa/capas.ts): titulada amarilla, petitorio celeste, extinguida gris.
const COLOR: Record<Exclude<Estado, "todas">, string> = { tituladas: "bg-[rgb(255_200_60)]", tramite: "bg-[rgb(120_200_255)]", extinguidas: "bg-inkSoft/40" };
const n = (v: number) => v.toLocaleString("es-PE", { maximumFractionDigits: 0 });
const POR_PAGINA = 10;

/**
 * Las concesiones mineras de un distrito, una por una (Gobserva Naturaleza, 2026-11-30; el usuario: «una plataforma
 * detallada y con datos»). Se piden al catastro del INGEMMET cuando la caja llega a la pantalla (no antes): cuántas hay
 * por estado, cuándo llegaron los pedidos año por año (tocar un año filtra) y la lista de diez en diez, cada una con su
 * ficha. Sin titulares ni nombres de concesión.
 */
export function ConcesionesDelDistrito({ ubigeo, lugar, base }: { ubigeo: string; lugar: string; base: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const [lista, setLista] = useState<ConcesionEnLista[] | "esperando" | "buscando" | "error">("esperando");
  const [estado, setEstado] = useState<Estado>("todas");
  const [anio, setAnio] = useState<string | null>(null);
  const [orden, setOrden] = useState<"recientes" | "grandes">("recientes");
  const [pagina, setPagina] = useState(1);
  const [quien, setQuien] = useState<QuienPide | null>(null);
  useEffect(() => {
    if (!Array.isArray(lista)) return;
    let vivo = true;
    quienPideEn(ubigeo)
      .then((q) => vivo && setQuien(q))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [ubigeo, lista]);

  useEffect(() => {
    const el = caja.current;
    if (!el || lista !== "esperando") return;
    const pedir = () => {
      setLista("buscando");
      consultarConcesionesLugar(ubigeo)
        .then(setLista)
        .catch(() => setLista("error"));
    };
    if (!("IntersectionObserver" in window)) return pedir();
    const o = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) {
        o.disconnect();
        pedir();
      }
    }, { rootMargin: "300px" });
    o.observe(el);
    return () => o.disconnect();
  }, [ubigeo, lista]);

  const todas = Array.isArray(lista) ? lista : [];
  const cuentas = useMemo(() => {
    const c = { tituladas: { n: 0, ha: 0 }, tramite: { n: 0, ha: 0 }, extinguidas: { n: 0, ha: 0 } };
    for (const x of todas) for (const k of Object.keys(ES) as (keyof typeof ES)[]) if (ES[k](x.leyenda)) (c[k].n++, (c[k].ha += x.ha));
    return c;
  }, [todas]);
  // Los pedidos por año, apilados por estado; los años viejos con poco van juntos.
  const anios = useMemo(() => {
    const m = new Map<string, Record<keyof typeof ES, number>>();
    for (const x of todas) {
      if (!x.pedido) continue;
      const a = x.pedido.slice(0, 4);
      const f = m.get(a) ?? { tituladas: 0, tramite: 0, extinguidas: 0 };
      for (const k of Object.keys(ES) as (keyof typeof ES)[]) if (ES[k](x.leyenda)) f[k]++;
      m.set(a, f);
    }
    const lista_ = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    return lista_.slice(-30);
  }, [todas]);
  const maxAnio = Math.max(1, ...anios.map(([, f]) => f.tituladas + f.tramite + f.extinguidas));

  const filtradas = todas.filter((x) => (estado === "todas" || ES[estado](x.leyenda)) && (!anio || x.pedido?.startsWith(anio)));
  // Las más recientes primero y las sin fecha al final (el catastro las pone primero).
  const ordenadas = [...filtradas].sort((a, b) => (orden === "grandes" ? b.ha - a.ha : (b.pedido ?? "").localeCompare(a.pedido ?? "")));
  const paginas = Math.max(1, Math.ceil(ordenadas.length / POR_PAGINA));
  const pag = Math.min(pagina, paginas);
  const visibles = ordenadas.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA);
  const cambiar = (f: () => void) => {
    f();
    setPagina(1);
  };

  if (!Array.isArray(lista)) {
    return (
      <div ref={caja} className="grid place-items-center rounded-xl border border-dashed border-line px-4 py-8 text-center" aria-live="polite">
        <IconoPixel nombre={lista === "error" ? "alerta" : "mineria"} tamano={22} className={cn("text-granate", lista === "buscando" && "animate-pulse")} />
        <p className="mt-2 text-meta text-inkSoft">
          {lista === "error" ? "El catastro del INGEMMET no respondió. Vuelve a cargar la página en un momento." : `Preguntando al catastro del INGEMMET por las concesiones de ${lugar}…`}
        </p>
        {lista === "error" ? (
          <button type="button" onClick={() => setLista("esperando")} className="nat-boton mt-3 inline-flex min-h-10 items-center rounded-xl border border-line px-3 text-meta font-semibold text-ink">
            Probar otra vez
          </button>
        ) : null}
      </div>
    );
  }
  if (!todas.length) return <p className="text-meta text-inkSoft">El catastro no registra concesiones mineras en {lugar}.</p>;

  return (
    <div ref={caja} className="space-y-4">
      <div role="group" aria-label="Filtrar por estado" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ["todas", "Todas", todas.length, todas.reduce((t, x) => t + x.ha, 0)],
            ["tituladas", "Tituladas", cuentas.tituladas.n, cuentas.tituladas.ha],
            ["tramite", "En trámite", cuentas.tramite.n, cuentas.tramite.ha],
            ["extinguidas", "Extinguidas", cuentas.extinguidas.n, cuentas.extinguidas.ha],
          ] as const
        ).map(([k, t, c, ha]) => {
          const on = estado === k;
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => cambiar(() => setEstado(k))} className={cn("nat-boton gs-mira rounded-xl border p-3 text-left", on ? "border-granate bg-granate-50 ring-1 ring-inset ring-granate/40" : "border-line bg-paper hover:border-granate/60")}>
              <span className="flex items-center gap-1.5 text-micro font-semibold text-inkSoft">
                {k !== "todas" ? <span aria-hidden className={cn("h-2.5 w-2.5 rounded-[2px]", COLOR[k])} /> : null}
                {t}
              </span>
              <span className="mt-1 block font-display text-cifra font-bold leading-none tabular-nums text-ink">{n(c)}</span>
              <span className="mt-1 block font-mono text-micro tabular-nums text-inkSoft">{n(ha)} ha</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-line p-3">
        <p className="flex flex-wrap items-baseline justify-between gap-2 text-dato font-semibold text-ink">
          Cuándo llegaron los pedidos
          <span className="text-micro font-normal text-inkSoft">{anio ? `Sólo ${anio}. Tócalo otra vez para ver todos.` : "Toca un año para ver sus concesiones."}</span>
        </p>
        <ol className="mt-3 flex h-36 items-end gap-[3px]">
          {anios.map(([a, f]) => {
            const total = f.tituladas + f.tramite + f.extinguidas;
            const on = anio === a;
            return (
              <li key={a} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                <button type="button" aria-pressed={on} onClick={() => cambiar(() => setAnio(on ? null : a))} title={`${a}: ${total} pedidos`} className={cn("nat-boton group flex h-full w-full flex-col items-center justify-end gap-1", anio && !on && "opacity-45 hover:opacity-100")}>
                  <span className="sr-only">
                    {a}: {total} pedidos
                  </span>
                  <span aria-hidden className={cn("flex w-full flex-col-reverse overflow-hidden rounded-t-sm", on && "ring-2 ring-ink")} style={{ height: `${Math.max(4, (total / maxAnio) * 100)}%` }}>
                    {(Object.keys(ES) as (keyof typeof ES)[]).map((k) => (f[k] ? <span key={k} className={cn("block w-full", COLOR[k])} style={{ height: `${(f[k] / total) * 100}%` }} /> : null))}
                  </span>
                  <span aria-hidden className={cn("font-mono text-micro tabular-nums", on ? "font-bold text-ink" : "text-inkSoft")}>
                    {a.slice(2)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-micro text-mute">Los últimos {anios.length} años con pedidos; el año va abreviado (25 es 2025). Cada barra se pinta por el estado de hoy.</p>
      </div>

      {quien?.top.length ? (
        <div className="rounded-xl border border-line p-3">
          <p className="flex flex-wrap items-baseline justify-between gap-2 text-dato font-semibold text-ink">
            Quién pide aquí
            <span className="text-micro font-normal text-inkSoft">{n(quien.titulares)} titulares en {lugar}. Las personas, con el apellido materno tapado.</span>
          </p>
          <ol className="mt-2 grid gap-1.5 md:grid-cols-2">
            {quien.top.map((x, i) => (
              <li key={x.id}>
                <Link href={rutaEn(base, `/concesiones-mineras/titulares?t=${x.id}`)} className="nat-boton gs-mira group block rounded-lg border border-line px-2.5 py-1.5 hover:border-granate/60">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-meta font-semibold text-ink group-hover:text-granate">
                      <span className="mr-1 font-mono text-micro text-inkSoft">{i + 1}</span>
                      {x.nombre}
                    </span>
                    <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{x.n}</span>
                  </span>
                  <span className="block text-micro text-inkSoft">
                    {x.tipo === "e" ? "Empresa" : "Persona natural"}
                    {x.total > x.n ? `, ${n(x.total)} en todo el país` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          {quien.familias.length ? (
            <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-micro text-inkSoft">
              Familias con concesiones aquí:
              {quien.familias.map((f) => (
                <Link key={f.id} href={rutaEn(base, `/concesiones-mineras/titulares?f=${f.id}`)} className="nat-boton inline-flex min-h-8 items-center gap-1 rounded-lg border border-line px-2 font-semibold text-ink hover:border-granate/60">
                  {f.rotulo} <span className="font-mono text-inkSoft">{f.n}</span>
                </Link>
              ))}
            </p>
          ) : null}
        </div>
      ) : null}

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-meta text-inkSoft">
            <b className="font-semibold text-ink">{n(filtradas.length)}</b> {filtradas.length === 1 ? "concesión" : "concesiones"}
            {estado !== "todas" || anio ? " con el filtro" : ""}. Cada una abre su ficha.
          </p>
          <div role="group" aria-label="Orden" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-paperSoft p-1">
            {(
              [
                ["recientes", "Más recientes"],
                ["grandes", "Más grandes"],
              ] as const
            ).map(([k, t]) => (
              <button key={k} type="button" aria-pressed={orden === k} onClick={() => cambiar(() => setOrden(k))} className={cn("nat-boton min-h-9 rounded-lg px-3 text-micro font-semibold", orden === k ? "bg-granate text-paper" : "text-ink hover:bg-paper")}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <ul key={`${estado}-${anio}-${orden}-${pag}`} className="nat-entra grid gap-1.5 md:grid-cols-2">
          {visibles.map((x) => {
            const e = estadoConcesion(x.leyenda);
            const k = (Object.keys(ES) as (keyof typeof ES)[]).find((y) => ES[y](x.leyenda));
            return (
              <li key={x.codigo}>
                <Link href={rutaEn(base, `/concesiones-mineras/${x.codigo}?desde=distritos`)} className="nat-boton gs-mira group flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paper px-3 py-2 hover:border-granate/60">
                  <span aria-hidden className={cn("h-3 w-3 shrink-0 rounded-[2px]", k ? COLOR[k] : "bg-line")} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-dato font-semibold tabular-nums text-ink group-hover:text-granate">{x.codigo}</span>
                    <span className="block truncate text-micro text-inkSoft">
                      {k === "tituladas" ? "Titulada" : k === "tramite" ? "En trámite" : k === "extinguidas" ? "Extinguida" : e.texto}, {sustanciaTexto(x.sustancia)}
                      {x.pedido ? `, ${x.pedido.slice(0, 4)}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-mono text-micro font-bold tabular-nums text-ink">{n(x.ha)} ha</span>
                  <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-granate transition-transform duration-150 group-hover:translate-x-0.5" />
                </Link>
              </li>
            );
          })}
        </ul>
        {paginas > 1 ? (
          <nav aria-label="Páginas de concesiones" className="mt-3 flex items-center justify-between gap-2">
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
      </div>
      <p className="text-micro leading-relaxed text-mute">
        Catastro Minero del{" "}
        <a href={VISOR_INGEMMET} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
          INGEMMET
        </a>
        , consultado ahora. Una concesión es un derecho, no una mina en operación. Sin nombres de titulares.
      </p>
    </div>
  );
}
