"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../IconoPixel";
import { SERNANP, SERNANP_BORDES, capaArcgis, esc } from "../mapa/capas";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { atenuarFondo, useMapaBase, volar } from "./useMapaBase";

/**
 * Territorios indígenas (Gobserva Naturaleza v2): una app de mapa. Cada punto es una comunidad (nativa o campesina) del
 * registro del Ministerio de Cultura; las reservas para pueblos en aislamiento salen con su límite oficial. Se busca una
 * comunidad por su nombre, se filtra por pueblo y se ven las que tienen fuego o minería adentro. Las seis mil comunidades
 * se bajan al abrir (/territorios-indigenas/datos), para que la página pese poco.
 */

type Fila = [id: number, nombre: string, tipo: "n" | "c" | "o", pueblo: number, lon: number, lat: number, ha: number, focos: number, sitios: number];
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
}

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
  const [leyenda, setLeyenda] = useState(true);
  const s = useRef<Record<string, Leaflet.Layer>>({});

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
      if (pueblo != null && f[3] !== pueblo) continue;
      const alerta = f[7] > 0 || f[8] > 0;
      L.circleMarker([f[5], f[4]], { renderer: lienzo, radius: alerta ? 5 : 3, color: alerta ? "rgb(255 255 255)" : "rgb(10 20 15)", weight: alerta ? 1.4 : 0.6, fillColor: alerta ? "rgb(255 84 64)" : COLOR[f[2]], fillOpacity: 0.92 })
        .bindPopup(
          `<p class="nat-popup-t">${esc(f[1])}</p><p class="nat-popup-d">Comunidad ${f[2] === "n" ? "nativa" : "campesina"}${f[3] >= 0 ? `, pueblo ${esc(nombresPueblo[f[3]] ?? "")}` : ""}. ${n(f[6])} ha.${f[7] ? ` ${f[7]} ${f[7] === 1 ? "foco" : "focos"} de calor esta semana.` : ""}${f[8] ? ` ${f[8]} ${f[8] === 1 ? "sitio" : "sitios"} de minería ilegal.` : ""}</p><a class="nat-popup-a" href="${rutaEn(base, `/territorios-indigenas/${f[0]}`)}">Abrir su ficha</a>`,
          { className: "nat-popup" },
        )
        .addTo(grupo);
    }
    s.current.puntos = grupo.addTo(mapa);
  }, [mb, filas, capas.nativas, capas.campesinas, pueblo, nombresPueblo, base]);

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
            .bindPopup(`<p class="nat-popup-t">${esc(r.nombre)}</p><p class="nat-popup-d">${esc(r.categoria)}. ${esc(r.departamento)}. ${r.ha}. Sólo se muestra su límite oficial.</p>`, { className: "nat-popup" })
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
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-micro leading-snug text-inkSoft">{filas ? (pueblo != null ? `Sólo el pueblo ${nombresPueblo[pueblo]}. Toca un punto para abrir su ficha.` : "Toca un punto para abrir su ficha.") : "Cargando las comunidades…"}</p>
        </div>
      </div>
    </div>
  );

  const resumen = (
    <div className="space-y-4">
      <p className="text-meta leading-relaxed text-inkSoft">
        Cada punto es una comunidad. En rojo, las que esta semana tienen focos de calor adentro o un sitio de minería ilegal registrado. En morado, las reservas para pueblos en aislamiento y contacto inicial.
      </p>
      <label className="block">
        <span className="mb-1 block text-micro font-semibold text-inkSoft">Busca una comunidad</span>
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Tres letras o más" className="h-11 w-full rounded-xl border border-line bg-paperSoft px-3 text-dato text-ink placeholder:text-mute focus:border-granate focus:outline-none" />
      </label>
      {busca.trim().length >= 3 ? (
        hallados.length ? (
          <div className="-mx-3">
            {hallados.map((f) => (
              <FilaLugar key={f[0]} titulo={f[1]} detalle={`${f[2] === "n" ? "Nativa" : "Campesina"}${f[3] >= 0 ? `, ${nombresPueblo[f[3]]}` : ""}`} cifra={`${n(f[6])} ha`} onClick={() => irA(f)} />
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-paperSoft p-3 text-meta text-inkSoft">Ninguna comunidad con «{busca}» en su nombre.</p>
        )
      ) : (
        <section aria-labelledby="ti-regiones">
          <h2 id="ti-regiones" className="font-display text-bloque font-bold text-ink">
            Dónde hay más
          </h2>
          <ul className="mt-2 space-y-2">
            {/* recorte: las ocho regiones con más comunidades; la tabla de descargas las trae todas. */}
            {datos.regiones.slice(0, 8).map((r) => {
              const max = datos.regiones[0].nativas + datos.regiones[0].campesinas;
              return (
                <li key={r.ubigeo}>
                  <div className="flex items-baseline justify-between gap-3 text-meta">
                    <span className="font-semibold text-ink">{r.nombre}</span>
                    <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">
                      {n(r.nativas)} nativas, {n(r.campesinas)} campesinas
                    </span>
                  </div>
                  <span aria-hidden className="mt-1 flex h-2 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full" style={{ width: `${(r.nativas / max) * 100}%`, background: COLOR.n }} />
                    <span className="block h-full" style={{ width: `${(r.campesinas / max) * 100}%`, background: COLOR.c }} />
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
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
          <FilaLugar key={r.nombre + r.categoria} titulo={r.nombre} detalle={`${r.categoria}. ${r.departamento}`} cifra={r.ha} onClick={() => volar(mb, { punto: [r.lon, r.lat], zoom: 8 })} />
        ))}
      </div>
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
      <InterruptorCapa activa={capas.anp} alCambiar={(v) => setCapas((c) => ({ ...c, anp: v }))} color="rgb(120 230 150)" nombre="Áreas protegidas" texto="SERNANP, sólo el borde." />
    </div>
  );

  return (
    <Espacio
      mapa={mapa}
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
            { clave: "alerta", texto: "Fuego y minería", contenido: panelAlerta },
            { clave: "capas", texto: "Capas", contenido: panelCapas },
          ]}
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
