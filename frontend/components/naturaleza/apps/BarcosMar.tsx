"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { enAnillo } from "@/lib/naturaleza/geo";
import { idPuerto } from "@/lib/naturaleza/puerto-id";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { esc } from "../mapa/capas";
import type { MapaBase } from "./useMapaBase";

/**
 * Los barcos de pesca, uno por uno (Gobserva Naturaleza, 2026-11-29, el usuario: «lo veo demasiado simple, sin
 * información, sin fichas, sin interacciones»). Una lista que se filtra por zona, bandera y nombre; al elegir un barco se
 * abre su ficha (qué nave es, en qué organizaciones regionales figura autorizado, cuánto pescó y cuándo) y el mapa dibuja
 * lo que su señal dejó ver en el año: cada evento de pesca, cada encuentro con otro barco, cada vacío de su señal y cada
 * visita a puerto. Cada cosa se puede tocar. Datos de la nave: nada del armador ni del dueño.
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
type Capa = "pesca" | "encuentros" | "apagones" | "puertos";

export function BarcosMar({ mb, base, limite, franjaMillas, banderaInicial, barcoInicial }: { mb: MapaBase | null; base: string; limite: number[]; franjaMillas: number; banderaInicial?: string | null; /** El barco con el que se abre (viene de su página). */ barcoInicial?: number | null }) {
  const [fichas, setFichas] = useState<FichaBarco[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [zona, setZona] = useState<"todos" | "dentro" | "franja">("todos");
  const [bandera, setBandera] = useState<string | null>(banderaInicial ?? null);
  const [texto, setTexto] = useState("");
  // El permiso de pesca de PRODUCE: sólo aplica a los barcos de otra bandera que pescaron dentro.
  const [permiso, setPermiso] = useState<"todos" | "con" | "sin">("todos");
  const [orden, setOrden] = useState<"horas" | "apagones" | "encuentros">("horas");
  const [elegido, setElegido] = useState<number | null>(barcoInicial ?? null);
  const [ver, setVer] = useState<Record<Capa, boolean>>({ pesca: true, encuentros: true, apagones: true, puertos: true });
  const fichaRef = useRef<HTMLDivElement>(null);
  // El recorrido en el tiempo: hasta qué mes se dibuja (null, todo el año) y si está avanzando solo.
  const [corte, setCorte] = useState<string | null>(null);
  const [andando, setAndando] = useState(false);
  /** Qué se mira: los barcos uno por uno, o toda la flota con ficha junta por puertos, encuentros o vacíos de señal. */
  const [vista, setVista] = useState<"barcos" | "puertos" | "encuentros" | "apagones">("barcos");

  useEffect(() => {
    const c = new AbortController();
    fetch(`${base}/mar/barcos`, { signal: c.signal })
      .then((r) => r.json())
      .then((d: { fichas: FichaBarco[] }) => setFichas(d.fichas))
      .catch(() => !c.signal.aborted && setFallo(true));
    return () => c.abort();
  }, [base]);
  useEffect(() => {
    if (banderaInicial !== undefined) setBandera(banderaInicial ?? null);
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
  const lista = useMemo(() => {
    const q = texto.trim().toLowerCase();
    return (fichas ?? [])
      .filter((f) => (zona === "todos" || f.zonas.includes(zona)) && (!bandera || (f.bandera ?? "SIN") === bandera) && (!q || (f.nombre ?? "").toLowerCase().includes(q) || (f.mmsi ?? "").includes(q)) && (permiso === "todos" || (!!f.permisoPeru && f.permisoPeru.hallado === (permiso === "con"))))
      .sort((a, b) => (orden === "horas" ? horas(b) - horas(a) : orden === "apagones" ? b.apagones.total - a.apagones.total || horas(b) - horas(a) : b.encuentros.total - a.encuentros.total || horas(b) - horas(a)));
  }, [fichas, zona, bandera, texto, orden, permiso]);
  const el = fichas?.find((f) => f.id === elegido) ?? null;

  // Los puertos: cada visita de cada barco, juntas por puerto.
  const puertos = useMemo(() => {
    const m = new Map<string, { puerto: string; pais: string | null; codigoPais: string | null; visitas: number; barcos: Set<number>; banderas: Map<string, number>; lon: number; lat: number }>();
    for (const f of fichas ?? [])
      for (const v of f.puertos.lista) {
        if (!v.puerto) continue;
        const k = `${v.puerto}|${v.pais ?? ""}`;
        const x = m.get(k) ?? { puerto: v.puerto, pais: v.paisNombre ?? v.pais ?? null, codigoPais: v.pais ?? null, visitas: 0, barcos: new Set<number>(), banderas: new Map<string, number>(), lon: 0, lat: 0 };
        x.lon = (x.lon * x.visitas + v.lon) / (x.visitas + 1);
        x.lat = (x.lat * x.visitas + v.lat) / (x.visitas + 1);
        x.visitas++;
        x.barcos.add(f.id);
        x.banderas.set(f.banderaNombre, (x.banderas.get(f.banderaNombre) ?? 0) + 1);
        m.set(k, x);
      }
    return [...m.values()].sort((a, b) => b.visitas - a.visitas);
  }, [fichas]);
  // Los encuentros de toda la flota con ficha: el mismo encuentro lo cuentan los dos barcos, así que se juntan por día y lugar.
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
  const intencionales = apagones.filter((g) => g.intencional).length;
  // Cuántos barcos de la franja figuran autorizados por la organización regional que ordena esa pesca (la OROP del Pacífico Sur).
  const franja = (fichas ?? []).filter((f) => f.zonas.includes("franja"));
  const conPermiso = franja.filter((f) => f.permisos.some((x) => x.sigla === "SPRFMO")).length;
  const adentro = useMemo(() => (el ? el.pesca.puntos.filter((p) => enAnillo(p[0], p[1], limite)) : []), [el, limite]);

  // El mapa dibuja lo que la señal del barco dejó ver en el año.
  useEffect(() => {
    if (!mb || !el) return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup();
    const caja: [number, number][] = [];
    const nombre = esc(el.nombre ?? "Barco sin nombre en la señal");
    const aTiempo = (d: string) => !corte || d.slice(0, 7) <= corte;
    if (ver.pesca) {
      // El camino: sus eventos de pesca unidos en el orden en que pasaron.
      const orden = el.pesca.puntos.filter((p) => aTiempo(p[2])).sort((a, b) => (a[2] < b[2] ? -1 : 1));
      if (orden.length > 1) L.polyline(orden.map((p) => [p[1], p[0]] as [number, number]), { pane: "bordes", color: "rgb(255 255 255)", weight: 1.4, opacity: 0.55, interactive: false }).addTo(grupo);
    }
    if (ver.pesca)
      for (const [lon, lat, d, h] of el.pesca.puntos) {
        if (!aTiempo(d)) continue;
        const dentro = enAnillo(lon, lat, limite);
        caja.push([lat, lon]);
        L.circleMarker([lat, lon], { pane: "puntos", radius: 3 + Math.min(7, Math.sqrt(h)), color: "rgb(20 20 20)", weight: 0.8, fillColor: dentro ? DENTRO : FUERA, fillOpacity: 0.85 })
          .bindPopup(`<p class="nat-popup-t">Pesca aparente de ${nombre}</p><p class="nat-popup-d">${dia(d)}, durante ${h.toLocaleString("es-PE")} horas.</p><p class="nat-popup-d"><b>${dentro ? "Dentro de las 200 millas del Perú." : "Fuera de las 200 millas, en aguas internacionales."}</b></p><p class="nat-popup-d nat-popup-m">${Math.abs(lat).toFixed(2)}° S, ${Math.abs(lon).toFixed(2)}° O</p>`, { className: "nat-popup", maxWidth: 280 })
          .addTo(grupo);
      }
    if (ver.encuentros)
      for (const e of el.encuentros.lista) {
        if (!aTiempo(e.dia)) continue;
        caja.push([e.lat, e.lon]);
        L.circleMarker([e.lat, e.lon], { pane: "puntos", radius: 8, color: "rgb(255 255 255)", weight: 2, fillColor: ENCUENTRO, fillOpacity: 0.95 })
          .bindPopup(`<p class="nat-popup-t">Encuentro en el mar</p><p class="nat-popup-d">${dia(e.dia)}: ${nombre} estuvo ${e.horas.toLocaleString("es-PE")} horas pegado a <b>${esc(e.con ?? "otro barco")}</b>${e.banderaConNombre ? ` (${esc(e.banderaConNombre)})` : ""}.</p><p class="nat-popup-pie">Dos barcos juntos y casi quietos pueden estar pasándose carga o combustible. Es un indicio que estima un modelo.</p>`, { className: "nat-popup", maxWidth: 280 })
          .addTo(grupo);
      }
    if (ver.apagones)
      for (const g of el.apagones.lista) {
        if (!aTiempo(g.desde)) continue;
        const a: [number, number] = [g.apaga[1], g.apaga[0]];
        const b: [number, number] = [g.vuelve[1], g.vuelve[0]];
        caja.push(a, b);
        const ventana = `<p class="nat-popup-t">Vacío en su señal</p><p class="nat-popup-d">Del ${dia(g.desde)} al ${dia(g.hasta)}: ${n(Math.round(g.horas))} horas sin transmitir. Entre donde se apagó y donde volvió hay ${n(g.km)} km.</p><p class="nat-popup-d"><b>${g.intencional ? "El modelo cree que fue un apagado intencional." : "El modelo no lo marca como intencional: pudo ser mala recepción."}</b></p>`;
        L.polyline([a, b], { pane: "bordes", color: APAGON, weight: 3, dashArray: "3 7", opacity: 0.95 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 280 }).addTo(grupo);
        L.circleMarker(a, { pane: "puntos", radius: 6, color: "rgb(20 20 20)", weight: 1.5, fillColor: APAGON, fillOpacity: 0.95 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 280 }).addTo(grupo);
        L.circleMarker(b, { pane: "puntos", radius: 4, color: APAGON, weight: 2, fillColor: "rgb(20 20 20)", fillOpacity: 0.9 }).bindPopup(ventana, { className: "nat-popup", maxWidth: 280 }).addTo(grupo);
      }
    if (ver.puertos)
      for (const p of el.puertos.lista) {
        if (!aTiempo(p.dia)) continue;
        caja.push([p.lat, p.lon]);
        L.circleMarker([p.lat, p.lon], { pane: "puntos", radius: 9, color: "rgb(20 20 20)", weight: 2, fillColor: PUERTO, fillOpacity: 0.95 })
          .bindPopup(`<p class="nat-popup-t">Visita a puerto</p><p class="nat-popup-d">${dia(p.dia)}: ${nombre} en <b>${esc(p.puerto ?? "un puerto")}</b>${p.paisNombre ? `, ${esc(p.paisNombre)}` : ""}, unas ${n(Math.round(p.horas))} horas.</p>`, { className: "nat-popup", maxWidth: 280 })
          .addTo(grupo);
      }
    grupo.addTo(mapa);
    return () => {
      grupo.remove();
    };
  }, [mb, el, ver, limite, corte]);

  useEffect(() => {
    if (!mb || el || vista === "barcos") return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup();
    if (vista === "puertos")
      for (const x of puertos)
        L.circleMarker([x.lat, x.lon], { pane: "puntos", radius: 5 + Math.min(16, Math.sqrt(x.visitas) * 1.6), color: "rgb(20 20 20)", weight: 1.5, fillColor: PUERTO, fillOpacity: 0.9 })
          .bindPopup(`<p class="nat-popup-t">${esc(x.puerto)}</p><div class="nat-popup-datos"><span><b>${n(x.visitas)}</b>visitas</span><span><b>${n(x.barcos.size)}</b>barcos</span><span><b>${esc(x.pais ?? "Sin dato")}</b>país</span></div><p class="nat-popup-d">Banderas que más entraron: ${[...x.banderas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([b, k]) => `${esc(b)} (${n(k)})`).join(", ")}.</p><p class="nat-popup-pie">Visitas de los barcos con ficha, en el último año.</p>`, { className: "nat-popup", maxWidth: 290, minWidth: 240 })
          .addTo(grupo);
    if (vista === "encuentros")
      for (const e of encuentros)
        L.circleMarker([e.lat, e.lon], { pane: "puntos", radius: 5 + Math.min(8, e.horas / 2), color: "rgb(255 255 255)", weight: 1.5, fillColor: ENCUENTRO, fillOpacity: 0.9 })
          .bindPopup(`<p class="nat-popup-t">Encuentro en el mar</p><p class="nat-popup-d">${dia(e.dia)}: <b>${esc(e.a)}</b> (${esc(e.aBandera)}) y <b>${esc(e.b)}</b>${e.bBandera ? ` (${esc(e.bBandera)})` : ""} estuvieron ${e.horas.toLocaleString("es-PE")} horas juntos.</p><p class="nat-popup-pie">Dos barcos juntos y casi quietos pueden estar pasándose carga o combustible. Es un indicio que estima un modelo.</p>`, { className: "nat-popup", maxWidth: 290 })
          .addTo(grupo);
    if (vista === "apagones")
      for (const g of apagones) {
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
  }, [mb, el, vista, puertos, encuentros, apagones]);

  // Al elegir un barco, el mapa va a donde estuvo y la ficha sube a la vista.
  useEffect(() => {
    if (!mb || !el) return;
    const pts: Leaflet.LatLngExpression[] = [...el.pesca.puntos.map((p) => [p[1], p[0]] as [number, number]), ...el.encuentros.lista.map((e) => [e.lat, e.lon] as [number, number]), ...el.puertos.lista.map((p) => [p.lat, p.lon] as [number, number])];
    // Algunos barcos pescan también al otro lado del Pacífico: el mapa encuadra sólo lo que hicieron frente al Perú.
    const cerca = pts.filter((q) => {
      const [la, lo] = q as [number, number];
      return lo > -96 && lo < -68 && la > -26 && la < 3;
    });
    if (cerca.length) mb.mapa.flyToBounds(mb.L.latLngBounds(cerca), { padding: [40, 40], maxZoom: 9, duration: 0.8 });
    fichaRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (window.innerWidth < 1024) mb.mapa.getContainer().scrollIntoView({ behavior: "smooth", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, elegido]);

  const meses = useMemo(() => {
    if (!el) return [];
    const m = new Map<string, number>();
    for (const p of el.pesca.puntos) m.set(p[2].slice(0, 7), (m.get(p[2].slice(0, 7)) ?? 0) + p[3]);
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, [el]);
  const maxMes = Math.max(1, ...meses.map((x) => x[1]));
  // Al cambiar de barco, el recorrido vuelve a todo el año.
  useEffect(() => {
    setCorte(null);
    setAndando(false);
  }, [elegido]);
  // Avanza solo, un mes cada 900 ms, y se detiene en el último.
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
  const pildora = (activa: boolean) => cn("nat-boton min-h-9 shrink-0 rounded-lg border px-2.5 text-micro font-semibold", activa ? "border-granate bg-granate text-paper" : "border-line bg-paper text-ink hover:border-granate/50");

  if (!fichas)
    return (
      <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft" aria-live="polite">
        {fallo ? "No se pudieron cargar las fichas de los barcos. Recarga la página." : "Cargando las fichas de los barcos…"}
      </p>
    );

  const contadores: { clave: Capa; valor: number; texto: string; color: string }[] = el
    ? [
        { clave: "pesca", valor: el.pesca.total, texto: "eventos de pesca", color: FUERA },
        { clave: "encuentros", valor: el.encuentros.total, texto: "encuentros con otro barco", color: ENCUENTRO },
        { clave: "apagones", valor: el.apagones.total, texto: "vacíos en su señal", color: APAGON },
        { clave: "puertos", valor: el.puertos.total, texto: "visitas a puerto", color: PUERTO },
      ]
    : [];

  const abrir = (id: number) => {
    setVista("barcos");
    setElegido(id);
  };
  const vistas = [
    { k: "barcos" as const, t: "Barcos", n: fichas.length },
    { k: "puertos" as const, t: "Puertos", n: puertos.length },
    { k: "encuentros" as const, t: "Encuentros", n: encuentros.length },
    { k: "apagones" as const, t: "Vacíos de señal", n: apagones.length },
  ];

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Qué mirar de los barcos" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {vistas.map((x) => (
          <button key={x.k} type="button" role="tab" aria-selected={vista === x.k} onClick={() => { setVista(x.k); if (x.k !== "barcos") setElegido(null); }} className={cn("nat-boton rounded-xl border px-2.5 py-2 text-left", vista === x.k ? "border-granate bg-granate text-paper" : "border-line bg-paper text-ink hover:border-granate/50")}>
            <span className="block font-display text-bloque font-bold leading-none tabular-nums">{n(x.n)}</span>
            <span className="mt-0.5 block text-micro font-semibold leading-snug">{x.t}</span>
          </button>
        ))}
      </div>

      {vista === "puertos" ? (
        <section>
          <p className="rounded-xl border border-line bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">
            A qué puertos entraron los barcos con ficha en el último año. Si un barco «extranjero» entra decenas de veces a un puerto peruano, lo más probable es que sea peruano y transmita mal su bandera.
          </p>
          <ol className="mt-2 grid max-h-[26rem] gap-1.5 overflow-y-auto pr-1">
            {puertos.map((x) => (
              <li key={x.puerto + (x.pais ?? "")}>
                <button type="button" onClick={() => mb?.mapa.flyTo([x.lat, x.lon], 9, { duration: 0.7 })} className="nat-boton w-full rounded-xl border border-line bg-paperSoft px-3 py-2.5 text-left hover:border-granate/50">
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block break-words text-dato font-semibold text-ink">{x.puerto}</span>
                      <span className="block text-micro leading-relaxed text-inkSoft">
                        {/* recorte: las dos banderas con más visitas; la ventana del mapa da tres. */}
                        {x.pais ?? "País sin dato"}. {n(x.barcos.size)} {x.barcos.size === 1 ? "barco" : "barcos"}: {[...x.banderas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([b]) => b).join(", ")}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-meta font-bold tabular-nums text-ink">{n(x.visitas)} visitas</span>
                  </span>
                  <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full" style={{ width: `${Math.max(2, (x.visitas / Math.max(1, puertos[0]?.visitas ?? 1)) * 100)}%`, backgroundColor: PUERTO }} />
                  </span>
                </button>
                <a href={`${base}/mar/puertos/${idPuerto(x.puerto, x.codigoPais)}?desde=mar`} className="mt-1 inline-flex min-h-8 items-center gap-1 px-1 text-micro font-semibold text-granate hover:underline">
                  La página de este puerto <IconoPixel nombre="flecha" tamano={9} />
                </a>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {vista === "encuentros" ? (
        <section>
          <p className="rounded-xl border border-line bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">
            Las veces que dos barcos estuvieron pegados y casi quietos en el mar. Puede ser un trasbordo de carga o de combustible; el modelo no sabe qué pasó. Toca uno para verlo en el mapa.
          </p>
          <ol className="mt-2 grid max-h-[26rem] gap-1.5 overflow-y-auto pr-1">
            {encuentros.map((e, i) => (
              <li key={i}>
                <button type="button" onClick={() => mb?.mapa.flyTo([e.lat, e.lon], 9, { duration: 0.7 })} className="nat-boton w-full rounded-xl border border-line bg-paperSoft px-3 py-2.5 text-left hover:border-granate/50">
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block break-words text-dato font-semibold text-ink">
                        {e.a} con {e.b}
                      </span>
                      <span className="block text-micro leading-relaxed text-inkSoft">
                        {e.aBandera}
                        {e.bBandera && e.bBandera !== e.aBandera ? ` y ${e.bBandera}` : ""}. {dia(e.dia)}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-meta font-bold tabular-nums text-ink">{e.horas.toLocaleString("es-PE")} h</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {vista === "apagones" ? (
        <section>
          <dl className="grid grid-cols-2 gap-2">
            {[
              [n(apagones.length), "vacíos en la señal de los barcos con ficha"],
              [n(intencionales), "que el modelo cree apagados a propósito"],
            ].map(([v, e]) => (
              <div key={e} className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
                <dd className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{v}</dd>
                <dt className="mt-1 text-micro leading-snug text-inkSoft">{e}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-micro leading-relaxed text-inkSoft">Un barco que deja de transmitir no se ve en ningún mapa. La línea punteada une donde se apagó con donde volvió. De más horas a menos:</p>
          <ol className="mt-2 grid max-h-[24rem] gap-1.5 overflow-y-auto pr-1">
            {apagones.map((g, i) => (
              <li key={i}>
                <button type="button" onClick={() => mb?.mapa.flyToBounds([[g.apaga[1], g.apaga[0]], [g.vuelve[1], g.vuelve[0]]], { padding: [60, 60], maxZoom: 9, duration: 0.7 })} className="nat-boton w-full rounded-xl border border-line bg-paperSoft px-3 py-2.5 text-left hover:border-granate/50">
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block break-words text-dato font-semibold text-ink">{g.barco}</span>
                      <span className="block text-micro leading-relaxed text-inkSoft">
                        {g.bandera}. {dia(g.desde)}; reapareció a {n(g.km)} km{g.intencional ? ". El modelo lo cree intencional" : ""}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-meta font-bold tabular-nums text-ink">{n(Math.round(g.horas))} h</span>
                  </span>
                </button>
                <button type="button" onClick={() => abrir(g.id)} className="mt-0.5 inline-flex min-h-8 items-center px-1 text-micro font-semibold text-granate hover:underline">
                  Ver la ficha de {g.barco}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {vista === "barcos" && franja.length ? (
        <p className="rounded-xl border border-line bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">
          De los {n(franja.length)} barcos que más pescaron justo afuera, <b className="font-semibold text-ink">{n(conPermiso)}</b> figuran autorizados por la Organización Regional de Pesca del Pacífico Sur, que ordena esa pesquería, y <b className="font-semibold text-ink">{n(franja.length - conPermiso)}</b> no aparecen en su registro público.
        </p>
      ) : null}

      {el ? (
        <div ref={fichaRef} className="scroll-mt-3 rounded-2xl border border-granate/40 bg-granate-50 p-3.5" aria-live="polite">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words font-display text-bloque font-bold leading-tight text-ink">{el.nombre ?? "Barco sin nombre en su señal"}</p>
              <p className="mt-1 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-paper px-2 py-0.5 text-micro font-semibold text-ink">{el.banderaNombre}</span>
                {el.zonas.includes("dentro") ? <span className="rounded-md px-2 py-0.5 text-micro font-semibold text-white" style={{ backgroundColor: DENTRO }}>Pescó dentro de las 200 millas</span> : null}
                {el.zonas.includes("franja") ? <span className="rounded-md bg-paper px-2 py-0.5 text-micro font-semibold text-ink">Pescó en la franja de afuera</span> : null}
              </p>
            </div>
            <button type="button" onClick={() => setElegido(null)} aria-label="Cerrar la ficha del barco" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink hover:bg-paper">
              <IconoPixel nombre="cerrar" tamano={13} />
            </button>
          </div>

          {el.permisoPeru ? (
            <a href={`${base}/mar/barcos/${el.id}?desde=mar`} className={cn("nat-boton mt-2.5 flex items-start gap-2.5 rounded-xl border p-3", el.permisoPeru.hallado ? "border-granate/50 bg-paper" : "border-[rgb(var(--nat-oro)/0.7)] bg-[rgb(var(--nat-oro)/0.14)]")}>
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
              <IconoPixel nombre="flecha" tamano={11} className="mt-1 shrink-0 text-granate" />
            </a>
          ) : null}
          <a href={`${base}/mar/barcos/${el.id}?desde=mar`} className="nat-boton mt-2.5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper">
            Abrir la página de este barco <IconoPixel nombre="flecha" tamano={11} />
          </a>
          <p className="mt-2.5 rounded-xl border border-line bg-paper px-3 py-2 text-meta leading-relaxed text-ink">
            {adentro.length ? (
              <>
                <b>{n(adentro.length)}</b> de sus eventos de pesca cayeron <b>dentro de las 200 millas</b>; el último, el {dia(adentro.map((p) => p[2]).sort().at(-1) ?? null)}.
              </>
            ) : el.pesca.puntos.length ? (
              <>Ninguno de sus {n(el.pesca.puntos.length)} eventos de pesca cayó dentro de las 200 millas: todos fueron en aguas internacionales.</>
            ) : (
              <>La API no trae eventos de pesca con posición para este barco en el periodo.</>
            )}
          </p>

          <dl className="mt-2.5 grid grid-cols-3 gap-1.5">
            {[
              [el.eslora_m ? `${el.eslora_m.toLocaleString("es-PE")} m` : "Sin dato", "eslora"],
              [el.tonelaje_gt ? `${n(Math.round(el.tonelaje_gt))} GT` : "Sin dato", "tonelaje"],
              [n(el.horas_dentro + el.horas_franja), "horas de pesca"],
              [el.imo ?? "Sin dato", "número IMO"],
              [el.senal ?? "Sin dato", "señal de llamada"],
              [el.transmite_desde ? el.transmite_desde.slice(0, 4) : "Sin dato", "transmite desde"],
            ].map(([v, e]) => (
              <div key={e} className="min-w-0 rounded-lg border border-line bg-paper px-2 py-1.5">
                <dd className="truncate font-mono text-meta font-bold tabular-nums text-ink">{v}</dd>
                <dt className="text-micro leading-snug text-inkSoft">{e}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-1.5 text-micro text-inkSoft">
            {el.arte ?? "Arte de pesca sin identificar"}. MMSI {el.mmsi ?? "sin dato"}.
          </p>

          <p className="mt-3 text-micro font-semibold text-ink">En el mapa (toca para mostrar u ocultar)</p>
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
            {el.merodeos ? <span>Además, {n(el.merodeos)} veces a la deriva lejos de puerto.</span> : null}
          </p>

          {meses.length ? (
            <div className="mt-3 rounded-xl border border-line bg-paper p-2.5">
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
                <div className="min-w-0 flex-1">
                  <p className="text-dato font-semibold leading-tight text-ink">Su recorrido en el tiempo</p>
                  <p className="text-micro leading-snug text-inkSoft" aria-live="polite">
                    {corte ? `El mapa muestra hasta ${MESES[Number(corte.slice(5)) - 1]} ${corte.slice(0, 4)}.` : "El mapa muestra todo el año. Toca un mes o dale a reproducir."}
                  </p>
                </div>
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
                {meses.map(([m, h]) => {
                  const pasado = !corte || m <= corte;
                  return (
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
                      <span className={cn("block w-full rounded-t-sm", pasado ? "bg-granate" : "bg-paperDeep")} style={{ height: `${Math.max(4, (h / maxMes) * 100)}%` }} />
                    </button>
                  );
                })}
              </div>
              <div aria-hidden className="mt-0.5 flex gap-1 font-mono text-micro text-mute">
                {meses.map(([m]) => (
                  <span key={m} className="min-w-0 flex-1 truncate text-center">
                    {MESES[Number(m.slice(5)) - 1].slice(0, 3)}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-micro leading-snug text-mute">La línea blanca une sus eventos de pesca en el orden en que pasaron: es su camino aproximado, no su ruta exacta.</p>
            </div>
          ) : null}

          {el.permisos.length ? (
            <div className="mt-3">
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
            <p className="mt-3 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-micro leading-snug text-inkSoft">No figura con autorización en los registros públicos de las organizaciones regionales de pesca que junta la fuente.</p>
          )}

          {el.encuentros.lista.length ? (
            <div className="mt-3">
              <p className="text-micro font-semibold text-ink">Con quién se encontró en el mar</p>
              <ul className="mt-1 grid max-h-40 gap-1 overflow-y-auto pr-1">
                {el.encuentros.lista.map((e, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => mb?.mapa.flyTo([e.lat, e.lon], 9, { duration: 0.7 })} className="nat-boton flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-left text-micro hover:border-granate/50">
                      <span className="min-w-0">
                        <b className="block truncate font-semibold text-ink">{e.con ?? "Otro barco"}</b>
                        <span className="text-inkSoft">
                          {e.banderaConNombre ?? "Sin bandera"}, {dia(e.dia)}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-inkSoft">{e.horas.toLocaleString("es-PE")} h</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {el.apagones.lista.length ? (
            <div className="mt-3">
              <p className="text-micro font-semibold text-ink">Cuándo dejó de transmitir</p>
              <ul className="mt-1 grid max-h-40 gap-1 overflow-y-auto pr-1">
                {el.apagones.lista.map((g, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => mb?.mapa.flyToBounds([[g.apaga[1], g.apaga[0]], [g.vuelve[1], g.vuelve[0]]], { padding: [60, 60], maxZoom: 9, duration: 0.7 })} className="nat-boton flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-left text-micro hover:border-granate/50">
                      <span className="min-w-0">
                        <b className="block font-semibold text-ink">
                          {dia(g.desde)}: {n(Math.round(g.horas))} horas
                        </b>
                        <span className="text-inkSoft">{g.intencional ? "El modelo lo cree intencional" : "Sin señal de intención"}; reapareció a {n(g.km)} km</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {el.puertos.lista.length ? (
            <div className="mt-3">
              <p className="text-micro font-semibold text-ink">Puertos que visitó</p>
              <ul className="mt-1 grid max-h-32 gap-1 overflow-y-auto pr-1">
                {el.puertos.lista.map((p, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => mb?.mapa.flyTo([p.lat, p.lon], 10, { duration: 0.7 })} className="nat-boton flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-left text-micro hover:border-granate/50">
                      <span className="min-w-0">
                        <b className="block truncate font-semibold text-ink">{p.puerto ?? "Puerto sin nombre"}</b>
                        <span className="text-inkSoft">
                          {p.paisNombre ?? ""} {dia(p.dia)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="mt-3 text-micro leading-relaxed text-mute">Un evento de pesca, un encuentro o un vacío de señal los estima un modelo a partir del AIS: son indicios, no pruebas de una falta. Nada del armador ni del dueño.</p>
        </div>
      ) : null}

      {vista === "barcos" ? (
      <>
      <div className="rounded-2xl border border-line bg-paperSoft p-3">
        <label className="block">
          <span className="sr-only">Buscar un barco por su nombre o su MMSI</span>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Busca un barco por nombre o MMSI" className="min-h-10 w-full rounded-lg border border-line bg-paper px-3 text-meta text-ink placeholder:text-mute focus:border-granate focus:outline-none" />
        </label>
        <div className="mt-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Dónde pescó">
          {(
            [
              ["todos", "Todos"],
              ["dentro", "Dentro de las 200 millas"],
              ["franja", "Justo afuera"],
            ] as const
          ).map(([k, t]) => (
            <button key={k} type="button" aria-pressed={zona === k} onClick={() => setZona(k)} className={pildora(zona === k)}>
              {t}
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Permiso de pesca del Perú">
          {(
            [
              ["todos", "Con o sin permiso"],
              ["con", "Con permiso de PRODUCE"],
              ["sin", "Sin resolución hallada"],
            ] as const
          ).map(([k, t2]) => (
            <button key={k} type="button" aria-pressed={permiso === k} onClick={() => setPermiso(k)} className={pildora(permiso === k)}>
              {t2}
              {k !== "todos" ? <span className="ml-1 font-mono opacity-70">{(fichas ?? []).filter((f) => f.permisoPeru && f.permisoPeru.hallado === (k === "con")).length}</span> : null}
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Bandera">
          <button type="button" aria-pressed={!bandera} onClick={() => setBandera(null)} className={pildora(!bandera)}>
            Todas las banderas
          </button>
          {banderas.map((b) => (
            <button key={b.codigo} type="button" aria-pressed={bandera === b.codigo} onClick={() => setBandera(bandera === b.codigo ? null : b.codigo)} className={pildora(bandera === b.codigo)}>
              {b.nombre} <span className="ml-1 font-mono opacity-70">{b.n}</span>
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Ordenar">
          <span className="shrink-0 text-micro text-inkSoft">Primero los de más</span>
          {(
            [
              ["horas", "horas de pesca"],
              ["apagones", "vacíos de señal"],
              ["encuentros", "encuentros"],
            ] as const
          ).map(([k, t]) => (
            <button key={k} type="button" aria-pressed={orden === k} onClick={() => setOrden(k)} className={pildora(orden === k)}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <p className="text-micro text-inkSoft" aria-live="polite">
        {n(lista.length)} {lista.length === 1 ? "barco" : "barcos"} con ficha. Toca uno para ver dónde pescó.
      </p>
      <ol className="grid max-h-[26rem] gap-1.5 overflow-y-auto pr-1">
        {lista.map((f) => (
          <li key={f.id}>
            <button type="button" aria-pressed={elegido === f.id} onClick={() => setElegido(elegido === f.id ? null : f.id)} className={cn("nat-boton w-full rounded-xl border px-3 py-2.5 text-left", elegido === f.id ? "border-granate bg-granate-50" : "border-line bg-paperSoft hover:border-granate/50")}>
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block break-words text-dato font-semibold leading-snug text-ink">{f.nombre ?? "Sin nombre en la señal"}</span>
                  <span className="block text-micro leading-relaxed text-inkSoft">
                    {f.banderaNombre}. {f.arte ?? "Arte sin identificar"}
                  </span>
                </span>
                <span className={cn("shrink-0 font-mono text-meta font-bold tabular-nums", f.zonas.includes("dentro") ? "text-[rgb(var(--nat-fuego))]" : "text-ink")}>{n(horas(f))} h</span>
              </span>
              <span className="mt-1.5 flex flex-wrap gap-1">
                {f.zonas.includes("dentro") ? <span className="rounded px-1.5 py-0.5 text-micro font-semibold text-white" style={{ backgroundColor: DENTRO }}>dentro de las 200 millas</span> : null}
                {f.encuentros.total ? <span className="rounded bg-paper px-1.5 py-0.5 text-micro font-semibold text-ink">{n(f.encuentros.total)} encuentros</span> : null}
                {f.apagones.total ? <span className="rounded bg-paper px-1.5 py-0.5 text-micro font-semibold text-ink">{n(f.apagones.total)} vacíos de señal</span> : null}
                {f.puertos.total ? <span className="rounded bg-paper px-1.5 py-0.5 text-micro font-semibold text-ink">{n(f.puertos.total)} puertos</span> : null}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {!lista.length ? <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Ningún barco calza con ese filtro.</p> : null}
      </>
      ) : null}
      <p className="text-micro leading-relaxed text-mute">
        Tienen ficha los barcos de otra bandera que pescaron dentro de las 200 millas y los 40 que más pescaron en la franja de {franjaMillas} millas de afuera. Las tablas de abajo traen a todos.
      </p>
    </div>
  );
}
