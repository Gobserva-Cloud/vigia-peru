"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { RESPONSABLES } from "@/lib/naturaleza/responsables";
import { cn } from "@/lib/utils";
import { Responsables } from "../piezas/Responsables";
import { IconoPixel } from "../pixel/IconoPixel";
import { BarrasAnios } from "../marco/comun";
import { GEOBOSQUES, SERNANP, SERNANP_BORDES, capaArcgis, capasGeobosques, esc, huecoImagen } from "../mapa/capas";
import { Bloque, CifraViva } from "../piezas/Bloques";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { useMapaBase, volar } from "./useMapaBase";

/**
 * La app de áreas protegidas de Gobserva Naturaleza (2026-11-27, el usuario: «que se note tipo app»). El mapa: los bordes
 * del SERNANP y un punto por área en su centro, del tamaño de su superficie y del color de lo que pasa adentro (bosque
 * perdido en el año, minería ilegal o nada); de yapa, los sitios de minería ilegal y las alertas de Geobosques. El panel: la
 * lista con buscador y filtros (de diez en diez), el detalle del área elegida (tocar un punto o una fila lo abre y lleva el
 * mapa a su caja), por qué se pierde el bosque adentro y las capas.
 */

/** Colores fijos de los puntos: van sobre la imagen del satélite, no cambian con el modo. */
const COLOR = { deforestacion: "#ff7a3d", mineria: "#f4c94e", sin: "#8fe3a8", activo: "#ff4d4d" };

export interface AreaApp {
  codigo: string;
  nombre: string;
  categoria: string;
  ambito: string;
  hectareas: number;
  norma: string | null;
  fecha_norma: string | null;
  centro: [number, number];
  bbox: [number, number, number, number];
  departamentos: string[];
  def: { anio: number; ha: number; desde2001: number | null; porAnio: { anio: string; valor: number }[]; ultima: string | null } | null;
  mineria: number;
  focos: number;
  foto: { url: string; pagina: string; autor: string; licencia: string } | null;
  resumen: string | null;
}

export interface DatosAreas {
  areas: AreaApp[];
  sitios: { lon: number; lat: number; area: string | null; tipo: string; estado: string; lugar: string | null }[];
  totales: {
    areas: number;
    hectareas: number;
    porAmbito: { clave: string; areas: number; hectareas: number }[];
    def: { anio: number; ha: number; areasConHallazgos: number; areasMonitoreadas: number; hasta: string; porCausa: { causa: string; ha: number; poligonos: number }[] };
    mineria: { sitios: number; dentro: number };
  };
  nota: string;
  fuente: string;
  actualizado: string;
}

type Ver = "deforestacion" | "mineria" | "todas";
const AMBITOS: { clave: string; texto: string }[] = [
  { clave: "", texto: "Todas" },
  { clave: "nacional", texto: "Nacionales" },
  { clave: "regional", texto: "Regionales" },
  { clave: "privada", texto: "Privadas" },
  { clave: "zona_reservada", texto: "Zonas reservadas" },
];
const AMBITO_LARGO: Record<string, string> = { nacional: "Nacional", regional: "Regional", privada: "Privada", zona_reservada: "Zona reservada" };
const TAMANO = 10;

const formato = new Intl.NumberFormat("es-PE");
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function ha(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} millones de ha`;
  if (n >= 100) return `${formato.format(Math.round(n))} ha`;
  return `${n.toLocaleString("es-PE", { maximumFractionDigits: 1 })} ha`;
}
function haCorto(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} mill. ha`;
  return ha(n);
}
function fecha(iso: string | null): string {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}
const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

function colorDe(a: AreaApp): string {
  if ((a.def?.ha ?? 0) > 0) return COLOR.deforestacion;
  if (a.mineria > 0) return COLOR.mineria;
  return COLOR.sin;
}

export default function AppAreas({ datos, base, inicial }: { datos: DatosAreas; base: string; inicial: { ver: Ver; ambito: string; area: string | null } }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div);
  const t = datos.totales;
  const [ver, setVer] = useState<Ver>(inicial.ver);
  const [ambito, setAmbito] = useState(inicial.ambito);
  const [q, setQ] = useState("");
  const [pagina, setPagina] = useState(1);
  const [elegida, setElegida] = useState<string | null>(inicial.area);
  const [pestana, setPestana] = useState(inicial.area ? "detalle" : "lista");
  const [capas, setCapas] = useState({ puntos: true, bordes: true, sitios: false, alertas: false });
  const [leyendaAbierta, setLeyendaAbierta] = useState(false);
  const puntos = useRef<Map<string, Leaflet.CircleMarker>>(new Map());
  const capasRef = useRef<Partial<Record<"puntos" | "bordes" | "sitios" | "alertas", Leaflet.Layer>>>({});
  const elegidaRef = useRef(elegida);
  const porCodigo = useMemo(() => new Map(datos.areas.map((a) => [a.codigo, a])), [datos.areas]);
  const area = elegida ? porCodigo.get(elegida) ?? null : null;
  const maxHa = useMemo(() => Math.max(...datos.areas.map((a) => a.hectareas)), [datos.areas]);

  useEffect(() => {
    if (window.innerWidth >= 640) setLeyendaAbierta(true);
  }, []);

  const cuentas = useMemo(
    () => ({
      deforestacion: datos.areas.filter((a) => (a.def?.ha ?? 0) > 0).length,
      mineria: datos.areas.filter((a) => a.mineria > 0).length,
      todas: datos.areas.length,
    }),
    [datos.areas],
  );

  const lista = useMemo(() => {
    let l = datos.areas;
    if (ver === "deforestacion") l = l.filter((a) => (a.def?.ha ?? 0) > 0).sort((a, b) => (b.def?.ha ?? 0) - (a.def?.ha ?? 0));
    else if (ver === "mineria") l = l.filter((a) => a.mineria > 0).sort((a, b) => b.mineria - a.mineria);
    else l = l.filter((a) => !ambito || a.ambito === ambito).sort((a, b) => b.hectareas - a.hectareas);
    const n = normal(q.trim());
    if (n) l = l.filter((a) => normal(a.nombre).includes(n) || a.departamentos.some((d) => normal(d).includes(n)));
    return l;
  }, [datos.areas, ver, ambito, q]);
  const paginas = Math.max(1, Math.ceil(lista.length / TAMANO));
  const pag = Math.min(pagina, paginas);
  const visibles = lista.slice((pag - 1) * TAMANO, pag * TAMANO);
  const valor = (a: AreaApp) => (ver === "deforestacion" ? a.def?.ha ?? 0 : ver === "mineria" ? a.mineria : a.hectareas);
  const maxLista = Math.max(1, ...lista.map(valor));

  // Elegir un área: el mapa va a su caja y el panel abre su detalle.
  const elegir = (codigo: string, abrir = true) => {
    const a = porCodigo.get(codigo);
    if (!a) return;
    setElegida(codigo);
    if (abrir) setPestana("detalle");
    volar(mb, { caja: a.bbox, zoom: 11 });
  };
  const elegirRef = useRef(elegir);
  elegirRef.current = elegir;

  // Los puntos de las áreas.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    const ya = capasRef.current.puntos;
    if (capas.puntos && !ya) {
      const grupo = L.layerGroup([], { attribution: "Áreas protegidas: SERNANP" });
      const orden = [...datos.areas].sort((a, b) => b.hectareas - a.hectareas);
      for (const a of orden) {
        const m = L.circleMarker([a.centro[1], a.centro[0]], {
          pane: "puntos",
          radius: Math.max(4, Math.min(15, 4 + 11 * Math.sqrt(a.hectareas / maxHa))),
          color: "#0b1410",
          weight: 1.2,
          fillColor: colorDe(a),
          fillOpacity: 0.92,
        });
        m.bindTooltip(esc(a.nombre), { direction: "top", offset: [0, -6] });
        m.on("click", () => elegirRef.current(a.codigo));
        m.addTo(grupo);
        puntos.current.set(a.codigo, m);
      }
      capasRef.current.puntos = grupo.addTo(mapa);
    } else if (!capas.puntos && ya) {
      ya.remove();
      delete capasRef.current.puntos;
      puntos.current.clear();
    }
  }, [mb, capas.puntos, datos.areas, maxHa]);

  // El área elegida, con su anillo blanco.
  useEffect(() => {
    const antes = elegidaRef.current;
    if (antes && antes !== elegida) puntos.current.get(antes)?.setStyle({ color: "#0b1410", weight: 1.2 });
    if (elegida) puntos.current.get(elegida)?.setStyle({ color: "#ffffff", weight: 3 }).bringToFront();
    elegidaRef.current = elegida;
  }, [elegida, capas.puntos, mb]);

  // Abrir con un área elegida (?area=): el mapa va a ella al estar listo.
  const abierto = useRef(false);
  useEffect(() => {
    if (!mb || abierto.current || !inicial.area) return;
    abierto.current = true;
    const a = porCodigo.get(inicial.area);
    if (a) volar(mb, { caja: a.bbox, zoom: 11 });
  }, [mb, inicial.area, porCodigo]);

  // Los bordes, los sitios de minería y las alertas.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    const poner = (clave: "bordes" | "sitios" | "alertas", activa: boolean, crear: () => Leaflet.Layer) => {
      const ya = capasRef.current[clave];
      if (activa && !ya) capasRef.current[clave] = crear().addTo(mapa);
      if (!activa && ya) {
        ya.remove();
        delete capasRef.current[clave];
      }
    };
    poner("bordes", capas.bordes, () => capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "bordes", maxZoom: 15, opacity: 0.85, attribution: "Límites: SERNANP" }));
    poner("alertas", capas.alertas, () => capaArcgis(L, GEOBOSQUES, capasGeobosques, { pane: "capas", maxZoom: 15, attribution: "Alertas: Geobosques (MINAM)" }));
    poner("sitios", capas.sitios, () => {
      const grupo = L.layerGroup([], { attribution: "Sitios de minería: SERNANP" });
      for (const s of datos.sitios) {
        const activo = s.estado === "Activo";
        L.circleMarker([s.lat, s.lon], { pane: "puntos", radius: 4, color: activo ? "#ffffff" : "#1b1b1b", weight: 1.2, fillColor: activo ? COLOR.activo : "#ffffff", fillOpacity: 0.95 })
          .bindPopup(`<p class="nat-popup-t">${esc(s.tipo || "Minería ilegal")}</p><p class="nat-popup-d">${esc(s.estado)}${s.lugar ? `, ${esc(s.lugar)}` : ""}</p>${huecoImagen(s.lon, s.lat, s.tipo || "Minería ilegal")}<p class="nat-popup-d nat-popup-m">SERNANP</p>`, { className: "nat-popup", maxWidth: 290, minWidth: 262 })
          .addTo(grupo);
      }
      return grupo;
    });
  }, [mb, capas.bordes, capas.sitios, capas.alertas, datos.sitios]);

  const cambiarVer = (v: Ver) => {
    setVer(v);
    setPagina(1);
  };

  const mapa = (
    <div className="nat-visor nat-app-mapa absolute inset-0 scroll-mt-16">
      <div ref={div} className="absolute inset-0" role="region" aria-label="Mapa de las áreas protegidas del Perú" />
      {!mb && <div aria-hidden className="absolute inset-0 animate-pulse bg-paperDeep" />}
      <div
        className="nat-app-ctrl group pointer-events-auto absolute left-3 top-3 z-[500] max-w-[16rem] rounded-xl"
      >
        <button type="button" aria-expanded={leyendaAbierta} onClick={() => setLeyendaAbierta((v) => !v)} className="flex min-h-10 w-full items-center gap-2 px-3 text-micro font-semibold text-ink">
          <IconoPixel nombre="areas" tamano={12} className="text-granate" /> Qué se ve
          <span aria-hidden className={cn("ml-auto text-mute transition-transform", leyendaAbierta && "rotate-180")}>▾</span>
        </button>
        <div className={cn("px-3 pb-3", !leyendaAbierta && "hidden")}>
          <ul className="space-y-1.5 text-micro text-ink">
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-ink/50" style={{ background: COLOR.deforestacion }} /> Bosque perdido adentro en {t.def.anio}
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-ink/50" style={{ background: COLOR.mineria }} /> Con minería ilegal
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-ink/50" style={{ background: COLOR.sin }} /> Sin hallazgos
            </li>
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-micro text-inkSoft">El tamaño del punto es la superficie del área.</p>
        </div>
      </div>
    </div>
  );

  const listaPanel = (
    <div className="space-y-3">
      <CifraViva
        valor={`${lista.length.toLocaleString("es-PE")} ${lista.length === 1 ? "área" : "áreas"}`}
        texto={
          <>
            {ver === "deforestacion" ? "con bosque perdido adentro este año" : ver === "mineria" ? "con sitios de minería ilegal adentro" : "protegidas"}: <b className="font-semibold text-ink">{haCorto(lista.reduce((s2, a) => s2 + a.hectareas, 0))}</b> en total{q.trim() ? `, que coinciden con «${q.trim()}»` : ""}.
          </>
        }
        filtrado={!!q.trim() || ver !== "deforestacion" || ambito !== ""}
        alQuitar={() => {
          setQ("");
          setAmbito("");
          cambiarVer("deforestacion");
        }}
      />
      <Bloque icono="explorar" titulo="Qué áreas ver" pista="Busca por nombre o departamento, o quédate con las que tienen pérdida o minería." id="ap-ver">
      <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">Buscar un área por nombre o departamento</span>
        <IconoPixel nombre="explorar" tamano={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPagina(1);
          }}
          placeholder="Buscar por nombre o departamento"
          className="min-h-11 w-full rounded-xl border border-line bg-paperSoft pl-9 pr-3 text-destacado text-ink placeholder:text-mute focus:border-granate focus:outline-none"
        />
      </label>
      <div role="group" aria-label="Qué áreas ver" className="grid grid-cols-3 gap-1 rounded-xl bg-paperSoft p-1">
        {(
          [
            ["deforestacion", "Con pérdida", cuentas.deforestacion],
            ["mineria", "Con minería", cuentas.mineria],
            ["todas", "Todas", cuentas.todas],
          ] as const
        ).map(([v, texto, n]) => (
          <button
            key={v}
            type="button"
            aria-pressed={ver === v}
            onClick={() => cambiarVer(v)}
            className={cn("flex min-h-11 flex-col items-center justify-center rounded-lg px-1 text-micro leading-tight transition-colors", ver === v ? "bg-paper font-semibold text-ink shadow-sm ring-1 ring-line" : "text-inkSoft hover:text-ink")}
          >
            <span>{texto}</span>
            <span className="font-mono tabular-nums">{n}</span>
          </button>
        ))}
      </div>
      {ver === "todas" ? (
        <div role="group" aria-label="Ámbito" className="flex flex-wrap gap-1.5">
          {AMBITOS.map((a) => (
            <button
              key={a.clave}
              type="button"
              aria-pressed={ambito === a.clave}
              onClick={() => {
                setAmbito(a.clave);
                setPagina(1);
              }}
              className={cn("min-h-9 rounded-lg border px-2.5 text-micro font-semibold", ambito === a.clave ? "border-granate bg-granate-50 text-ink" : "border-line text-inkSoft hover:border-granate/60")}
            >
              {a.texto}
            </button>
          ))}
        </div>
      ) : null}
      </div>
      </Bloque>
      <Bloque icono="areas" titulo={ver === "deforestacion" ? "Las que más bosque perdieron" : ver === "mineria" ? "Las que más minería tienen" : "De la más grande a la más chica"} pista="Toca una: el mapa va ahí y se abre su detalle." id="ap-lista">
      {visibles.length ? (
        <div className="-mx-1.5">
          {visibles.map((a) => (
            <FilaLugar
              key={a.codigo}
              titulo={a.nombre}
              detalle={`${a.categoria}. ${a.departamentos.join(", ")}`}
              cifra={ver === "deforestacion" ? ha(a.def?.ha ?? 0) : ver === "mineria" ? `${a.mineria} sitios` : haCorto(a.hectareas)}
              barra={valor(a) / maxLista}
              tono={ver === "deforestacion" ? "perdida" : ver === "mineria" ? "oro" : "granate"}
              activa={elegida === a.codigo}
              onClick={() => elegir(a.codigo)}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line p-4 text-center text-meta text-inkSoft">Ningún área coincide con «{q}».</p>
      )}
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-3">
        <button
          type="button"
          disabled={pag <= 1}
          onClick={() => setPagina(pag - 1)}
          className="min-h-11 rounded-xl border border-line px-3 text-dato font-semibold text-ink hover:bg-paperSoft disabled:opacity-40"
        >
          Anteriores
        </button>
        <span className="font-mono text-micro tabular-nums text-inkSoft">
          {lista.length ? `${(pag - 1) * TAMANO + 1}–${Math.min(pag * TAMANO, lista.length)} de ${lista.length}` : "0"}
        </span>
        <button
          type="button"
          disabled={pag >= paginas}
          onClick={() => setPagina(pag + 1)}
          className="min-h-11 rounded-xl border border-line px-3 text-dato font-semibold text-ink hover:bg-paperSoft disabled:opacity-40"
        >
          Siguientes
        </button>
      </div>
      </Bloque>
    </div>
  );

  const minasDe = area ? datos.sitios.filter((s) => s.area === area.codigo) : [];
  const detalle = area ? (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-line bg-paperSoft">
        {area.foto ? (
          <figure className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={area.foto.url} alt={`${area.nombre}`} loading="lazy" className="block aspect-[16/9] w-full bg-paperDeep object-cover" />
            <figcaption className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-1.5 py-0.5 text-micro text-white/90">
              <a href={area.foto.pagina} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {area.foto.autor}, {area.foto.licencia}
              </a>
            </figcaption>
          </figure>
        ) : null}
        <div className="p-4">
        <div className="flex flex-wrap gap-1.5">
          <span className="inline-flex min-h-6 items-center rounded-md bg-granate-50 px-2 text-micro font-semibold text-granate">{area.categoria}</span>
          <span className="inline-flex min-h-6 items-center rounded-md bg-paper px-2 text-micro font-semibold text-inkSoft ring-1 ring-inset ring-line">{AMBITO_LARGO[area.ambito] ?? area.ambito}</span>
        </div>
        <h2 className="mt-2 font-display text-bloque font-bold leading-snug text-ink">{area.nombre}</h2>
        <p className="mt-0.5 text-meta text-inkSoft">{area.departamentos.join(", ")}</p>
        {area.resumen ? <p className="mt-2 text-meta leading-relaxed text-inkSoft">{area.resumen} (Wikipedia)</p> : null}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {[
          { v: haCorto(area.hectareas), e: "de superficie", tono: "text-ink" },
          { v: area.def ? ha(area.def.ha) : "Sin monitoreo", e: `bosque perdido en ${t.def.anio}`, tono: (area.def?.ha ?? 0) > 0 ? "text-[rgb(var(--nat-perdida-3))]" : "text-ink" },
          { v: area.def?.desde2001 != null ? ha(area.def.desde2001) : "Sin datos", e: "perdido desde 2001", tono: "text-ink" },
          { v: area.mineria ? `${area.mineria} ${area.mineria === 1 ? "sitio" : "sitios"}` : "Ninguno", e: "de minería ilegal", tono: area.mineria ? "text-[rgb(var(--nat-oro))]" : "text-ink" },
        ].map((c) => (
          <div key={c.e} className="flex flex-col-reverse justify-end rounded-xl border border-line bg-paper px-3 py-2.5">
            <dt className="mt-1 text-micro text-inkSoft">{c.e}</dt>
            <dd className={cn("font-display text-dato font-bold leading-none tabular-nums sm:text-bloque", c.tono)}>{c.v}</dd>
          </div>
        ))}
      </dl>
      {area.def?.porAnio.length ? (
        <section className="rounded-2xl border border-line bg-paper p-4">
          <h3 className="font-display text-cuerpo font-bold text-ink">Bosque perdido adentro, año por año</h3>
          <div className="mt-3">
            <BarrasAnios
              valores={area.def.porAnio}
              unidad="hectáreas"
              ultimoParcial={area.def.ultima ? `${area.def.anio}: hasta el ${fecha(area.def.ultima)}; el año aún no termina.` : undefined}
            />
          </div>
        </section>
      ) : null}
      {minasDe.length ? (
        <section className="rounded-2xl border border-line bg-paper p-4">
          <h3 className="font-display text-cuerpo font-bold text-ink">Minería ilegal adentro</h3>
          <ul className="mt-2 divide-y divide-line">
            {/* recorte: diez en el panel; debajo se dice cuántos más hay y la ficha los lista. */}
            {minasDe.slice(0, 10).map((m, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-meta font-semibold text-ink">{m.lugar ?? "Sin nombre"}</span>
                  <span className="block truncate text-micro text-inkSoft">{m.tipo}</span>
                </span>
                <span className={cn("shrink-0 rounded-md px-2 py-0.5 text-micro font-semibold", m.estado === "Activo" ? "bg-[rgb(var(--nat-fuego)/0.14)] text-[rgb(var(--nat-fuego))]" : "bg-paperSoft text-inkSoft")}>{m.estado}</span>
              </li>
            ))}
          </ul>
          {minasDe.length > 10 ? <p className="mt-1 text-micro text-inkSoft">Y {minasDe.length - 10} más en la ficha.</p> : null}
        </section>
      ) : null}
      <div className="rounded-2xl border border-line bg-paper p-4 text-meta text-inkSoft">
        {area.norma ? (
          <p>
            Creada por <span className="font-semibold text-ink">{area.norma}</span>
            {area.fecha_norma ? <>, el {fecha(area.fecha_norma)}</> : null}.
          </p>
        ) : (
          <p>Sin norma de creación registrada en el SERNANP.</p>
        )}
        {area.focos ? <p className="mt-1">{formato.format(area.focos)} focos de calor en los últimos 7 días.</p> : null}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link href={rutaEn(base, `/areas-protegidas/${area.codigo}?desde=areas`)} className="nat-boton inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-granate px-3 text-dato font-bold text-paper">
          Ver la ficha <IconoPixel nombre="flecha" tamano={11} />
        </Link>
        <Link href={rutaEn(base, `/satelite?anp=${area.codigo}&desde=areas`)} className="nat-boton inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-3 text-dato font-semibold text-ink hover:bg-paperSoft">
          <IconoPixel nombre="satelite" tamano={14} className="text-granate" /> En el satélite
        </Link>
      </div>
      <button type="button" onClick={() => setPestana("lista")} className="min-h-11 w-full rounded-xl text-dato font-semibold text-inkSoft hover:bg-paperSoft hover:text-ink">
        Volver a la lista
      </button>
    </div>
  ) : (
    <div className="rounded-2xl border border-dashed border-line p-6 text-center">
      <IconoPixel nombre="areas" tamano={36} className="mx-auto text-granate" />
      <p className="mt-3 font-display text-cuerpo font-bold text-ink">Elige un área</p>
      <p className="mt-1 text-meta text-inkSoft">Toca un punto en el mapa o una fila de la lista para ver qué pasa adentro.</p>
    </div>
  );

  const maxCausa = Math.max(1, ...t.def.porCausa.map((c) => c.ha));
  const causas = (
    <div className="space-y-4">
      <p className="text-meta leading-relaxed text-inkSoft">
        En {t.def.anio}, el SERNANP detectó <b className="font-semibold text-ink">{ha(t.def.ha)}</b> de bosque perdido dentro de {formato.format(t.def.areasConHallazgos)} áreas, de las{" "}
        {formato.format(t.def.areasMonitoreadas)} que monitorea, hasta el {fecha(t.def.hasta)}.
      </p>
      <ul className="space-y-2.5 rounded-2xl border border-line bg-paper p-4">
        {t.def.porCausa
          .filter((c) => c.ha >= 0.5)
          .map((c) => (
            <li key={c.causa}>
              <div className="flex items-baseline justify-between gap-3 text-meta">
                <span className="font-semibold text-ink">{c.causa}</span>
                <span className="font-mono tabular-nums text-inkSoft">{ha(c.ha)}</span>
              </div>
              <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${Math.max(1.5, (c.ha / maxCausa) * 100)}%` }} />
              </span>
            </li>
          ))}
      </ul>
      <h3 className="pt-1 font-display text-cuerpo font-bold text-ink">Cuántas hay, por ámbito</h3>
      <div className="grid grid-cols-2 gap-2">
        {t.porAmbito.map((p) => (
          <div key={p.clave} className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
            <p className="font-display text-dato font-bold tabular-nums text-ink">{formato.format(p.areas)}</p>
            <p className="text-micro text-inkSoft">
              {AMBITOS.find((x) => x.clave === p.clave)?.texto.toLowerCase() ?? p.clave}, {haCorto(p.hectareas)}
            </p>
          </div>
        ))}
      </div>
      <p className="rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">{datos.nota}</p>
    </div>
  );

  const panelCapas = (
    <div className="-mx-3 space-y-0.5">
      <InterruptorCapa activa={capas.puntos} alCambiar={(v) => setCapas((c) => ({ ...c, puntos: v }))} color={COLOR.deforestacion} nombre="Las áreas" texto="Un punto por área, en su centro: el color dice qué pasa adentro; el tamaño, su superficie." />
      <InterruptorCapa activa={capas.bordes} alCambiar={(v) => setCapas((c) => ({ ...c, bordes: v }))} color="rgb(120 230 150)" nombre="Límites" texto="SERNANP, sólo el borde." />
      <InterruptorCapa activa={capas.sitios} alCambiar={(v) => setCapas((c) => ({ ...c, sitios: v }))} color={COLOR.activo} nombre="Sitios de minería ilegal" texto="SERNANP: en rojo los activos." />
      <InterruptorCapa activa={capas.alertas} alCambiar={(v) => setCapas((c) => ({ ...c, alertas: v }))} color="rgb(255 140 40)" nombre="Alertas de deforestación" texto="Geobosques (MINAM), las de este año." />
    </div>
  );

  return (
    <Espacio
      mapa={mapa}
      capas={panelCapas}
      mb={mb}
      panel={
        <PanelApp
          criatura="condor"
          icono="areas"
          titulo="Áreas protegidas"
          bajada="Los parques, reservas y santuarios del Perú, y lo que pasa adentro."
          cifras={[
            { valor: formato.format(t.areas), etiqueta: "áreas protegidas" },
            { valor: `${(t.hectareas / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} mill.`, etiqueta: "de hectáreas protegidas", tono: "acento" },
            { valor: ha(t.def.ha), etiqueta: `de bosque perdido adentro en ${t.def.anio}`, tono: "fuego" },
          ]}
          activa={pestana}
          alCambiar={setPestana}
          pestanas={[
            { clave: "lista", texto: "Lista", contenido: listaPanel },
            { clave: "detalle", texto: area ? "Detalle" : "Detalle", contenido: detalle },
            { clave: "causas", texto: "Por qué se pierde", contenido: causas },
            { clave: "quien", texto: "Quién responde", contenido: <Responsables lista={RESPONSABLES.areas} /> },
            {
              clave: "ramsar",
              texto: "Humedales Ramsar",
              contenido: (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-line bg-paper p-3">
                    <p className="font-display text-bloque font-bold leading-tight text-ink">14 humedales de importancia internacional</p>
                    <p className="mt-1 text-micro leading-relaxed text-inkSoft">Lagos, pantanos, manglares y bosques inundables que el Perú inscribió en la Convención de Ramsar. Cada uno con su límite, lo que tiene adentro y su imagen de satélite.</p>
                    <a href={rutaEn(base, "/areas-protegidas/ramsar")} className="nat-boton mt-2.5 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
                      Ver los sitios Ramsar <IconoPixel nombre="flecha" tamano={11} />
                    </a>
                  </div>
                  <p className="rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">Un sitio Ramsar no siempre es un área protegida: varios coinciden con una, como Paracas o Pacaya Samiria, y otros no tienen esa protección.</p>
                </div>
              ),
            },
          ]}
          descarga={{ href: rutaEn(base, "/datos/areas-protegidas"), texto: "Bajar las áreas protegidas (CSV)" }}
          pie={
            <>
              SERNANP, geoservicios. Datos al {fecha(datos.actualizado)}.{" "}
              <a href={datos.fuente} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
                Fuente
              </a>
              .
            </>
          }
        />
      }
    />
  );
}
