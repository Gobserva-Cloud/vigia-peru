"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { SERNANP, SERNANP_BORDES, capaArcgis, esc, huecoImagen, recorte } from "../mapa/capas";
import { Aviso, Bloque, CifraViva, FilaFiltro, Segmentos } from "../piezas/Bloques";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { atenuarFondo, useMapaBase, volar, useLeyenda } from "./useMapaBase";

/**
 * Territorios indígenas (Gobserva Naturaleza v2): una app de mapa. Cada punto es una comunidad (nativa o campesina) del
 * registro del Ministerio de Cultura; las reservas para pueblos en aislamiento salen con su límite oficial. Se busca una
 * comunidad por su nombre, se filtra por pueblo y se ven las que tienen fuego o minería adentro. Las seis mil comunidades
 * se bajan al abrir (/territorios-indigenas/datos), para que la página pese poco.
 */

type Fila = [id: number, nombre: string, tipo: "n" | "c" | "o", pueblo: number, lon: number, lat: number, ha: number, focos: number, sitios: number, region: string | null, titulada: 0 | 1];
const COLOR = { n: "rgb(90 220 150)", c: "rgb(250 200 80)", o: "rgb(200 200 200)" } as const;

export interface DatosTerritorios {
  totales: { comunidades: number; nativas: number; campesinas: number; pueblos: number; reservas: number; conFocos: number; conSitios: number };
  pueblos: { pueblo: string; n: number; ha: string }[];
  reservas: { nombre: string; categoria: string; departamento: string; ha: string; lon: number; lat: number; anillos: number[][] }[];
  regiones: { ubigeo: string; nombre: string; nativas: number; campesinas: number }[];
  cifras: { valor: string; etiqueta: string; tono?: "acento" | "fuego" | "oro" }[];
  fuente: { nombre: string; url: string };
  nota: string;
  consultado: string;
  /** Los convenios de conservación del Programa Bosques: el resumen; las filas se piden aparte. */
  convenios: { n: string; vigentes: string; haVigentes: string; estados: { estado: string; n: number }[]; regiones: { codigo: string; nombre: string; n: number; vigentes: number }[]; fuente: { nombre: string; url: string }; consultado: string };
}

/** [comunidad, tipo, ubigeo, año de afiliación, ha comprometidas, vigente, estado, lon, lat, anillos] */
type Convenio = [string, "n" | "c", string | null, number | null, number, 0 | 1, string, number, number, number[][]];
const VIGENTE = "rgb(80 230 140)";
const NO_VIGENTE = "rgb(190 195 200)";

const n = (v: number) => v.toLocaleString("es-PE");
const limpio = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export default function AppTerritorios({ datos, base }: { datos: DatosTerritorios; base: string }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { maxZoom: 13 });
  const [pestana, setPestana] = useState("resumen");
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [nombresPueblo, setNombresPueblo] = useState<string[]>([]);
  const [capas, setCapas] = useState({ nativas: true, campesinas: true, reservas: true, anp: false });
  const [resaltar, setResaltar] = useState(true);
  const [pueblo, setPueblo] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  // Los filtros del resumen: nativa o campesina, con o sin título, con qué alerta y en qué región.
  const [tipo, setTipo] = useState<"todas" | "n" | "c">("todas");
  const [titulo, setTitulo] = useState<"todas" | "con" | "sin">("todas");
  const [alerta, setAlerta] = useState<"todas" | "fuego" | "mineria">("todas");
  const [region, setRegion] = useState<string | null>(null);
  const pasa = (f: Fila) =>
    (tipo === "todas" || (tipo === "n" ? f[2] === "n" : f[2] !== "n")) &&
    (titulo === "todas" || (titulo === "con") === (f[10] === 1)) &&
    (alerta === "todas" || (alerta === "fuego" ? f[7] > 0 : f[8] > 0)) &&
    (!region || f[9] === region) &&
    (pueblo == null || f[3] === pueblo);
  const firma = `${tipo}|${titulo}|${alerta}|${region ?? ""}|${pueblo ?? ""}`;
  const [leyenda, setLeyenda] = useLeyenda();
  const s = useRef<Record<string, Leaflet.Layer>>({});
  const [convenios, setConvenios] = useState<Convenio[] | null>(null);
  const [verConvenios, setVerConvenios] = useState(false);
  const [soloVigentes, setSoloVigentes] = useState(false);

  // Los convenios se piden la primera vez que se abre su pestaña o se prende su capa.
  useEffect(() => {
    if (convenios || (pestana !== "convenios" && !verConvenios)) return;
    const c = new AbortController();
    fetch(`${base}/territorios-indigenas/convenios`, { signal: c.signal })
      .then((r) => r.json())
      .then((d: { filas: Convenio[] }) => setConvenios(d.filas))
      .catch(() => undefined);
    return () => c.abort();
  }, [base, convenios, pestana, verConvenios]);

  // Al abrir la pestaña, la capa se prende sola: lo que se lee se ve.
  useEffect(() => {
    if (pestana === "convenios") setVerConvenios(true);
  }, [pestana]);

  useEffect(() => {
    if (!mb || !convenios || !verConvenios) return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup();
    for (const f of convenios) {
      if (soloVigentes && !f[5]) continue;
      const c = f[5] ? VIGENTE : NO_VIGENTE;
      for (const a of f[9]) {
        const linea: [number, number][] = [];
        for (let i = 0; i < a.length; i += 2) linea.push([a[i + 1], a[i]]);
        L.polygon(linea, { pane: "capas", color: c, weight: f[5] ? 1.8 : 1, fillColor: c, fillOpacity: f[5] ? 0.4 : 0.18 })
          .bindPopup(
            `<p class="nat-popup-t">${esc(f[0])}</p><p class="nat-popup-d">Comunidad ${f[1] === "n" ? "nativa" : "campesina"}. <b>${esc(f[6])}</b>${f[3] ? `, afiliada en ${f[3]}` : ""}.</p><p class="nat-popup-d">Se comprometió a conservar ${n(f[4])} ha de bosque.</p>${recorte((z, x, y) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/${z}/${y}/${x}.jpg`, f[7], f[8], 10, 260, 150, { titulo: `${f[0]}: su bosque en 2000`, zmax: 12 })}<p class="nat-popup-pie">Su bosque en el mosaico Landsat de 2000 (NASA), unos 20 km de ancho.</p><a class="nat-popup-a" href="${rutaEn(base, `/satelite?c=${f[7].toFixed(3)},${f[8].toFixed(3)},12&desde=territorios`)}">Verla hoy en el visor satelital</a>`,
            { className: "nat-popup", maxWidth: 290, minWidth: 262 },
          )
          .addTo(grupo);
      }
    }
    grupo.addTo(mapa);
    return () => {
      grupo.remove();
    };
  }, [mb, convenios, verConvenios, soloVigentes, base]);

  useEffect(() => atenuarFondo(mb, resaltar), [mb, resaltar]);

  useEffect(() => {
    const c = new AbortController();
    fetch(`${base}/territorios-indigenas/datos`, { signal: c.signal })
      .then((r) => r.json())
      .then((d: { pueblos: string[]; filas: Fila[] }) => {
        setFilas(d.filas);
        setNombresPueblo(d.pueblos);
      })
      .catch(() => !c.signal.aborted && setFilas([]));
    return () => c.abort();
  }, [base]);

  // Las comunidades, como puntos en un lienzo; se rehacen al cambiar el filtro.
  useEffect(() => {
    if (!mb || !filas) return;
    const { L, mapa } = mb;
    s.current.puntos?.remove();
    const grupo = L.layerGroup();
    const lienzo = L.canvas({ pane: "puntos" });
    for (const f of filas) {
      if ((f[2] === "n" && !capas.nativas) || (f[2] !== "n" && !capas.campesinas)) continue;
      if (!pasa(f)) continue;
      const conAlerta = f[7] > 0 || f[8] > 0;
      L.circleMarker([f[5], f[4]], { renderer: lienzo, radius: conAlerta ? 5 : 3, color: conAlerta ? "rgb(255 255 255)" : "rgb(10 20 15)", weight: conAlerta ? 1.4 : 0.6, fillColor: conAlerta ? "rgb(255 84 64)" : COLOR[f[2]], fillOpacity: 0.92 })
        .bindPopup(
          `<p class="nat-popup-t">${esc(f[1])}</p><p class="nat-popup-d">Comunidad ${f[2] === "n" ? "nativa" : "campesina"}${f[3] >= 0 ? `, pueblo ${esc(nombresPueblo[f[3]] ?? "")}` : ""}. ${n(f[6])} ha.${f[7] ? ` ${f[7]} ${f[7] === 1 ? "foco" : "focos"} de calor esta semana.` : ""}${f[8] ? ` ${f[8]} ${f[8] === 1 ? "sitio" : "sitios"} de minería ilegal.` : ""}</p><a class="nat-popup-a" href="${rutaEn(base, `/territorios-indigenas/${f[0]}`)}">Abrir su ficha</a>`,
          { className: "nat-popup" },
        )
        .addTo(grupo);
    }
    s.current.puntos = grupo.addTo(mapa);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, filas, capas.nativas, capas.campesinas, firma, nombresPueblo, base]);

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
    poner("reservas", capas.reservas, () => {
      const grupo = L.layerGroup();
      for (const r of datos.reservas) {
        for (const a of r.anillos) {
          const linea: [number, number][] = [];
          for (let i = 0; i < a.length; i += 2) linea.push([a[i + 1], a[i]]);
          L.polygon(linea, { pane: "bordes", color: "rgb(190 140 255)", weight: 2, fillColor: "rgb(190 140 255)", fillOpacity: 0.16 })
            .bindPopup(`<p class="nat-popup-t">${esc(r.nombre)}</p><p class="nat-popup-d">${esc(r.categoria)}. ${esc(r.departamento)}. ${r.ha}. Sólo se muestra su límite oficial.</p>${huecoImagen(r.lon, r.lat, r.nombre)}`, { className: "nat-popup", maxWidth: 290, minWidth: 262 })
            .addTo(grupo);
        }
      }
      return grupo;
    });
    poner("anp", capas.anp, () => capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "bordes", maxZoom: 16, opacity: 0.9, attribution: "Áreas protegidas: SERNANP" }));
  }, [mb, capas.reservas, capas.anp, datos.reservas]);

  const hallados = useMemo(() => {
    const q = limpio(busca.trim());
    if (!filas || q.length < 3) return [];
    return filas.filter((f) => limpio(f[1]).includes(q)).slice(0, 10);
  }, [filas, busca]);
  const conAlerta = useMemo(() => (filas ? [...filas].filter((f) => f[7] > 0 || f[8] > 0).sort((a, b) => b[7] + b[8] * 3 - (a[7] + a[8] * 3)).slice(0, 10) : []), [filas]);
  const irA = (f: Fila) => volar(mb, { punto: [f[4], f[5]], zoom: 11 });

  const mapa = (
    <div className="nat-visor nat-app-mapa absolute inset-0 scroll-mt-16">
      <div ref={div} className="absolute inset-0" role="region" aria-label="Mapa de los territorios indígenas del Perú" />
      {!mb && <div aria-hidden className="absolute inset-0 animate-pulse bg-paperDeep" />}
      <div className="nat-app-ctrl pointer-events-auto absolute left-3 top-3 z-[500] max-w-[17rem] rounded-xl">
        <button type="button" aria-expanded={leyenda} onClick={() => setLeyenda((v) => !v)} className="flex min-h-10 w-full items-center gap-2 px-3 text-micro font-semibold text-ink">
          <IconoPixel nombre="alerta" tamano={12} className="text-granate" /> Qué se ve
          <span aria-hidden className={cn("ml-auto text-mute transition-transform", leyenda && "rotate-180")}>▾</span>
        </button>
        <div className={cn("px-3 pb-3", !leyenda && "hidden")}>
          <ul className="space-y-1.5 text-micro text-ink">
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-black/50" style={{ background: COLOR.n }} /> Comunidad nativa
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-black/50" style={{ background: COLOR.c }} /> Comunidad campesina
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white bg-[rgb(255_84_64)]" /> Con fuego o minería adentro
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border-2 border-[rgb(190_140_255)] bg-[rgb(190_140_255/0.2)]" /> Reserva para pueblos en aislamiento
            </li>
            {verConvenios ? (
              <>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border-2" style={{ borderColor: VIGENTE, backgroundColor: "rgb(80 230 140 / 0.4)" }} /> Convenio de conservación vigente
                </li>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border" style={{ borderColor: NO_VIGENTE, backgroundColor: "rgb(190 195 200 / 0.18)" }} /> Convenio que ya no está vigente
                </li>
              </>
            ) : null}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-micro leading-snug text-inkSoft">{filas ? (pueblo != null ? `Sólo el pueblo ${nombresPueblo[pueblo]}. Toca un punto para abrir su ficha.` : "Toca un punto para abrir su ficha.") : "Cargando las comunidades…"}</p>
        </div>
      </div>
    </div>
  );

  const vistas = (filas ?? []).filter(pasa);
  const filtrado = tipo !== "todas" || titulo !== "todas" || alerta !== "todas" || region !== null || pueblo != null;
  const haVistas = vistas.reduce((s2, f) => s2 + f[6], 0);
  const nombreRegion = Object.fromEntries(datos.regiones.map((r) => [r.ubigeo, r.nombre]));
  // Las regiones con los demás filtros puestos, de más a menos comunidades.
  const porRegion = (() => {
    const m = new Map<string, number>();
    for (const f of filas ?? []) {
      if (!f[9]) continue;
      if (!((tipo === "todas" || (tipo === "n" ? f[2] === "n" : f[2] !== "n")) && (titulo === "todas" || (titulo === "con") === (f[10] === 1)) && (alerta === "todas" || (alerta === "fuego" ? f[7] > 0 : f[8] > 0)) && (pueblo == null || f[3] === pueblo))) continue;
      m.set(f[9], (m.get(f[9]) ?? 0) + 1);
    }
    return [...m.entries()].map(([codigo, cuantas]) => ({ codigo, cuantas })).sort((a, b) => b.cuantas - a.cuantas);
  })();
  const cuenta = (prueba: (f: Fila) => boolean) => (filas ?? []).filter(prueba).length;

  const resumen = (
    <div className="space-y-3">
      {filas ? (
        <CifraViva
          valor={`${n(vistas.length)} ${vistas.length === 1 ? "comunidad" : "comunidades"}`}
          texto={
            <>
              en el mapa: <b className="font-semibold text-ink">{n(Math.round(haVistas))} hectáreas</b>
              {region ? `, en ${nombreRegion[region] ?? region}` : ""}
              {pueblo != null ? `, del pueblo ${nombresPueblo[pueblo]}` : ""}.
            </>
          }
          filtrado={filtrado}
          alQuitar={() => {
            setTipo("todas");
            setTitulo("todas");
            setAlerta("todas");
            setRegion(null);
            setPueblo(null);
          }}
        />
      ) : (
        <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft" aria-live="polite">Cargando las comunidades…</p>
      )}

      <Bloque icono="explorar" titulo="Busca una comunidad" pista="Por su nombre. Toca el resultado y el mapa vuela hasta ella." id="ti-busca">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} aria-labelledby="ti-busca" placeholder="Tres letras o más" className="h-11 w-full rounded-xl border border-line bg-paperSoft px-3 text-dato text-ink placeholder:text-mute focus:border-granate focus:outline-none" />
        {busca.trim().length >= 3 ? (
          hallados.length ? (
            <div className="-mx-1.5 mt-2">
              {hallados.map((f) => (
                <FilaLugar key={f[0]} titulo={f[1]} detalle={`${f[2] === "n" ? "Nativa" : "Campesina"}${f[3] >= 0 ? `, ${nombresPueblo[f[3]]}` : ""}`} cifra={`${n(f[6])} ha`} onClick={() => irA(f)} />
              ))}
            </div>
          ) : (
            <p className="mt-2 rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Ninguna comunidad con «{busca}» en su nombre.</p>
          )
        ) : null}
      </Bloque>

      <Bloque icono="lugar" titulo="Nativas o campesinas" pista="En verde, las nativas; en amarillo, las campesinas." id="ti-tipo">
        <Segmentos
          etiqueta="Tipo"
          valor={tipo}
          alCambiar={setTipo}
          opciones={[
            { clave: "todas", texto: "Todas", cuenta: filas?.length },
            { clave: "n", texto: "Nativas", cuenta: filas ? cuenta((f) => f[2] === "n") : undefined },
            { clave: "c", texto: "Campesinas", cuenta: filas ? cuenta((f) => f[2] !== "n") : undefined },
          ]}
        />
      </Bloque>

      <Bloque icono="normas" titulo="¿Tiene título?" pista="Según el registro del Ministerio de Cultura." id="ti-titulo">
        <Segmentos
          etiqueta="Título"
          valor={titulo}
          alCambiar={setTitulo}
          opciones={[
            { clave: "todas", texto: "Todas" },
            { clave: "con", texto: "Con título", cuenta: filas ? cuenta((f) => f[10] === 1) : undefined },
            { clave: "sin", texto: "Sin título registrado", cuenta: filas ? cuenta((f) => f[10] !== 1) : undefined },
          ]}
        />
      </Bloque>

      <Bloque icono="alerta" titulo="Qué pasa adentro" pista="En rojo, las que tienen fuego o minería ilegal adentro." id="ti-alerta">
        <Segmentos
          etiqueta="Alerta"
          valor={alerta}
          alCambiar={setAlerta}
          opciones={[
            { clave: "todas", texto: "Todas" },
            { clave: "fuego", texto: "Con focos de calor", cuenta: filas ? cuenta((f) => f[7] > 0) : undefined },
            { clave: "mineria", texto: "Con minería ilegal", cuenta: filas ? cuenta((f) => f[8] > 0) : undefined },
          ]}
        />
      </Bloque>

      {filas ? (
        <Bloque icono="deforestacion" titulo="En qué región" pista="Toca una región para quedarte con las suyas." id="ti-regiones">
          <ul className="space-y-1">
            {/* recorte: las ocho regiones con más comunidades; la tabla de descargas las trae todas. */}
            {porRegion.slice(0, 8).map((r) => (
              <li key={r.codigo}>
                <FilaFiltro nombre={nombreRegion[r.codigo] ?? r.codigo} cifra={n(r.cuantas)} proporcion={r.cuantas / Math.max(1, porRegion[0]?.cuantas ?? 1)} color={COLOR.n} activa={region === r.codigo} apagada={!!region && region !== r.codigo} alTocar={() => setRegion(region === r.codigo ? null : r.codigo)} />
              </li>
            ))}
          </ul>
        </Bloque>
      ) : null}

      <Aviso titulo="Es un registro referencial.">El Ministerio de Cultura advierte que no constituye derechos: el límite legal es el del título. En morado van las reservas para pueblos en aislamiento y contacto inicial.</Aviso>
    </div>
  );

  const panelPueblos = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">Los {n(datos.totales.pueblos)} pueblos indígenas del registro. Toca uno para ver sólo sus comunidades en el mapa.</p>
      {pueblo != null ? (
        <button type="button" onClick={() => setPueblo(null)} className="nat-boton mt-2 inline-flex min-h-10 items-center gap-2 rounded-xl border border-granate/40 bg-granate-50 px-3 text-meta font-semibold text-ink">
          Ver todos los pueblos
        </button>
      ) : null}
      <div className="mt-2 -mx-3">
        {/* recorte: los quince pueblos con más comunidades; la tabla de descargas los trae todos. */}
        {datos.pueblos.slice(0, 15).map((p, i) => (
          <FilaLugar key={p.pueblo} titulo={p.pueblo} detalle={p.ha} cifra={n(p.n)} barra={p.n / datos.pueblos[0].n} activa={pueblo === i} onClick={() => setPueblo(pueblo === i ? null : i)} />
        ))}
      </div>
    </div>
  );

  const panelReservas = (
    <div>
      <p className="rounded-xl border border-line bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">
        <b className="font-semibold text-ink">Pueblos en aislamiento y contacto inicial.</b> Viven sin contacto, o con muy poco, con el resto del país. Aquí sólo se muestra el límite oficial de cada reserva.
      </p>
      <div className="mt-2 -mx-3">
        {datos.reservas.map((r) => (
          <FilaLugar key={r.nombre + r.categoria} titulo={r.nombre} detalle={`${r.categoria}. ${r.departamento}`} cifra={r.ha} onClick={() => volar(mb, { punto: [r.lon, r.lat], zoom: 8, anillos: r.anillos })} />
        ))}
      </div>
    </div>
  );

  const maxEstado = Math.max(1, ...datos.convenios.estados.map((e) => e.n));
  const vigentes = useMemo(() => (convenios ?? []).filter((f) => f[5]).slice(0, 10), [convenios]);
  const panelConvenios = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">Comunidades que firmaron con el Programa Bosques un convenio para conservar su bosque: el Estado les paga por cada hectárea que cuidan. En verde, los convenios vigentes; en gris, los que ya no lo están.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[
          [datos.convenios.vigentes, `convenios vigentes, de ${datos.convenios.n} firmados`],
          [datos.convenios.haVigentes, "de bosque comprometidas en los vigentes"],
        ].map(([v, e]) => (
          <div key={e} className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
            <p className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{v}</p>
            <p className="mt-1 text-micro leading-snug text-inkSoft">{e}</p>
          </div>
        ))}
      </div>
      <div className="-mx-3 mt-2">
        <InterruptorCapa activa={soloVigentes} alCambiar={setSoloVigentes} color={VIGENTE} nombre="Sólo los vigentes" texto="Esconde en el mapa los convenios que ya no están vigentes." />
      </div>
      <h2 className="mt-3 font-display text-bloque font-bold text-ink">En qué estado están</h2>
      <ul className="mt-2 grid gap-1.5">
        {datos.convenios.estados.map((e) => (
          <li key={e.estado} className="rounded-xl border border-line bg-paperSoft px-3 py-2">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-meta font-semibold text-ink">{e.estado}</span>
              <span className="font-display text-dato font-bold tabular-nums text-ink">{n(e.n)}</span>
            </span>
            <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
              <span className="block h-full bg-granate" style={{ width: `${Math.max(2, (e.n / maxEstado) * 100)}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {vigentes.length ? (
        <>
          <h2 className="mt-4 font-display text-bloque font-bold text-ink">Los 10 vigentes con más bosque comprometido</h2>
          <div className="mt-2 -mx-3">
            {vigentes.map((f) => (
              <FilaLugar key={f[0] + f[7]} titulo={f[0]} detalle={`${f[6]}${f[3] ? `, desde ${f[3]}` : ""}`} cifra={`${n(f[4])} ha`} barra={f[4] / Math.max(1, vigentes[0][4])} onClick={() => volar(mb, { punto: [f[7], f[8]], zoom: 10, anillos: f[9] })} />
            ))}
          </div>
        </>
      ) : (
        <p className="mt-3 rounded-xl bg-paperSoft p-3 text-meta text-inkSoft" aria-live="polite">Cargando los convenios…</p>
      )}
      <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        El estado de cada convenio es el que publica el Programa, con sus mismas palabras: aquí no se interpreta por qué terminó cada uno.{" "}
        <a href={datos.convenios.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
          {datos.convenios.fuente.nombre}
        </a>
        . Consultado el {datos.convenios.consultado}.
      </p>
    </div>
  );

  const panelAlerta = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">
        {n(datos.totales.conFocos)} comunidades tienen focos de calor adentro esta semana y {n(datos.totales.conSitios)}, un sitio de minería ilegal registrado por el SERNANP. Las diez con más:
      </p>
      <div className="mt-2 -mx-3">
        {conAlerta.map((f) => (
          <FilaLugar key={f[0]} titulo={f[1]} detalle={`${f[2] === "n" ? "Nativa" : "Campesina"}${f[3] >= 0 ? `, ${nombresPueblo[f[3]]}` : ""}`} cifra={[f[7] ? `${f[7]} focos` : "", f[8] ? `${f[8]} de minería` : ""].filter(Boolean).join(", ")} tono="fuego" onClick={() => irA(f)} />
        ))}
      </div>
      <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">Un foco de calor no es un incendio confirmado: muchas son quemas agrícolas de la propia comunidad. El dato dice dónde mirar, no quién lo hizo.</p>
    </div>
  );

  const panelCapas = (
    <div className="-mx-3 space-y-0.5">
      <InterruptorCapa activa={resaltar} alCambiar={setResaltar} color="rgb(var(--granate))" nombre="Resaltar sobre el fondo" texto="Atenúa la imagen del satélite para que los puntos se noten más." />
      <InterruptorCapa activa={capas.nativas} alCambiar={(v) => setCapas((c) => ({ ...c, nativas: v }))} color={COLOR.n} nombre="Comunidades nativas" texto={`${n(datos.totales.nativas)}, casi todas en la Amazonía.`} />
      <InterruptorCapa activa={capas.campesinas} alCambiar={(v) => setCapas((c) => ({ ...c, campesinas: v }))} color={COLOR.c} nombre="Comunidades campesinas" texto={`${n(datos.totales.campesinas)}, sobre todo en los Andes.`} />
      <InterruptorCapa activa={capas.reservas} alCambiar={(v) => setCapas((c) => ({ ...c, reservas: v }))} color="rgb(190 140 255)" nombre="Reservas PIACI" texto={`${n(datos.totales.reservas)}, entre creadas y solicitadas. Sólo su límite oficial.`} />
      <InterruptorCapa activa={verConvenios} alCambiar={setVerConvenios} color={VIGENTE} nombre="Convenios de conservación" texto="Programa Bosques: comunidades que cuidan su bosque a cambio de un pago por hectárea." />
      <InterruptorCapa activa={capas.anp} alCambiar={(v) => setCapas((c) => ({ ...c, anp: v }))} color="rgb(120 230 150)" nombre="Áreas protegidas" texto="SERNANP, sólo el borde." />
    </div>
  );

  return (
    <Espacio
      mapa={mapa}
      capas={panelCapas}
      mb={mb}
      panel={
        <PanelApp
          icono="lugar"
          titulo="Territorios indígenas"
          bajada="Las comunidades nativas y campesinas del Perú, y lo que pasa dentro de ellas."
          cifras={datos.cifras}
          activa={pestana}
          alCambiar={setPestana}
          pestanas={[
            { clave: "resumen", texto: "Resumen", contenido: resumen },
            { clave: "pueblos", texto: "Pueblos", contenido: panelPueblos },
            { clave: "reservas", texto: "Reservas", contenido: panelReservas },
            { clave: "convenios", texto: "Convenios de conservación", contenido: panelConvenios },
            { clave: "alerta", texto: "Fuego y minería", contenido: panelAlerta },
          ]}
          descarga={{ href: rutaEn(base, "/datos/comunidades-indigenas"), texto: "Bajar las comunidades (CSV)" }}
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
