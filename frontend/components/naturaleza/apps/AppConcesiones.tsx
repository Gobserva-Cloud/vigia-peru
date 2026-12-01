"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { AntesAhoraLugar } from "../satelite/AntesAhoraLugar";
import { IconoPixel } from "../pixel/IconoPixel";
import { SERNANP, SERNANP_BORDES, capaArcgis, esc, huecoImagen } from "../mapa/capas";
import { Aviso, Bloque, CifraViva, FilaFiltro, Segmentos } from "../piezas/Bloques";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { atenuarFondo, useMapaBase, volar, useLeyenda } from "./useMapaBase";
import { ObiBuscando } from "../pixel/ObiBuscando";

/**
 * Concesiones forestales (Gobserva Naturaleza v2): los bosques públicos que el Estado dio en concesión, en el mapa y por
 * tipo, y con qué se cruzan. Cada concesión elegida muestra su imagen de satélite de 2000 y de ahora. El registro del SERFOR
 * de la capa de concesiones no trae titular; el de su visor sí (concesiones_titulares.py). «Buscar» (2026-12-01, el
 * usuario: «por concesión, por persona, por empresa»): por contrato, región, empresa o persona; las personas con el apellido
 * materno tapado, como en Vigía. Si el OSINFOR sancionó a la empresa por ese contrato, la ficha lo dice.
 */

/** [id, tipo, contrato, departamento, ha, inicio, fin, lon, lat, comunidades, áreas, focos, anillos] */
type Fila = [number, string, string | null, string | null, number, number | null, number | null, number, number, number, string[], number, number[][]];

export interface DatosConcesiones {
  tipos: { clave: string; nombre: string; n: number; ha: number; haTexto: string; conAreas: number; conComunidades: number }[];
  regiones: { codigo: string; nombre: string; n: number; ha: number; haTexto: string; maderables: number; conservacion: number }[];
  areas: { codigo: string; nombre: string; n: number }[];
  cifras: { valor: string; etiqueta: string; tono?: "acento" | "fuego" | "oro"; ir?: string }[];
  fuente: { nombre: string; url: string };
  nota: string;
  consultado: string;
  ayer: string;
}

const COLOR: Record<string, string> = {
  m: "rgb(255 140 60)",
  p: "rgb(250 215 90)",
  c: "rgb(90 225 150)",
  e: "rgb(110 190 255)",
  r: "rgb(195 155 255)",
  l: "rgb(255 130 190)",
};
const n = (v: number) => v.toLocaleString("es-PE");
const ha = (v: number) => `${n(v)} ha`;

export default function AppConcesiones({ datos, base }: { datos: DatosConcesiones; base: string }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { maxZoom: 14 });
  const [pestana, setPestana] = useState("resumen");
  const [filas, setFilas] = useState<Fila[] | null>(null);
  /** Los titulares del SERFOR: id → [nombre, «e» o «p», concesiones, ha]; y de cada concesión, su titular. */
  const [titulares, setTitulares] = useState<Map<number, [string, "e" | "p", number, number]>>(new Map());
  const [deQuien, setDeQuien] = useState<Map<number, number>>(new Map());
  /** Las sanciones del OSINFOR por el contrato: id de la concesión → [clave de la ficha, sanciones]. */
  const [sancionadas, setSancionadas] = useState<Map<number, [string, number]>>(new Map());
  const [texto, setTexto] = useState("");
  const [queBusca, setQueBusca] = useState<"concesiones" | "empresas" | "personas">("concesiones");
  const [paginaBusca, setPaginaBusca] = useState(0);
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [fallo, setFallo] = useState(false);
  const [tipo, setTipo] = useState<string | null>(null);
  const [anp, setAnp] = useState(false);
  // Los otros filtros del resumen: si el contrato sigue vigente, con qué se cruza y en qué región está.
  const [vigencia, setVigencia] = useState<"todas" | "vigentes" | "vencidas">("todas");
  const [cruce, setCruce] = useState<"todas" | "areas" | "comunidades" | "fuego">("todas");
  const [region, setRegion] = useState<string | null>(null);
  const esteAnio = new Date().getFullYear();
  const pasa = (f: Fila) =>
    (!tipo || f[1] === tipo) &&
    (vigencia === "todas" || (f[6] != null && (vigencia === "vigentes" ? f[6] >= esteAnio : f[6] < esteAnio))) &&
    (cruce === "todas" || (cruce === "areas" ? f[10].length > 0 : cruce === "comunidades" ? f[9] > 0 : f[11] > 0)) &&
    (!region || f[3] === region);
  const firma = `${tipo ?? ""}|${vigencia}|${cruce}|${region ?? ""}`;
  const [resaltar, setResaltar] = useState(true);
  const [elegido, setElegido] = useState<number | null>(null);
  const [leyenda, setLeyenda] = useLeyenda();
  const capa = useRef<Leaflet.Layer | null>(null);
  const capaAnp = useRef<Leaflet.Layer | null>(null);
  const marca = useRef<Leaflet.Layer | null>(null);
  const fichaRef = useRef<HTMLDivElement>(null);

  const nombreTipo = useMemo(() => Object.fromEntries(datos.tipos.map((t) => [t.clave, t.nombre])), [datos.tipos]);
  const nombreRegion = useMemo(() => Object.fromEntries(datos.regiones.map((r) => [r.codigo, r.nombre])), [datos.regiones]);
  const nombreArea = useMemo(() => Object.fromEntries(datos.areas.map((a) => [a.codigo, a.nombre])), [datos.areas]);

  useEffect(() => {
    const c = new AbortController();
    fetch(`${base}/concesiones-forestales/datos`, { signal: c.signal })
      .then((r) => r.json())
      .then((d: { filas: Fila[]; titulares?: [number, string, "e" | "p", number, number][]; porConcesion?: Record<string, number>; sanciones?: [number, string, number][] }) => {
        setFilas(d.filas);
        setTitulares(new Map((d.titulares ?? []).map(([id, nombre, tipo, nn, h]) => [id, [nombre, tipo, nn, h]])));
        setDeQuien(new Map(Object.entries(d.porConcesion ?? {}).map(([k, v]) => [Number(k), v])));
        setSancionadas(new Map((d.sanciones ?? []).map(([id, clave, nn]) => [id, [clave, nn]])));
      })
      .catch(() => !c.signal.aborted && setFallo(true));
    return () => c.abort();
  }, [base]);

  useEffect(() => atenuarFondo(mb, resaltar), [mb, resaltar]);

  useEffect(() => {
    if (!mb || !filas) return;
    const { L, mapa } = mb;
    capa.current?.remove();
    const grupo = L.layerGroup();
    const lienzo = L.canvas({ pane: "capas" });
    for (const f of filas) {
      if (!pasa(f)) continue;
      const c = COLOR[f[1]] ?? "rgb(200 200 200)";
      for (const a of f[12]) {
        const linea: [number, number][] = [];
        for (let i = 0; i < a.length; i += 2) linea.push([a[i + 1], a[i]]);
        L.polygon(linea, { renderer: lienzo, color: c, weight: 1.2, fillColor: c, fillOpacity: 0.32 })
          .bindPopup(
            `<p class="nat-popup-t">Concesión de ${esc((nombreTipo[f[1]] ?? "").toLowerCase())}</p><p class="nat-popup-d">${f[2] ? `Contrato ${esc(f[2])}. ` : ""}${ha(f[4])}${f[3] && nombreRegion[f[3]] ? `, en ${esc(nombreRegion[f[3]])}` : ""}.</p><p class="nat-popup-d">${f[10].length ? `<b>Se superpone a ${f[10].map((x) => esc(nombreArea[x] ?? x)).join(", ")}.</b> ` : ""}${f[9] ? `<b>${n(f[9])} ${f[9] === 1 ? "comunidad tiene" : "comunidades tienen"} su centro adentro.</b> ` : ""}</p>${huecoImagen(f[7], f[8], `Concesión ${f[2] ?? f[0]}`)}`,
            { className: "nat-popup", maxWidth: 290, minWidth: 262 },
          )
          .on("click", () => {
            setElegido(f[0]);
            setPestana("resumen");
          })
          .addTo(grupo);
      }
    }
    capa.current = grupo.addTo(mapa);
    return () => {
      grupo.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, filas, firma, nombreTipo, nombreRegion, nombreArea]);

  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    capaAnp.current?.remove();
    capaAnp.current = anp ? capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "bordes", maxZoom: 16, opacity: 0.9, attribution: "Áreas protegidas: SERNANP" }).addTo(mapa) : null;
  }, [mb, anp]);

  const el = filas?.find((f) => f[0] === elegido) ?? null;

  // El contorno de la elegida, en blanco, encima de todo.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    marca.current?.remove();
    marca.current = null;
    if (!el) return;
    const grupo = L.layerGroup();
    for (const a of el[12]) {
      const linea: [number, number][] = [];
      for (let i = 0; i < a.length; i += 2) linea.push([a[i + 1], a[i]]);
      L.polygon(linea, { pane: "bordes", color: "rgb(255 255 255)", weight: 2.6, fill: false, interactive: false }).addTo(grupo);
    }
    marca.current = grupo.addTo(mapa);
  }, [mb, el]);

  // Las concesiones de la empresa elegida en «Buscar»: su contorno, en blanco, y el mapa las encuadra.
  const deEmpresa = useMemo(() => (empresa != null && filas ? filas.filter((f) => deQuien.get(f[0]) === empresa) : []), [empresa, filas, deQuien]);
  const tituDe = (idConcesion: number) => {
    const t = deQuien.get(idConcesion);
    return t != null ? titulares.get(t) ?? null : null;
  };
  useEffect(() => {
    if (!mb || !deEmpresa.length) return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup();
    const pts: [number, number][] = [];
    for (const f of deEmpresa)
      for (const a of f[12]) {
        const linea: [number, number][] = [];
        for (let i = 0; i < a.length; i += 2) linea.push([a[i + 1], a[i]]);
        pts.push(...linea);
        L.polygon(linea, { pane: "bordes", color: "rgb(255 255 255)", weight: 2.6, fillColor: "rgb(255 255 255)", fillOpacity: 0.12, interactive: false }).addTo(grupo);
      }
    grupo.addTo(mapa);
    if (pts.length) mapa.flyToBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 11, duration: 0.7 });
    return () => {
      grupo.remove();
    };
  }, [mb, deEmpresa]);

  // Al elegir una, su ficha (con la imagen) queda a la vista en el panel.
  useEffect(() => {
    if (elegido != null) fichaRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [elegido, pestana]);

  const ir = (f: Fila) => {
    setElegido(f[0]);
    const lons = f[12].flatMap((a) => a.filter((_, i) => i % 2 === 0));
    const lats = f[12].flatMap((a) => a.filter((_, i) => i % 2 === 1));
    if (lons.length) volar(mb, { caja: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)], anillos: f[12] });
    else volar(mb, { punto: [f[7], f[8]], zoom: 10 });
  };
  const titulo = (f: Fila) => f[2] ?? `Concesión ${f[0]}`;
  const detalle = (f: Fila) => `${nombreTipo[f[1]] ?? ""}${f[3] && nombreRegion[f[3]] ? `, ${nombreRegion[f[3]]}` : ""}`;

  const conAreas = useMemo(() => (filas ?? []).filter((f) => f[10].length), [filas]);
  const conComunidades = useMemo(() => (filas ?? []).filter((f) => f[9] > 0).sort((a, b) => b[9] - a[9]), [filas]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const vistas = useMemo(() => (filas ?? []).filter(pasa), [filas, firma]);
  const grandes = useMemo(() => [...vistas].sort((a, b) => b[4] - a[4]).slice(0, 10), [vistas]);
  // Cuántas hay de cada tipo y de cada región con los demás filtros puestos.
  const porTipo = useMemo(() => {
    const m = new Map<string, { n: number; ha: number }>();
    for (const f of filas ?? []) {
      if (!((vigencia === "todas" || (f[6] != null && (vigencia === "vigentes" ? f[6] >= esteAnio : f[6] < esteAnio))) && (cruce === "todas" || (cruce === "areas" ? f[10].length > 0 : cruce === "comunidades" ? f[9] > 0 : f[11] > 0)) && (!region || f[3] === region))) continue;
      const x = m.get(f[1]) ?? { n: 0, ha: 0 };
      x.n++;
      x.ha += f[4];
      m.set(f[1], x);
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filas, vigencia, cruce, region]);
  const porRegion = useMemo(() => {
    const m = new Map<string, { n: number; ha: number }>();
    for (const f of filas ?? []) {
      if (!f[3] || !((!tipo || f[1] === tipo) && (vigencia === "todas" || (f[6] != null && (vigencia === "vigentes" ? f[6] >= esteAnio : f[6] < esteAnio))) && (cruce === "todas" || (cruce === "areas" ? f[10].length > 0 : cruce === "comunidades" ? f[9] > 0 : f[11] > 0)))) continue;
      const x = m.get(f[3]) ?? { n: 0, ha: 0 };
      x.n++;
      x.ha += f[4];
      m.set(f[3], x);
    }
    return [...m.entries()].map(([codigo, v]) => ({ codigo, ...v })).sort((a, b) => b.ha - a.ha);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filas, tipo, vigencia, cruce]);
  const maxHa = Math.max(1, ...datos.tipos.map((t) => t.ha));
  const maxReg = Math.max(1, ...datos.regiones.map((r) => r.ha));
  const anio = new Date().getFullYear();

  const cargando = !filas ? fallo ? <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft" aria-live="polite">No se pudieron cargar las concesiones. Recarga la página.</p> : <ObiBuscando texto="Trayendo las concesiones" detalle="Los bosques dados en concesión, del SERFOR" /> : null;

  const mapa = (
    <div className="nat-visor nat-app-mapa absolute inset-0 scroll-mt-16">
      <div ref={div} className="absolute inset-0" role="region" aria-label="Mapa de las concesiones forestales del Perú" />
      {!mb && <div aria-hidden className="absolute inset-0 animate-pulse bg-paperDeep" />}
      <div className="nat-app-ctrl pointer-events-auto absolute left-3 top-3 z-[500] max-w-[17rem] rounded-xl">
        <button type="button" aria-expanded={leyenda} onClick={() => setLeyenda((v) => !v)} className="flex min-h-10 w-full items-center gap-2 px-3 text-micro font-semibold text-ink">
          <IconoPixel nombre="deforestacion" tamano={12} className="text-granate" /> Qué se ve
          <span aria-hidden className={cn("ml-auto text-mute transition-transform", leyenda && "rotate-180")}>▾</span>
        </button>
        <div className={cn("px-3 pb-3", !leyenda && "hidden")}>
          <ul className="space-y-0.5 text-micro text-ink">
            {datos.tipos.map((t) => (
              <li key={t.clave}>
                <button type="button" aria-pressed={tipo === t.clave} onClick={() => setTipo((v) => (v === t.clave ? null : t.clave))} className={cn("flex min-h-8 w-full items-center gap-2 rounded-lg px-1.5 text-left", tipo === t.clave ? "bg-granate-50 font-semibold" : "hover:bg-paperSoft", tipo && tipo !== t.clave && "opacity-55")}>
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border" style={{ backgroundColor: COLOR[t.clave], borderColor: COLOR[t.clave] }} />
                  <span className="min-w-0 flex-1 truncate">{t.nombre}</span>
                  <span className="tabular-nums text-inkSoft">{n(t.n)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-micro leading-snug text-inkSoft">{tipo ? "Toca el mismo tipo para ver todos." : "Toca un tipo para ver sólo ese, o una concesión para ver su imagen."}</p>
        </div>
      </div>
    </div>
  );

  const ficha = el ? (
    <div ref={fichaRef} className="scroll-mt-3 rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-micro font-semibold text-inkSoft">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-[2px]" style={{ backgroundColor: COLOR[el[1]] }} /> {nombreTipo[el[1]]}
          </p>
          <p className="mt-1 break-words font-display text-bloque font-bold leading-tight text-ink">{titulo(el)}</p>
          {el[3] && nombreRegion[el[3]] ? (
            <a href={rutaEn(base, `/regiones/${el[3]}?desde=concesiones`)} className="mt-0.5 inline-flex min-h-8 items-center gap-1 text-meta font-semibold text-granate hover:underline">
              {nombreRegion[el[3]]} <IconoPixel nombre="flecha" tamano={10} />
            </a>
          ) : null}
        </div>
        <button type="button" onClick={() => setElegido(null)} aria-label="Quitar la selección" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink hover:bg-paper">
          <IconoPixel nombre="cerrar" tamano={13} />
        </button>
      </div>
      {tituDe(el[0]) ? (
        <button
          type="button"
          onClick={() => {
            setEmpresa(deQuien.get(el[0]) ?? null);
            setPestana("buscar");
          }}
          className="nat-boton mt-2.5 flex w-full items-start gap-2.5 rounded-xl border border-line bg-paper p-3 text-left hover:border-granate/60"
        >
          <IconoPixel nombre="quien" tamano={15} className="mt-0.5 shrink-0 text-granate" />
          <span className="min-w-0 text-micro leading-snug text-inkSoft">
            <b className="block text-dato font-semibold text-ink [overflow-wrap:anywhere]">{tituDe(el[0])![0]}</b>
            {tituDe(el[0])![1] === "e" ? "Titular" : "Titular, persona natural con el apellido materno tapado"}, según el SERFOR. {tituDe(el[0])![2] > 1 ? `Tiene ${n(tituDe(el[0])![2])} concesiones: tócalo para verlas todas.` : "Es su única concesión."}
          </span>
        </button>
      ) : null}
      {sancionadas.get(el[0]) ? (
        <a href={rutaEn(base, `/quien-incumple/${encodeURIComponent(sancionadas.get(el[0])![0])}?desde=concesiones`)} className="nat-boton mt-2 flex items-start gap-2.5 rounded-xl border border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)] p-3">
          <IconoPixel nombre="alerta" tamano={15} className="mt-0.5 shrink-0 text-[rgb(var(--nat-fuego))]" />
          <span className="min-w-0 text-micro leading-snug text-ink">
            <b className="block text-dato font-semibold">El OSINFOR sancionó a su titular por este contrato</b>
            {n(sancionadas.get(el[0])![1])} {sancionadas.get(el[0])![1] === 1 ? "sanción" : "sanciones"} en total. Toca para ver por qué y cuánto.
          </span>
        </a>
      ) : null}
      <a href={rutaEn(base, `/concesiones-forestales/${el[0]}?desde=concesiones`)} className="nat-boton mt-2.5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper">
        Abrir su página completa <IconoPixel nombre="flecha" tamano={11} />
      </a>
      <div className="mt-2.5">
        <AntesAhoraLugar key={el[0]} lon={el[7]} lat={el[8]} ayer={datos.ayer} nombre={titulo(el)} enlaceVisor={rutaEn(base, `/satelite?c=${el[7].toFixed(3)},${el[8].toFixed(3)},12&capa=forestales&desde=concesiones`)} />
      </div>
      <dl className="mt-2.5 grid grid-cols-2 gap-2">
        {[
          [ha(el[4]), "de superficie"],
          [el[5] && el[6] ? `${el[5]} a ${el[6]}` : el[5] ? `Desde ${el[5]}` : "Sin dato", el[6] && el[6] < anio ? "plazo del contrato, ya vencido según el registro" : "plazo del contrato"],
          [n(el[9]), "comunidades con su centro adentro"],
          [n(el[11]), "focos de calor adentro, en 7 días"],
        ].map(([v, e]) => (
          <div key={e} className="rounded-xl border border-line bg-paper px-3 py-2">
            <dd className="font-display text-dato font-bold leading-tight tabular-nums text-ink">{v}</dd>
            <dt className="mt-1 text-micro leading-snug text-inkSoft">{e}</dt>
          </div>
        ))}
      </dl>
      {el[10].length ? (
        <div className="mt-2 rounded-xl border border-line bg-paper px-3 py-2">
          <p className="text-micro font-semibold text-ink">Se superpone a</p>
          <ul>
            {el[10].map((c) => (
              <li key={c}>
                <a href={rutaEn(base, `/areas-protegidas/${c}?desde=concesiones`)} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                  {nombreArea[c] ?? c} <IconoPixel nombre="flecha" tamano={10} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  ) : null;

  const filtrado = tipo !== null || vigencia !== "todas" || cruce !== "todas" || region !== null;
  const haVistas = vistas.reduce((s, f) => s + f[4], 0);
  const maxTipo = Math.max(1, ...[...porTipo.values()].map((x) => x.ha));

  const resumen = (
    <div className="space-y-3">
      {ficha}
      {cargando}
      {filas ? (
        <CifraViva
          valor={`${n(vistas.length)} ${vistas.length === 1 ? "concesión" : "concesiones"}`}
          texto={
            <>
              en el mapa: <b className="font-semibold text-ink">{ha(Math.round(haVistas))}</b> de bosque público{tipo ? `, de ${(nombreTipo[tipo] ?? "").toLowerCase()}` : ""}
              {region ? `, en ${nombreRegion[region] ?? region}` : ""}.
            </>
          }
          filtrado={filtrado}
          alQuitar={() => {
            setTipo(null);
            setVigencia("todas");
            setCruce("todas");
            setRegion(null);
          }}
        />
      ) : null}

      <Bloque icono="deforestacion" titulo="Para qué se dieron" pista="Toca un tipo y el mapa deja sólo ese color." id="con-tipos">
        <ul className="space-y-1">
          {datos.tipos.map((t2) => {
            const x = porTipo.get(t2.clave) ?? { n: 0, ha: 0 };
            return (
              <li key={t2.clave}>
                <FilaFiltro nombre={t2.nombre} detalle={`${n(filas ? x.n : t2.n)} concesiones`} cifra={ha(Math.round(filas ? x.ha : t2.ha))} proporcion={(filas ? x.ha : t2.ha) / (filas ? maxTipo : maxHa)} color={COLOR[t2.clave]} activa={tipo === t2.clave} apagada={!!tipo && tipo !== t2.clave} alTocar={() => setTipo((v) => (v === t2.clave ? null : t2.clave))} />
              </li>
            );
          })}
        </ul>
      </Bloque>

      <Bloque icono="normas" titulo="¿Sigue vigente el contrato?" pista="Según la fecha de fin que trae el registro del SERFOR." id="con-vigencia">
        <Segmentos
          etiqueta="Vigencia"
          valor={vigencia}
          alCambiar={setVigencia}
          opciones={[
            { clave: "todas", texto: "Todas" },
            { clave: "vigentes", texto: "Vigentes" },
            { clave: "vencidas", texto: "Ya vencidas" },
          ]}
        />
      </Bloque>

      <Bloque icono="alerta" titulo="Con qué se cruzan" pista="Un cruce no es una falta: es dónde mirar." id="con-cruce">
        <Segmentos
          etiqueta="Cruce"
          columnas={2}
          valor={cruce}
          alCambiar={setCruce}
          opciones={[
            { clave: "todas", texto: "Todas" },
            { clave: "areas", texto: "Sobre área protegida" },
            { clave: "comunidades", texto: "Con comunidades adentro" },
            { clave: "fuego", texto: "Con fuego esta semana" },
          ]}
        />
      </Bloque>

      {filas ? (
        <Bloque icono="lugar" titulo="En qué región" pista="Toca una región para quedarte con las suyas." id="con-region">
          <ul className="space-y-1">
            {/* recorte: las seis regiones con más superficie; la pestaña «Regiones» las trae todas. */}
            {porRegion.slice(0, 6).map((r) => (
              <li key={r.codigo}>
                <FilaFiltro nombre={nombreRegion[r.codigo] ?? r.codigo} detalle={`${n(r.n)} concesiones`} cifra={ha(Math.round(r.ha))} proporcion={r.ha / Math.max(1, porRegion[0]?.ha ?? 1)} color="rgb(90 225 150)" activa={region === r.codigo} apagada={!!region && region !== r.codigo} alTocar={() => setRegion(region === r.codigo ? null : r.codigo)} />
              </li>
            ))}
          </ul>
        </Bloque>
      ) : null}

      {filas ? (
        <Bloque icono="explorar" titulo="Las 10 más grandes que ves" pista="Toca una y el mapa vuela hasta ella." id="con-grandes">
          <div className="-mx-1.5">
            {grandes.map((f) => (
              <FilaLugar key={f[0]} titulo={titulo(f)} detalle={detalle(f)} cifra={ha(f[4])} barra={f[4] / Math.max(1, grandes[0]?.[4] ?? 1)} activa={elegido === f[0]} onClick={() => ir(f)} />
            ))}
            {!grandes.length ? <p className="px-1.5 py-2 text-meta text-inkSoft">Ninguna concesión cumple esos filtros.</p> : null}
          </div>
        </Bloque>
      ) : null}

      <Aviso titulo="Una concesión no es una falta.">Es un derecho que el Estado da sobre un bosque público, por un plazo y con un plan de manejo. El titular sale del visor del SERFOR: una empresa con su nombre, una persona con el apellido materno tapado.</Aviso>
    </div>
  );

  const sinT = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const qb = sinT(texto.trim());
  const lista3 = useMemo(() => {
    const vivos = new Map<number, { n: number; ha: number }>();
    for (const f of filas ?? []) {
      const t = deQuien.get(f[0]);
      if (t == null) continue;
      const x = vivos.get(t) ?? { n: 0, ha: 0 };
      x.n++;
      x.ha += f[4];
      vivos.set(t, x);
    }
    const todos = [...vivos.entries()].map(([id, v]) => ({ id, nombre: titulares.get(id)?.[0] ?? "", tipo: titulares.get(id)?.[1] ?? "p", ...v })).sort((a, b) => b.ha - a.ha);
    return { empresas: todos.filter((x) => x.tipo === "e"), personas: todos.filter((x) => x.tipo === "p") };
  }, [filas, deQuien, titulares]);
  const halladas = useMemo(
    () =>
      (filas ?? [])
        .filter((f) => !qb || sinT(`${f[2] ?? ""} ${nombreRegion[f[3] ?? ""] ?? ""} ${nombreTipo[f[1]] ?? ""} ${tituDe(f[0])?.[0] ?? ""}`).includes(qb))
        .sort((a, b) => b[4] - a[4]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filas, qb, deQuien, titulares],
  );
  const empresasHalladas = qb ? lista3.empresas.filter((e) => sinT(e.nombre).includes(qb)) : lista3.empresas;
  const personasHalladas = qb ? lista3.personas.filter((e) => sinT(e.nombre).includes(qb)) : lista3.personas;
  useEffect(() => setPaginaBusca(0), [qb, queBusca]);
  const emp = empresa != null && titulares.get(empresa) ? { id: empresa, nombre: titulares.get(empresa)![0], tipo: titulares.get(empresa)![1] } : null;
  const listaBusca = queBusca === "empresas" ? empresasHalladas : queBusca === "personas" ? personasHalladas : halladas;
  const paginas = Math.max(1, Math.ceil(listaBusca.length / 10));
  const botonPag = "nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/60 disabled:pointer-events-none disabled:opacity-40";
  const paginador = paginas > 1 ? (
    <div className="flex items-center justify-between gap-2">
      <button type="button" disabled={paginaBusca === 0} onClick={() => setPaginaBusca((p) => p - 1)} className={botonPag}>
        <IconoPixel nombre="flecha" tamano={9} className="rotate-180" /> Anteriores
      </button>
      <span className="font-mono text-micro tabular-nums text-inkSoft">
        {n(paginaBusca * 10 + 1)} a {n(Math.min(listaBusca.length, (paginaBusca + 1) * 10))} de {n(listaBusca.length)}
      </span>
      <button type="button" disabled={paginaBusca >= paginas - 1} onClick={() => setPaginaBusca((p) => p + 1)} className={botonPag}>
        Siguientes <IconoPixel nombre="flecha" tamano={9} />
      </button>
    </div>
  ) : null;
  const sancionesEmp = emp ? deEmpresa.map((f) => sancionadas.get(f[0])).find(Boolean) ?? null : null;

  const panelBuscar = emp ? (
    <div className="space-y-3">
      <button type="button" onClick={() => setEmpresa(null)} className="nat-boton inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/60">
        <IconoPixel nombre="flecha" tamano={10} className="rotate-180 text-granate" /> Volver a la búsqueda
      </button>
      <div className="rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
        <h3 className="break-words font-display text-bloque font-bold leading-tight text-ink">{emp.nombre}</h3>
        <p className="mt-0.5 text-micro text-inkSoft">
          {emp.tipo === "e" ? "Empresa, asociación o comunidad" : "Persona natural, con el apellido materno tapado"}. Titular de {n(deEmpresa.length)} {deEmpresa.length === 1 ? "concesión" : "concesiones"} ({ha(Math.round(deEmpresa.reduce((a, f) => a + f[4], 0)))}), según el SERFOR. En el mapa, con borde blanco.
        </p>
        {sancionesEmp ? (
          <a href={rutaEn(base, `/quien-incumple/${encodeURIComponent(sancionesEmp[0])}?desde=concesiones`)} className="nat-boton mt-2.5 flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[rgb(var(--nat-fuego))] px-3 text-micro font-semibold text-paper">
            El OSINFOR la sancionó {n(sancionesEmp[1])} {sancionesEmp[1] === 1 ? "vez" : "veces"}: por qué y cuánto <IconoPixel nombre="flecha" tamano={10} />
          </a>
        ) : null}
      </div>
      {ficha}
      <div className="-mx-1.5">
        {deEmpresa.map((f) => (
          <FilaLugar key={f[0]} titulo={titulo(f)} detalle={detalle(f)} cifra={ha(f[4])} barra={f[4] / Math.max(1, ...deEmpresa.map((x) => x[4]))} activa={elegido === f[0]} onClick={() => ir(f)} />
        ))}
      </div>
    </div>
  ) : (
    <div className="space-y-3">
      <div className="relative">
        <label htmlFor="forestal-buscar" className="sr-only">
          Buscar una concesión forestal por contrato, titular o región
        </label>
        <IconoPixel nombre="explorar" tamano={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-granate" />
        <input id="forestal-buscar" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Contrato, empresa, persona o región" autoComplete="off" className="min-h-12 w-full rounded-xl border-2 border-line bg-paper pl-10 pr-3 text-cuerpo text-ink placeholder:text-mute focus:border-granate focus:outline-none" />
      </div>
      <div role="tablist" aria-label="Qué buscar" className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-paperSoft p-1">
        {(
          [
            ["concesiones", "Concesiones", halladas.length],
            ["empresas", "Empresas", empresasHalladas.length],
            ["personas", "Personas", personasHalladas.length],
          ] as const
        ).map(([k, t, v]) => (
          <button key={k} type="button" role="tab" aria-selected={queBusca === k} onClick={() => setQueBusca(k)} className={cn("nat-boton min-h-12 rounded-lg px-1 text-micro font-semibold leading-tight", queBusca === k ? "bg-paper text-ink shadow-sm" : "text-inkSoft hover:text-ink")}>
            <span className="block font-display text-dato font-bold tabular-nums">{n(v)}</span>
            {t}
          </button>
        ))}
      </div>
      {cargando}
      {queBusca === "concesiones" ? (
        <>
          {ficha}
          <div className="-mx-1.5">
            {halladas.slice(paginaBusca * 10, (paginaBusca + 1) * 10).map((f) => (
              <FilaLugar key={f[0]} titulo={titulo(f)} detalle={`${detalle(f)}${tituDe(f[0]) ? `. ${tituDe(f[0])![0]}` : ""}`} cifra={ha(f[4])} activa={elegido === f[0]} onClick={() => ir(f)} />
            ))}
            {filas && !halladas.length ? <p className="px-1.5 py-2 text-meta text-inkSoft">Ninguna concesión con «{texto.trim()}».</p> : null}
          </div>
        </>
      ) : (
        <>
          <p className="text-micro leading-relaxed text-inkSoft">{queBusca === "empresas" ? "Empresas, asociaciones y comunidades, de más a menos bosque. Toca una y el mapa marca todas sus concesiones." : "Personas naturales, con el apellido materno tapado, de más a menos bosque. Toca una y el mapa marca sus concesiones."}</p>
          <div className="-mx-1.5">
            {(queBusca === "empresas" ? empresasHalladas : personasHalladas).slice(paginaBusca * 10, (paginaBusca + 1) * 10).map((e) => (
              <FilaLugar key={e.id} titulo={e.nombre} detalle={`${n(e.n)} ${e.n === 1 ? "concesión" : "concesiones"}`} cifra={ha(Math.round(e.ha))} barra={e.ha / Math.max(1, (queBusca === "empresas" ? lista3.empresas : lista3.personas)[0]?.ha ?? 1)} onClick={() => setEmpresa(e.id)} />
            ))}
            {filas && !listaBusca.length ? <p className="px-1.5 py-2 text-meta text-inkSoft">Nadie con «{texto.trim()}».</p> : null}
          </div>
        </>
      )}
      {paginador}
    </div>
  );

  const panelAreas = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">Las {n(conAreas.length)} concesiones que se superponen a un área protegida. Se cuenta desde el 1 % de la concesión o del área; varias son de conservación o ecoturismo.</p>
      {cargando}
      <div className="mt-2 -mx-3 max-h-[24rem] overflow-y-auto">
        {conAreas.map((f) => (
          <FilaLugar key={f[0]} titulo={f[10].map((c) => nombreArea[c] ?? c).join(", ")} detalle={`${titulo(f)}. ${nombreTipo[f[1]]}`} cifra={ha(f[4])} tono="oro" activa={elegido === f[0]} onClick={() => ir(f)} />
        ))}
      </div>
      <div className="mt-3">{ficha}</div>
    </div>
  );

  const panelComunidades = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">Las {n(conComunidades.length)} concesiones con comunidades indígenas cuyo centro cae adentro, según el registro del Ministerio de Cultura.</p>
      {cargando}
      <div className="mt-2 -mx-3 max-h-[24rem] overflow-y-auto">
        {conComunidades.map((f) => (
          <FilaLugar key={f[0]} titulo={titulo(f)} detalle={detalle(f)} cifra={`${n(f[9])} ${f[9] === 1 ? "comunidad" : "comunidades"}`} barra={f[9] / Math.max(1, conComunidades[0]?.[9] ?? 1)} tono="fuego" activa={elegido === f[0]} onClick={() => ir(f)} />
        ))}
      </div>
      <div className="mt-3">{ficha}</div>
    </div>
  );

  const panelRegiones = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">Cuánto bosque está concesionado en cada región, de más a menos superficie. Toca una para abrir su ficha.</p>
      <div className="mt-2 -mx-3">
        {datos.regiones.map((r) => (
          <FilaLugar key={r.codigo} titulo={r.nombre} detalle={`${n(r.n)} concesiones, ${n(r.maderables)} de madera y ${n(r.conservacion)} de conservación`} cifra={r.haTexto} barra={r.ha / maxReg} onClick={() => window.location.assign(rutaEn(base, `/regiones/${r.codigo}?desde=concesiones`))} />
        ))}
      </div>
    </div>
  );

  const panelCapas = (
    <div className="-mx-3 space-y-0.5">
      <InterruptorCapa activa={resaltar} alCambiar={setResaltar} color="rgb(var(--granate))" nombre="Resaltar sobre el fondo" texto="Atenúa la imagen del satélite para que las concesiones se noten más." />
      <InterruptorCapa activa={anp} alCambiar={setAnp} color="rgb(120 230 150)" nombre="Áreas protegidas" texto="SERNANP, sólo el borde." />
    </div>
  );

  return (
    <Espacio
      mapa={mapa}
      capas={panelCapas}
      mb={mb}
      panel={
        <PanelApp
          criatura="arbol"
          icono="deforestacion"
          titulo="Concesiones forestales"
          bajada="El bosque público que el Estado dio en concesión, y con qué se cruza."
          cifras={datos.cifras}
          activa={pestana}
          alCambiar={setPestana}
          pestanas={[
            { clave: "resumen", texto: "Resumen", contenido: resumen },
            { clave: "buscar", texto: "Buscar", contenido: panelBuscar },
            { clave: "areas", texto: "Sobre áreas protegidas", contenido: panelAreas },
            { clave: "comunidades", texto: "Con comunidades", contenido: panelComunidades },
            { clave: "regiones", texto: "Regiones", contenido: panelRegiones },
          ]}
          descarga={{ href: rutaEn(base, "/datos/concesiones-forestales"), texto: "Bajar las concesiones (CSV)" }}
          pie={
            <>
              {datos.nota} <a href={datos.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">{datos.fuente.nombre}</a>. Consultado el {datos.consultado}.
            </>
          }
        />
      }
    />
  );
}
