"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type * as Leaflet from "leaflet";
import { enAnillo } from "@/lib/naturaleza/geo";
import { idPuerto } from "@/lib/naturaleza/puerto-id";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { esc } from "../mapa/capas";
import { guardarUrl } from "../piezas/Volver";
import type { MapaBase } from "./useMapaBase";
import { ObiBuscando } from "../pixel/ObiBuscando";

/**
 * Buscar barcos (Gobserva Naturaleza; rehecho el 2026-12-01, el usuario: «esto está demasiado apilado y no tiene
 * sentido… una sección de buscar donde ahí se filtre, busque barcos, países y demás, y eso se ve en el mapa todo su
 * recorrido»). Un buscador (barco, MMSI, país o puerto), qué mirar (barcos, puertos, encuentros, señal apagada), los
 * filtros en una fila y la lista de a diez. El mapa dibuja el recorrido de todos los barcos que calzan, del color de su
 * bandera; al pasar por uno de la lista se resalta el suyo. Al elegir un barco, el mapa deja sólo el suyo (pesca,
 * encuentros, vacíos de señal y puertos) y su ficha va en pestañas. Datos de la nave: nada del armador ni del dueño.
 */

export interface FichaBarco {
  /** El cruce con los permisos de pesca de PRODUCE; null si lleva bandera peruana o no pescó dentro. */
  permisoPeru: { hallado: boolean; resoluciones: number; dias: number; cubiertos: number; conPlazos: boolean } | null;
  id: number;
  nombre: string | null;
  bandera: string | null;
  banderaNombre: string;
  mmsi: string | null;
  arte: string | null;
  zonas: ("dentro" | "franja")[];
  horas_dentro: number;
  horas_franja: number;
  imo: string | null;
  senal: string | null;
  eslora_m: number | null;
  tonelaje_gt: number | null;
  transmite_desde: string | null;
  permisos: { sigla: string; nombre: string; desde: string | null; hasta: string | null }[];
  /** [lon, lat, día, horas] */
  pesca: { total: number; puntos: [number, number, string, number][] };
  encuentros: { total: number; lista: { dia: string; lon: number; lat: number; horas: number; con: string | null; bandera_con: string | null; banderaConNombre?: string | null }[] };
  apagones: { total: number; lista: { desde: string; hasta: string; horas: number; km: number; intencional: boolean; apaga: [number, number]; vuelve: [number, number] }[] };
  puertos: { total: number; lista: { dia: string; lon: number; lat: number; horas: number; puerto: string | null; pais: string | null; paisNombre?: string | null }[] };
  merodeos: number;
}

const MESES = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "set.", "oct.", "nov.", "dic."];
const dia = (iso: string | null) => (iso ? `${Number(iso.slice(8, 10))} ${MESES[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : "Sin fecha");
const n = (v: number) => v.toLocaleString("es-PE");
const DENTRO = "rgb(255 70 80)";
const FUERA = "rgb(255 190 70)";
const ENCUENTRO = "rgb(120 200 255)";
const APAGON = "rgb(200 150 255)";
const PUERTO = "rgb(120 235 160)";
/** El color del recorrido de un barco por su bandera: China, Perú, las demás y sin bandera. */
const colorBandera = (b: string | null) => (b === "CHN" ? "rgb(255 84 64)" : b === "PER" ? "rgb(70 200 120)" : b ? "rgb(250 200 70)" : "rgb(205 205 215)");
const POR_PAGINA = 10;
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Frente al Perú (algunos barcos pescan también al otro lado del Pacífico: el mapa encuadra sólo lo de aquí). */
const cercaDelPeru = (lat: number, lon: number) => lon > -96 && lon < -68 && lat > -26 && lat < 3;
/**
 * El camino de un barco en tramos: sus pescas en orden, cortado donde salta más de 3° (unos 330 km) de una a la siguiente.
 * Ese salto es tiempo sin pescar o sin señal (a veces cruzó el Pacífico): unirlo con una recta dibujaba líneas que no
 * recorrió.
 */
function tramos(puntos: [number, number, string, number][]): [number, number][][] {
  const orden = [...puntos].sort((a, b) => (a[2] < b[2] ? -1 : 1));
  const salida: [number, number][][] = [];
  let actual: [number, number][] = [];
  for (const p of orden) {
    const ultimo = actual[actual.length - 1];
    if (ultimo && (Math.abs(ultimo[0] - p[1]) > 3 || Math.abs(ultimo[1] - p[0]) > 3)) {
      salida.push(actual);
      actual = [];
    }
    actual.push([p[1], p[0]]);
  }
  if (actual.length) salida.push(actual);
  return salida;
}

type Capa = "pesca" | "encuentros" | "apagones" | "puertos";
type Que = "barcos" | "puertos" | "encuentros" | "apagones";
type Zona = "todos" | "dentro" | "franja";
type Orden = "horas" | "apagones" | "encuentros";
type Seccion = "recorrido" | "encuentros" | "senal" | "puertos" | "datos";

interface Puerto {
  clave: string;
  puerto: string;
  pais: string | null;
  codigoPais: string | null;
  visitas: number;
  barcos: Set<number>;
  banderas: Map<string, number>;
  lon: number;
  lat: number;
}

/** Diez por página, con «anterior» y «siguiente». */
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

/** Una fila de resultado: un botón con su título, su detalle y su cifra; opcionalmente una acción debajo. */
function Fila({ titulo, detalle, cifra, color, activa, alTocar, alPasar, accion, insignias }: { titulo: ReactNode; detalle: ReactNode; cifra: ReactNode; color?: string; activa?: boolean; alTocar: () => void; alPasar?: (dentro: boolean) => void; accion?: ReactNode; insignias?: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={activa}
        onClick={alTocar}
        onMouseEnter={() => alPasar?.(true)}
        onMouseLeave={() => alPasar?.(false)}
        onFocus={() => alPasar?.(true)}
        onBlur={() => alPasar?.(false)}
        className={cn("nat-boton w-full rounded-xl border px-3 py-2.5 text-left", activa ? "border-granate bg-granate-50" : "border-line bg-paper hover:border-granate/50 hover:bg-paperSoft")}
      >
        <span className="flex items-start gap-2.5">
          {color ? <span aria-hidden className="mt-1.5 h-3 w-3 shrink-0 rounded-full border border-black/40" style={{ backgroundColor: color }} /> : null}
          <span className="min-w-0 flex-1">
            <span className="block break-words text-dato font-semibold leading-snug text-ink">{titulo}</span>
            <span className="block text-micro leading-relaxed text-inkSoft">{detalle}</span>
            {insignias ? <span className="mt-1 flex flex-wrap gap-1">{insignias}</span> : null}
          </span>
          <span className="shrink-0 font-mono text-meta font-bold tabular-nums text-ink">{cifra}</span>
        </span>
      </button>
      {accion}
    </li>
  );
}

const insignia = (texto: string, color?: string) => (
  <span key={texto} className={cn("rounded px-1.5 py-0.5 text-micro font-semibold", color ? "text-white" : "bg-paperSoft text-ink")} style={color ? { backgroundColor: color } : undefined}>
    {texto}
  </span>
);

export function BarcosMar({ mb, base, limite, franjaMillas, banderaInicial, barcoInicial }: { mb: MapaBase | null; base: string; limite: number[]; franjaMillas: number; banderaInicial?: string | null; /** El barco con el que se abre (viene de su página). */ barcoInicial?: number | null }) {
  const [fichas, setFichas] = useState<FichaBarco[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [texto, setTexto] = useState("");
  const [que, setQue] = useState<Que>("barcos");
  const [zona, setZona] = useState<Zona>("todos");
  const [bandera, setBandera] = useState<string | null>(banderaInicial ?? null);
  const [soloSinPermiso, setSoloSinPermiso] = useState(false);
  const [puertoFiltro, setPuertoFiltro] = useState<string | null>(null);
  const [orden, setOrden] = useState<Orden>("horas");
  const [pagina, setPagina] = useState(0);
  const [elegido, setElegido] = useState<number | null>(barcoInicial ?? null);
  const [resaltado, setResaltado] = useState<number | null>(null);
  const [seccion, setSeccion] = useState<Seccion>("recorrido");
  const [ver, setVer] = useState<Record<Capa, boolean>>({ pesca: true, encuentros: true, apagones: true, puertos: true });
  // El recorrido en el tiempo: hasta qué mes se dibuja (null, todo el año) y si avanza solo.
  const [corte, setCorte] = useState<string | null>(null);
  const [andando, setAndando] = useState(false);
  const arriba = useRef<HTMLDivElement>(null);
  const trazos = useRef<Map<number, Leaflet.Polyline>>(new Map());

  useEffect(() => {
    const c = new AbortController();
    fetch(`${base}/mar/barcos`, { signal: c.signal })
      .then((r) => r.json())
      .then((d: { fichas: FichaBarco[] }) => setFichas(d.fichas))
      .catch(() => !c.signal.aborted && setFallo(true));
    return () => c.abort();
  }, [base]);
  // Desde el mapa de pesca («Ver los barcos de China») llega una bandera: abre la búsqueda con ese filtro.
  useEffect(() => {
    if (banderaInicial === undefined) return;
    setBandera(banderaInicial ?? null);
    setQue("barcos");
    setElegido(null);
  }, [banderaInicial]);

  const horas = (f: FichaBarco) => f.horas_dentro + f.horas_franja;
  const banderas = useMemo(() => {
    const m = new Map<string, { codigo: string; nombre: string; n: number }>();
    for (const f of fichas ?? []) {
      const k = f.bandera ?? "SIN";
      const x = m.get(k) ?? { codigo: k, nombre: f.banderaNombre, n: 0 };
      x.n++;
      m.set(k, x);
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [fichas]);
  const puertos = useMemo(() => {
    const m = new Map<string, Puerto>();
    for (const f of fichas ?? [])
      for (const v of f.puertos.lista) {
        if (!v.puerto) continue;
        const k = `${v.puerto}|${v.pais ?? ""}`;
        const x = m.get(k) ?? { clave: k, puerto: v.puerto, pais: v.paisNombre ?? v.pais ?? null, codigoPais: v.pais ?? null, visitas: 0, barcos: new Set<number>(), banderas: new Map<string, number>(), lon: 0, lat: 0 };
        x.lon = (x.lon * x.visitas + v.lon) / (x.visitas + 1);
        x.lat = (x.lat * x.visitas + v.lat) / (x.visitas + 1);
        x.visitas++;
        x.barcos.add(f.id);
        x.banderas.set(f.banderaNombre, (x.banderas.get(f.banderaNombre) ?? 0) + 1);
        m.set(k, x);
      }
    return [...m.values()].sort((a, b) => b.visitas - a.visitas);
  }, [fichas]);
  // Los encuentros de toda la flota: el mismo encuentro lo cuentan los dos barcos, así que se juntan por día y lugar.
  const encuentros = useMemo(() => {
    const m = new Map<string, { dia: string; lon: number; lat: number; horas: number; a: string; aBandera: string; b: string; bBandera: string | null; id: number }>();
    for (const f of fichas ?? [])
      for (const e of f.encuentros.lista) {
        const k = `${e.dia}|${e.lon.toFixed(1)}|${e.lat.toFixed(1)}`;
        if (!m.has(k)) m.set(k, { dia: e.dia, lon: e.lon, lat: e.lat, horas: e.horas, a: f.nombre ?? "Sin nombre", aBandera: f.banderaNombre, b: e.con ?? "Otro barco", bBandera: e.banderaConNombre ?? null, id: f.id });
      }
    return [...m.values()].sort((x, y) => (x.dia < y.dia ? 1 : -1));
  }, [fichas]);
  const apagones = useMemo(() => (fichas ?? []).flatMap((f) => f.apagones.lista.map((g) => ({ ...g, barco: f.nombre ?? "Sin nombre", bandera: f.banderaNombre, id: f.id }))).sort((a, b) => b.horas - a.horas), [fichas]);

  const q = sinTildes(texto.trim());
  const puertoElegido = puertos.find((p) => p.clave === puertoFiltro) ?? null;
  // Cada filtro por separado. La lista los cumple todos; los números de cada opción cuentan con los demás puestos (el
  // 2026-12-01 el selector decía «China (143)» con «Dentro de las 200 millas» y la lista salía vacía).
  type Filtro = "zona" | "bandera" | "permiso" | "puerto" | "texto";
  const pasa = (f: FichaBarco, salvo?: Filtro) =>
    (salvo === "zona" || zona === "todos" || f.zonas.includes(zona)) &&
    (salvo === "bandera" || !bandera || (f.bandera ?? "SIN") === bandera) &&
    (salvo === "permiso" || !soloSinPermiso || (!!f.permisoPeru && !f.permisoPeru.hallado)) &&
    (salvo === "puerto" || !puertoElegido || puertoElegido.barcos.has(f.id)) &&
    (salvo === "texto" || !q || sinTildes(f.nombre ?? "").includes(q) || (f.mmsi ?? "").includes(q) || (f.imo ?? "").includes(q));
  const conteos = useMemo(() => {
    const porBandera = new Map<string, number>();
    const porZona = { todos: 0, dentro: 0, franja: 0 };
    let sinPermisoN = 0;
    for (const f of fichas ?? []) {
      if (pasa(f, "bandera")) porBandera.set(f.bandera ?? "SIN", (porBandera.get(f.bandera ?? "SIN") ?? 0) + 1);
      if (pasa(f, "zona")) {
        porZona.todos++;
        if (f.zonas.includes("dentro")) porZona.dentro++;
        if (f.zonas.includes("franja")) porZona.franja++;
      }
      if (pasa(f, "permiso") && f.permisoPeru && !f.permisoPeru.hallado) sinPermisoN++;
    }
    return { porBandera, porZona, sinPermisoN };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fichas, zona, bandera, soloSinPermiso, puertoElegido, q]);
  // Los barcos que calzan con la búsqueda y los filtros: son la lista y los recorridos del mapa.
  const lista = useMemo(() => {
    return (fichas ?? [])
      .filter((f) => pasa(f))
      .sort((a, b) => (orden === "horas" ? horas(b) - horas(a) : orden === "apagones" ? b.apagones.total - a.apagones.total || horas(b) - horas(a) : b.encuentros.total - a.encuentros.total || horas(b) - horas(a)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fichas, zona, bandera, soloSinPermiso, puertoElegido, q, orden]);
  // Lo que también calza con lo escrito: países y puertos, para tocarlos.
  const paisesQueCalzan = q.length >= 2 ? banderas.filter((b) => sinTildes(b.nombre).includes(q)).slice(0, 3) : [];
  const puertosQueCalzan = q.length >= 2 ? puertos.filter((p) => sinTildes(p.puerto).includes(q)).slice(0, 3) : [];
  const puertosLista = q && que === "puertos" ? puertos.filter((p) => sinTildes(`${p.puerto} ${p.pais ?? ""}`).includes(q)) : puertos;
  const encuentrosLista = q && que === "encuentros" ? encuentros.filter((e) => sinTildes(`${e.a} ${e.b} ${e.aBandera} ${e.bBandera ?? ""}`).includes(q)) : encuentros;
  const apagonesLista = q && que === "apagones" ? apagones.filter((g) => sinTildes(`${g.barco} ${g.bandera}`).includes(q)) : apagones;
  const el = fichas?.find((f) => f.id === elegido) ?? null;
  const adentro = useMemo(() => (el ? el.pesca.puntos.filter((p) => enAnillo(p[0], p[1], limite)) : []), [el, limite]);
  const filtrado = zona !== "todos" || !!bandera || soloSinPermiso || !!puertoFiltro || !!q;
  const quitarFiltros = () => {
    setZona("todos");
    setBandera(null);
    setSoloSinPermiso(false);
    setPuertoFiltro(null);
    setTexto("");
  };
  // Cualquier cambio de búsqueda vuelve a la primera página.
  useEffect(() => setPagina(0), [que, zona, bandera, soloSinPermiso, puertoFiltro, q, orden]);

  const abrir = (id: number | null) => {
    setElegido(id);
    setSeccion("recorrido");
    guardarUrl({ barco: id });
  };
  useEffect(() => {
    if (elegido != null) arriba.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [elegido]);

  // El mapa, sin un barco elegido: el recorrido de todos los que calzan, del color de su bandera. Tocar uno lo abre.
  useEffect(() => {
    if (!mb || el || que !== "barcos") return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup();
    const lienzo = L.canvas({ pane: "capas", tolerance: 6 });
    const m = new Map<number, Leaflet.Polyline>();
    const tenue = lista.length > 40 ? 0.45 : 0.7;
    for (const f of lista) {
      if (!f.pesca.puntos.length) continue;
      const color = colorBandera(f.bandera);
      const partes = tramos(f.pesca.puntos);
      const ultimaParte = partes[partes.length - 1];
      const ventana = () => {
        const caja = document.createElement("div");
        caja.innerHTML = `<p class="nat-popup-t">${esc(f.nombre ?? "Barco sin nombre en su señal")}</p><div class="nat-popup-datos"><span><b>${esc(f.banderaNombre)}</b>bandera</span><span><b>${n(horas(f))}</b>horas de pesca</span><span><b>${f.zonas.includes("dentro") ? "Dentro" : "Afuera"}</b>de las 200 millas</span></div>`;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "nat-popup-boton";
        b.textContent = "Ver su recorrido y su ficha";
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          mapa.closePopup();
          abrir(f.id);
        });
        caja.appendChild(b);
        return caja;
      };
      const linea = L.polyline(partes.filter((t) => t.length > 1), { renderer: lienzo, color, weight: 1.6, opacity: tenue }).bindPopup(ventana, { className: "nat-popup", maxWidth: 290, minWidth: 240 });
      linea.addTo(grupo);
      m.set(f.id, linea);
      // Dónde se lo vio pescar por última vez: un punto al final del camino (también si pescó en un solo lugar).
      const ultimo = ultimaParte[ultimaParte.length - 1];
      L.circleMarker(ultimo, { renderer: lienzo, radius: 3.5, color: "rgb(15 15 15)", weight: 1, fillColor: color, fillOpacity: 1 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 290, minWidth: 240 }).addTo(grupo);
    }
    trazos.current = m;
    grupo.addTo(mapa);
    return () => {
      grupo.remove();
      trazos.current = new Map();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, el, que, lista]);
  // Al cambiar la búsqueda, el mapa encuadra los recorridos que calzan (frente al Perú).
  useEffect(() => {
    if (!mb || el || que !== "barcos" || !lista.length) return;
    const pts: [number, number][] = [];
    for (const f of lista) for (const p of f.pesca.puntos) if (cercaDelPeru(p[1], p[0])) pts.push([p[1], p[0]]);
    if (pts.length) mb.mapa.flyToBounds(mb.L.latLngBounds(pts), { padding: [40, 40], maxZoom: 8, duration: 0.7 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, el, que, zona, bandera, soloSinPermiso, puertoFiltro, q]);
  // Pasar por un barco de la lista resalta su recorrido y apaga los demás.
  useEffect(() => {
    const m = trazos.current;
    if (!m.size) return;
    for (const [id, linea] of m) {
      if (resaltado == null) linea.setStyle({ weight: 1.6, opacity: m.size > 40 ? 0.45 : 0.7 });
      else if (id === resaltado) {
        linea.setStyle({ weight: 4.5, opacity: 1 });
        linea.bringToFront();
      } else linea.setStyle({ weight: 1.2, opacity: 0.18 });
    }
  }, [resaltado, lista]);

  // El mapa de un barco elegido: lo que su señal dejó ver en el año.
  useEffect(() => {
    if (!mb || !el) return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup();
    const nombre = esc(el.nombre ?? "Barco sin nombre en su señal");
    const aTiempo = (d: string) => !corte || d.slice(0, 7) <= corte;
    if (ver.pesca) {
      const orden2 = el.pesca.puntos.filter((p) => aTiempo(p[2])).sort((a, b) => (a[2] < b[2] ? -1 : 1));
      const partes = tramos(orden2).filter((t) => t.length > 1);
      if (partes.length) L.polyline(partes, { pane: "bordes", color: "rgb(255 255 255)", weight: 1.6, opacity: 0.65, interactive: false }).addTo(grupo);
      for (const [lon, lat, d, h] of orden2) {
        const dentro = enAnillo(lon, lat, limite);
        L.circleMarker([lat, lon], { pane: "puntos", radius: 3 + Math.min(7, Math.sqrt(h)), color: "rgb(20 20 20)", weight: 0.8, fillColor: dentro ? DENTRO : FUERA, fillOpacity: 0.85 })
          .bindPopup(`<p class="nat-popup-t">Pesca aparente de ${nombre}</p><p class="nat-popup-d">${dia(d)}, durante ${h.toLocaleString("es-PE")} horas.</p><p class="nat-popup-d"><b>${dentro ? "Dentro de las 200 millas del Perú." : "Fuera de las 200 millas, en aguas internacionales."}</b></p><p class="nat-popup-d nat-popup-m">${Math.abs(lat).toFixed(2)}° S, ${Math.abs(lon).toFixed(2)}° O</p>`, { className: "nat-popup", maxWidth: 280 })
          .addTo(grupo);
      }
    }
    if (ver.encuentros)
      for (const e of el.encuentros.lista) {
        if (!aTiempo(e.dia)) continue;
        L.circleMarker([e.lat, e.lon], { pane: "puntos", radius: 8, color: "rgb(255 255 255)", weight: 2, fillColor: ENCUENTRO, fillOpacity: 0.95 })
          .bindPopup(`<p class="nat-popup-t">Encuentro en el mar</p><p class="nat-popup-d">${dia(e.dia)}: ${nombre} estuvo ${e.horas.toLocaleString("es-PE")} horas pegado a <b>${esc(e.con ?? "otro barco")}</b>${e.banderaConNombre ? ` (${esc(e.banderaConNombre)})` : ""}.</p><p class="nat-popup-pie">Dos barcos juntos y casi quietos pueden estar pasándose carga o combustible. Es un indicio que estima un modelo.</p>`, { className: "nat-popup", maxWidth: 280 })
          .addTo(grupo);
      }
    if (ver.apagones)
      for (const g of el.apagones.lista) {
        if (!aTiempo(g.desde)) continue;
        const a: [number, number] = [g.apaga[1], g.apaga[0]];
        const b: [number, number] = [g.vuelve[1], g.vuelve[0]];
        const ventana = `<p class="nat-popup-t">Vacío en su señal</p><p class="nat-popup-d">Del ${dia(g.desde)} al ${dia(g.hasta)}: ${n(Math.round(g.horas))} horas sin transmitir. Entre donde se apagó y donde volvió hay ${n(g.km)} km.</p><p class="nat-popup-d"><b>${g.intencional ? "El modelo cree que fue un apagado intencional." : "El modelo no lo marca como intencional: pudo ser mala recepción."}</b></p>`;
        L.polyline([a, b], { pane: "bordes", color: APAGON, weight: 3, dashArray: "3 7", opacity: 0.95 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 280 }).addTo(grupo);
        L.circleMarker(a, { pane: "puntos", radius: 6, color: "rgb(20 20 20)", weight: 1.5, fillColor: APAGON, fillOpacity: 0.95 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 280 }).addTo(grupo);
        L.circleMarker(b, { pane: "puntos", radius: 4, color: APAGON, weight: 2, fillColor: "rgb(20 20 20)", fillOpacity: 0.9 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 280 }).addTo(grupo);
      }
    if (ver.puertos)
      for (const p of el.puertos.lista) {
        if (!aTiempo(p.dia)) continue;
        L.circleMarker([p.lat, p.lon], { pane: "puntos", radius: 9, color: "rgb(20 20 20)", weight: 2, fillColor: PUERTO, fillOpacity: 0.95 })
          .bindPopup(`<p class="nat-popup-t">Visita a puerto</p><p class="nat-popup-d">${dia(p.dia)}: ${nombre} en <b>${esc(p.puerto ?? "un puerto")}</b>${p.paisNombre ? `, ${esc(p.paisNombre)}` : ""}, unas ${n(Math.round(p.horas))} horas.</p>`, { className: "nat-popup", maxWidth: 280 })
          .addTo(grupo);
      }
    grupo.addTo(mapa);
    return () => {
      grupo.remove();
    };
  }, [mb, el, ver, limite, corte]);
  // Al elegir un barco, el mapa vuela a donde estuvo; en el celular, el mapa sube a la vista.
  useEffect(() => {
    if (!mb || !el) return;
    const pts = [...el.pesca.puntos.map((p) => [p[1], p[0]] as [number, number]), ...el.encuentros.lista.map((e) => [e.lat, e.lon] as [number, number]), ...el.puertos.lista.map((p) => [p.lat, p.lon] as [number, number])].filter(([la, lo]) => cercaDelPeru(la, lo));
    if (pts.length) mb.mapa.flyToBounds(mb.L.latLngBounds(pts), { padding: [40, 40], maxZoom: 9, duration: 0.8 });
    if (window.innerWidth < 1024) mb.mapa.getContainer().scrollIntoView({ behavior: "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, elegido]);

  // Puertos, encuentros y señal apagada de toda la flota con ficha.
  useEffect(() => {
    if (!mb || el || que === "barcos") return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup();
    if (que === "puertos")
      for (const x of puertosLista)
        L.circleMarker([x.lat, x.lon], { pane: "puntos", radius: 5 + Math.min(16, Math.sqrt(x.visitas) * 1.6), color: "rgb(20 20 20)", weight: 1.5, fillColor: PUERTO, fillOpacity: 0.9 })
          .bindPopup(`<p class="nat-popup-t">${esc(x.puerto)}</p><div class="nat-popup-datos"><span><b>${n(x.visitas)}</b>visitas</span><span><b>${n(x.barcos.size)}</b>barcos</span><span><b>${esc(x.pais ?? "Sin dato")}</b>país</span></div><p class="nat-popup-d">Banderas que más entraron: ${[...x.banderas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([b, k]) => `${esc(b)} (${n(k)})`).join(", ")}.</p>`, { className: "nat-popup", maxWidth: 290, minWidth: 240 })
          .addTo(grupo);
    if (que === "encuentros")
      for (const e of encuentrosLista)
        L.circleMarker([e.lat, e.lon], { pane: "puntos", radius: 5 + Math.min(8, e.horas / 2), color: "rgb(255 255 255)", weight: 1.5, fillColor: ENCUENTRO, fillOpacity: 0.9 })
          .bindPopup(`<p class="nat-popup-t">Encuentro en el mar</p><p class="nat-popup-d">${dia(e.dia)}: <b>${esc(e.a)}</b> (${esc(e.aBandera)}) y <b>${esc(e.b)}</b>${e.bBandera ? ` (${esc(e.bBandera)})` : ""} estuvieron ${e.horas.toLocaleString("es-PE")} horas juntos.</p><p class="nat-popup-pie">Dos barcos juntos y casi quietos pueden estar pasándose carga o combustible. Es un indicio que estima un modelo.</p>`, { className: "nat-popup", maxWidth: 290 })
          .addTo(grupo);
    if (que === "apagones")
      for (const g of apagonesLista) {
        const a: [number, number] = [g.apaga[1], g.apaga[0]];
        const b: [number, number] = [g.vuelve[1], g.vuelve[0]];
        const ventana = `<p class="nat-popup-t">${esc(g.barco)} dejó de transmitir</p><div class="nat-popup-datos"><span><b>${n(Math.round(g.horas))}</b>horas</span><span><b>${n(g.km)}</b>km después</span><span><b>${g.intencional ? "Sí" : "No"}</b>intencional, según el modelo</span></div><p class="nat-popup-d">${esc(g.bandera)}. Del ${dia(g.desde)} al ${dia(g.hasta)}.</p>`;
        L.polyline([a, b], { pane: "bordes", color: APAGON, weight: g.intencional ? 3 : 1.5, dashArray: "3 7", opacity: g.intencional ? 0.95 : 0.6 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 290, minWidth: 240 }).addTo(grupo);
        L.circleMarker(a, { pane: "puntos", radius: g.intencional ? 6 : 4, color: "rgb(20 20 20)", weight: 1.2, fillColor: APAGON, fillOpacity: g.intencional ? 0.95 : 0.6 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 290, minWidth: 240 }).addTo(grupo);
      }
    grupo.addTo(mapa);
    return () => {
      grupo.remove();
    };
  }, [mb, el, que, puertosLista, encuentrosLista, apagonesLista]);

  const meses = useMemo(() => {
    if (!el) return [];
    const m = new Map<string, number>();
    for (const p of el.pesca.puntos) m.set(p[2].slice(0, 7), (m.get(p[2].slice(0, 7)) ?? 0) + p[3]);
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, [el]);
  const maxMes = Math.max(1, ...meses.map((x) => x[1]));
  useEffect(() => {
    setCorte(null);
    setAndando(false);
  }, [elegido]);
  useEffect(() => {
    if (!andando || !meses.length) return;
    const t = window.setInterval(() => {
      setCorte((c) => {
        const i = c ? meses.findIndex((x) => x[0] === c) : -1;
        if (i >= meses.length - 1) {
          setAndando(false);
          return null;
        }
        return meses[i + 1][0];
      });
    }, 900);
    return () => window.clearInterval(t);
  }, [andando, meses]);

  if (!fichas)
    return (
      fallo ? (
        <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft" aria-live="polite">
          No se pudieron cargar las fichas de los barcos. Recarga la página.
        </p>
      ) : (
        <ObiBuscando texto="Trayendo los barcos" detalle="Sus señales del último año, de Global Fishing Watch" />
      )
    );

  const control = "min-h-10 w-full rounded-lg border border-line bg-paper px-2.5 text-meta text-ink focus:border-granate focus:outline-none";
  const segmento = (activa: boolean) => cn("nat-boton min-h-10 rounded-lg px-2 text-micro font-semibold leading-tight", activa ? "bg-granate text-paper" : "text-ink hover:bg-paperSoft");

  // ── Un barco elegido: su ficha, en pestañas ────────────────────────────────────────────────
  if (el) {
    const secciones: { k: Seccion; t: string; n?: number }[] = [
      { k: "recorrido", t: "Recorrido" },
      { k: "encuentros", t: "Encuentros", n: el.encuentros.lista.length },
      { k: "senal", t: "Señal", n: el.apagones.lista.length },
      { k: "puertos", t: "Puertos", n: el.puertos.lista.length },
      { k: "datos", t: "Datos" },
    ];
    const contadores: { clave: Capa; valor: number; texto: string; color: string }[] = [
      { clave: "pesca", valor: el.pesca.total, texto: "eventos de pesca", color: FUERA },
      { clave: "encuentros", valor: el.encuentros.total, texto: "encuentros", color: ENCUENTRO },
      { clave: "apagones", valor: el.apagones.total, texto: "vacíos de señal", color: APAGON },
      { clave: "puertos", valor: el.puertos.total, texto: "visitas a puerto", color: PUERTO },
    ];
    const vacio = (t: string) => <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">{t}</p>;
    return (
      <div ref={arriba} className="scroll-mt-3 space-y-3" aria-live="polite">
        <button type="button" onClick={() => abrir(null)} className="nat-boton inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/60">
          <IconoPixel nombre="flecha" tamano={10} className="rotate-180 text-granate" /> Volver a la búsqueda{lista.length ? ` (${n(lista.length)})` : ""}
        </button>

        <header className="rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
          <div className="flex items-start gap-2.5">
            <span aria-hidden className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full border border-black/40" style={{ backgroundColor: colorBandera(el.bandera) }} />
            <div className="min-w-0 flex-1">
              <h3 className="break-words font-display text-bloque font-bold leading-tight text-ink">{el.nombre ?? "Barco sin nombre en su señal"}</h3>
              <p className="mt-0.5 text-micro text-inkSoft">
                {el.banderaNombre}. {el.arte ?? "Arte de pesca sin identificar"}. MMSI {el.mmsi ?? "sin dato"}.
              </p>
            </div>
          </div>
          <dl className="mt-2.5 grid grid-cols-3 gap-1.5">
            {[
              [n(horas(el)), "horas de pesca"],
              [n(adentro.length), "pescas dentro de las 200 millas"],
              [n(el.apagones.total), "vacíos de señal"],
            ].map(([v, e]) => (
              <div key={e} className="min-w-0 rounded-lg border border-line bg-paper px-2 py-1.5">
                <dd className={cn("font-display text-dato font-bold tabular-nums", e.startsWith("pescas") && adentro.length ? "text-[rgb(var(--nat-fuego))]" : "text-ink")}>{v}</dd>
                <dt className="text-micro leading-snug text-inkSoft">{e}</dt>
              </div>
            ))}
          </dl>
        </header>

        <div role="tablist" aria-label="La ficha del barco" className="grid grid-cols-5 gap-1 rounded-xl border border-line bg-paperSoft p-1">
          {secciones.map((s) => (
            <button key={s.k} type="button" role="tab" aria-selected={seccion === s.k} onClick={() => setSeccion(s.k)} className={cn("nat-boton min-h-10 rounded-lg px-0.5 text-micro font-semibold leading-tight", seccion === s.k ? "bg-paper text-ink shadow-sm" : "text-inkSoft hover:text-ink")}>
              {s.t}
              {s.n ? <span className="block font-mono tabular-nums opacity-70">{n(s.n)}</span> : null}
            </button>
          ))}
        </div>

        <div key={seccion} className="nat-entra space-y-3">
          {seccion === "recorrido" ? (
            <>
              <p className="rounded-xl border border-line bg-paper px-3 py-2 text-meta leading-relaxed text-ink">
                {adentro.length ? (
                  <>
                    <b>{n(adentro.length)}</b> de sus pescas cayeron <b>dentro de las 200 millas</b>; la última, el {dia(adentro.map((p) => p[2]).sort().at(-1) ?? null)}.
                  </>
                ) : el.pesca.puntos.length ? (
                  <>Ninguna de sus {n(el.pesca.puntos.length)} pescas cayó dentro de las 200 millas: todas fueron en aguas internacionales.</>
                ) : (
                  <>La fuente no trae pescas con posición para este barco en el periodo.</>
                )}
              </p>
              {meses.length ? (
                <div className="rounded-xl border border-line bg-paper p-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!andando && (!corte || corte === meses[meses.length - 1][0])) setCorte(meses[0][0]);
                        setAndando((v) => !v);
                      }}
                      aria-label={andando ? "Pausar el recorrido" : "Reproducir su recorrido mes a mes"}
                      className="nat-boton grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate text-paper"
                    >
                      <IconoPixel nombre={andando ? "pausa" : "play"} tamano={14} />
                    </button>
                    <p className="min-w-0 flex-1 text-micro leading-snug text-inkSoft" aria-live="polite">
                      {corte ? (
                        <>
                          El mapa muestra hasta <b className="font-semibold text-ink">{MESES[Number(corte.slice(5)) - 1]} {corte.slice(0, 4)}</b>.
                        </>
                      ) : (
                        "Todo el año en el mapa. Dale a reproducir o toca un mes."
                      )}
                    </p>
                    {corte ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCorte(null);
                          setAndando(false);
                        }}
                        className="nat-boton min-h-9 shrink-0 rounded-lg border border-line px-2.5 text-micro font-semibold text-ink hover:border-granate/50"
                      >
                        Todo el año
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-2 flex h-16 items-end gap-1">
                    {meses.map(([m, h]) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={corte === m}
                        aria-label={`Ver hasta ${MESES[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}: ${n(Math.round(h))} horas de pesca ese mes`}
                        onClick={() => {
                          setAndando(false);
                          setCorte(corte === m ? null : m);
                        }}
                        className={cn("flex h-full min-w-0 flex-1 flex-col justify-end rounded-md px-px", corte === m ? "bg-granate-50 outline outline-1 outline-granate" : "hover:bg-paperSoft")}
                      >
                        <span className={cn("block w-full rounded-t-sm", !corte || m <= corte ? "bg-granate" : "bg-paperDeep")} style={{ height: `${Math.max(4, (h / maxMes) * 100)}%` }} />
                      </button>
                    ))}
                  </div>
                  <div aria-hidden className="mt-0.5 flex gap-1 font-mono text-micro text-mute">
                    {meses.map(([m]) => (
                      <span key={m} className="min-w-0 flex-1 truncate text-center">
                        {MESES[Number(m.slice(5)) - 1].slice(0, 3)}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
              <div>
                <p className="text-micro font-semibold text-ink">En el mapa (toca para mostrar u ocultar)</p>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {contadores.map((c) => (
                    <button key={c.clave} type="button" aria-pressed={ver[c.clave]} onClick={() => setVer((v) => ({ ...v, [c.clave]: !v[c.clave] }))} className={cn("nat-boton flex items-center gap-2 rounded-lg border bg-paper px-2.5 py-2 text-left", ver[c.clave] ? "border-granate/60" : "border-line opacity-60")}>
                      <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-ink/40" style={{ backgroundColor: ver[c.clave] ? c.color : "transparent" }} />
                      <span className="min-w-0">
                        <span className="block font-display text-dato font-bold tabular-nums text-ink">{n(c.valor)}</span>
                        <span className="block text-micro leading-snug text-inkSoft">{c.texto}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-micro text-inkSoft">
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: DENTRO }} /> pesca dentro de las 200 millas
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: FUERA }} /> pesca afuera
                  </span>
                </p>
                <p className="mt-1.5 text-micro leading-snug text-mute">La línea blanca une sus pescas en el orden en que pasaron: es su camino aproximado, no su ruta exacta. Se corta donde saltó más de 300 km.</p>
              </div>
            </>
          ) : null}

          {seccion === "encuentros"
            ? el.encuentros.lista.length
              ? (
                <ul className="grid gap-1.5">
                  {el.encuentros.lista.map((e, i) => (
                    <Fila key={i} titulo={e.con ?? "Otro barco"} detalle={`${e.banderaConNombre ?? "Sin bandera"}, ${dia(e.dia)}`} cifra={`${e.horas.toLocaleString("es-PE")} h`} color={ENCUENTRO} alTocar={() => mb?.mapa.flyTo([e.lat, e.lon], 9, { duration: 0.7 })} />
                  ))}
                </ul>
              )
              : vacio("No se lo vio pegado a otro barco en el año.")
            : null}

          {seccion === "senal"
            ? el.apagones.lista.length
              ? (
                <ul className="grid gap-1.5">
                  {el.apagones.lista.map((g, i) => (
                    <Fila
                      key={i}
                      titulo={`${dia(g.desde)}: ${n(Math.round(g.horas))} horas sin señal`}
                      detalle={`${g.intencional ? "El modelo lo cree intencional" : "Sin señal de intención"}; reapareció a ${n(g.km)} km`}
                      cifra={`${n(g.km)} km`}
                      color={APAGON}
                      alTocar={() => mb?.mapa.flyToBounds([[g.apaga[1], g.apaga[0]], [g.vuelve[1], g.vuelve[0]]], { padding: [60, 60], maxZoom: 9, duration: 0.7 })}
                    />
                  ))}
                </ul>
              )
              : vacio("Su señal no tuvo vacíos largos en el año.")
            : null}

          {seccion === "puertos"
            ? el.puertos.lista.length
              ? (
                <ul className="grid gap-1.5">
                  {el.puertos.lista.map((p, i) => (
                    <Fila key={i} titulo={p.puerto ?? "Puerto sin nombre"} detalle={`${p.paisNombre ?? "País sin dato"}, ${dia(p.dia)}`} cifra={`${n(Math.round(p.horas))} h`} color={PUERTO} alTocar={() => mb?.mapa.flyTo([p.lat, p.lon], 10, { duration: 0.7 })} />
                  ))}
                </ul>
              )
              : vacio("No se lo vio entrar a ningún puerto en el año.")
            : null}

          {seccion === "datos" ? (
            <>
              {el.permisoPeru ? (
                <a href={`${base}/mar/barcos/${el.id}?desde=mar`} className={cn("nat-boton flex items-start gap-2.5 rounded-xl border p-3", el.permisoPeru.hallado ? "border-granate/50 bg-paper" : "border-[rgb(var(--nat-oro)/0.7)] bg-[rgb(var(--nat-oro)/0.14)]")}>
                  <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-granate-50 text-granate">
                    <IconoPixel nombre={el.permisoPeru.hallado ? "normas" : "alerta"} tamano={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-dato font-semibold leading-tight text-ink">{el.permisoPeru.hallado ? "PRODUCE le dio permiso de pesca" : "No hallamos un permiso de PRODUCE con su nombre"}</span>
                    <span className="mt-0.5 block text-micro leading-snug text-inkSoft">
                      {el.permisoPeru.hallado
                        ? el.permisoPeru.conPlazos
                          ? `${el.permisoPeru.cubiertos} de sus ${el.permisoPeru.dias} días de pesca dentro caen en un plazo publicado. ${n(el.permisoPeru.resoluciones)} resoluciones.`
                          : `${n(el.permisoPeru.resoluciones)} resoluciones publicadas; el resumen no escribe los plazos.`
                        : "Pescó dentro de las 200 millas. No prueba una falta: puede estar con otro nombre o no estar publicada."}
                    </span>
                  </span>
                </a>
              ) : null}
              <dl className="grid grid-cols-3 gap-1.5">
                {[
                  [el.eslora_m ? `${el.eslora_m.toLocaleString("es-PE")} m` : "Sin dato", "eslora"],
                  [el.tonelaje_gt ? `${n(Math.round(el.tonelaje_gt))} GT` : "Sin dato", "tonelaje"],
                  [el.transmite_desde ? el.transmite_desde.slice(0, 4) : "Sin dato", "transmite desde"],
                  [el.imo ?? "Sin dato", "número IMO"],
                  [el.senal ?? "Sin dato", "señal de llamada"],
                  [el.merodeos ? n(el.merodeos) : "0", "veces a la deriva"],
                ].map(([v, e]) => (
                  <div key={e} className="min-w-0 rounded-lg border border-line bg-paper px-2 py-1.5">
                    <dd className="truncate font-mono text-meta font-bold tabular-nums text-ink">{v}</dd>
                    <dt className="text-micro leading-snug text-inkSoft">{e}</dt>
                  </div>
                ))}
              </dl>
              {el.permisos.length ? (
                <div>
                  <p className="text-micro font-semibold text-ink">Autorizado, según registros públicos, en</p>
                  <ul className="mt-1 grid gap-1">
                    {el.permisos.map((p) => (
                      <li key={p.sigla + p.desde} className="rounded-lg border border-line bg-paper px-2.5 py-1.5 text-micro leading-snug text-inkSoft">
                        <b className="font-semibold text-ink">{p.nombre}</b>
                        {p.hasta ? `, hasta el ${dia(p.hasta)}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                vacio("No figura con autorización en los registros públicos de las organizaciones regionales de pesca que junta la fuente.")
              )}
              <p className="text-micro leading-relaxed text-mute">Una pesca, un encuentro o un vacío de señal los estima un modelo a partir de la señal AIS: son indicios, no pruebas de una falta. Nada del armador ni del dueño.</p>
            </>
          ) : null}
        </div>

        <a href={`${base}/mar/barcos/${el.id}?desde=mar`} className="nat-boton flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper">
          Abrir la página de este barco <IconoPixel nombre="flecha" tamano={11} />
        </a>
      </div>
    );
  }

  // ── La búsqueda ──────────────────────────────────────────────────────────────────────────
  const ques: { k: Que; t: string; n: number }[] = [
    { k: "barcos", t: "Barcos", n: fichas.length },
    { k: "puertos", t: "Puertos", n: puertos.length },
    { k: "encuentros", t: "Encuentros", n: encuentros.length },
    { k: "apagones", t: "Señal apagada", n: apagones.length },
  ];
  const nombreBandera = bandera ? banderas.find((b) => b.codigo === bandera)?.nombre ?? bandera : null;
  const frase = [
    `${n(lista.length)} ${lista.length === 1 ? "barco" : "barcos"}`,
    nombreBandera ? `de ${nombreBandera}` : null,
    zona === "dentro" ? "que pescaron dentro de las 200 millas" : zona === "franja" ? "que pescaron justo afuera" : null,
    soloSinPermiso ? "sin permiso de PRODUCE hallado" : null,
    puertoElegido ? `que entraron a ${puertoElegido.puerto}` : null,
    q ? `con «${texto.trim()}»` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const pagina10 = <T,>(l: T[]) => l.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);

  return (
    <div ref={arriba} className="scroll-mt-3 space-y-3">
      <div className="relative">
        <label htmlFor="mar-buscar" className="sr-only">
          Buscar un barco, un país o un puerto
        </label>
        <IconoPixel nombre="explorar" tamano={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-granate" />
        <input
          id="mar-buscar"
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Barco, MMSI, país o puerto"
          autoComplete="off"
          className="min-h-12 w-full rounded-xl border-2 border-line bg-paper pl-10 pr-10 text-cuerpo text-ink placeholder:text-mute focus:border-granate focus:outline-none"
        />
        {texto ? (
          <button type="button" onClick={() => setTexto("")} aria-label="Borrar la búsqueda" className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-inkSoft hover:bg-paperSoft hover:text-ink">
            <IconoPixel nombre="cerrar" tamano={12} />
          </button>
        ) : null}
      </div>

      {paisesQueCalzan.length || puertosQueCalzan.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-micro text-inkSoft">También:</span>
          {paisesQueCalzan.map((b) => (
            <button
              key={b.codigo}
              type="button"
              onClick={() => {
                setBandera(b.codigo);
                setTexto("");
                setQue("barcos");
              }}
              className="nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-granate/50 bg-granate-50 px-2.5 text-micro font-semibold text-ink"
            >
              <span aria-hidden className="h-2.5 w-2.5 rounded-full border border-black/40" style={{ backgroundColor: colorBandera(b.codigo === "SIN" ? null : b.codigo) }} />
              Barcos de {b.nombre} <span className="font-mono opacity-70">{b.n}</span>
            </button>
          ))}
          {puertosQueCalzan.map((p) => (
            <button
              key={p.clave}
              type="button"
              onClick={() => {
                setPuertoFiltro(p.clave);
                setTexto("");
                setQue("barcos");
              }}
              className="nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 text-micro font-semibold text-ink hover:border-granate/60"
            >
              <span aria-hidden className="h-2.5 w-2.5 rounded-full border border-black/40" style={{ backgroundColor: PUERTO }} />
              Entraron a {p.puerto} <span className="font-mono opacity-70">{p.barcos.size}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div role="tablist" aria-label="Qué buscar" className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-paperSoft p-1">
        {ques.map((x) => (
          <button key={x.k} type="button" role="tab" aria-selected={que === x.k} onClick={() => setQue(x.k)} className={cn("nat-boton min-h-12 rounded-lg px-1 text-micro font-semibold leading-tight", que === x.k ? "bg-paper text-ink shadow-sm" : "text-inkSoft hover:text-ink")}>
            <span key={x.n} className="nat-cifra-cambia block font-display text-dato font-bold tabular-nums">{n(x.n)}</span>
            {x.t}
          </button>
        ))}
      </div>

      {que === "barcos" ? (
        <>
          <div className="space-y-2 rounded-xl border border-line bg-paper p-2.5">
            <div role="group" aria-label="Dónde pescó" className="grid grid-cols-3 gap-1 rounded-lg bg-paperSoft p-1">
              {(
                [
                  ["todos", "Todos"],
                  ["dentro", "Dentro de las 200 millas"],
                  ["franja", "Justo afuera"],
                ] as const
              ).map(([k, t]) => (
                <button key={k} type="button" aria-pressed={zona === k} disabled={conteos.porZona[k] === 0 && zona !== k} onClick={() => setZona(k)} className={cn(segmento(zona === k), "disabled:opacity-40")}>
                  {t} <span key={conteos.porZona[k]} className="nat-cifra-cambia inline-block font-mono font-normal tabular-nums opacity-75">{n(conteos.porZona[k])}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block min-w-0">
                <span className="mb-0.5 block text-micro font-semibold text-inkSoft">País</span>
                <select value={bandera ?? ""} onChange={(e) => setBandera(e.target.value || null)} className={control}>
                  <option value="">Todos ({n([...conteos.porBandera.values()].reduce((a, b) => a + b, 0))})</option>
                  {banderas
                    .map((b) => ({ ...b, ahora: conteos.porBandera.get(b.codigo) ?? 0 }))
                    .filter((b) => b.ahora > 0 || b.codigo === bandera)
                    .sort((a, b) => b.ahora - a.ahora)
                    .map((b) => (
                      <option key={b.codigo} value={b.codigo}>
                        {b.nombre} ({n(b.ahora)})
                      </option>
                    ))}
                </select>
              </label>
              <label className="block min-w-0">
                <span className="mb-0.5 block text-micro font-semibold text-inkSoft">Primero los de más</span>
                <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} className={control}>
                  <option value="horas">horas de pesca</option>
                  <option value="apagones">vacíos de señal</option>
                  <option value="encuentros">encuentros</option>
                </select>
              </label>
            </div>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-micro text-ink">
              <input type="checkbox" checked={soloSinPermiso} onChange={(e) => setSoloSinPermiso(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--granate))]" />
              Sólo los de otra bandera que pescaron dentro sin permiso de PRODUCE hallado <span className="font-mono text-inkSoft">({n(conteos.sinPermisoN)})</span>
            </label>
          </div>

          <div className={cn("flex items-start gap-2 rounded-xl border p-2.5", filtrado ? "border-granate/50 bg-granate-50" : "border-line bg-paperSoft")} aria-live="polite">
            <p className="min-w-0 flex-1 text-meta leading-snug text-ink">
              <b key={lista.length} className="nat-cifra-cambia inline-block font-semibold">{frase}</b>.{" "}
              <span className="text-inkSoft">{lista.length ? "Sus recorridos están en el mapa. Toca uno para ver el suyo." : ""}</span>
            </p>
            {filtrado ? (
              <button type="button" onClick={quitarFiltros} className="nat-boton min-h-9 shrink-0 rounded-lg border border-granate bg-paper px-2.5 text-micro font-semibold text-granate">
                Quitar filtros
              </button>
            ) : null}
          </div>

          {lista.length ? (
            <>
              <ol className="grid gap-1.5">
                {pagina10(lista).map((f) => (
                  <Fila
                    key={f.id}
                    titulo={f.nombre ?? "Sin nombre en la señal"}
                    detalle={`${f.banderaNombre}. ${f.arte ?? "Arte sin identificar"}`}
                    cifra={<span className={f.zonas.includes("dentro") ? "text-[rgb(var(--nat-fuego))]" : undefined}>{n(horas(f))} h</span>}
                    color={colorBandera(f.bandera)}
                    activa={resaltado === f.id}
                    alTocar={() => abrir(f.id)}
                    alPasar={(dentro) => setResaltado(dentro ? f.id : null)}
                    insignias={
                      <>
                        {f.zonas.includes("dentro") ? insignia("dentro de las 200 millas", DENTRO) : null}
                        {f.permisoPeru && !f.permisoPeru.hallado ? insignia("sin permiso hallado") : null}
                        {f.encuentros.total ? insignia(`${n(f.encuentros.total)} ${f.encuentros.total === 1 ? "encuentro" : "encuentros"}`) : null}
                        {f.apagones.total ? insignia(`${n(f.apagones.total)} ${f.apagones.total === 1 ? "vacío" : "vacíos"} de señal`) : null}
                      </>
                    }
                  />
                ))}
              </ol>
              <Paginas total={lista.length} pagina={pagina} alCambiar={setPagina} />
            </>
          ) : (
            <div className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">
              {nombreBandera && zona === "dentro" ? `Ningún barco de ${nombreBandera} pescó dentro de las 200 millas en el año, según su señal. ` : "Ningún barco calza con esta búsqueda. "}
              <button type="button" onClick={quitarFiltros} className="font-semibold text-granate hover:underline">
                Ver todos
              </button>
            </div>
          )}

          <p className="flex flex-wrap gap-x-3 gap-y-1 text-micro text-inkSoft">
            {(
              [
                ["CHN", "China"],
                ["PER", "Perú"],
                ["OTR", "otras banderas"],
                [null, "sin bandera"],
              ] as const
            ).map(([c, t]) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-0.5 w-4 rounded" style={{ backgroundColor: colorBandera(c) }} /> {t}
              </span>
            ))}
          </p>
        </>
      ) : null}

      {que === "puertos" ? (
        <>
          <p className="text-micro leading-relaxed text-inkSoft">A qué puertos entraron los barcos con ficha en el año. Si un barco «extranjero» entra decenas de veces a un puerto peruano, lo más probable es que sea peruano y transmita mal su bandera.</p>
          <ol className="grid gap-1.5">
            {pagina10(puertosLista).map((x) => (
              <Fila
                key={x.clave}
                titulo={x.puerto}
                detalle={`${x.pais ?? "País sin dato"}. ${n(x.barcos.size)} ${x.barcos.size === 1 ? "barco" : "barcos"}: ${[...x.banderas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([b]) => b).join(", ")}`}
                cifra={`${n(x.visitas)} visitas`}
                color={PUERTO}
                alTocar={() => mb?.mapa.flyTo([x.lat, x.lon], 9, { duration: 0.7 })}
                accion={
                  <span className="mt-0.5 flex flex-wrap gap-x-3 px-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPuertoFiltro(x.clave);
                        setQue("barcos");
                      }}
                      className="inline-flex min-h-8 items-center gap-1 text-micro font-semibold text-granate hover:underline"
                    >
                      Sus barcos y recorridos
                    </button>
                    <a href={`${base}/mar/puertos/${idPuerto(x.puerto, x.codigoPais)}?desde=mar`} className="inline-flex min-h-8 items-center gap-1 text-micro font-semibold text-granate hover:underline">
                      Su página <IconoPixel nombre="flecha" tamano={9} />
                    </a>
                  </span>
                }
              />
            ))}
          </ol>
          <Paginas total={puertosLista.length} pagina={pagina} alCambiar={setPagina} />
        </>
      ) : null}

      {que === "encuentros" ? (
        <>
          <p className="text-micro leading-relaxed text-inkSoft">Las veces que dos barcos estuvieron pegados y casi quietos en el mar. Puede ser un trasbordo de carga o de combustible; el modelo no sabe qué pasó. Toca uno para verlo en el mapa.</p>
          <ol className="grid gap-1.5">
            {pagina10(encuentrosLista).map((e, i) => (
              <Fila
                key={`${e.dia}-${i}`}
                titulo={`${e.a} con ${e.b}`}
                detalle={`${e.aBandera}${e.bBandera && e.bBandera !== e.aBandera ? ` y ${e.bBandera}` : ""}. ${dia(e.dia)}`}
                cifra={`${e.horas.toLocaleString("es-PE")} h`}
                color={ENCUENTRO}
                alTocar={() => mb?.mapa.flyTo([e.lat, e.lon], 9, { duration: 0.7 })}
                accion={
                  <button type="button" onClick={() => abrir(e.id)} className="mt-0.5 inline-flex min-h-8 items-center px-1 text-micro font-semibold text-granate hover:underline">
                    Ver el recorrido de {e.a}
                  </button>
                }
              />
            ))}
          </ol>
          <Paginas total={encuentrosLista.length} pagina={pagina} alCambiar={setPagina} />
        </>
      ) : null}

      {que === "apagones" ? (
        <>
          <p className="text-micro leading-relaxed text-inkSoft">
            Un barco que deja de transmitir no se ve en ningún mapa. La línea punteada une donde se apagó con donde volvió. <b className="font-semibold text-ink">{n(apagones.filter((g) => g.intencional).length)}</b> de {n(apagones.length)} el modelo los cree apagados a propósito.
          </p>
          <ol className="grid gap-1.5">
            {pagina10(apagonesLista).map((g, i) => (
              <Fila
                key={`${g.id}-${g.desde}-${i}`}
                titulo={g.barco}
                detalle={`${g.bandera}. ${dia(g.desde)}; reapareció a ${n(g.km)} km${g.intencional ? ". El modelo lo cree intencional" : ""}`}
                cifra={`${n(Math.round(g.horas))} h`}
                color={APAGON}
                alTocar={() => mb?.mapa.flyToBounds([[g.apaga[1], g.apaga[0]], [g.vuelve[1], g.vuelve[0]]], { padding: [60, 60], maxZoom: 9, duration: 0.7 })}
                accion={
                  <button type="button" onClick={() => abrir(g.id)} className="mt-0.5 inline-flex min-h-8 items-center px-1 text-micro font-semibold text-granate hover:underline">
                    Ver el recorrido de {g.barco}
                  </button>
                }
              />
            ))}
          </ol>
          <Paginas total={apagonesLista.length} pagina={pagina} alCambiar={setPagina} />
        </>
      ) : null}

      <p className="text-micro leading-relaxed text-mute">
        Tienen ficha los barcos de otra bandera que pescaron dentro de las 200 millas y los que más pescaron en la franja de {franjaMillas} millas de afuera. Sólo salen los que transmiten su posición.
      </p>
    </div>
  );
}
