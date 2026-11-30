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

/**
 * Petróleo y gas (Gobserva Naturaleza v2): los lotes con contrato de Perupetro y el Oleoducto Norperuano en el mapa, y con
 * qué se cruzan: comunidades indígenas adentro y áreas protegidas superpuestas. Tener un lote no es contaminar: el cruce
 * dice dónde coinciden un contrato y un territorio.
 */

export interface LoteApp {
  lote: string;
  operador: string | null;
  contrato: string | null;
  zona: string | null;
  suscrito: string | null;
  ha: string;
  /** La superficie en hectáreas, para sumar. */
  haN: number;
  lon: number;
  lat: number;
  nativas: number;
  campesinas: number;
  areas: { codigo: string; nombre: string }[];
  focos: number;
  anillos: number[][];
}

export interface DatosPetroleo {
  lotes: LoteApp[];
  oleoducto: { km: number; nativas: number; tramos: { tramo: string; desde: string | null; hasta: string | null; km: number; nativas: number; lineas: number[][] }[] };
  cifras: { valor: string; etiqueta: string; tono?: "acento" | "fuego" | "oro"; ir?: string }[];
  fuente: { nombre: string; url: string };
  nota: string;
  consultado: string;
  /** El día de ayer en Lima, para buscar la imagen de satélite más clara. */
  ayer: string;
}

const n = (v: number) => v.toLocaleString("es-PE");
const color = (l: LoteApp) => (l.nativas + l.campesinas > 0 ? "rgb(255 84 64)" : l.areas.length ? "rgb(250 200 70)" : "rgb(120 190 255)");

export default function AppPetroleo({ datos, base }: { datos: DatosPetroleo; base: string }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { maxZoom: 13 });
  const [pestana, setPestana] = useState("resumen");
  const [capas, setCapas] = useState({ lotes: true, oleoducto: true, comunidades: false, anp: false });
  const [resaltar, setResaltar] = useState(true);
  const [elegido, setElegido] = useState<string | null>(null);
  const [leyenda, setLeyenda] = useLeyenda();
  const [tramo, setTramo] = useState<number | null>(null);
  // Los filtros del resumen: con qué se cruza el lote, la etapa de su contrato y la empresa que lo opera.
  const [cruce, setCruce] = useState<"todos" | "comunidades" | "areas">("todos");
  const [etapa, setEtapa] = useState<"todas" | "exploracion" | "explotacion">("todas");
  const [operador, setOperador] = useState<string | null>(null);
  const esEtapa = (l: LoteApp, e: "exploracion" | "explotacion") => (e === "explotacion" ? /explot/i.test(l.contrato ?? "") : /explor/i.test(l.contrato ?? ""));
  const pasa = (l: LoteApp) => (cruce === "todos" || (cruce === "comunidades" ? l.nativas + l.campesinas > 0 : l.areas.length > 0)) && (etapa === "todas" || esEtapa(l, etapa)) && (!operador || l.operador === operador);
  const firma = `${cruce}|${etapa}|${operador ?? ""}`;
  const firmaPintada = useRef(firma);
  // La ficha del lote elegido sube sola a la vista.
  const fichaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (elegido) fichaRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [elegido, pestana]);
  const s = useRef<Record<string, Leaflet.Layer>>({});

  useEffect(() => atenuarFondo(mb, resaltar), [mb, resaltar]);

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
    // Al cambiar un filtro, los lotes se vuelven a pintar.
    if (s.current.lotes && firmaPintada.current !== firma) {
      s.current.lotes.remove();
      delete s.current.lotes;
    }
    firmaPintada.current = firma;
    poner("lotes", capas.lotes, () => {
      const grupo = L.layerGroup();
      for (const l of datos.lotes) {
        if (!pasa(l)) continue;
        const c = color(l);
        for (const a of l.anillos) {
          const linea: [number, number][] = [];
          for (let i = 0; i < a.length; i += 2) linea.push([a[i + 1], a[i]]);
          L.polygon(linea, { pane: "capas", color: c, weight: 1.8, fillColor: c, fillOpacity: 0.28 })
            .bindPopup(
              `<p class="nat-popup-t">Lote ${esc(l.lote)}</p><p class="nat-popup-d">${l.operador ? `Opera ${esc(l.operador)}. ` : ""}${esc(l.contrato ?? "")}${l.zona ? `, ${esc(l.zona.toLowerCase())}` : ""}. ${l.ha}.</p><p class="nat-popup-d">${l.nativas + l.campesinas ? `<b>${n(l.nativas + l.campesinas)} comunidades</b> tienen su centro adentro. ` : "Ninguna comunidad del registro tiene su centro adentro. "}${l.areas.length ? `Se superpone a ${l.areas.map((x) => esc(x.nombre)).join(", ")}.` : ""}</p>${huecoImagen(l.lon, l.lat, `Lote ${l.lote}`)}`,
              { className: "nat-popup", maxWidth: 290, minWidth: 262 },
            )
            .on("click", () => {
              setElegido(l.lote);
              setPestana("resumen");
            })
            .addTo(grupo);
        }
      }
      return grupo;
    });
    poner("oleoducto", capas.oleoducto, () => {
      const grupo = L.layerGroup();
      for (const t of datos.oleoducto.tramos) {
        for (const a of t.lineas) {
          const linea: [number, number][] = [];
          for (let i = 0; i < a.length; i += 2) linea.push([a[i + 1], a[i]]);
          L.polyline(linea, { pane: "bordes", color: "rgb(20 20 20)", weight: 5, opacity: 0.9 }).addTo(grupo);
          L.polyline(linea, { pane: "bordes", color: "rgb(255 255 255)", weight: 2.2, dashArray: "8 6" })
            .bindPopup(`<p class="nat-popup-t">${esc(t.tramo)}</p><p class="nat-popup-d">Oleoducto Norperuano${t.desde && t.hasta ? `, de ${esc(t.desde)} a ${esc(t.hasta)}` : ""}. Unos ${n(t.km)} km. ${t.nativas ? `${n(t.nativas)} comunidades nativas a menos de 5 km.` : ""}</p>${a.length >= 4 ? huecoImagen(a[Math.floor(a.length / 4) * 2], a[Math.floor(a.length / 4) * 2 + 1], t.tramo) : ""}`, { className: "nat-popup", maxWidth: 290, minWidth: 262 })
            .addTo(grupo);
        }
      }
      return grupo;
    });
    poner("anp", capas.anp, () => capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "bordes", maxZoom: 16, opacity: 0.9, attribution: "Áreas protegidas: SERNANP" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, capas.lotes, capas.oleoducto, capas.anp, datos, firma]);

  // Las comunidades, sólo si se piden: son seis mil puntos y se bajan aparte.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    s.current.comunidades?.remove();
    delete s.current.comunidades;
    if (!capas.comunidades) return;
    const c = new AbortController();
    fetch(`${base}/territorios-indigenas/datos`, { signal: c.signal })
      .then((r) => r.json())
      .then((d: { filas: [number, string, string, number, number, number][] }) => {
        const grupo = L.layerGroup();
        const lienzo = L.canvas({ pane: "puntos" });
        for (const f of d.filas) L.circleMarker([f[5], f[4]], { renderer: lienzo, radius: 2.6, color: "rgb(10 20 15)", weight: 0.5, fillColor: f[2] === "n" ? "rgb(90 220 150)" : "rgb(250 200 80)", fillOpacity: 0.9, interactive: false }).addTo(grupo);
        s.current.comunidades = grupo.addTo(mapa);
      })
      .catch(() => undefined);
    return () => c.abort();
  }, [mb, capas.comunidades, base]);

  const ir = (l: LoteApp) => {
    setElegido(l.lote);
    volar(mb, { punto: [l.lon, l.lat], zoom: 8, anillos: l.anillos });
  };
  const conComunidades = datos.lotes.filter((l) => l.nativas + l.campesinas > 0);
  const conAreas = datos.lotes.filter((l) => l.areas.length);
  const el = datos.lotes.find((l) => l.lote === elegido) ?? null;
  const tr = tramo != null ? datos.oleoducto.tramos[tramo] ?? null : null;
  const medio = (() => {
    const l = tr?.lineas[0];
    if (!l?.length) return null;
    const k = Math.floor(l.length / 4) * 2;
    return [l[k], l[k + 1]] as [number, number];
  })();
  const maxCom = Math.max(1, ...conComunidades.map((l) => l.nativas + l.campesinas));

  const mapa = (
    <div className="nat-visor nat-app-mapa absolute inset-0 scroll-mt-16">
      <div ref={div} className="absolute inset-0" role="region" aria-label="Mapa de los lotes de petróleo y gas del Perú" />
      {!mb && <div aria-hidden className="absolute inset-0 animate-pulse bg-paperDeep" />}
      <div className="nat-app-ctrl pointer-events-auto absolute left-3 top-3 z-[500] max-w-[17rem] rounded-xl">
        <button type="button" aria-expanded={leyenda} onClick={() => setLeyenda((v) => !v)} className="flex min-h-10 w-full items-center gap-2 px-3 text-micro font-semibold text-ink">
          <IconoPixel nombre="alerta" tamano={12} className="text-granate" /> Qué se ve
          <span aria-hidden className={cn("ml-auto text-mute transition-transform", leyenda && "rotate-180")}>▾</span>
        </button>
        <div className={cn("px-3 pb-3", !leyenda && "hidden")}>
          <ul className="space-y-1.5 text-micro text-ink">
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border-2 border-[rgb(255_84_64)] bg-[rgb(255_84_64/0.3)]" /> Lote con comunidades adentro
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border-2 border-[rgb(250_200_70)] bg-[rgb(250_200_70/0.3)]" /> Lote sobre un área protegida
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border-2 border-[rgb(120_190_255)] bg-[rgb(120_190_255/0.3)]" /> Otro lote con contrato
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-0 w-3.5 shrink-0 border-t-2 border-dashed border-ink" /> Oleoducto Norperuano
            </li>
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-micro leading-snug text-inkSoft">Toca un lote para ver quién lo opera y con qué se cruza.</p>
        </div>
      </div>
    </div>
  );

  const fichaLote = el ? (
    <div ref={fichaRef} className="scroll-mt-3 rounded-2xl border border-granate/40 bg-granate-50 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-bloque font-bold leading-tight text-ink">Lote {el.lote}</p>
          <p className="mt-0.5 text-meta text-inkSoft">{el.operador ?? "Sin operador en el registro"}</p>
        </div>
        <button type="button" onClick={() => setElegido(null)} aria-label="Quitar la selección" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink hover:bg-paper">
          <IconoPixel nombre="cerrar" tamano={13} />
        </button>
      </div>
      <a href={rutaEn(base, `/petroleo/lotes/${encodeURIComponent(el.lote)}?desde=petroleo`)} className="nat-boton mt-2.5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper">
        Abrir la página del lote <IconoPixel nombre="flecha" tamano={11} />
      </a>
      <div className="mt-2.5">
        <AntesAhoraLugar key={el.lote} lon={el.lon} lat={el.lat} ayer={datos.ayer} nombre={`Lote ${el.lote}`} enlaceVisor={rutaEn(base, `/satelite?c=${el.lon.toFixed(3)},${el.lat.toFixed(3)},12&capa=lotes&desde=petroleo`)} />
      </div>
      <dl className="mt-2.5 grid grid-cols-2 gap-2">
        {[
          [el.ha, "de superficie"],
          [n(el.nativas + el.campesinas), "comunidades con su centro adentro"],
          [n(el.areas.length), "áreas protegidas superpuestas"],
          [el.suscrito ? el.suscrito.slice(0, 4) : "Sin dato", "año del contrato"],
        ].map(([v, e]) => (
          <div key={e} className="rounded-xl border border-line bg-paper px-3 py-2">
            <dd className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{v}</dd>
            <dt className="mt-1 text-micro leading-snug text-inkSoft">{e}</dt>
          </div>
        ))}
      </dl>
      {el.areas.length ? (
        <ul className="mt-2 space-y-1">
          {el.areas.map((a) => (
            <li key={a.codigo}>
              <a href={rutaEn(base, `/areas-protegidas/${a.codigo}?desde=petroleo`)} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                {a.nombre} <IconoPixel nombre="flecha" tamano={10} />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-1 text-micro text-inkSoft">
        {el.contrato}
        {el.zona ? `. ${el.zona}` : ""}
        {el.focos ? `. ${n(el.focos)} focos de calor adentro esta semana` : ""}.
      </p>
    </div>
  ) : null;

  const vistos = datos.lotes.filter(pasa);
  const filtrado = cruce !== "todos" || etapa !== "todas" || operador !== null;
  // Las empresas operadoras, de más a menos superficie, contando los otros dos filtros.
  const operadores = useMemo(() => {
    const m = new Map<string, { nombre: string; lotes: number; ha: number }>();
    for (const l of datos.lotes) {
      if (!l.operador) continue;
      if (!((cruce === "todos" || (cruce === "comunidades" ? l.nativas + l.campesinas > 0 : l.areas.length > 0)) && (etapa === "todas" || esEtapa(l, etapa)))) continue;
      const x = m.get(l.operador) ?? { nombre: l.operador, lotes: 0, ha: 0 };
      x.lotes++;
      x.ha += l.haN;
      m.set(l.operador, x);
    }
    return [...m.values()].sort((a, b) => b.ha - a.ha);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos.lotes, cruce, etapa]);
  const comVistas = vistos.reduce((s2, l) => s2 + l.nativas + l.campesinas, 0);
  const haVistas = vistos.reduce((s2, l) => s2 + l.haN, 0);
  const maxVisto = Math.max(1, ...vistos.map((l) => l.nativas + l.campesinas));

  const resumen = (
    <div className="space-y-3">
      {fichaLote}
      <CifraViva
        valor={`${n(vistos.length)} ${vistos.length === 1 ? "lote" : "lotes"}`}
        texto={
          <>
            en el mapa: {n(Math.round(haVistas))} hectáreas y <b className="font-semibold text-ink">{n(comVistas)} comunidades indígenas</b> con su centro adentro{operador ? `, operados por ${operador}` : ""}.
          </>
        }
        filtrado={filtrado}
        alQuitar={() => {
          setCruce("todos");
          setEtapa("todas");
          setOperador(null);
        }}
      />

      <Bloque icono="lugar" titulo="Con qué se cruzan" pista="En rojo, los lotes con comunidades adentro; en amarillo, los que se superponen a un área protegida." id="pet-cruce">
        <Segmentos
          etiqueta="Cruce"
          valor={cruce}
          alCambiar={setCruce}
          opciones={[
            { clave: "todos", texto: "Todos", cuenta: datos.lotes.length },
            { clave: "comunidades", texto: "Con comunidades", cuenta: conComunidades.length },
            { clave: "areas", texto: "Sobre área protegida", cuenta: conAreas.length },
          ]}
        />
      </Bloque>

      <Bloque icono="normas" titulo="Etapa del contrato" pista="Explorar es buscar; explotar es sacar petróleo o gas." id="pet-etapa">
        <Segmentos
          etiqueta="Etapa"
          valor={etapa}
          alCambiar={setEtapa}
          opciones={[
            { clave: "todas", texto: "Todas" },
            { clave: "exploracion", texto: "Exploración", cuenta: datos.lotes.filter((l) => esEtapa(l, "exploracion")).length },
            { clave: "explotacion", texto: "Explotación", cuenta: datos.lotes.filter((l) => esEtapa(l, "explotacion")).length },
          ]}
        />
      </Bloque>

      <Bloque icono="quien" titulo="Quién opera" pista="Toca una empresa y el mapa deja sólo sus lotes. Tócala otra vez para verlas todas." id="pet-operador">
        <ul className="space-y-1">
          {/* recorte: las ocho empresas con más superficie; la pestaña «Todos los lotes» trae a todas. */}
          {operadores.slice(0, 8).map((o) => (
            <li key={o.nombre}>
              <FilaFiltro nombre={o.nombre} cifra={`${n(o.lotes)} ${o.lotes === 1 ? "lote" : "lotes"}`} proporcion={o.ha / Math.max(1, operadores[0]?.ha ?? 1)} color="rgb(120 190 255)" activa={operador === o.nombre} apagada={!!operador && operador !== o.nombre} alTocar={() => setOperador(operador === o.nombre ? null : o.nombre)} />
            </li>
          ))}
        </ul>
      </Bloque>

      <Bloque icono="explorar" titulo="Los lotes que ves" pista="Ordenados por comunidades adentro. Toca uno y el mapa vuela hasta él." id="pet-lista">
        <div className="-mx-1.5">
          {/* recorte: diez lotes; la pestaña «Todos los lotes» los trae todos. */}
          {[...vistos]
            .sort((a, b) => b.nativas + b.campesinas - (a.nativas + a.campesinas))
            .slice(0, 10)
            .map((l) => (
              <FilaLugar key={l.lote} titulo={`Lote ${l.lote}`} detalle={l.operador ?? undefined} cifra={l.nativas + l.campesinas ? `${n(l.nativas + l.campesinas)} comunidades` : l.ha} barra={(l.nativas + l.campesinas) / maxVisto} tono="fuego" activa={elegido === l.lote} onClick={() => ir(l)} />
            ))}
          {!vistos.length ? <p className="px-1.5 py-2 text-meta text-inkSoft">Ningún lote cumple esos filtros.</p> : null}
        </div>
      </Bloque>

      <Aviso titulo="Tener un lote no es contaminar.">Un lote no tiene pozos en toda su superficie: el cruce dice dónde coinciden un contrato y un territorio, no qué pasó ahí.</Aviso>
    </div>
  );

  const panelAreas = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">Los {n(conAreas.length)} lotes que se superponen a un área protegida. La superposición se cuenta desde el 1 % del lote o del área.</p>
      <div className="mt-2 -mx-3">
        {conAreas.map((l) => (
          <FilaLugar key={l.lote} titulo={`Lote ${l.lote}`} detalle={l.areas.map((a) => a.nombre).join(", ")} cifra={`${l.areas.length} ${l.areas.length === 1 ? "área" : "áreas"}`} tono="oro" activa={elegido === l.lote} onClick={() => ir(l)} />
        ))}
      </div>
      <div className="mt-3">{fichaLote}</div>
    </div>
  );

  const panelOleoducto = (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {[
          [`${n(datos.oleoducto.km)} km`, "mide el Oleoducto Norperuano"],
          [n(datos.oleoducto.nativas), "comunidades nativas a menos de 5 km"],
        ].map(([v, e]) => (
          <div key={e} className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
            <p className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{v}</p>
            <p className="mt-1 text-micro leading-snug text-inkSoft">{e}</p>
          </div>
        ))}
      </div>
      {tr && medio ? (
        <div className="mt-3 rounded-2xl border border-granate/40 bg-granate-50 p-3.5" aria-live="polite">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-bloque font-bold leading-tight text-ink">{tr.tramo}</p>
              {tr.desde && tr.hasta ? <p className="mt-0.5 text-meta text-inkSoft">De {tr.desde} a {tr.hasta}</p> : null}
            </div>
            <button type="button" onClick={() => setTramo(null)} aria-label="Quitar la selección" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink hover:bg-paper">
              <IconoPixel nombre="cerrar" tamano={13} />
            </button>
          </div>
          <div className="mt-2.5">
            <AntesAhoraLugar key={tramo} lon={medio[0]} lat={medio[1]} ayer={datos.ayer} nombre={tr.tramo} enlaceVisor={rutaEn(base, `/satelite?c=${medio[0].toFixed(3)},${medio[1].toFixed(3)},12&capa=lotes&desde=petroleo`)} />
          </div>
          <dl className="mt-2.5 grid grid-cols-2 gap-2">
            {[
              [`${n(tr.km)} km`, "mide este tramo"],
              [n(tr.nativas), "comunidades nativas a menos de 5 km"],
            ].map(([v, e]) => (
              <div key={e} className="rounded-xl border border-line bg-paper px-3 py-2">
                <dd className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{v}</dd>
                <dt className="mt-1 text-micro leading-snug text-inkSoft">{e}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-micro leading-relaxed text-inkSoft">La imagen es del punto medio del tramo, en 2000 y ahora. En el mapa, el tramo parpadea en blanco.</p>
        </div>
      ) : null}
      <p className="mt-3 text-meta leading-relaxed text-inkSoft">Lleva el petróleo de la selva norte hasta la costa de Piura. Toca un tramo para verlo en el mapa y desde el satélite:</p>
      <div className="mt-2 -mx-3">
        {datos.oleoducto.tramos.map((t, i) => (
          <FilaLugar
            key={i}
            titulo={t.tramo}
            detalle={t.desde && t.hasta ? `De ${t.desde} a ${t.hasta}` : undefined}
            cifra={`${n(t.km)} km`}
            activa={tramo === i}
            onClick={() => {
              const a = t.lineas[0];
              setTramo(i);
              if (a?.length) volar(mb, { punto: [a[Math.floor(a.length / 4) * 2], a[Math.floor(a.length / 4) * 2 + 1]], zoom: 8, lineas: t.lineas });
            }}
          />
        ))}
      </div>
      <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">Este sitio no tiene un registro de derrames: el OEFA no lo publica como dato abierto. Aquí sólo se ve por dónde pasa el tubo y quién vive cerca.</p>
    </div>
  );

  const panelLotes = (
    <div>
      <a href={rutaEn(base, "/petroleo/lotes")} className="nat-boton mb-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
        Verlos en tarjetas, uno por uno <IconoPixel nombre="flecha" tamano={11} />
      </a>
      <p className="text-meta leading-relaxed text-inkSoft">Los {n(datos.lotes.length)} lotes con contrato, de los que más comunidades tienen adentro a los que menos.</p>
      <div className="mt-2 -mx-3 max-h-[26rem] overflow-y-auto">
        {datos.lotes.map((l) => (
          <FilaLugar key={l.lote} titulo={`Lote ${l.lote}`} detalle={l.operador ?? undefined} cifra={l.ha} activa={elegido === l.lote} onClick={() => ir(l)} />
        ))}
      </div>
    </div>
  );

  const panelCapas = (
    <div className="-mx-3 space-y-0.5">
      <InterruptorCapa activa={resaltar} alCambiar={setResaltar} color="rgb(var(--granate))" nombre="Resaltar sobre el fondo" texto="Atenúa la imagen del satélite para que los lotes se noten más." />
      <InterruptorCapa activa={capas.lotes} alCambiar={(v) => setCapas((c) => ({ ...c, lotes: v }))} color="rgb(255 84 64)" nombre="Lotes con contrato" texto="Perupetro: lotes de exploración y explotación." />
      <InterruptorCapa activa={capas.oleoducto} alCambiar={(v) => setCapas((c) => ({ ...c, oleoducto: v }))} color="rgb(255 255 255)" nombre="Oleoducto Norperuano" texto="Perupetro, con datos de Petroperú." />
      <InterruptorCapa activa={capas.comunidades} alCambiar={(v) => setCapas((c) => ({ ...c, comunidades: v }))} color="rgb(90 220 150)" nombre="Comunidades indígenas" texto="Ministerio de Cultura: un punto por comunidad. Tarda un momento en cargar." />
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
          icono="mineria"
          titulo="Petróleo y gas"
          bajada="Los lotes con contrato, el oleoducto y con qué territorios se cruzan."
          cifras={datos.cifras}
          activa={pestana}
          alCambiar={setPestana}
          pestanas={[
            { clave: "resumen", texto: "Resumen", contenido: resumen },
            { clave: "areas", texto: "Sobre áreas protegidas", contenido: panelAreas },
            { clave: "oleoducto", texto: "Oleoducto", contenido: panelOleoducto },
            { clave: "lotes", texto: "Todos los lotes", contenido: panelLotes },
          ]}
          descarga={{ href: rutaEn(base, "/datos/lotes-de-hidrocarburos"), texto: "Bajar los lotes (CSV)" }}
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
