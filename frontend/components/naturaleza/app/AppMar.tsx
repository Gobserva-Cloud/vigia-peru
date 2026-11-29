"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { GIBS } from "../fechasSatelite";
import { enAnillo } from "@/lib/naturaleza-geo";
import { BarcosMar } from "./BarcosMar";
import { IconoPixel } from "../IconoPixel";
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
}

const LUGARES: { nombre: string; detalle: string; punto: [number, number]; zoom: number }[] = [
  { nombre: "Todo el mar del Perú", detalle: "Las 200 millas, de Tumbes a Tacna", punto: [-80.5, -11.5], zoom: 5 },
  { nombre: "Frente a Paita y Talara", detalle: "Pesca de pota y zona petrolera del norte", punto: [-82.2, -5.2], zoom: 7 },
  { nombre: "El borde de las 200 millas", detalle: "Donde pesca la flota de altura, frente a Chimbote", punto: [-83.8, -9.5], zoom: 7 },
  { nombre: "Frente al Callao", detalle: "El puerto más grande del país", punto: [-78.3, -12.1], zoom: 8 },
  { nombre: "Dorsal de Nasca", detalle: "La reserva marina más grande del Perú", punto: [-79.3, -17.2], zoom: 7 },
];

const n = (v: number) => v.toLocaleString("es-PE");

/** La misma imagen de radar, más grande, para la lupa. */
const grande = (url: string) => url.replace("/600x360.png", "/1200x720.png");

export default function AppMar({ datos, base, pestanaInicial, barcoInicial }: { datos: DatosMar; base: string; pestanaInicial: string; barcoInicial?: number | null }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { encuadre: [[-20.5, -87], [-2.5, -70]], maxZoom: 11 });
  const [pestana, setPestana] = useState(pestanaInicial);
  const [capas, setCapas] = useState({ pesca: true, manchas: true, limite: true, areas: true, temperatura: false, clorofila: false });
  const [grupos, setGrupos] = useState<Record<Grupo, boolean>>({ PER: true, CHN: true, OTR: true });
  const [anio, setAnio] = useState(datos.barcos[datos.barcos.length - 2]?.anio ?? datos.barcos[0].anio);
  const [lugar, setLugar] = useState(0);
  const [leyenda, setLeyenda] = useLeyenda();
  // La bandera con la que se abre la lista de barcos: la pone el cuadro de pesca que se toca en el mapa.
  const [banderaBarcos, setBanderaBarcos] = useState<string | null | undefined>(undefined);
  const s = useRef<Record<string, Leaflet.Layer>>({});

  const maxHoras = useMemo(() => Math.max(1, ...datos.celdas.filas.map((c) => c[2])), [datos.celdas.filas]);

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
  }, [mb, capas, datos]);

  const nombreDe = (codigo: string) => datos.banderas[codigo] ?? codigo;
  // La pesca por celdas: se rehace al cambiar qué banderas se ven.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    s.current.pesca?.remove();
    delete s.current.pesca;
    if (!capas.pesca) return;
    const grupo = L.layerGroup();
    const m = datos.celdas.grados / 2;
    const lienzo = L.canvas({ pane: "capas" });
    for (const [lon, lat, horas, g, cuantos, principal] of datos.celdas.filas) {
      if (!grupos[g]) continue;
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
              setPestana("entran");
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
  }, [mb, capas.pesca, grupos, datos.celdas, maxHoras]);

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
            {capas.pesca
              ? (Object.keys(COLOR) as Grupo[]).map((g) => (
                  <li key={g}>
                    <button type="button" aria-pressed={grupos[g]} onClick={() => setGrupos((x) => ({ ...x, [g]: !x[g] }))} className={cn("flex min-h-8 w-full items-center gap-2 rounded-md text-left", !grupos[g] && "opacity-45")}>
                      <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50" style={{ background: `rgb(${COLOR[g].join(" ")})` }} />
                      Pesca de barcos de {NOMBRE_GRUPO[g] === "Otras banderas" ? "otras banderas" : NOMBRE_GRUPO[g]}
                    </button>
                  </li>
                ))
              : null}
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
          <p className="mt-2 border-t border-line pt-2 text-micro leading-snug text-inkSoft">Más intenso, más horas de pesca en el último año. Toca una bandera para ocultarla.</p>
        </div>
      </div>
    </div>
  );

  const resumen = (
    <div className="space-y-4">
      <p className="text-meta leading-relaxed text-inkSoft">
        Cada cuadro de color es un pedazo de mar de unos 11 km donde un barco pescó en el último año. En rojo, la flota china: se concentra justo afuera de la línea punteada, que marca las 200 millas del Perú.
      </p>
      <section aria-labelledby="mar-lugares">
        <h2 id="mar-lugares" className="font-display text-bloque font-bold text-ink">
          Dónde mirar
        </h2>
        <div className="mt-2 -mx-3">
          {LUGARES.map((l, i) => (
            <FilaLugar key={l.nombre} titulo={l.nombre} detalle={l.detalle} activa={lugar === i} onClick={() => ir(i)} />
          ))}
        </div>
      </section>
      <p className="rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        Pescar afuera de las 200 millas es legal: son aguas internacionales. El dato muestra presión junto al límite, no una infracción. Un barco puede apagar su señal y no salir aquí.
      </p>
    </div>
  );

  const det = datos.detalle;
  const entran = (
    <div className="space-y-4">
      <div className={cn("rounded-2xl border p-4", det.chinaDentro ? "border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)]" : "border-granate/40 bg-granate-50")}>
        <p className="font-display text-bloque font-bold leading-tight text-ink">
          {det.chinaDentro ? `${n(det.chinaDentro)} ${det.chinaDentro === 1 ? "barco con bandera china pescó" : "barcos con bandera china pescaron"} dentro de las 200 millas` : "Ningún barco con bandera china pescó dentro de las 200 millas"}
        </p>
        <p className="mt-1.5 text-meta leading-relaxed text-inkSoft">
          Del {det.desde} al {det.hasta}, según la señal que cada barco transmite. Justo afuera, en la franja de {datos.franjaMillas} millas pegada al límite, pescaron <b className="font-semibold text-ink">{n(det.chinaFranja)}</b> barcos chinos.
        </p>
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
      <section>
        <h2 className="font-display text-bloque font-bold text-ink">Barcos chinos dentro, año por año</h2>
        <ul className="mt-2 grid grid-cols-4 gap-1.5">
          {det.chinaDentroPorAnio.map((a) => (
            <li key={a.anio} className={cn("rounded-lg border px-2 py-1.5 text-center", a.barcos ? "border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.08)]" : "border-line bg-paperSoft")}>
              <p className="font-mono text-micro text-inkSoft">{a.anio}</p>
              <p className="font-display text-dato font-bold tabular-nums text-ink">{n(a.barcos)}</p>
              <p className="text-micro text-mute">{a.barcos ? `${n(a.horas)} h` : "ninguno"}</p>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="font-display text-bloque font-bold text-ink">Barco por barco</h2>
        <p className="mt-0.5 text-micro leading-relaxed text-inkSoft">Elige uno y el mapa muestra dónde pescó, con quién se encontró, cuándo dejó de transmitir y a qué puertos entró. Algunos barcos peruanos transmiten un código mal puesto y salen con otra bandera.</p>
        <div className="mt-2">
          <BarcosMar mb={mb} base={base} limite={datos.limite.anillo} franjaMillas={datos.franjaMillas} banderaInicial={banderaBarcos} barcoInicial={barcoInicial} />
        </div>
      </section>
      <p className="rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        Sólo salen los barcos que transmiten su posición (AIS). Un barco puede apagar su señal, y el radar ve cada año miles de barcos que no transmiten: de esos no se sabe la bandera. Toca un cuadro del mapa para ver sus horas de pesca.
      </p>
      <div className="flex flex-wrap gap-x-4">
        <a href={rutaEn(base, "/datos/mar-barcos-dentro-de-las-200-millas")} className="inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
          <IconoPixel nombre="descargar" tamano={11} /> Bajar los barcos de adentro (CSV)
        </a>
        <a href={rutaEn(base, "/datos/mar-barcos-junto-al-limite")} className="inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
          <IconoPixel nombre="descargar" tamano={11} /> Bajar los de afuera (CSV)
        </a>
      </div>
      <a href={datos.atribucion.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
        {datos.atribucion.texto} <IconoPixel nombre="flecha" tamano={10} />
      </a>
    </div>
  );

  const barcos = (
    <div className="space-y-4">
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
        { clave: "entran", texto: "¿Entran al mar peruano?", contenido: entran },
        { clave: "barcos", texto: "Por bandera", contenido: barcos },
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
