"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { codigoValido, consultarConcesion, consultarFormas, estadoConcesion, sustanciaTexto, type ConcesionConForma, type ConcesionFicha } from "@/lib/naturaleza/catastro-minero";
import { DEPARTAMENTOS } from "@/lib/naturaleza/departamentos";
import { buscarConcesionesPorNombre, deConcesion, familia as leerFamilia, frasePolitica, indiceTitulares, titular as leerTitular, titularesDe, ESTADO_TITULAR, type ConcesionDeTitular, type Familia, type FilaIndiceFamilia, type FilaIndiceTitular, type Titular } from "@/lib/naturaleza/titulares";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { COLOR_EXTINGUIDA, COLOR_TITULADA, COLOR_TRAMITE, esc } from "../mapa/capas";
import { guardarUrl, leerUrl } from "../piezas/Volver";
import type { MapaBase } from "./useMapaBase";

/**
 * Buscar en el catastro minero (Gobserva Naturaleza, 2026-12-01; el usuario: «falta más, tipo en mina, bosque, por
 * concesión, por persona, por empresa»). Un buscador sobre las 24 mil empresas y personas que tienen concesiones, sus
 * familias y los nombres de las concesiones (public/naturaleza/titulares-mineros, titulares_indice.py), con la lista de a
 * diez. Al elegir una empresa, una persona o una familia, el mapa dibuja todas sus concesiones (las formas se piden al
 * catastro del INGEMMET desde el navegador, de a 80) pintadas por su estado; al elegir una concesión, la suya y quién la
 * pidió. Las personas, con el apellido materno tapado, como en Vigía.
 */

type Que = "empresas" | "personas" | "familias" | "concesiones";
type Elegido = { k: "t"; id: number } | { k: "f"; id: number } | { k: "c"; codigo: string };
type Estado = ConcesionDeTitular[1];
const POR_PAGINA = 10;
const TOPE_FORMAS = 400;
const n = (v: number) => v.toLocaleString("es-PE");
const ha = (v: number) => `${n(Math.round(v))} ha`;
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const rgb = (c: readonly number[]) => `rgb(${c.join(" ")})`;
const COLOR_ESTADO: Record<Estado, string> = { T: rgb(COLOR_TITULADA), R: rgb(COLOR_TRAMITE), E: rgb(COLOR_EXTINGUIDA), O: "rgb(230 140 255)" };
/** La letra de estado de una leyenda del catastro («TITULADO» → T). */
const letraEstado = (leyenda: string): Estado => (/TITUL/i.test(leyenda) ? "T" : /TR[AÁ]MITE/i.test(leyenda) ? "R" : /EXTIN/i.test(leyenda) ? "E" : "O");

function Paginas({ total, pagina, alCambiar }: { total: number; pagina: number; alCambiar: (p: number) => void }) {
  const ultima = Math.max(0, Math.ceil(total / POR_PAGINA) - 1);
  if (ultima === 0) return null;
  const boton = "nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/60 disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" disabled={pagina === 0} onClick={() => alCambiar(pagina - 1)} className={boton}>
        <IconoPixel nombre="flecha" tamano={9} className="rotate-180" /> Anteriores
      </button>
      <span className="font-mono text-micro tabular-nums text-inkSoft">
        {n(pagina * POR_PAGINA + 1)} a {n(Math.min(total, (pagina + 1) * POR_PAGINA))} de {n(total)}
      </span>
      <button type="button" disabled={pagina >= ultima} onClick={() => alCambiar(pagina + 1)} className={boton}>
        Siguientes <IconoPixel nombre="flecha" tamano={9} />
      </button>
    </div>
  );
}

function Fila({ titulo, detalle, cifra, color, activa, alTocar, alPasar, accion }: { titulo: ReactNode; detalle: ReactNode; cifra: ReactNode; color?: string; activa?: boolean; alTocar: () => void; alPasar?: (dentro: boolean) => void; accion?: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={activa}
        onClick={alTocar}
        onMouseEnter={() => alPasar?.(true)}
        onMouseLeave={() => alPasar?.(false)}
        className={cn("nat-boton w-full rounded-xl border px-3 py-2.5 text-left", activa ? "border-granate bg-granate-50" : "border-line bg-paper hover:border-granate/50 hover:bg-paperSoft")}
      >
        <span className="flex items-start gap-2.5">
          {color ? <span aria-hidden className="mt-1.5 h-3 w-3 shrink-0 rounded-[3px] border border-black/40" style={{ backgroundColor: color }} /> : null}
          <span className="min-w-0 flex-1">
            <span className="block break-words text-dato font-semibold leading-snug text-ink">{titulo}</span>
            <span className="block text-micro leading-relaxed text-inkSoft">{detalle}</span>
          </span>
          <span className="shrink-0 font-mono text-meta font-bold tabular-nums text-ink">{cifra}</span>
        </span>
      </button>
      {accion}
    </li>
  );
}

const volverBoton = (alTocar: () => void, texto = "Volver a la búsqueda") => (
  <button type="button" onClick={alTocar} className="nat-boton inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/60">
    <IconoPixel nombre="flecha" tamano={10} className="rotate-180 text-granate" /> {texto}
  </button>
);

export function BuscarMineria({ mb, base }: { mb: MapaBase | null; base: string }) {
  const [indice, setIndice] = useState<{ t: FilaIndiceTitular[]; f: FilaIndiceFamilia[] } | null | "error">(null);
  const [texto, setTexto] = useState("");
  const [que, setQue] = useState<Que>("empresas");
  const [orden, setOrden] = useState<"n" | "ha">("n");
  const [pagina, setPagina] = useState(0);
  const [porNombre, setPorNombre] = useState<[string, string[]][]>([]);
  const [elegido, setElegido] = useState<Elegido | null>(() => {
    const t = Number(leerUrl("titular"));
    const f = Number(leerUrl("familia"));
    const c = leerUrl("concesion");
    return t ? { k: "t", id: t } : f ? { k: "f", id: f } : c && codigoValido(c) ? { k: "c", codigo: c.toUpperCase() } : null;
  });

  useEffect(() => {
    let vivo = true;
    indiceTitulares()
      .then((d) => vivo && setIndice(d))
      .catch(() => vivo && setIndice("error"));
    return () => {
      vivo = false;
    };
  }, []);
  const q = sinTildes(texto.trim());
  useEffect(() => {
    let vivo = true;
    if (q.length < 2) {
      setPorNombre([]);
      return;
    }
    const t = window.setTimeout(() => {
      buscarConcesionesPorNombre(texto, 60)
        .then((r) => vivo && setPorNombre(r))
        .catch(() => undefined);
    }, 200);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPagina(0), [que, q, orden]);

  const ix = indice && indice !== "error" ? indice : null;
  const listas = useMemo(() => {
    const filtra = <T,>(l: T[], nombre: (x: T) => string) => (q ? l.filter((x) => sinTildes(nombre(x)).includes(q)) : l);
    const ord = <T,>(l: T[], nn: (x: T) => number, hh: (x: T) => number) => (orden === "n" ? l : [...l].sort((a, b) => hh(b) - hh(a)));
    const empresas = ix ? ord(filtra(ix.t.filter((x) => x[2] === "e"), (x) => x[1]), (x) => x[3], (x) => x[4]) : [];
    const personas = ix ? ord(filtra(ix.t.filter((x) => x[2] === "p"), (x) => x[1]), (x) => x[3], (x) => x[4]) : [];
    const familias = ix ? ord(filtra(ix.f, (x) => x[1]), (x) => x[3], (x) => x[4]) : [];
    return { empresas, personas, familias };
  }, [ix, q, orden]);
  const codigoEscrito = codigoValido(texto.trim()) ? texto.trim().toUpperCase() : null;
  const cuenta: Record<Que, number> = { empresas: listas.empresas.length, personas: listas.personas.length, familias: listas.familias.length, concesiones: porNombre.length + (codigoEscrito ? 1 : 0) };
  // Al escribir, si la pestaña de ahora queda vacía y otra tiene resultados, se pasa a esa.
  useEffect(() => {
    if (!q || cuenta[que] > 0) return;
    const otra = (["empresas", "personas", "familias", "concesiones"] as Que[]).find((k) => cuenta[k] > 0);
    if (otra) setQue(otra);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cuenta.empresas, cuenta.personas, cuenta.familias, cuenta.concesiones]);

  const elegir = (e: Elegido | null) => {
    setElegido(e);
    guardarUrl({ titular: e?.k === "t" ? e.id : null, familia: e?.k === "f" ? e.id : null, concesion: e?.k === "c" ? e.codigo : null });
  };

  if (elegido?.k === "t") return <VistaTitular id={elegido.id} mb={mb} base={base} alVolver={() => elegir(null)} alElegir={elegir} />;
  if (elegido?.k === "f") return <VistaFamilia id={elegido.id} mb={mb} base={base} alVolver={() => elegir(null)} alElegir={elegir} />;
  if (elegido?.k === "c") return <VistaConcesion codigo={elegido.codigo} mb={mb} base={base} alVolver={() => elegir(null)} alElegir={elegir} />;

  const pestanas: { k: Que; t: string }[] = [
    { k: "empresas", t: "Empresas" },
    { k: "personas", t: "Personas" },
    { k: "familias", t: "Familias" },
    { k: "concesiones", t: "Concesiones" },
  ];
  const pagina10 = <T,>(l: T[]) => l.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);

  return (
    <div className="space-y-3">
      <div className="relative">
        <label htmlFor="mineria-buscar" className="sr-only">
          Buscar una empresa, una persona, una familia o una concesión minera
        </label>
        <IconoPixel nombre="explorar" tamano={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-granate" />
        <input
          id="mineria-buscar"
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Empresa, persona, familia o concesión"
          autoComplete="off"
          className="min-h-12 w-full rounded-xl border-2 border-line bg-paper pl-10 pr-10 text-cuerpo text-ink placeholder:text-mute focus:border-granate focus:outline-none"
        />
        {texto ? (
          <button type="button" onClick={() => setTexto("")} aria-label="Borrar la búsqueda" className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-inkSoft hover:bg-paperSoft hover:text-ink">
            <IconoPixel nombre="cerrar" tamano={12} />
          </button>
        ) : null}
      </div>
      {codigoEscrito ? (
        <button type="button" onClick={() => elegir({ k: "c", codigo: codigoEscrito })} className="nat-boton flex min-h-11 w-full items-center gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper">
          <IconoPixel nombre="mineria" tamano={14} /> Ver la concesión {codigoEscrito} en el mapa
        </button>
      ) : null}

      <div role="tablist" aria-label="Qué buscar" className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-paperSoft p-1">
        {pestanas.map((x) => (
          <button key={x.k} type="button" role="tab" aria-selected={que === x.k} onClick={() => setQue(x.k)} className={cn("nat-boton min-h-12 rounded-lg px-1 text-micro font-semibold leading-tight", que === x.k ? "bg-paper text-ink shadow-sm" : "text-inkSoft hover:text-ink")}>
            <span className="block font-display text-dato font-bold tabular-nums">{x.k === "concesiones" && !q ? "Por nombre" : n(cuenta[x.k])}</span>
            {x.t}
          </button>
        ))}
      </div>

      {indice === null ? <p className="animate-pulse rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Cargando las 24 mil empresas y personas con concesiones…</p> : null}
      {indice === "error" ? <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">No se pudo cargar la lista de titulares. Recarga la página.</p> : null}

      {ix && que !== "concesiones" ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 text-micro leading-snug text-inkSoft" aria-live="polite">
              {q ? (
                <>
                  <b className="font-semibold text-ink">{n(cuenta[que])}</b> con «{texto.trim()}».
                </>
              ) : que === "personas" ? (
                "Las personas, con el apellido materno tapado. De más a menos."
              ) : que === "familias" ? (
                "Dos a nueve personas con los mismos dos apellidos (casi siempre hermanos). De más a menos."
              ) : (
                "De más a menos. Toca una y el mapa dibuja todas sus concesiones."
              )}
            </p>
            <label className="shrink-0">
              <span className="sr-only">Ordenar</span>
              <select value={orden} onChange={(e) => setOrden(e.target.value as "n" | "ha")} className="min-h-9 rounded-lg border border-line bg-paper px-2 text-micro text-ink focus:border-granate focus:outline-none">
                <option value="n">Más concesiones</option>
                <option value="ha">Más hectáreas</option>
              </select>
            </label>
          </div>
          <ol className="grid gap-1.5">
            {que === "familias"
              ? pagina10(listas.familias).map((f) => <Fila key={f[0]} titulo={`Familia ${f[1]}`} detalle={`${n(f[2])} personas con los mismos dos apellidos. ${ha(f[4])}`} cifra={n(f[3])} alTocar={() => elegir({ k: "f", id: f[0] })} />)
              : pagina10(que === "empresas" ? listas.empresas : listas.personas).map((t) => (
                  <Fila key={t[0]} titulo={t[1]} detalle={`${t[2] === "e" ? "Empresa" : "Persona natural"}. ${n(t[5])} tituladas, ${n(t[6])} en trámite. ${ha(t[4])}${t[7] ? ". Tiene familia con concesiones" : ""}`} cifra={n(t[3])} alTocar={() => elegir({ k: "t", id: t[0] })} />
                ))}
          </ol>
          {cuenta[que] ? <Paginas total={cuenta[que]} pagina={pagina} alCambiar={setPagina} /> : <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Nadie con ese nombre en esta lista. Prueba con otra palabra o en otra pestaña.</p>}
        </>
      ) : null}

      {que === "concesiones" ? (
        q.length < 2 ? (
          <p className="rounded-xl bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">Escribe el nombre de una concesión («Puñuncito», «Tía María») o su código de nueve a doce cifras. Los nombres que parecen de una persona no se publican.</p>
        ) : porNombre.length ? (
          <>
            <ol className="grid gap-1.5">
              {pagina10(porNombre).map(([nombre, codigos]) => (
                <Fila key={nombre} titulo={nombre} detalle={codigos.length === 1 ? `Código ${codigos[0]}` : `${n(codigos.length)} concesiones con este nombre: ${codigos.slice(0, 3).join(", ")}${codigos.length > 3 ? "…" : ""}`} cifra={<IconoPixel nombre="flecha" tamano={11} className="text-granate" />} alTocar={() => elegir({ k: "c", codigo: codigos[0] })} />
              ))}
            </ol>
            <Paginas total={porNombre.length} pagina={pagina} alCambiar={setPagina} />
          </>
        ) : (
          <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Ninguna concesión publicada empieza o contiene «{texto.trim()}».</p>
        )
      ) : null}

      <p className="text-micro leading-relaxed text-mute">Del catastro del INGEMMET. Una concesión es un derecho a explorar o explotar, no una mina en operación. Las personas van con el apellido materno tapado; nunca su documento.</p>
    </div>
  );
}

/** Dibuja en el mapa las concesiones de una lista y devuelve el estado de la carga. Resalta la que se pasa. */
function useFormasEnMapa(mb: MapaBase | null, codigos: string[] | null, resaltada: string | null, base: string, filtro: Estado | null) {
  const [formas, setFormas] = useState<ConcesionConForma[] | null>(null);
  const [error, setError] = useState(false);
  const capas = useRef(new Map<string, Leaflet.Polygon>());
  const clave = codigos?.join(",") ?? "";
  useEffect(() => {
    if (!codigos?.length) {
      setFormas(codigos ? [] : null);
      return;
    }
    let vivo = true;
    setFormas([]);
    setError(false);
    consultarFormas(codigos, TOPE_FORMAS, (parcial) => vivo && setFormas(parcial))
      .then((x) => vivo && setFormas(x))
      .catch(() => vivo && setError(true));
    return () => {
      vivo = false;
    };
  }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps

  // El dibujo: cada concesión con el color de su estado; tocarla abre su globo con la ficha.
  useEffect(() => {
    if (!mb || !formas?.length) return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup();
    const m = new Map<string, Leaflet.Polygon>();
    for (const f of formas) {
      const e = letraEstado(f.leyenda);
      if (filtro && e !== filtro) continue;
      const color = COLOR_ESTADO[e];
      const pol = L.polygon(
        f.anillos.map((a) => a.map(([lon, lat]) => [lat, lon] as [number, number])),
        { pane: "bordes", color, weight: 1.6, fillColor: color, fillOpacity: 0.32 },
      ).bindPopup(`<p class="nat-popup-t">Concesión ${esc(f.codigo)}</p><div class="nat-popup-datos"><span><b>${esc(ESTADO_TITULAR[e])}</b>estado</span><span><b>${ha(f.ha)}</b>superficie</span><span><b>${f.pedido ? f.pedido.slice(0, 4) : "Sin dato"}</b>año del pedido</span></div><a class="nat-popup-a nat-popup-ficha" href="${rutaEn(base, `/concesiones-mineras/${encodeURIComponent(f.codigo)}?desde=mineria`)}">Ver su ficha</a>`, { className: "nat-popup", maxWidth: 290, minWidth: 240 });
      pol.addTo(grupo);
      m.set(f.codigo, pol);
    }
    capas.current = m;
    grupo.addTo(mapa);
    return () => {
      grupo.remove();
      capas.current = new Map();
    };
  }, [mb, formas, base, filtro]);
  // Encuadra cuando termina de llegar (o con el primer lote, si es lo único).
  const enMapa = formas?.length ?? 0;
  useEffect(() => {
    if (!mb || !formas?.length) return;
    const pts = formas.flatMap((f) => f.anillos.flat()).map(([lon, lat]) => [lat, lon] as [number, number]);
    if (pts.length) mb.mapa.flyToBounds(mb.L.latLngBounds(pts), { padding: [40, 40], maxZoom: 13, duration: 0.7 });
    if (window.innerWidth < 1024) mb.mapa.getContainer().scrollIntoView({ behavior: "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, enMapa > 0, enMapa === Math.min(TOPE_FORMAS, codigos?.length ?? 0)]);
  useEffect(() => {
    for (const [c, p] of capas.current) {
      if (!resaltada) p.setStyle({ weight: 1.6, fillOpacity: 0.32, opacity: 1 });
      else if (c === resaltada) {
        p.setStyle({ weight: 4, fillOpacity: 0.6, opacity: 1 });
        p.bringToFront();
      } else p.setStyle({ weight: 1, fillOpacity: 0.12, opacity: 0.5 });
    }
  }, [resaltada, formas]);
  const ir = (codigo: string) => {
    const p = capas.current.get(codigo);
    if (p && mb) {
      mb.mapa.flyToBounds(p.getBounds(), { padding: [60, 60], maxZoom: 14, duration: 0.7 });
      p.openPopup();
    }
  };
  return { formas, error, ir };
}

/** La lista de concesiones de un titular o una familia, con filtro por estado, de a diez, ligada al mapa. */
function ListaConcesiones({ concesiones, mb, base }: { concesiones: ConcesionDeTitular[]; mb: MapaBase | null; base: string }) {
  const [filtro, setFiltro] = useState<Estado | null>(null);
  const [pagina, setPagina] = useState(0);
  const [resaltada, setResaltada] = useState<string | null>(null);
  const ordenadas = useMemo(() => [...concesiones].sort((a, b) => (b[3] ?? 0) - (a[3] ?? 0) || b[2] - a[2]), [concesiones]);
  const codigos = useMemo(() => ordenadas.map((c) => c[0]), [ordenadas]);
  const { formas, error, ir } = useFormasEnMapa(mb, codigos, resaltada, base, filtro);
  const lista = filtro ? ordenadas.filter((c) => c[1] === filtro) : ordenadas;
  useEffect(() => setPagina(0), [filtro]);
  const cuantas = (e: Estado) => concesiones.filter((c) => c[1] === e).length;
  const tope = Math.min(TOPE_FORMAS, codigos.length);
  return (
    <div className="space-y-2">
      <p className={cn("rounded-xl border px-3 py-2 text-micro leading-snug", error ? "border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)] text-ink" : "border-line bg-paperSoft text-inkSoft")} aria-live="polite">
        {error
          ? "El catastro del INGEMMET no respondió: la lista está, pero no se pudo dibujar en el mapa. Prueba en un momento."
          : formas && formas.length >= tope
            ? `En el mapa ${n(formas.length)} ${formas.length === 1 ? "concesión" : "concesiones"}${codigos.length > TOPE_FORMAS ? ` (las ${n(TOPE_FORMAS)} más recientes de ${n(codigos.length)})` : ""}. Toca una en la lista o en el mapa.`
            : `Dibujando sus concesiones en el mapa: ${n(formas?.length ?? 0)} de ${n(tope)}…`}
      </p>
      <div role="group" aria-label="Estado" className="grid grid-cols-4 gap-1 rounded-lg bg-paperSoft p-1">
        {(
          [
            [null, "Todas", concesiones.length],
            ["T", "Tituladas", cuantas("T")],
            ["R", "En trámite", cuantas("R")],
            ["E", "Extinguidas", cuantas("E")],
          ] as const
        ).map(([k, t, v]) => (
          <button key={t} type="button" aria-pressed={filtro === k} disabled={!v && filtro !== k} onClick={() => setFiltro(k)} className={cn("nat-boton min-h-10 rounded-md px-1 text-micro font-semibold leading-tight disabled:opacity-40", filtro === k ? "bg-granate text-paper" : "text-ink hover:bg-paper")}>
            {k ? <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-[2px] border border-black/40" style={{ backgroundColor: COLOR_ESTADO[k] }} /> : null}
            {t} <span className="font-mono font-normal opacity-75">{n(v)}</span>
          </button>
        ))}
      </div>
      <ol className="grid gap-1.5">
        {lista.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map((c) => (
          <Fila
            key={c[0]}
            titulo={<span className="font-mono">{c[0]}</span>}
            detalle={`${ESTADO_TITULAR[c[1]]}${c[3] ? `, pedida en ${c[3]}` : ""}${c[4] && DEPARTAMENTOS[c[4]] ? `. ${DEPARTAMENTOS[c[4]]}` : ""}`}
            cifra={ha(c[2])}
            color={COLOR_ESTADO[c[1]]}
            activa={resaltada === c[0]}
            alTocar={() => ir(c[0])}
            alPasar={(dentro) => setResaltada(dentro ? c[0] : null)}
            accion={
              <a href={rutaEn(base, `/concesiones-mineras/${encodeURIComponent(c[0])}?desde=mineria`)} className="mt-0.5 inline-flex min-h-8 items-center gap-1 px-1 text-micro font-semibold text-granate hover:underline">
                Su ficha <IconoPixel nombre="flecha" tamano={9} />
              </a>
            }
          />
        ))}
      </ol>
      <Paginas total={lista.length} pagina={pagina} alCambiar={setPagina} />
    </div>
  );
}

function Cifras({ items }: { items: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-1.5">
      {items.map(([v, e]) => (
        <div key={e} className="min-w-0 rounded-lg border border-line bg-paper px-2.5 py-1.5">
          <dd className="font-display text-dato font-bold tabular-nums text-ink">{v}</dd>
          <dt className="text-micro leading-snug text-inkSoft">{e}</dt>
        </div>
      ))}
    </dl>
  );
}

function VistaTitular({ id, mb, base, alVolver, alElegir }: { id: number; mb: MapaBase | null; base: string; alVolver: () => void; alElegir: (e: Elegido) => void }) {
  const [t, setT] = useState<Titular | null | "cargando" | "error">("cargando");
  useEffect(() => {
    let vivo = true;
    setT("cargando");
    leerTitular(id)
      .then((x) => vivo && setT(x))
      .catch(() => vivo && setT("error"));
    return () => {
      vivo = false;
    };
  }, [id]);
  if (t === "cargando") return <div className="space-y-3">{volverBoton(alVolver)}<p className="animate-pulse rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Cargando…</p></div>;
  if (!t || t === "error") return <div className="space-y-3">{volverBoton(alVolver)}<p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">No encontramos a este titular.</p></div>;
  return (
    <div className="space-y-3">
      {volverBoton(alVolver)}
      <header className="rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
        <h3 className="break-words font-display text-bloque font-bold leading-tight text-ink">{t.nombre}</h3>
        <p className="mt-0.5 text-micro text-inkSoft">{t.tipo === "e" ? "Empresa" : "Persona natural, con el apellido materno tapado"}. Pidió concesiones {t.desde && t.hasta ? (t.desde === t.hasta ? `en ${t.desde}` : `de ${t.desde} a ${t.hasta}`) : "en años sin dato"}.</p>
        <div className="mt-2.5">
          <Cifras items={[[n(t.n), "concesiones a su nombre"], [ha(t.ha), "vigentes"], [n(t.tituladas), "tituladas"], [n(t.en_tramite), "en trámite"]]} />
        </div>
        {t.departamentos.length ? (
          <p className="mt-2 flex flex-wrap gap-1">
            {t.departamentos.map((d) => (
              <span key={d} className="rounded-md bg-paper px-2 py-0.5 text-micro font-semibold text-ink">
                {DEPARTAMENTOS[d] ?? d}
              </span>
            ))}
          </p>
        ) : null}
      </header>
      {t.sancion ? (
        <a href={rutaEn(base, `/quien-incumple?ver=${t.sancion.oefa >= t.sancion.osinfor && t.sancion.oefa >= t.sancion.serfor ? "contaminacion" : t.sancion.osinfor >= t.sancion.serfor ? "bosques" : "forestal"}&q=${encodeURIComponent(t.sancion.nombre)}&desde=mineria`)} className="nat-boton flex items-start gap-2.5 rounded-xl border border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)] p-3">
          <IconoPixel nombre="alerta" tamano={15} className="mt-0.5 shrink-0 text-[rgb(var(--nat-fuego))]" />
          <span className="min-w-0 text-micro leading-snug text-ink">
            <b className="block text-dato font-semibold">También tiene sanciones ambientales</b>
            {[t.sancion.oefa ? `${n(t.sancion.oefa)} del OEFA` : null, t.sancion.osinfor ? `${n(t.sancion.osinfor)} del OSINFOR` : null, t.sancion.serfor ? `${n(t.sancion.serfor)} del SERFOR` : null].filter(Boolean).join(", ")}, como {t.sancion.nombre}.
          </span>
        </a>
      ) : null}
      {t.politica ? (
        <p className="rounded-xl border border-[rgb(var(--nat-oro)/0.6)] bg-[rgb(var(--nat-oro)/0.1)] p-3 text-micro leading-snug text-ink">
          <b className="block text-dato font-semibold">En la política</b>
          {frasePolitica(t.politica)}. Por su nombre completo, en la ONPE.
        </p>
      ) : null}
      {t.familia ? (
        <button type="button" onClick={() => alElegir({ k: "f", id: t.familia! })} className="nat-boton flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 text-left text-meta font-semibold text-ink hover:border-granate/60">
          Ver a su familia: las concesiones de quienes comparten sus dos apellidos <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-granate" />
        </button>
      ) : null}
      <ListaConcesiones concesiones={t.concesiones ?? []} mb={mb} base={base} />
    </div>
  );
}

function VistaFamilia({ id, mb, base, alVolver, alElegir }: { id: number; mb: MapaBase | null; base: string; alVolver: () => void; alElegir: (e: Elegido) => void }) {
  const [f, setF] = useState<Familia | null | "cargando">("cargando");
  const [miembros, setMiembros] = useState<Titular[]>([]);
  useEffect(() => {
    let vivo = true;
    setF("cargando");
    leerFamilia(id)
      .then(async (x) => {
        if (!vivo) return;
        setF(x);
        if (x) setMiembros((await Promise.all(x.miembros.map((m) => leerTitular(m.id)))).filter((m): m is Titular => !!m));
      })
      .catch(() => vivo && setF(null));
    return () => {
      vivo = false;
    };
  }, [id]);
  const todas = useMemo(() => miembros.flatMap((m) => m.concesiones ?? []), [miembros]);
  if (f === "cargando") return <div className="space-y-3">{volverBoton(alVolver)}<p className="animate-pulse rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Cargando…</p></div>;
  if (!f) return <div className="space-y-3">{volverBoton(alVolver)}<p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">No encontramos a esta familia.</p></div>;
  return (
    <div className="space-y-3">
      {volverBoton(alVolver)}
      <header className="rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
        <h3 className="font-display text-bloque font-bold leading-tight text-ink">Familia {f.rotulo}</h3>
        <p className="mt-0.5 text-micro text-inkSoft">{n(f.personas)} personas con los mismos dos apellidos; el materno va tapado. Casi siempre son hermanos.</p>
        <div className="mt-2.5">
          <Cifras items={[[n(f.n), "concesiones entre todos"], [ha(f.ha), "vigentes"]]} />
        </div>
      </header>
      <div>
        <p className="text-micro font-semibold text-ink">Quiénes son</p>
        <ul className="mt-1 grid gap-1.5">
          {f.miembros.map((m) => (
            <Fila key={m.id} titulo={m.nombre} detalle="Persona natural" cifra={n(m.n)} alTocar={() => alElegir({ k: "t", id: m.id })} />
          ))}
        </ul>
      </div>
      {miembros.length ? <ListaConcesiones concesiones={todas} mb={mb} base={base} /> : <p className="animate-pulse rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Juntando sus concesiones…</p>}
    </div>
  );
}

function VistaConcesion({ codigo, mb, base, alVolver, alElegir }: { codigo: string; mb: MapaBase | null; base: string; alVolver: () => void; alElegir: (e: Elegido) => void }) {
  const [c, setC] = useState<ConcesionFicha | null | "cargando" | "error">("cargando");
  const [nombre, setNombre] = useState<string | null>(null);
  const [quienes, setQuienes] = useState<Titular[] | null>(null);
  useEffect(() => {
    let vivo = true;
    setC("cargando");
    consultarConcesion(codigo)
      .then((x) => vivo && setC(x))
      .catch(() => vivo && setC("error"));
    deConcesion(codigo)
      .then((x) => vivo && setNombre(x.nombre))
      .catch(() => undefined);
    titularesDe(codigo)
      .then((x) => vivo && setQuienes(x))
      .catch(() => vivo && setQuienes([]));
    return () => {
      vivo = false;
    };
  }, [codigo]);
  const ficha = typeof c === "object" && c ? c : null;
  useEffect(() => {
    if (!mb || !ficha?.anillos.length) return;
    const { L, mapa } = mb;
    const color = COLOR_ESTADO[letraEstado(ficha.leyenda)];
    const pol = L.polygon(
      ficha.anillos.map((a) => a.map(([lon, lat]) => [lat, lon] as [number, number])),
      { pane: "bordes", color, weight: 3, fillColor: color, fillOpacity: 0.4 },
    ).addTo(mapa);
    mapa.flyToBounds(pol.getBounds(), { padding: [60, 60], maxZoom: 14, duration: 0.7 });
    if (window.innerWidth < 1024) mapa.getContainer().scrollIntoView({ behavior: "smooth", block: "start" });
    return () => {
      pol.remove();
    };
  }, [mb, ficha]);
  if (c === "cargando") return <div className="space-y-3">{volverBoton(alVolver)}<p className="animate-pulse rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Preguntando al catastro del INGEMMET…</p></div>;
  if (!ficha) return <div className="space-y-3">{volverBoton(alVolver)}<p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">{c === "error" ? "El catastro del INGEMMET no respondió. Prueba en un momento." : `El catastro no tiene una concesión con el código ${codigo}.`}</p></div>;
  const e = estadoConcesion(ficha.leyenda);
  return (
    <div className="space-y-3">
      {volverBoton(alVolver)}
      <header className="rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
        <h3 className="break-words font-display text-bloque font-bold leading-tight text-ink">{nombre ?? `Concesión ${codigo}`}</h3>
        <p className="mt-0.5 font-mono text-micro text-inkSoft">{codigo}</p>
        <div className="mt-2.5">
          <Cifras
            items={[
              [e.texto, "estado"],
              [ha(ficha.ha), `minería ${sustanciaTexto(ficha.sustancia)}`],
              [ficha.pedido ? ficha.pedido.slice(0, 4) : "Sin dato", "año del pedido"],
              [[ficha.distrito, ficha.departamento].filter(Boolean).join(", ") || "Sin dato", "dónde"],
            ]}
          />
        </div>
      </header>
      <div>
        <p className="text-micro font-semibold text-ink">Quién la pidió</p>
        {quienes === null ? (
          <p className="mt-1 animate-pulse text-micro text-inkSoft">Buscando…</p>
        ) : quienes.length ? (
          <ul className="mt-1 grid gap-1.5">
            {quienes.map((t) => (
              <Fila key={t.id} titulo={t.nombre} detalle={`${t.tipo === "e" ? "Empresa" : "Persona natural"}. Toca para ver todas sus concesiones en el mapa`} cifra={n(t.n)} alTocar={() => alElegir({ k: "t", id: t.id })} />
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-micro text-inkSoft">El catastro no trae su titular.</p>
        )}
      </div>
      <a href={rutaEn(base, `/concesiones-mineras/${encodeURIComponent(codigo)}?desde=mineria`)} className="nat-boton flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper">
        Abrir su ficha: expediente, alrededor y satélite <IconoPixel nombre="flecha" tamano={11} />
      </a>
    </div>
  );
}
