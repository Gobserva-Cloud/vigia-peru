"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import siluetaJson from "@/data/naturaleza/silueta.json";
import { GIBS } from "../satelite/fechasSatelite";
import { enAnillo } from "@/lib/naturaleza/geo";
import { BarcosMar } from "./BarcosMar";
import { Capturable } from "../piezas/Capturable";
import { IconoPixel } from "../pixel/IconoPixel";
import { SERNANP, SERNANP_BORDES, capaArcgis, esc, huecoImagen } from "../mapa/capas";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { useMapaBase, volar, useLeyenda } from "./useMapaBase";

/**
 * Mar (Gobserva Naturaleza, 2026-11-28; el usuario: «¿no hay mapa ni nada?»): el mar del Perú como app de mapa, igual que
 * Minería o Deforestación. Sobre la imagen del satélite: el límite de las 200 millas, la pesca del último año pintada por
 * celdas (Perú, China y las demás banderas, de Global Fishing Watch), las posibles manchas de petróleo (Cerulean), las
 * áreas protegidas y dos capas diarias de la NASA (temperatura del mar y clorofila). A la derecha, el panel con pestañas.
 */

const COLOR = { PER: [70, 200, 120], CHN: [255, 84, 64], OTR: [250, 200, 70] } as const;
const NOMBRE_GRUPO = { PER: "Perú", CHN: "China", OTR: "Otras banderas" } as const;
type Grupo = keyof typeof COLOR;

export interface DatosMar {
  limite: { anillo: number[]; km2: number };
  /** [lon, lat, horas, grupo, barcos, bandera con más horas] */
  celdas: { desde: string; hasta: string; grados: number; filas: [number, number, number, Grupo, number?, string?][] };
  /** El nombre de cada bandera que aparece en las celdas, por su código. */
  banderas: Record<string, string>;
  /** Las horas de pesca de cada mes en la franja de afuera, por bandera. */
  mensual: { mes: string; horas: Record<string, number> }[];
  manchas: { total: number; desde: string; conImagen: number; fuenteImagen: string; lista: { id: number; anio: number; fechaCorta: string; km2: number; lon: number; lat: number; url: string; imagen: string | null; contorno: number[][] }[] };
  barcos: { anio: number; afuera: { nombre: string; horas: number; barcos: number }[]; adentro: { nombre: string; horas: number; barcos: number }[]; radar: number | null }[];
  franjaMillas: number;
  /** Los barcos uno por uno, de los últimos doce meses: los que pescaron dentro y los que más pescaron justo afuera. */
  detalle: {
    desde: string;
    hasta: string;
    dentroTotal: number;
    dentroPeru: number;
    dentroPorBandera: { nombre: string; barcos: number; horas: number }[];
    chinaDentro: number;
    chinaDentroPorAnio: { anio: number; barcos: number; horas: number }[];
    franjaTotal: number;
    chinaFranja: number;
    franjaPorBandera: { nombre: string; barcos: number; horas: number }[];
  };
  areas: { codigo: string; nombre: string; ha: string; centro: [number, number] }[];
  /** El día de las capas diarias de la NASA (AAAA-MM-DD). */
  diaNasa: string;
  diaNasaCorto: string;
  cifras: { valor: string; etiqueta: string; tono?: "acento" | "fuego" | "oro" }[];
  atribucion: { texto: string; url: string };
  consultado: string;
  /** La vida del mar, de OBIS (mar_vida.py). */
  vida: {
    totales: { registros: number; especies: number; bases: number; desde: number; hasta: number };
    categorias: Record<string, string>;
    amenazadas: SerMarino[];
    mas: SerMarino[];
    grilla: { lado: number; celdas: [number, number, number][] };
    fuente: { nombre: string; url: string };
    nota: string;
    consultado: string;
  };
}

export interface SerMarino {
  cientifico: string;
  nombre: string | null;
  categoria: string | null;
  registros: number;
  grupo: string;
  foto: { m: string; a: string | null; l: string } | null;
  enlace: string | null;
  propia: boolean;
}

const LUGARES: { nombre: string; detalle: string; punto: [number, number]; zoom: number }[] = [
  { nombre: "Todo el mar del Perú", detalle: "Las 200 millas, de Tumbes a Tacna", punto: [-80.5, -11.5], zoom: 5 },
  { nombre: "Frente a Paita y Talara", detalle: "Pesca de pota y zona petrolera del norte", punto: [-82.2, -5.2], zoom: 7 },
  { nombre: "El borde de las 200 millas", detalle: "Donde pesca la flota de altura, frente a Chimbote", punto: [-83.8, -9.5], zoom: 7 },
  { nombre: "Frente al Callao", detalle: "El puerto más grande del país", punto: [-78.3, -12.1], zoom: 8 },
  { nombre: "Dorsal de Nasca", detalle: "La reserva marina más grande del Perú", punto: [-79.3, -17.2], zoom: 7 },
];

const n = (v: number) => v.toLocaleString("es-PE");
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
type Zona = "todo" | "dentro" | "fuera";
/** Lo que llega de /mar/extra (scripts/naturaleza/mar_extra.py). */
interface Extra {
  /** [lon, lat, grupo, horas de cada mes…] */
  celdas_mes: { meses: string[]; grados: number; filas: [number, number, Grupo, ...number[]][] };
  /** [lon, lat, detecciones] */
  radar_celdas: [number, number, number][];
  dentro_mensual: { mes: string; horas: Record<string, number> }[];
  radar_mensual?: { mes: string; detecciones: number }[];
  artes: { dentro: { arte: string; horas: number; barcos: number }[]; franja: { arte: string; horas: number; barcos: number }[] };
}
const RADAR = "rgb(120 225 255)";
const ZONAS: { clave: Zona; texto: string }[] = [
  { clave: "todo", texto: "Todo" },
  { clave: "dentro", texto: "Dentro de las 200 millas" },
  { clave: "fuera", texto: "Afuera" },
];
/** El color de una bandera en el mapa: Perú, China o las demás. */
const colorPais = (codigo: string) => `rgb(${COLOR[codigo === "PER" ? "PER" : codigo === "CHN" ? "CHN" : "OTR"].join(" ")})`;
const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number; camino: string };
const sx = (lon: number) => (lon - silueta.oeste) * silueta.escala;
const sy = (lat: number) => (silueta.norte - lat) * silueta.escala;

/** El mini-mapa de un lugar del mar: la costa, las 200 millas y, en un recuadro, lo que el mapa va a mostrar al tocarlo. */
function Localizador({ punto, zoom, limite, ancho }: { punto: [number, number]; zoom: number; limite: string; ancho: boolean }) {
  // El pedazo de mar que cabe en el mapa a ese zoom, en grados (aproximado).
  const medio = 520 / 2 ** zoom;
  const x0 = sx(-91);
  const y0 = sy(-1.5);
  const w = sx(-68) - x0;
  const h = ancho ? w / 4 : w / 2;
  // Apaisado: se encuadra a la altura del lugar.
  const arriba = Math.min(Math.max(sy(punto[1]) - h / 2, y0), sy(-21.5) - h);
  return (
    <svg viewBox={`${x0} ${ancho ? arriba : Math.min(Math.max(sy(punto[1]) - h / 2, y0), sy(-21.5) - h)} ${w} ${h}`} preserveAspectRatio="xMidYMid slice" className={cn("block w-full", ancho ? "aspect-[4/1]" : "aspect-[2/1]")} aria-hidden>
      <rect x={x0 - w} y={y0 - 400} width={w * 3} height={800} fill="rgb(14 34 70)" />
      <path d={silueta.camino} fill="rgb(52 92 64)" stroke="rgb(150 190 160)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <path d={limite} fill="rgb(255 255 255 / 0.05)" stroke="rgb(255 255 255 / 0.8)" strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
      {zoom > 5 ? (
        <rect x={sx(punto[0] - medio)} y={sy(punto[1] + medio * 0.6)} width={sx(punto[0] + medio) - sx(punto[0] - medio)} height={sy(punto[1] - medio * 0.6) - sy(punto[1] + medio * 0.6)} fill="rgb(255 204 112 / 0.25)" stroke="rgb(255 204 112)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      ) : null}
    </svg>
  );
}

/** La misma imagen de radar, más grande, para la lupa. */
const grande = (url: string) => url.replace("/600x360.png", "/1200x720.png");

export default function AppMar({ datos, base, pestanaInicial, barcoInicial }: { datos: DatosMar; base: string; pestanaInicial: string; barcoInicial?: number | null }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { encuadre: [[-20.5, -87], [-2.5, -70]], maxZoom: 11 });
  const [pestana, setPestana] = useState(pestanaInicial);
  const [capas, setCapas] = useState({ pesca: true, manchas: true, limite: true, areas: true, radar: false, temperatura: false, clorofila: false, vida: false });
  const [paginaVida, setPaginaVida] = useState(0);
  const [grupos, setGrupos] = useState<Record<Grupo, boolean>>({ PER: true, CHN: true, OTR: true });
  const [anio, setAnio] = useState(datos.barcos[datos.barcos.length - 2]?.anio ?? datos.barcos[0].anio);
  const [lugar, setLugar] = useState(0);
  // Los filtros del resumen: una bandera, dentro o afuera de las 200 millas, y el mes que se mira en el gráfico.
  const [pais, setPais] = useState<string | null>(null);
  const [zona, setZona] = useState<Zona>("todo");
  const [mes, setMes] = useState<number | null>(null);
  const [andando, setAndando] = useState(false);
  const [extra, setExtra] = useState<Extra | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    fetch(`${base}/mar/extra`, { signal: ctl.signal })
      .then((r) => r.json())
      .then((d: Extra) => setExtra(d))
      .catch(() => {});
    return () => ctl.abort();
  }, [base]);
  // El año reproduciéndose: un mes cada 1,1 s, y vuelve a empezar.
  useEffect(() => {
    if (!andando) return;
    const id = window.setInterval(() => setMes((m) => ((m ?? -1) + 1) % datos.mensual.length), 1100);
    return () => window.clearInterval(id);
  }, [andando, datos.mensual.length]);
  const mesClave = mes !== null ? datos.mensual[mes]?.mes ?? null : null;
  const [leyenda, setLeyenda] = useLeyenda();
  // La bandera con la que se abre la lista de barcos: la pone el cuadro de pesca que se toca en el mapa.
  const [banderaBarcos, setBanderaBarcos] = useState<string | null | undefined>(undefined);
  const s = useRef<Record<string, Leaflet.Layer>>({});

  const maxHoras = useMemo(() => Math.max(1, ...datos.celdas.filas.map((c) => c[2])), [datos.celdas.filas]);
  // Cada cuadro de pesca con su bandera y si cae dentro de las 200 millas: se calcula una vez.
  const celdas = useMemo(() => datos.celdas.filas.map((f) => ({ f, codigo: f[3] === "PER" ? "PER" : f[3] === "CHN" ? "CHN" : f[5] && f[5] !== "PER" && f[5] !== "CHN" ? f[5] : "SIN", dentro: enAnillo(f[0], f[1], datos.limite.anillo) })), [datos.celdas.filas, datos.limite.anillo]);
  const pasa = (x: (typeof celdas)[number]) => grupos[x.f[3]] && (!pais || x.codigo === pais) && (zona === "todo" || (zona === "dentro") === x.dentro);
  // Las banderas, de más a menos horas, contando sólo la zona elegida: son las filas del filtro.
  const porPais = useMemo(() => {
    const m = new Map<string, { codigo: string; horas: number; cuadros: number }>();
    for (const x of celdas) {
      if (zona !== "todo" && (zona === "dentro") !== x.dentro) continue;
      const p = m.get(x.codigo) ?? { codigo: x.codigo, horas: 0, cuadros: 0 };
      p.horas += x.f[2];
      p.cuadros++;
      m.set(x.codigo, p);
    }
    return [...m.values()].sort((a, b) => b.horas - a.horas);
  }, [celdas, zona]);
  // Los cuadros de un mes: los mismos del mapa, con las horas de ese mes y si caen dentro de las 200 millas.
  const celdasMes = useMemo(() => (extra ? extra.celdas_mes.filas.map((f) => ({ f, dentro: enAnillo(f[0], f[1], datos.limite.anillo) })) : null), [extra, datos.limite.anillo]);
  const iMes = mesClave && extra ? extra.celdas_mes.meses.indexOf(mesClave) : -1;
  const grupoPais = pais ? (pais === "PER" || pais === "CHN" ? pais : "OTR") : null;
  const vistas = useMemo(() => {
    let horas = 0;
    let cuadros = 0;
    if (iMes >= 0 && celdasMes) {
      for (const x of celdasMes) {
        const h = x.f[3 + iMes] as number;
        if (h > 0 && (!grupoPais || x.f[2] === grupoPais) && (zona === "todo" || (zona === "dentro") === x.dentro)) {
          horas += h;
          cuadros++;
        }
      }
      return { horas, cuadros };
    }
    for (const x of celdas)
      if ((!pais || x.codigo === pais) && (zona === "todo" || (zona === "dentro") === x.dentro)) {
        horas += x.f[2];
        cuadros++;
      }
    return { horas, cuadros };
  }, [celdas, pais, zona, iMes, celdasMes, grupoPais]);

  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    const poner = (clave: string, activa: boolean, crear: () => Leaflet.Layer) => {
      if (activa && !s.current[clave]) s.current[clave] = crear().addTo(mapa);
      if (!activa && s.current[clave]) {
        s.current[clave].remove();
        delete s.current[clave];
      }
    };
    const a = datos.limite.anillo;
    poner("limite", capas.limite, () => {
      const linea: [number, number][] = [];
      for (let i = 0; i < a.length; i += 2) linea.push([a[i + 1], a[i]]);
      return L.polyline(linea, { color: "rgb(255 255 255)", weight: 1.6, opacity: 0.85, dashArray: "6 5", pane: "bordes", interactive: false });
    });
    poner("areas", capas.areas, () => capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "bordes", maxZoom: 16, opacity: 0.9, attribution: "Áreas protegidas: SERNANP" }));
    poner("temperatura", capas.temperatura, () =>
      L.tileLayer(`${GIBS}/GHRSST_L4_MUR_Sea_Surface_Temperature/default/${datos.diaNasa}/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png`, { pane: "imagen", maxNativeZoom: 7, maxZoom: 11, opacity: 0.85, attribution: "Temperatura del mar: NASA GHRSST MUR" }),
    );
    poner("clorofila", capas.clorofila, () =>
      L.tileLayer(`${GIBS}/OCI_PACE_Chlorophyll_a/default/${datos.diaNasa}/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png`, { pane: "imagen", maxNativeZoom: 7, maxZoom: 11, opacity: 0.9, attribution: "Clorofila: NASA PACE" }),
    );
    // La vida del mar (OBIS): cuántos registros de especies hay en cada cuadro de 1,4°. Se prende sola en su pestaña.
    poner("vida", capas.vida || pestana === "vida", () => {
      const grupo = L.layerGroup();
      const lienzo = L.canvas({ pane: "capas" });
      const m2 = datos.vida.grilla.lado / 2;
      const tope = Math.max(1, ...datos.vida.grilla.celdas.map((c) => c[2]));
      for (const [lon, lat, nn] of datos.vida.grilla.celdas)
        L.rectangle([[lat - m2, lon - m2], [lat + m2, lon + m2]], { renderer: lienzo, color: "rgb(120 225 200)", weight: 0.6, fillColor: "rgb(120 225 200)", fillOpacity: 0.12 + 0.6 * (Math.log(1 + nn) / Math.log(1 + tope)) })
          .bindPopup(`<p class="nat-popup-t">${n(nn)} registros de especies marinas</p><p class="nat-popup-d">En este cuadro de unos 155 km de lado, de ${datos.vida.totales.desde} a hoy, según OBIS.</p><p class="nat-popup-pie">Más registros dice dónde se buscó más (puertos, cruceros científicos), no siempre dónde hay más vida.</p>`, { className: "nat-popup", maxWidth: 290 })
          .addTo(grupo);
      return grupo;
    });
    poner("radar", capas.radar && !!extra, () => {
      const grupo = L.layerGroup();
      const lienzo = L.canvas({ pane: "capas" });
      const filas = extra?.radar_celdas ?? [];
      const tope = Math.max(1, ...filas.map((f) => f[2]));
      for (const [lon, lat, veces] of filas)
        L.rectangle([[lat - 0.05, lon - 0.05], [lat + 0.05, lon + 0.05]], { renderer: lienzo, stroke: false, fillColor: RADAR, fillOpacity: 0.3 + 0.65 * (Math.log(1 + veces) / Math.log(1 + tope)) })
          .bindPopup(`<p class="nat-popup-t">${n(veces)} ${veces === 1 ? "vez" : "veces"} el radar vio un barco sin señal</p><p class="nat-popup-d">En este cuadro de unos 11 km de lado, en el último año. Son barcos que el satélite de radar detectó y que no transmitían su posición: no se sabe su bandera ni qué hacían.</p><p class="nat-popup-pie">Muchos barcos chicos no están obligados a transmitir. El radar mira sobre todo cerca de la costa.</p>`, { className: "nat-popup", maxWidth: 300, minWidth: 240 })
          .addTo(grupo);
      return grupo;
    });
    poner("manchas", capas.manchas, () => {
      const grupo = L.layerGroup();
      const ultimo = Math.max(...datos.manchas.lista.map((m) => m.anio));
      for (const m of datos.manchas.lista) {
        const color = m.anio === ultimo ? "rgb(255 60 90)" : "rgb(190 120 255)";
        const ventana = `<p class="nat-popup-t">Posible mancha de petróleo</p>${m.imagen ? `<span class="nat-popup-foto" role="button" tabindex="0" title="Ampliar la imagen" data-ampliar="${grande(m.imagen)}" data-titulo="Posible mancha del ${m.fechaCorta}: imagen de radar" data-nombre="mancha-radar-${m.id}"><img src="${m.imagen}" alt="Imagen de radar de la posible mancha del ${m.fechaCorta}" loading="lazy" width="300" height="180" /><b aria-hidden="true">Ampliar</b></span>` : huecoImagen(m.lon, m.lat, `Posible mancha del ${m.fechaCorta}`)}<p class="nat-popup-d">${m.fechaCorta}. Unos ${m.km2.toLocaleString("es-PE", { maximumFractionDigits: 1 })} km².${m.imagen ? " En el radar, lo oscuro es agua lisa: el petróleo aplana las olas. Un punto brillante es un barco o una plataforma." : ""} No es un derrame confirmado.</p><a class="nat-popup-a" href="${m.url}" target="_blank" rel="noopener noreferrer">Verla en Cerulean</a>`;
        // El contorno real de la mancha, y encima un punto para encontrarla de lejos.
        for (const a2 of m.contorno) {
          const linea: [number, number][] = [];
          for (let k = 0; k < a2.length; k += 2) linea.push([a2[k + 1], a2[k]]);
          L.polygon(linea, { pane: "bordes", color, weight: 1.6, fillColor: color, fillOpacity: 0.35 }).bindPopup(ventana, { className: "nat-popup", minWidth: 280, maxWidth: 320 }).on("click", () => setPestana("manchas")).addTo(grupo);
        }
        L.circleMarker([m.lat, m.lon], { pane: "puntos", radius: 4 + Math.sqrt(m.km2) * 0.9, color: "rgb(255 255 255)", weight: 1.2, fillColor: color, fillOpacity: 0.9 }).bindPopup(ventana, { className: "nat-popup", minWidth: 280, maxWidth: 320 }).on("click", () => setPestana("manchas")).addTo(grupo);
      }
      return grupo;
    });
  }, [mb, capas, datos, extra, pestana]);

  const nombreDe = (codigo: string) => datos.banderas[codigo] ?? (codigo === "PER" ? "Perú" : codigo === "CHN" ? "China" : codigo === "SIN" ? "Sin bandera identificada" : codigo);
  // La pesca por celdas: se rehace al cambiar qué banderas se ven.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    s.current.pesca?.remove();
    delete s.current.pesca;
    // En «Buscar barcos» el mapa es de los recorridos: los cuadros de pesca se apartan para que se lean.
    if (!capas.pesca || pestana === "buscar" || pestana === "vida") return;
    const grupo = L.layerGroup();
    const m = datos.celdas.grados / 2;
    const lienzo = L.canvas({ pane: "capas" });
    if (iMes >= 0 && celdasMes && mesClave) {
      const rotulo = `${MES[Number(mesClave.slice(5)) - 1]} ${mesClave.slice(0, 4)}`;
      let tope = 1;
      for (const x of celdasMes) tope = Math.max(tope, x.f[3 + iMes] as number);
      for (const x of celdasMes) {
        const [lon, lat, g] = x.f;
        const h = x.f[3 + iMes] as number;
        if (h <= 0 || !grupos[g] || (grupoPais && g !== grupoPais) || (zona !== "todo" && (zona === "dentro") !== x.dentro)) continue;
        const [r, v, b] = COLOR[g];
        L.rectangle([[lat - m, lon - m], [lat + m, lon + m]], { renderer: lienzo, stroke: false, fillColor: `rgb(${r} ${v} ${b})`, fillOpacity: 0.35 + 0.6 * (Math.log(1 + h) / Math.log(1 + tope)) })
          .bindPopup(`<p class="nat-popup-t">${n(h)} horas de pesca en ${rotulo}</p><p class="nat-popup-d">De barcos de <b>${g === "OTR" ? "otras banderas" : NOMBRE_GRUPO[g]}</b>, en este cuadro de unos 11 km de lado.</p><p class="nat-popup-d">${x.dentro ? "Está dentro del mar peruano." : "Son aguas internacionales: pescar aquí es legal."}</p><p class="nat-popup-pie">Quita el mes para ver el año entero y los barcos de cada cuadro.</p>`, { className: "nat-popup", maxWidth: 300, minWidth: 240 })
          .addTo(grupo);
      }
      s.current.pesca = grupo.addTo(mapa);
      return;
    }
    for (const x of celdas) {
      if (!pasa(x)) continue;
      const [lon, lat, horas, g, cuantos, principal] = x.f;
      const [r, v, b] = COLOR[g];
      L.rectangle([[lat - m, lon - m], [lat + m, lon + m]], { renderer: lienzo, stroke: false, fillColor: `rgb(${r} ${v} ${b})`, fillOpacity: 0.3 + 0.62 * (Math.log(1 + horas) / Math.log(1 + maxHoras)) })
        .bindPopup(
          () => {
            const adentro = enAnillo(lon, lat, datos.limite.anillo);
            const caja = document.createElement("div");
            const quien = g === "OTR" ? (principal && principal !== "SIN" ? `otras banderas, sobre todo ${esc(nombreDe(principal))}` : "otras banderas") : NOMBRE_GRUPO[g];
            caja.innerHTML = `<p class="nat-popup-t">${n(horas)} horas de pesca</p><div class="nat-popup-datos"><span><b>${cuantos ? n(cuantos) : "Sin dato"}</b>${cuantos === 1 ? "barco" : "barcos"}</span><span><b>${n(Math.round(horas / Math.max(1, cuantos || 1)))}</b>horas por barco</span><span><b>${adentro ? "Dentro" : "Fuera"}</b>de las 200 millas</span></div><p class="nat-popup-d">De barcos de <b>${quien}</b>, en este cuadro de unos 11 km de lado, del ${datos.detalle.desde} al ${datos.detalle.hasta}.</p><p class="nat-popup-d">${adentro ? "Está dentro del mar peruano." : "Son aguas internacionales: pescar aquí es legal."}</p><p class="nat-popup-d nat-popup-m">${Math.abs(lat).toFixed(1)}° S, ${Math.abs(lon).toFixed(1)}° O</p>`;
            const b = document.createElement("button");
            b.type = "button";
            b.className = "nat-popup-boton";
            b.textContent = g === "PER" ? "Ver los barcos, uno por uno" : `Ver los barcos de ${g === "CHN" ? "China" : principal && principal !== "SIN" ? nombreDe(principal) : "otras banderas"}`;
            b.addEventListener("click", (ev) => {
              ev.stopPropagation();
              setBanderaBarcos(g === "CHN" ? "CHN" : g === "OTR" && principal && principal !== "SIN" ? principal : null);
              setPestana("buscar");
              mb.mapa.closePopup();
            });
            caja.appendChild(b);
            const pie = document.createElement("p");
            pie.className = "nat-popup-pie";
            pie.textContent = "Es pesca aparente: la estima un modelo por cómo se mueve cada barco que transmite su posición.";
            caja.appendChild(pie);
            return caja;
          },
          { className: "nat-popup", maxWidth: 300, minWidth: 250 },
        )
        .addTo(grupo);
    }
    s.current.pesca = grupo.addTo(mapa);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, capas.pesca, grupos, celdas, pais, zona, maxHoras, iMes, celdasMes, pestana]);

  const ir = (i: number) => {
    setLugar(i);
    volar(mb, { punto: LUGARES[i].punto, zoom: LUGARES[i].zoom });
  };
  const b = datos.barcos.find((x) => x.anio === anio) ?? datos.barcos[datos.barcos.length - 1];
  const maxAfuera = Math.max(1, ...b.afuera.map((x) => x.horas));
  const maxAdentro = Math.max(1, ...b.adentro.map((x) => x.horas));

  const mapa = (
    <div className="nat-visor nat-app-mapa absolute inset-0 scroll-mt-16">
      <div ref={div} className="absolute inset-0" role="region" aria-label="Mapa del mar del Perú" />
      {!mb && <div aria-hidden className="absolute inset-0 animate-pulse bg-paperDeep" />}
      <div className="nat-app-ctrl pointer-events-auto absolute left-3 top-3 z-[500] max-w-[17rem] rounded-xl">
        <button type="button" aria-expanded={leyenda} onClick={() => setLeyenda((v) => !v)} className="flex min-h-10 w-full items-center gap-2 px-3 text-micro font-semibold text-ink">
          <IconoPixel nombre="alerta" tamano={12} className="text-granate" /> Qué se ve
          <span aria-hidden className={cn("ml-auto text-mute transition-transform", leyenda && "rotate-180")}>▾</span>
        </button>
        <div className={cn("px-3 pb-3", !leyenda && "hidden")}>
          <ul className="space-y-1.5 text-micro text-ink">
            {pestana === "vida" || capas.vida ? (
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50 bg-[rgb(120_225_200)]" /> Registros de vida marina (OBIS), más intenso con más registros
              </li>
            ) : null}
            {pestana === "buscar" ? (
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-0.5 w-3.5 shrink-0 rounded bg-[rgb(255_84_64)]" /> Recorrido de cada barco, del color de su bandera
              </li>
            ) : null}
            {capas.pesca && pestana !== "buscar" && pestana !== "vida"
              ? (Object.keys(COLOR) as Grupo[]).map((g) => (
                  <li key={g}>
                    <button type="button" aria-pressed={grupos[g]} onClick={() => setGrupos((x) => ({ ...x, [g]: !x[g] }))} className={cn("flex min-h-8 w-full items-center gap-2 rounded-md text-left", !grupos[g] && "opacity-45")}>
                      <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50" style={{ background: `rgb(${COLOR[g].join(" ")})` }} />
                      Pesca de barcos de {NOMBRE_GRUPO[g] === "Otras banderas" ? "otras banderas" : NOMBRE_GRUPO[g]}
                    </button>
                  </li>
                ))
              : null}
            {capas.radar ? (
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50" style={{ background: RADAR }} /> Barco sin señal, visto por radar
              </li>
            ) : null}
            {capas.manchas ? (
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border border-white bg-[rgb(255_60_90)]" /> Posible mancha de petróleo, este año
              </li>
            ) : null}
            {capas.manchas ? (
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border border-white bg-[rgb(190_120_255)]" /> Posible mancha, años anteriores
              </li>
            ) : null}
            {capas.limite ? (
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-0 w-3.5 shrink-0 border-t-2 border-dashed border-ink" /> Límite de las 200 millas
              </li>
            ) : null}
            {capas.areas ? (
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border-2 border-[rgb(120_230_150)]" /> Área protegida
              </li>
            ) : null}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-micro leading-snug text-inkSoft">{pestana === "buscar" ? "Toca un recorrido para abrir la ficha de su barco." : "Más intenso, más horas de pesca en el último año. Toca una bandera para ocultarla."}</p>
        </div>
      </div>
    </div>
  );

  const filtrado = pais !== null || zona !== "todo" || mes !== null;
  // El límite de las 200 millas como camino, para los mini-mapas de «Dónde mirar».
  const caminoLimite = useMemo(() => {
    const a = datos.limite.anillo;
    let d = "";
    for (let i = 0; i + 1 < a.length; i += 2) d += `${i ? "L" : "M"}${sx(a[i]).toFixed(1)} ${sy(a[i + 1]).toFixed(1)}`;
    return `${d}Z`;
  }, [datos.limite.anillo]);
  const maxPais = Math.max(1, porPais[0]?.horas ?? 1);
  // El gráfico de meses: con una bandera elegida, sólo sus horas; si no, China, Perú y las demás apiladas.
  const dentroMes = new Map((extra?.dentro_mensual ?? []).map((x) => [x.mes, x.horas]));
  const meses = datos.mensual.map((y) => {
    const horasMes: Record<string, number> = {};
    for (const parte of [zona === "dentro" ? {} : y.horas, zona === "fuera" ? {} : dentroMes.get(y.mes) ?? {}]) for (const [k, v] of Object.entries(parte)) horasMes[k] = (horasMes[k] ?? 0) + v;
    const x = { mes: y.mes, horas: horasMes };
    const total = Object.values(x.horas).reduce((s, v) => s + v, 0);
    const chn = x.horas.CHN ?? 0;
    const per = x.horas.PER ?? 0;
    return { mes: x.mes, total, chn, per, otr: total - chn - per, elegido: pais ? x.horas[pais] ?? 0 : total, horas: x.horas };
  });
  const maxMes = Math.max(1, ...meses.map((x) => x.elegido));
  const mesVisto = mes !== null ? meses[mes] : null;
  // Las artes de pesca de la zona elegida; con «todo», las de adentro y las de afuera sumadas.
  const artes = (() => {
    if (!extra) return [];
    if (zona === "dentro") return extra.artes.dentro;
    if (zona === "fuera") return extra.artes.franja;
    const m2 = new Map<string, { arte: string; horas: number; barcos: number }>();
    for (const x of [...extra.artes.dentro, ...extra.artes.franja]) {
      const y = m2.get(x.arte) ?? { arte: x.arte, horas: 0, barcos: 0 };
      y.horas += x.horas;
      y.barcos += x.barcos;
      m2.set(x.arte, y);
    }
    return [...m2.values()].sort((a, b) => b.horas - a.horas);
  })();
  const cabecera = (icono: Parameters<typeof IconoPixel>[0]["nombre"], titulo: string, pista: string, id: string) => (
    <header className="flex items-start gap-2.5">
      <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-granate-50 text-granate">
        <IconoPixel nombre={icono} tamano={15} />
      </span>
      <div className="min-w-0">
        <h2 id={id} className="font-display text-bloque font-bold leading-tight text-ink">
          {titulo}
        </h2>
        <p className="text-micro leading-snug text-inkSoft">{pista}</p>
      </div>
    </header>
  );
  const bloque = "rounded-2xl border border-line bg-paper p-3";

  const resumen = (
    <div className="space-y-3">
      <div className={cn("flex items-center gap-3 rounded-2xl border p-3", filtrado ? "border-granate bg-granate-50" : "border-line bg-paperSoft")} aria-live="polite">
        <div className="min-w-0 flex-1">
          <p className="font-display text-cifra font-bold leading-none tabular-nums text-ink">{n(Math.round(vistas.horas))} h</p>
          <p className="mt-1 text-micro leading-snug text-inkSoft">
            de pesca {mesVisto ? `en ${MES[Number(mesVisto.mes.slice(5)) - 1]} ${mesVisto.mes.slice(0, 4)}, ` : ""}en {n(vistas.cuadros)} cuadros del mapa: <b className="font-semibold text-ink">{pais ? nombreDe(pais) : "todas las banderas"}</b>, {zona === "todo" ? "dentro y afuera" : zona === "dentro" ? "dentro de las 200 millas" : "afuera de las 200 millas"}.
          </p>
        </div>
        {filtrado ? (
          <button
            type="button"
            onClick={() => {
              setPais(null);
              setZona("todo");
              setMes(null);
              setAndando(false);
            }}
            className="nat-boton min-h-10 shrink-0 rounded-xl border border-granate bg-paper px-3 text-micro font-semibold text-granate"
          >
            Quitar filtros
          </button>
        ) : null}
      </div>

      <section aria-labelledby="mar-zona" className={bloque}>
        {cabecera("lugar", "Dentro o afuera", "La línea punteada del mapa son las 200 millas del Perú.", "mar-zona")}
        <div role="group" aria-label="Zona" className="mt-2.5 grid grid-cols-3 gap-1.5">
          {ZONAS.map((z) => (
            <button key={z.clave} type="button" aria-pressed={zona === z.clave} onClick={() => setZona(z.clave)} className={cn("nat-boton min-h-11 rounded-xl border px-2 text-micro font-semibold leading-tight", zona === z.clave ? "border-granate bg-granate text-paper" : "border-line bg-paperSoft text-ink hover:border-granate/60")}>
              {z.texto}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="mar-paises" className={bloque}>
        {cabecera("quien", "Quién pesca: filtra por país", "Toca una bandera y el mapa deja sólo sus cuadros. Tócala otra vez para verlas todas.", "mar-paises")}
        <ul className="mt-2.5 space-y-1">
          {/* recorte: las ocho banderas con más horas; la pestaña «Por bandera» y su tabla las traen todas. */}
          {porPais.slice(0, 8).map((p) => {
            const activa = pais === p.codigo;
            return (
              <li key={p.codigo}>
                <button type="button" aria-pressed={activa} onClick={() => setPais(activa ? null : p.codigo)} className={cn("nat-boton block w-full rounded-xl border px-2.5 py-2 text-left", activa ? "border-granate bg-granate-50" : "border-transparent hover:border-line hover:bg-paperSoft", pais && !activa && "opacity-55")}>
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50" style={{ background: colorPais(p.codigo) }} />
                    <span className="min-w-0 flex-1 truncate text-dato font-semibold text-ink">{nombreDe(p.codigo)}</span>
                    <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{n(Math.round(p.horas))} h</span>
                  </span>
                  <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full rounded-sm" style={{ width: `${Math.max(1.5, (p.horas / maxPais) * 100)}%`, background: colorPais(p.codigo) }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {pais ? (
          <button
            type="button"
            onClick={() => {
              setBanderaBarcos(pais === "SIN" ? null : pais);
              setPestana("buscar");
            }}
            className="nat-boton mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-granate px-3 text-micro font-semibold text-paper"
          >
            Ver los barcos de {nombreDe(pais)}, uno por uno <IconoPixel nombre="flecha" tamano={10} />
          </button>
        ) : null}
      </section>

      <section aria-labelledby="mar-meses" className={bloque}>
        {cabecera("incendios", "El año, mes a mes", `Horas de pesca${pais ? ` de ${nombreDe(pais)}` : ""} ${zona === "dentro" ? "dentro de las 200 millas" : zona === "fuera" ? `en la franja de ${datos.franjaMillas} millas de afuera` : "dentro y junto a las 200 millas"}. Toca un mes y el mapa muestra sólo ese mes.`, "mar-meses")}
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-line bg-paperSoft p-2">
          <button
            type="button"
            onClick={() => {
              if (!andando && mes === null) setMes(0);
              setAndando((v) => !v);
            }}
            aria-label={andando ? "Pausar" : "Reproducir el año mes a mes en el mapa"}
            className="nat-boton grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate text-paper"
          >
            <IconoPixel nombre={andando ? "pausa" : "play"} tamano={14} />
          </button>
          <p className="min-w-0 flex-1 text-micro leading-snug text-inkSoft" aria-live="polite">
            {mesVisto ? (
              <>
                El mapa muestra <b className="font-semibold text-ink">{MES[Number(mesVisto.mes.slice(5)) - 1]} {mesVisto.mes.slice(0, 4)}</b>.
              </>
            ) : (
              "Reproduce el año y mira cómo llega y se va la flota."
            )}
          </p>
          {mes !== null ? (
            <button
              type="button"
              onClick={() => {
                setMes(null);
                setAndando(false);
              }}
              className="nat-boton min-h-9 shrink-0 rounded-lg border border-line bg-paper px-2.5 text-micro font-semibold text-ink hover:border-granate/50"
            >
              Todo el año
            </button>
          ) : null}
        </div>
        <Capturable className="mt-2.5" nombre="mar-pesca-mes-a-mes" titulo={`Horas de pesca${pais ? ` de ${nombreDe(pais)}` : ""} ${zona === "dentro" ? "dentro de las 200 millas del Perú" : zona === "fuera" ? "junto a las 200 millas del Perú" : "dentro y junto a las 200 millas del Perú"}, mes a mes`} fuente="Global Fishing Watch (CC BY-NC). Pesca aparente estimada con la señal AIS.">
        <div className="flex h-24 items-end gap-1">
          {meses.map((x, i) => {
            const alto = (v: number) => `${(v / maxMes) * 100}%`;
            return (
              <button key={x.mes} type="button" aria-pressed={mes === i} aria-label={`${MES[Number(x.mes.slice(5)) - 1]} ${x.mes.slice(0, 4)}: ${n(Math.round(x.elegido))} horas`} onClick={() => {
                setAndando(false);
                setMes(mes === i ? null : i);
              }} className={cn("flex h-full min-w-0 flex-1 flex-col justify-end rounded-md px-px pb-px", mes === i ? "bg-granate-50 outline outline-1 outline-granate" : "hover:bg-paperSoft")}>
                {pais ? (
                  <span className="block w-full rounded-t-sm" style={{ height: alto(x.elegido), minHeight: x.elegido ? 3 : 0, background: colorPais(pais) }} />
                ) : (
                  <>
                    <span className="block w-full rounded-t-sm" style={{ height: alto(x.otr), minHeight: x.otr ? 2 : 0, background: colorPais("OTR") }} />
                    <span className="block w-full" style={{ height: alto(x.per), minHeight: x.per ? 2 : 0, background: colorPais("PER") }} />
                    <span className="block w-full" style={{ height: alto(x.chn), minHeight: x.chn ? 2 : 0, background: colorPais("CHN") }} />
                  </>
                )}
              </button>
            );
          })}
        </div>
        <div aria-hidden className="mt-1 flex gap-1 font-mono text-micro text-mute">
          {meses.map((x) => (
            <span key={x.mes} className="min-w-0 flex-1 truncate text-center">
              {MES[Number(x.mes.slice(5)) - 1]}
            </span>
          ))}
        </div>
        </Capturable>
        {mesVisto ? (
          <div className="mt-2 rounded-xl border border-granate/40 bg-granate-50 p-2.5">
            <p className="text-dato font-semibold text-ink">
              {MES[Number(mesVisto.mes.slice(5)) - 1]} {mesVisto.mes.slice(0, 4)}: {n(Math.round(mesVisto.total))} horas de pesca
            </p>
            <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-micro text-inkSoft">
              {/* recorte: las cuatro banderas con más horas ese mes. */}
              {Object.entries(mesVisto.horas)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4)
                .map(([cod, h]) => (
                  <li key={cod} className="inline-flex items-center gap-1.5">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-[1px] border border-black/40" style={{ background: colorPais(cod) }} />
                    {nombreDe(cod)} <b className="font-semibold tabular-nums text-ink">{n(Math.round(h))} h</b>
                  </li>
                ))}
            </ul>
          </div>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-micro text-inkSoft">
            {(pais ? [pais] : ["CHN", "PER", "OTR"]).map((cod) => (
              <li key={cod} className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[1px] border border-black/40" style={{ background: colorPais(cod) }} />
                {cod === "OTR" ? "Otras banderas" : nombreDe(cod)}
              </li>
            ))}
          </ul>
        )}
      </section>

      {extra ? (
        <section aria-labelledby="mar-artes" className={bloque}>
          {cabecera("ave", "Con qué pescan", `Horas de pesca por arte ${zona === "dentro" ? "dentro de las 200 millas" : zona === "fuera" ? "en la franja de afuera" : "dentro y junto a las 200 millas"}, en el último año.`, "mar-artes")}
          <ul className="mt-2.5 space-y-2">
            {/* recorte: las cinco artes con más horas. */}
            {artes.slice(0, 5).map((x) => (
              <li key={x.arte}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-dato font-semibold text-ink">{x.arte}</span>
                  <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{n(x.horas)} h</span>
                </span>
                <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                  <span className="block h-full rounded-sm bg-granate" style={{ width: `${Math.max(1.5, (x.horas / Math.max(1, artes[0]?.horas ?? 1)) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {extra ? (
        <section aria-labelledby="mar-radar" className={bloque}>
          {cabecera("satelite", "Lo que no transmite", "Barcos que el radar del satélite vio dentro de las 200 millas y que no emitían su posición.", "mar-radar")}
          <div className="mt-2.5 flex items-center gap-3">
            <p className="min-w-0 flex-1">
              <span className="block font-display text-cifra font-bold leading-none tabular-nums text-ink">{n(extra.radar_celdas.reduce((s2, f) => s2 + f[2], 0))}</span>
              <span className="mt-1 block text-micro leading-snug text-inkSoft">detecciones en {n(extra.radar_celdas.length)} cuadros del mapa, en el último año</span>
            </p>
            <button type="button" aria-pressed={capas.radar} onClick={() => setCapas((x) => ({ ...x, radar: !x.radar }))} className={cn("nat-boton min-h-11 shrink-0 rounded-xl border px-3 text-micro font-semibold", capas.radar ? "border-granate bg-granate text-paper" : "border-granate bg-paper text-granate")}>
              {capas.radar ? "Quitar del mapa" : "Verlos en el mapa"}
            </button>
          </div>
          {extra.radar_mensual?.length ? (
            <div className="mt-2.5">
              <div className="flex h-14 items-end gap-1" role="img" aria-label={`Detecciones por mes: ${extra.radar_mensual.map((x) => `${MES[Number(x.mes.slice(5)) - 1]} ${x.detecciones}`).join(", ")}`}>
                {extra.radar_mensual.map((x) => (
                  <span key={x.mes} title={`${MES[Number(x.mes.slice(5)) - 1]} ${x.mes.slice(0, 4)}: ${n(x.detecciones)} detecciones`} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                    <span className="block w-full rounded-t-sm" style={{ height: `${Math.max(4, (x.detecciones / Math.max(1, ...extra.radar_mensual!.map((y) => y.detecciones))) * 100)}%`, background: RADAR }} />
                  </span>
                ))}
              </div>
              <div aria-hidden className="mt-0.5 flex gap-1 font-mono text-micro text-mute">
                {extra.radar_mensual.map((x) => (
                  <span key={x.mes} className="min-w-0 flex-1 truncate text-center">
                    {MES[Number(x.mes.slice(5)) - 1]}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          <p className="mt-2 text-micro leading-snug text-mute">No se sabe su bandera ni qué hacían: muchos barcos chicos no están obligados a transmitir.</p>
        </section>
      ) : null}

      <section aria-labelledby="mar-lugares" className={bloque}>
        {cabecera("explorar", "Dónde mirar", "Toca un lugar y el mapa vuela hasta ahí.", "mar-lugares")}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {LUGARES.map((l, i) => (
            <button key={l.nombre} type="button" aria-pressed={lugar === i} onClick={() => ir(i)} className={cn("nat-boton group overflow-hidden rounded-xl border text-left", i === 0 && "col-span-2", lugar === i ? "border-granate outline outline-1 outline-granate" : "border-line hover:border-granate/60")}>
              <Localizador punto={l.punto} zoom={l.zoom} limite={caminoLimite} ancho={i === 0} />
              <span className="block px-2.5 py-2">
                <span className="block text-dato font-semibold leading-tight text-ink">{l.nombre}</span>
                <span className="mt-0.5 block text-micro leading-snug text-inkSoft">{l.detalle}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-paperSoft p-3">
        <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[rgb(var(--nat-fuego)/0.12)] text-[rgb(var(--nat-fuego))]">
          <IconoPixel nombre="alerta" tamano={15} />
        </span>
        <p className="text-micro leading-relaxed text-inkSoft">
          <b className="font-semibold text-ink">Pescar afuera de las 200 millas es legal.</b> Son aguas internacionales: el dato muestra presión junto al límite, no una infracción. Un barco puede apagar su señal y no salir aquí.
        </p>
      </div>
    </div>
  );

  const det = datos.detalle;
  // ¿Entran al mar peruano? La respuesta en cifras: va arriba de «Banderas».
  const respuesta = (
    <div className="space-y-3">
      <div className={cn("rounded-2xl border p-4", det.chinaDentro ? "border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)]" : "border-granate/40 bg-granate-50")}>
        <p className="font-display text-bloque font-bold leading-tight text-ink">
          {det.chinaDentro ? `${n(det.chinaDentro)} ${det.chinaDentro === 1 ? "barco con bandera china pescó" : "barcos con bandera china pescaron"} dentro de las 200 millas` : "Ningún barco con bandera china pescó dentro de las 200 millas"}
        </p>
        <p className="mt-1.5 text-meta leading-relaxed text-inkSoft">
          Del {det.desde} al {det.hasta}, según la señal que cada barco transmite. Justo afuera, en la franja de {datos.franjaMillas} millas pegada al límite, pescaron <b className="font-semibold text-ink">{n(det.chinaFranja)}</b> barcos chinos.
        </p>
        <button
          type="button"
          onClick={() => {
            setBanderaBarcos("CHN");
            setPestana("buscar");
          }}
          className="nat-boton mt-2.5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-granate px-3 text-micro font-semibold text-paper"
        >
          Ver sus recorridos en el mapa <IconoPixel nombre="flecha" tamano={10} />
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {[
          [n(det.dentroTotal), "barcos pescaron dentro de las 200 millas"],
          [n(det.dentroTotal - det.dentroPeru), "de ellos, con bandera que no es la del Perú"],
          [n(det.franjaTotal), "barcos pescaron en la franja de afuera"],
          [n(det.chinaFranja), "de ellos, con bandera china"],
        ].map(([v, e]) => (
          <div key={e} className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
            <dd className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{v}</dd>
            <dt className="mt-1 text-micro leading-snug text-inkSoft">{e}</dt>
          </div>
        ))}
      </dl>
      <section aria-labelledby="mar-chinos-anio" className={bloque}>
        {cabecera("incendios", "Barcos chinos dentro, año por año", "Cuántos pescaron dentro de las 200 millas, según su señal.", "mar-chinos-anio")}
        <ul className="mt-2.5 grid grid-cols-4 gap-1.5">
          {det.chinaDentroPorAnio.map((a) => (
            <li key={a.anio} className={cn("rounded-lg border px-2 py-1.5 text-center", a.barcos ? "border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)]" : "border-line bg-paperSoft")}>
              <p className="font-mono text-micro text-inkSoft">{a.anio}</p>
              <p className="font-display text-dato font-bold tabular-nums text-ink">{n(a.barcos)}</p>
              <p className="text-micro text-mute">{a.barcos ? `${n(a.horas)} h` : "ninguno"}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
  const buscar = (
    <div className="space-y-3">
      <BarcosMar mb={mb} base={base} limite={datos.limite.anillo} franjaMillas={datos.franjaMillas} banderaInicial={banderaBarcos} barcoInicial={barcoInicial} />
      <div className="grid grid-cols-2 gap-2">
        <a href={rutaEn(base, "/datos/mar-barcos-dentro-de-las-200-millas")} className="nat-boton flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-paper px-2 text-center text-micro font-semibold text-ink hover:border-granate/60">
          <IconoPixel nombre="descargar" tamano={11} className="shrink-0 text-granate" /> Los de adentro (CSV)
        </a>
        <a href={rutaEn(base, "/datos/mar-barcos-junto-al-limite")} className="nat-boton flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-paper px-2 text-center text-micro font-semibold text-ink hover:border-granate/60">
          <IconoPixel nombre="descargar" tamano={11} className="shrink-0 text-granate" /> Los de afuera (CSV)
        </a>
      </div>
      <a href={datos.atribucion.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
        {datos.atribucion.texto} <IconoPixel nombre="flecha" tamano={10} />
      </a>
    </div>
  );

  const barcos = (
    <div className="space-y-4">
      {respuesta}
      <h2 className="border-t border-line pt-3 font-display text-bloque font-bold text-ink">Por bandera, año por año</h2>
      <div role="group" aria-label="Año" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {datos.barcos.map((x) => (
          <button key={x.anio} type="button" aria-pressed={x.anio === anio} onClick={() => setAnio(x.anio)} className={cn("min-h-10 shrink-0 rounded-xl px-3 font-mono text-meta font-semibold", x.anio === anio ? "bg-granate text-paper" : "border border-line bg-paperSoft text-ink hover:border-granate/60")}>
            {x.anio}
          </button>
        ))}
      </div>
      {(
        [
          ["Justo afuera de las 200 millas", `En la franja de alta mar pegada al límite, hasta ${datos.franjaMillas} millas mar adentro.`, b.afuera, maxAfuera, "fuego"],
          ["Dentro de las 200 millas", "Sólo los barcos que transmiten su posición. La mayor parte de la flota peruana usa otro sistema y aquí se ve poco.", b.adentro, maxAdentro, "granate"],
        ] as const
      ).map(([titulo, texto, lista, max, tono]) => (
        <section key={titulo}>
          <h2 className="font-display text-bloque font-bold text-ink">{titulo}</h2>
          <p className="mt-0.5 text-micro leading-relaxed text-inkSoft">{texto}</p>
          <ol className="mt-2 space-y-2">
            {/* recorte: las cinco banderas con más horas; la tabla de descargas las trae todas. */}
            {lista.slice(0, 5).map((x) => (
              <li key={x.nombre}>
                <div className="flex items-baseline justify-between gap-3 text-meta">
                  <span className="font-semibold text-ink">{x.nombre}</span>
                  <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">
                    {n(x.horas)} h, {n(x.barcos)} {x.barcos === 1 ? "barco" : "barcos"}
                  </span>
                </div>
                <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                  <span className={cn("block h-full", tono === "fuego" ? "bg-[rgb(var(--nat-fuego))]" : "bg-granate")} style={{ width: `${Math.max(1, (x.horas / max) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {b.radar != null ? (
        <p className="rounded-xl bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">
          <b className="font-semibold text-ink">{n(b.radar)} veces</b> en {b.anio} el radar vio un barco que no transmitía su posición dentro de las 200 millas.
        </p>
      ) : null}
      <a href={rutaEn(base, "/mar?ver=barcos-tabla")} className="nat-boton flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 text-dato font-semibold text-ink hover:border-granate">
        Todas las banderas, en tabla <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
      </a>
      <a href={datos.atribucion.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
        {datos.atribucion.texto} <IconoPixel nombre="flecha" tamano={10} />
      </a>
    </div>
  );

  const manchas = (
    <div>
      <p className="rounded-xl border border-[rgb(var(--nat-fuego)/0.4)] bg-[rgb(var(--nat-fuego)/0.08)] p-3 text-meta leading-relaxed text-ink">
        <b className="font-semibold">Son posibles manchas, no derrames confirmados.</b> Cada foto es la imagen de radar de esa pasada: lo oscuro es agua lisa, porque el petróleo aplana las olas.
      </p>
      <p className="mt-3 text-meta leading-relaxed text-inkSoft">
        {n(datos.manchas.total)} desde {datos.manchas.desde}; {n(datos.manchas.conImagen)} con su imagen. Las más recientes:
      </p>
      <ul className="mt-2 space-y-2.5">
        {/* recorte: las seis más recientes; la galería las trae todas. */}
        {datos.manchas.lista.slice(0, 6).map((x) => (
          <li key={x.id} className="overflow-hidden rounded-xl border border-line bg-paperSoft">
            {x.imagen ? (
              <button type="button" data-ampliar={grande(x.imagen)} data-titulo={`Posible mancha del ${x.fechaCorta}: imagen de radar`} data-nombre={`mancha-radar-${x.id}`} aria-label={`Ampliar la imagen de radar del ${x.fechaCorta}`} className="nat-imagen-boton group relative block w-full cursor-zoom-in overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.imagen} alt={`Imagen de radar de la posible mancha del ${x.fechaCorta}`} loading="lazy" width={600} height={360} className="block aspect-[5/3] w-full bg-[rgb(17_17_17)] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
                <span aria-hidden className="absolute bottom-2 right-2 inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-[rgb(0_0_0/0.72)] px-2.5 text-micro font-semibold text-white">
                  <IconoPixel nombre="ampliar" tamano={12} /> Ampliar
                </span>
              </button>
            ) : (
              <span className="grid aspect-[5/3] w-full place-items-center bg-paperDeep text-micro text-inkSoft">Sin imagen abierta de esta pasada</span>
            )}
            <button type="button" onClick={() => volar(mb, { punto: [x.lon, x.lat], zoom: 10 })} className="group block w-full text-left">
              <span className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0">
                  <span className="block text-dato font-semibold text-ink group-hover:text-granate">{x.fechaCorta}</span>
                  <span className="block font-mono text-micro text-inkSoft">
                    {Math.abs(x.lat).toFixed(2)}° S, {Math.abs(x.lon).toFixed(2)}° O
                  </span>
                </span>
                <span className="shrink-0 font-mono text-rotulo font-bold tabular-nums text-ink">{x.km2.toLocaleString("es-PE", { maximumFractionDigits: 1 })} km²</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <a href={rutaEn(base, "/mar?ver=manchas-tabla")} className="nat-boton mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-granate px-4 text-dato font-semibold text-paper">
        La galería de las {n(datos.manchas.total)} manchas <IconoPixel nombre="flecha" tamano={11} />
      </a>
      <p className="mt-2 text-micro leading-relaxed text-mute">Imágenes: {datos.manchas.fuenteImagen}.</p>
    </div>
  );

  const ser = (x: SerMarino, grande?: boolean) => {
    const cuerpo = (
      <>
        {x.foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={x.foto.m} alt="" loading="lazy" decoding="async" className={cn("shrink-0 rounded-lg bg-paperDeep object-cover", grande ? "aspect-square w-full" : "h-14 w-14")} />
        ) : (
          <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-lg bg-paperDeep text-mute", grande ? "aspect-square w-full" : "h-14 w-14")}>
            <IconoPixel nombre="ave" tamano={18} />
          </span>
        )}
        <span className={cn("min-w-0", grande ? "mt-1.5 block" : "flex-1")}>
          <span className="block truncate text-dato font-semibold leading-snug text-ink group-hover:text-granate">{x.nombre ? x.nombre.charAt(0).toUpperCase() + x.nombre.slice(1) : x.cientifico}</span>
          <span className="block truncate text-micro italic text-inkSoft">{x.cientifico}</span>
          {!grande ? (
            <span className="block text-micro text-inkSoft">
              {x.grupo !== "otro" ? `${x.grupo.charAt(0).toUpperCase() + x.grupo.slice(1)}. ` : ""}
              {n(x.registros)} registros
            </span>
          ) : null}
        </span>
        {x.categoria && !grande ? (
          <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 font-mono text-micro font-bold", x.categoria === "CR" || x.categoria === "EN" ? "bg-[rgb(var(--nat-fuego))] text-paper" : "bg-[rgb(var(--nat-oro)/0.3)] text-ink")} title={datos.vida.categorias[x.categoria]}>
            {x.categoria}
          </span>
        ) : null}
      </>
    );
    const clase = cn("nat-boton group flex rounded-xl border border-line bg-paper p-2 hover:border-granate/50", grande ? "flex-col" : "items-center gap-3");
    return x.enlace ? (
      <a href={x.enlace} target={x.propia ? undefined : "_blank"} rel={x.propia ? undefined : "noopener noreferrer"} className={clase}>
        {cuerpo}
      </a>
    ) : (
      <div className={clase}>{cuerpo}</div>
    );
  };
  const vt = datos.vida.totales;
  const amen = datos.vida.amenazadas;
  const panelVida = (
    <div className="space-y-3">
      <dl className="grid grid-cols-3 gap-2">
        {(
          [
            [n(vt.especies), "especies registradas en el mar del Perú"],
            [n(vt.registros), "registros, de " + n(vt.bases) + " bases de datos"],
            [String(vt.desde), "el registro más antiguo"],
          ] as const
        ).map(([v, e]) => (
          <div key={e} className="rounded-xl border border-line bg-paperSoft px-2.5 py-2">
            <dd className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{v}</dd>
            <dt className="mt-1 text-micro leading-snug text-inkSoft">{e}</dt>
          </div>
        ))}
      </dl>
      <section aria-labelledby="vida-amenazadas" className={bloque}>
        {cabecera("alerta", `${n(amen.length)} especies amenazadas`, "Según la Lista Roja de la UICN, de más a menos riesgo. Toca una para ver su ficha o su página en iNaturalist.", "vida-amenazadas")}
        <ul className="mt-2.5 grid gap-1.5">
          {amen.slice(paginaVida * 10, (paginaVida + 1) * 10).map((x) => (
            <li key={x.cientifico}>{ser(x)}</li>
          ))}
        </ul>
        {amen.length > 10 ? (
          <div className="mt-2 flex items-center justify-between gap-2">
            <button type="button" disabled={paginaVida === 0} onClick={() => setPaginaVida((p) => p - 1)} className="nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/60 disabled:pointer-events-none disabled:opacity-40">
              <IconoPixel nombre="flecha" tamano={9} className="rotate-180" /> Anteriores
            </button>
            <span className="font-mono text-micro tabular-nums text-inkSoft">
              {n(paginaVida * 10 + 1)} a {n(Math.min(amen.length, (paginaVida + 1) * 10))} de {n(amen.length)}
            </span>
            <button type="button" disabled={(paginaVida + 1) * 10 >= amen.length} onClick={() => setPaginaVida((p) => p + 1)} className="nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/60 disabled:pointer-events-none disabled:opacity-40">
              Siguientes <IconoPixel nombre="flecha" tamano={9} />
            </button>
          </div>
        ) : null}
      </section>
      <section aria-labelledby="vida-mas" className={bloque}>
        {cabecera("satelite", "Las más registradas", "Las especies que más veces se anotaron en el mar del Perú.", "vida-mas")}
        <ul className="mt-2.5 grid grid-cols-3 gap-1.5">
          {datos.vida.mas.slice(0, 9).map((x) => (
            <li key={x.cientifico}>{ser(x, true)}</li>
          ))}
        </ul>
      </section>
      <p className="rounded-xl border border-line bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        {datos.vida.nota} En el mapa, los cuadros más intensos tienen más registros.{" "}
        <a href={datos.vida.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
          {datos.vida.fuente.nombre}
        </a>
        , consultado el {datos.vida.consultado}. Fotos de iNaturalist con licencia libre.
      </p>
    </div>
  );

  const panelAreas = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">Las áreas protegidas de mar y costa. Toca una para verla en el mapa; su ficha tiene el detalle.</p>
      <div className="mt-2 -mx-3">
        {datos.areas.map((a) => (
          <FilaLugar key={a.codigo} titulo={a.nombre} cifra={a.ha} onClick={() => volar(mb, { punto: a.centro, zoom: 8 })} />
        ))}
      </div>
      <a href={rutaEn(base, "/mar?ver=areas")} className="nat-boton mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 text-dato font-semibold text-ink hover:border-granate">
        Sus fichas <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
      </a>
    </div>
  );

  const panelCapas = (
    <div className="space-y-3">
      <div className="-mx-3 space-y-0.5">
        <InterruptorCapa activa={capas.pesca} alCambiar={(v) => setCapas((c) => ({ ...c, pesca: v }))} color="rgb(255 84 64)" nombre="Pesca del último año" texto={`Global Fishing Watch: horas de pesca por celda, del ${datos.celdas.desde} al ${datos.celdas.hasta}.`} />
        <InterruptorCapa activa={capas.vida} alCambiar={(v) => setCapas((c) => ({ ...c, vida: v }))} color="rgb(120 225 200)" nombre="Registros de vida marina" texto="OBIS: cuántas veces se anotó una especie en cada cuadro, desde 1846. Se prende sola en la pestaña «Vida marina»." />
        <InterruptorCapa activa={capas.radar} alCambiar={(v) => setCapas((c) => ({ ...c, radar: v }))} color={RADAR} nombre="Barcos sin señal, vistos por radar" texto="Global Fishing Watch con el radar Sentinel-1: detecciones del último año que no coinciden con ningún barco que transmita." />
        <InterruptorCapa activa={capas.manchas} alCambiar={(v) => setCapas((c) => ({ ...c, manchas: v }))} color="rgb(255 60 90)" nombre="Posibles manchas de petróleo" texto="SkyTruth Cerulean, en imágenes de radar Sentinel-1." />
        <InterruptorCapa activa={capas.limite} alCambiar={(v) => setCapas((c) => ({ ...c, limite: v }))} color="rgb(255 255 255)" nombre="Límite de las 200 millas" texto="Marine Regions (VLIZ). Referencial: no tiene valor legal." />
        <InterruptorCapa activa={capas.areas} alCambiar={(v) => setCapas((c) => ({ ...c, areas: v }))} color="rgb(120 230 150)" nombre="Áreas protegidas" texto="SERNANP, sólo el borde." />
        <InterruptorCapa
          activa={capas.temperatura}
          alCambiar={(v) => setCapas((c) => ({ ...c, temperatura: v, clorofila: v ? false : c.clorofila }))}
          color="rgb(255 150 60)"
          nombre="Temperatura del mar"
          texto={`NASA, del ${datos.diaNasaCorto}. Del azul (frío) al rojo (caliente). El agua fría de la costa es la corriente de Humboldt.`}
        />
        <InterruptorCapa
          activa={capas.clorofila}
          alCambiar={(v) => setCapas((c) => ({ ...c, clorofila: v, temperatura: v ? false : c.temperatura }))}
          color="rgb(90 200 120)"
          nombre="Clorofila"
          texto={`NASA PACE, del ${datos.diaNasaCorto}. Donde hay más, hay más alimento para los peces. Tiene huecos donde hubo nubes.`}
        />
      </div>
    </div>
  );

  const mas = (
    <div className="space-y-2">
      <p className="text-meta leading-relaxed text-inkSoft">Lo que no va en el mapa, cada cosa en su página.</p>
      {(
        [
          ["/mar/flota", "La flota, barco por barco", "Los barcos con ficha en tarjetas, por bandera"],
          ["/mar/puertos", "A qué puertos entran", "Cada puerto con sus barcos, sus banderas y sus meses"],
          ["/mar?ver=pesca", "Anchoveta por puerto", "Cuántas toneladas se descargan en cada puerto"],
          ["/mar?ver=temperatura", "Temperatura del mar desde 1970", "Medida en la orilla; se ven los años de El Niño"],
          ["/mar?ver=barcos-tabla", "Barcos, en tabla", "Todas las banderas, año por año"],
          ["/mar?ver=manchas-tabla", "La galería de manchas", "Cada una con su imagen de radar"],
          ["/mar?ver=leer", "Cómo leerlo y qué falta", "Lo que estos datos dicen y lo que no"],
        ] as const
      ).map(([ruta, titulo, texto]) => (
        <a key={ruta} href={rutaEn(base, ruta)} className="nat-boton group flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2.5 hover:border-granate/50">
          <span className="min-w-0 flex-1">
            <span className="block text-dato font-semibold text-ink">{titulo}</span>
            <span className="block text-micro text-inkSoft">{texto}</span>
          </span>
          <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
        </a>
      ))}
    </div>
  );

  const panel = (
    <PanelApp
      criatura="barco"
      icono="satelite"
      titulo="Mar"
      bajada="Quién pesca, qué se protege y qué ve el radar en las 200 millas del Perú."
      cifras={datos.cifras}
      activa={pestana}
      alCambiar={setPestana}
      pestanas={[
        { clave: "resumen", texto: "Resumen", contenido: resumen },
        { clave: "buscar", texto: "Buscar barcos", contenido: buscar },
        { clave: "barcos", texto: "Banderas", contenido: barcos },
        { clave: "vida", texto: "Vida marina", contenido: panelVida },
        { clave: "manchas", texto: "Manchas", contenido: manchas },
        { clave: "areas", texto: "Áreas", contenido: panelAreas },
        { clave: "mas", texto: "Más", contenido: mas },
      ]}
      descarga={{ href: rutaEn(base, "/datos/mar-posibles-manchas"), texto: "Bajar las manchas (CSV)" }}
      pie={<>Global Fishing Watch (CC BY-NC), SkyTruth Cerulean, SERNANP, Marine Regions y NASA. Consultado el {datos.consultado}.</>}
    />
  );

  return <Espacio mapa={mapa} capas={panelCapas} mb={mb} panel={panel} />;
}
