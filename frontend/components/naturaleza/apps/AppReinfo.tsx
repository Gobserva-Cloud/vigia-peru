"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type * as Leaflet from "leaflet";
import { fichaEmpresaVigia, rutaEn } from "@/lib/gobserva";
import { codigoValido, consultarFormas } from "@/lib/naturaleza/catastro-minero";
import { buscarReinfo, derechoReinfo, puntosReinfo, type FilaBuscar, type PuntosReinfo } from "@/lib/naturaleza/reinfo-cliente";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { esc, recorte, rgbVar } from "../mapa/capas";
import { GIBS, ultimaClara } from "../satelite/fechasSatelite";
import { Aviso, Bloque, Segmentos } from "../piezas/Bloques";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { atenuarFondo, useMapaBase, volar } from "./useMapaBase";

/**
 * La sección REINFO de Gobserva Naturaleza (2026-12-02; el usuario: «crea una SECCIÓN ESPECIAL llamada REINFO… pintar en
 * el mapa cuáles concesiones son pedidas por usuarios de REINFO… qué políticos aprobaron esas leyes, lista de votantes,
 * documentos, prórrogas, historia»). El mapa: un punto por inscripción vigente (empresas en dorado, personas en verde) y,
 * de cerca, la forma de las concesiones donde trabaja algún inscrito (del catastro del INGEMMET). El panel: la cuenta
 * regresiva al 31 de diciembre, el buscador, la historia de las normas, cómo votó cada congresista, el cruce con la
 * política y las empresas con más inscripciones. Nunca DNI ni RUC de personas.
 */

export interface HitoReinfo {
  fecha: string;
  norma: string;
  titulo: string;
  texto: string;
  plazo?: string | null;
  url?: string | null;
  votacion?: string | null;
  tipo: "crea" | "prorroga" | "cambia" | "hoy";
}

export interface DatosReinfo {
  consultado: string;
  actualizado: string | null;
  vence: string;
  fuente: { nombre: string; url: string };
  consultaWeb: string;
  totales: { inscripciones: number; mineros: number; personas: number; empresas: number; derechos: number; plantas: number };
  porDepartamento: { nombre: string; ubigeo: string | null; inscripciones: number; mineros: number }[];
  porActividad: { tipo: string; n: number }[];
  empresas: { nombre: string; ruc: string | null; inscripciones: number; derechos: number; departamentos: string[] }[];
  historia: HitoReinfo[];
  votaciones: {
    ley: string;
    titulo: string;
    publicada: string | null;
    resumen: string;
    url: string | null;
    votaciones: { id: string; fecha: string; etapa: string; aprobado: boolean; resultado: { si: number; no: number; abstencion: number }; fuente: { nombre: string; url: string }; bancadas: { bancada: string; si: number; no: number; abstencion: number }[]; votos: { nombre: string; bancada: string | null; voto: string }[] }[];
  }[];
  politica: { aportantes: number; aportes: number; monto: number; candidatos: number; personas: number } | null;
  autoridades: {
    elecciones: number[];
    candidatos: number;
    electos: { nombre: string; cargo: string; eleccion: number; partido: string; lugar: string; enFunciones: boolean; inscripciones: number; derechos: string[]; departamentos: string[] }[];
    fuente: { nombre: string; url: string };
  } | null;
  familiares: {
    djisLeidas: number;
    total: number;
    entidades: number;
    porParentesco: { parentesco: string; n: number }[];
    porEntidad: { entidad: string; n: number }[];
    nombrados: { funcionario: string; cargo: string; entidad: string; parentesco: string; inscripciones: number; derechos: string[]; departamentos: string[] }[];
    directivos: number;
    reservados: number;
    fuente: { nombre: string; url: string };
  } | null;
}

const n = (v: number) => v.toLocaleString("es-PE");
const MESES = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "set.", "oct.", "nov.", "dic."];
const fecha = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return d ? `${d} ${MESES[m - 1]} ${a}` : m ? `${MESES[m - 1]} ${a}` : String(a);
};
const soles = (v: number) => `S/ ${Math.round(v).toLocaleString("es-PE")}`;

/** Cuántos días faltan para que venza (en hora de Lima), o null si ya venció. */
function useDiasHasta(dia: string): number | null | undefined {
  const [dias, setDias] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    const fin = new Date(`${dia}T23:59:59-05:00`).getTime();
    const calc = () => {
      const r = Math.ceil((fin - Date.now()) / 86_400_000);
      setDias(r >= 0 ? r : null);
    };
    calc();
    const t = window.setInterval(calc, 60_000);
    return () => window.clearInterval(t);
  }, [dia]);
  return dias;
}

type Filtro = "todos" | "empresas" | "personas" | "plantas";

export default function AppReinfo({ datos, base }: { datos: DatosReinfo; base: string }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { encuadre: [[-18.4, -81.4], [-0.1, -68.6]], maxZoom: 16 });
  const [pestana, setPestana] = useState("resumen");
  const [puntos, setPuntos] = useState<PuntosReinfo | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [capas, setCapas] = useState({ puntos: true, concesiones: true });
  const [resaltar, setResaltar] = useState(false);
  const [pintadas, setPintadas] = useState(0);
  const dias = useDiasHasta(datos.vence);
  const capaPuntos = useRef<Leaflet.LayerGroup | null>(null);
  const capaFormas = useRef<Leaflet.LayerGroup | null>(null);
  const dibujadas = useRef(new Set<string>());

  useEffect(() => atenuarFondo(mb, resaltar), [mb, resaltar]);
  useEffect(() => {
    puntosReinfo().then(setPuntos).catch(() => setPuntos({ derechos: [], puntos: [] }));
  }, []);

  /** El primer punto de cada derecho, para llevar el mapa ahí desde el buscador. */
  const puntoDe = useMemo(() => {
    const m = new Map<string, [number, number]>();
    if (puntos) for (const [x, y, , , i] of puntos.puntos) if (!m.has(puntos.derechos[i][0])) m.set(puntos.derechos[i][0], [x, y]);
    return m;
  }, [puntos]);

  // La ventana de un punto: el derecho minero y quiénes trabajan ahí (se baja al abrirla).
  const abrirDerecho = (mapa: Leaflet.Map, L: typeof Leaflet, codigo: string, nombre: string, lugar: [number, number]) => {
    const pop = L.popup({ maxWidth: 300, className: "nat-popup" })
      .setLatLng([lugar[1], lugar[0]])
      .setContent(`<p class="nat-popup-t">${esc(nombre || codigo)}</p><p class="nat-popup-m">${esc(codigo)}</p><p class="nat-popup-d">Buscando quién trabaja aquí…</p>`)
      .openOn(mapa);
    derechoReinfo(codigo)
      .then((d) => {
        if (!d) return;
        const planta = codigo.startsWith("B");
        const filas = d.inscritos
          .slice(0, 8)
          .map(([nom, t, a, ruc]) => {
            const vigia = t === "e" ? fichaEmpresaVigia(ruc) : null;
            return `<li>${vigia ? `<a class="nat-popup-a" href="${vigia}" target="_blank" rel="noopener">${esc(nom)}</a>` : esc(nom)} <span class="nat-popup-m">${t === "e" ? "empresa" : "persona"}${a === "b" ? ", beneficio" : ""}</span></li>`;
          })
          .join("");
        const mas = d.inscritos.length > 8 ? `<p class="nat-popup-pie">Y ${n(d.inscritos.length - 8)} más.</p>` : "";
        pop.setContent(
          `<p class="nat-popup-t">${esc(d.nombre || codigo)}</p><p class="nat-popup-m">${esc(codigo)}, ${esc(d.lugar.filter(Boolean).join(", "))}</p>` +
            `<p class="nat-popup-d">${d.inscritos.length === 1 ? "Un inscrito" : `${n(d.inscritos.length)} inscritos`} del REINFO ${planta ? "en esta planta de beneficio" : "trabajan este derecho minero"}:</p><ul class="nat-popup-d">${filas}</ul>${mas}` +
            `<div data-imagen><div class="nat-popup-img" style="width:260px;height:150px"></div><p class="nat-popup-pie">Buscando la imagen de satélite más clara…</p></div>` +
            (!planta && codigoValido(codigo) ? `<p><a class="nat-popup-a" href="${rutaEn(base, `/concesiones-mineras/${encodeURIComponent(codigo)}`)}">Ficha de la concesión</a></p>` : "") +
            `<p><a class="nat-popup-a" href="${rutaEn(base, `/satelite?c=${lugar[0].toFixed(3)},${lugar[1].toFixed(3)},14&desde=reinfo`)}">Verla en el visor satelital</a></p>`,
        );
        // El lugar desde el satélite: la imagen de 30 m más clara de los últimos meses (como en la app de minería).
        const caja = pop.getElement()?.querySelector<HTMLElement>("[data-imagen]");
        if (caja) {
          const ayer = new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10);
          ultimaClara(lugar[0], lugar[1], ayer, new AbortController().signal)
            .then((x) => {
              caja.innerHTML = x
                ? `${recorte((z, tx, ty) => `${GIBS}/HLS_${x.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${x.fecha}/GoogleMapsCompatible_Level12/${z}/${ty}/${tx}.png`, lugar[0], lugar[1], 12, 260, 150, { titulo: `${d.nombre || codigo}: imagen del ${fecha(x.fecha)}`, zmax: 12 })}<p class="nat-popup-pie">Imagen del ${esc(fecha(x.fecha))}, unos 5 km de ancho (NASA, 30 m). El punto es el que declaró el inscrito.</p>`
                : `<p class="nat-popup-pie">No hay una imagen de 30 m despejada de este punto en los últimos meses.</p>`;
            })
            .catch(() => {
              caja.innerHTML = "";
            });
        }
      })
      .catch(() => pop.setContent(`<p class="nat-popup-t">${esc(nombre || codigo)}</p><p class="nat-popup-d">No se pudo cargar quién trabaja aquí.</p>`));
  };

  // Los puntos: uno por inscripción vigente, en el lienzo (son más de 22 mil).
  useEffect(() => {
    if (!mb || !puntos) return;
    const { L, mapa } = mb;
    capaPuntos.current?.remove();
    if (!capas.puntos) return;
    const lienzo = L.canvas({ padding: 0.3 });
    const oro = `rgb(${rgbVar("--nat-oro").join(",")})`;
    const verde = `rgb(${rgbVar("--granate").join(",")})`;
    const grupo = L.layerGroup();
    for (const [x, y, emp, planta, i] of puntos.puntos) {
      if (filtro === "empresas" && !emp) continue;
      if (filtro === "personas" && emp) continue;
      if (filtro === "plantas" && !planta) continue;
      const [codigo, nombre] = puntos.derechos[i];
      L.circleMarker([y, x], { renderer: lienzo, radius: planta ? 3.5 : 3, weight: planta ? 1.5 : 0.6, color: planta ? "rgb(20 20 20)" : "rgb(10 20 14)", fillColor: emp ? oro : verde, fillOpacity: 0.9 })
        .on("click", () => abrirDerecho(mapa, L, codigo, nombre, [x, y]))
        .addTo(grupo);
    }
    grupo.addTo(mapa);
    capaPuntos.current = grupo;
    return () => {
      grupo.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, puntos, filtro, capas.puntos]);

  // De cerca: la forma de las concesiones donde trabaja algún inscrito (catastro del INGEMMET), en dorado.
  useEffect(() => {
    if (!mb || !puntos) return;
    const { L, mapa } = mb;
    const grupo = L.layerGroup().addTo(mapa);
    capaFormas.current = grupo;
    dibujadas.current = new Set();
    let vivo = true;
    const pintar = async () => {
      if (!capas.concesiones || mapa.getZoom() < 12) return;
      const caja = mapa.getBounds();
      const faltan: string[] = [];
      for (const [x, y, , planta, i] of puntos.puntos) {
        if (planta || !caja.contains([y, x])) continue;
        const c = puntos.derechos[i][0];
        if (codigoValido(c) && !dibujadas.current.has(c) && !faltan.includes(c)) faltan.push(c);
        if (faltan.length >= 120) break;
      }
      if (!faltan.length) return;
      faltan.forEach((c) => dibujadas.current.add(c));
      const formas = await consultarFormas(faltan, 120).catch(() => []);
      if (!vivo) return;
      const oro = `rgb(${rgbVar("--nat-oro").join(",")})`;
      for (const f of formas) {
        L.polygon(
          f.anillos.map((a) => a.map(([lon, lat]) => [lat, lon] as [number, number])),
          { color: oro, weight: 2, fillColor: oro, fillOpacity: 0.12 },
        )
          .bindTooltip(`Concesión ${f.codigo}: trabaja aquí algún inscrito del REINFO`, { sticky: true })
          .addTo(grupo);
      }
      setPintadas(dibujadas.current.size);
    };
    mapa.on("moveend", pintar);
    void pintar();
    return () => {
      vivo = false;
      mapa.off("moveend", pintar);
      grupo.remove();
    };
  }, [mb, puntos, capas.concesiones]);

  const irA = (codigo: string) => {
    const p = puntoDe.get(codigo);
    if (!p || !mb || !puntos) return;
    volar(mb, { punto: p, zoom: 13 });
    const nombre = puntos.derechos.find((d) => d[0] === codigo)?.[1] ?? "";
    window.setTimeout(() => abrirDerecho(mb.mapa, mb.L, codigo, nombre, p), 900);
  };

  const t = datos.totales;
  const maxDep = Math.max(1, ...datos.porDepartamento.map((d) => d.inscripciones));

  const resumen = (
    <div className="space-y-3">
      <section aria-labelledby="reinfo-vence" className="rounded-2xl border border-[rgb(var(--nat-fuego)/0.35)] bg-[rgb(var(--nat-fuego)/0.08)] p-4">
        <p id="reinfo-vence" className="text-meta font-semibold text-inkSoft">El REINFO vence el {fecha(datos.vence)}</p>
        <p className="mt-1 font-display text-cifra font-bold leading-none tabular-nums text-ink" aria-live="polite">
          {dias === undefined ? "…" : dias === null ? "Ya venció" : dias === 0 ? "Vence hoy" : `${n(dias)} ${dias === 1 ? "día" : "días"}`}
        </p>
        <p className="mt-2 text-meta leading-relaxed text-inkSoft">
          O antes, si entra en vigor la Ley MAPE (Ley 32537). En el Congreso se discute alargarlo de nuevo: mira la{" "}
          <button type="button" onClick={() => setPestana("historia")} className="font-semibold text-granate underline-offset-2 hover:underline">
            historia
          </button>
          .
        </p>
      </section>
      <Bloque icono="mineria" titulo="Quiénes están inscritos" id="reinfo-quienes" pista={`Inscripciones vigentes, al ${datos.actualizado ? fecha(datos.actualizado) : fecha(datos.consultado)}.`}>
        <dl className="grid grid-cols-2 gap-2">
          {[
            [n(t.inscripciones), "inscripciones vigentes"],
            [n(t.mineros), `mineros distintos (${n(t.personas)} personas y ${n(t.empresas)} empresas)`],
            [n(t.derechos), "derechos mineros donde trabajan"],
            [n(t.plantas), "plantas de beneficio"],
          ].map(([v, e]) => (
            <div key={e} className="rounded-xl bg-paperSoft px-3 py-2">
              <dt className="sr-only">{e}</dt>
              <dd className="font-display text-bloque font-bold tabular-nums text-ink">{v}</dd>
              <dd className="text-micro leading-snug text-inkSoft">{e}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3">
          <Segmentos
            etiqueta="Qué puntos ver en el mapa"
            columnas={2}
            valor={filtro}
            alCambiar={setFiltro}
            opciones={[
              { clave: "todos", texto: "Todos" },
              { clave: "empresas", texto: "Empresas", cuenta: t.empresas },
              { clave: "personas", texto: "Personas", cuenta: t.personas },
              { clave: "plantas", texto: "Plantas", cuenta: t.plantas },
            ]}
          />
        </div>
      </Bloque>
      <Bloque icono="lugar" titulo="Por departamento" id="reinfo-dep" pista="Toca uno y el mapa va ahí.">
        <div className="space-y-1">
          {/* recorte: los diez departamentos con más inscripciones; el mapa los muestra todos. */}
          {datos.porDepartamento.slice(0, 10).map((d) => (
            <FilaLugar
              key={d.nombre}
              titulo={d.nombre}
              detalle={`${n(d.mineros)} mineros`}
              cifra={n(d.inscripciones)}
              barra={d.inscripciones / maxDep}
              tono="oro"
              onClick={() => {
                const caja = d.ubigeo ? mb?.departamentos.get(d.ubigeo) : undefined;
                if (caja) volar(mb, { limites: caja, zoom: 9 });
              }}
            />
          ))}
        </div>
      </Bloque>
      <Aviso titulo="Estar inscrito no prueba minería ilegal.">
        El REINFO es el registro de quienes están en proceso de formalización: mientras su inscripción esté vigente pueden seguir trabajando en ese
        lugar. Un punto es el derecho minero o la planta que declararon, no un permiso para minar en cualquier sitio.
      </Aviso>
    </div>
  );

  const historia = (
    <div className="space-y-3">
      <p className="text-meta leading-relaxed text-inkSoft">Cada norma con su fecha de publicación y su texto oficial. Lo marcado como «hoy» todavía no es ley.</p>
      <ol className="relative space-y-3 border-l border-line pl-4">
        {datos.historia.map((h) => (
          <li key={`${h.fecha}-${h.norma}`} className="relative">
            <span aria-hidden className={cn("absolute -left-[1.4rem] top-1.5 h-3 w-3 rounded-sm", h.tipo === "hoy" ? "bg-[rgb(var(--nat-fuego))]" : h.tipo === "prorroga" ? "bg-[rgb(var(--nat-oro))]" : "bg-granate")} />
            <p className="font-mono text-micro font-semibold text-inkSoft">{fecha(h.fecha)}</p>
            <p className="text-dato font-bold leading-snug text-ink">
              {h.norma}
              {h.plazo ? <span className="ml-1.5 rounded-md bg-paperSoft px-1.5 py-0.5 text-micro font-semibold text-inkSoft">hasta {h.plazo}</span> : null}
            </p>
            <p className="mt-0.5 text-meta leading-relaxed text-inkSoft">{h.texto}</p>
            <p className="mt-1 flex flex-wrap gap-x-3 text-micro font-semibold">
              {h.url ? (
                <a href={h.url} target="_blank" rel="noopener noreferrer" className="text-granate hover:underline">
                  Texto oficial
                </a>
              ) : null}
              {h.votacion ? (
                <button type="button" onClick={() => setPestana("votos")} className="text-granate hover:underline">
                  Cómo se votó
                </button>
              ) : null}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );

  const votos = (
    <div className="space-y-3">
      <p className="text-meta leading-relaxed text-inkSoft">Las votaciones del Pleno de las leyes que alargaron el plazo, con el voto de cada congresista según el acta.</p>
      {datos.votaciones.map((l) => (
        <Bloque key={l.ley} icono="normas" titulo={`Ley ${l.ley}`} id={`reinfo-ley-${l.ley}`} pista={l.publicada ? `Publicada el ${fecha(l.publicada)}. ${l.resumen}` : l.resumen}>
          <div className="space-y-3">
            {l.votaciones.map((v) => {
              const total = Math.max(1, v.resultado.si + v.resultado.no + v.resultado.abstencion);
              return (
                <div key={v.id} className="rounded-xl bg-paperSoft p-3">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-dato font-semibold text-ink">
                      {fecha(v.fecha)}, {v.etapa}
                    </span>
                    <span className={cn("rounded-md px-1.5 py-0.5 text-micro font-bold", v.aprobado ? "bg-[rgb(var(--nat-oro)/0.18)] text-ink" : "bg-paperDeep text-inkSoft")}>{v.aprobado ? "Aprobada" : "No aprobada"}</span>
                  </p>
                  <div aria-hidden className="mt-2 flex h-2.5 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="bg-[rgb(var(--nat-oro))]" style={{ width: `${(v.resultado.si / total) * 100}%` }} />
                    <span className="bg-[rgb(var(--nat-fuego))]" style={{ width: `${(v.resultado.no / total) * 100}%` }} />
                    <span className="bg-mute" style={{ width: `${(v.resultado.abstencion / total) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-micro text-inkSoft">
                    <b className="text-ink">{v.resultado.si}</b> a favor, <b className="text-ink">{v.resultado.no}</b> en contra, <b className="text-ink">{v.resultado.abstencion}</b> abstenciones
                  </p>
                  {v.bancadas.length ? (
                    <details className="mt-2">
                      <summary className="min-h-9 cursor-pointer text-meta font-semibold text-granate">Por bancada y por congresista</summary>
                      <table className="mt-2 w-full text-micro">
                        <thead>
                          <tr className="text-left text-inkSoft">
                            <th className="py-1 font-semibold">Bancada</th>
                            <th className="py-1 text-right font-semibold">Sí</th>
                            <th className="py-1 text-right font-semibold">No</th>
                            <th className="py-1 text-right font-semibold">Abst.</th>
                          </tr>
                        </thead>
                        <tbody>
                          {v.bancadas.map((b) => (
                            <tr key={b.bancada} className="border-t border-line">
                              <td className="py-1 text-ink">{b.bancada}</td>
                              <td className="py-1 text-right tabular-nums">{b.si}</td>
                              <td className="py-1 text-right tabular-nums">{b.no}</td>
                              <td className="py-1 text-right tabular-nums">{b.abstencion}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {(["si", "no", "abstencion"] as const).map((k) => {
                        const quienes = v.votos.filter((x) => x.voto === k);
                        return quienes.length ? (
                          <p key={k} className="mt-2 text-micro leading-relaxed text-inkSoft">
                            <b className="text-ink">{k === "si" ? "A favor" : k === "no" ? "En contra" : "Abstención"} ({quienes.length}):</b>{" "}
                            {quienes.map((x) => `${x.nombre}${x.bancada ? ` (${x.bancada})` : ""}`).join(", ")}.
                          </p>
                        ) : null;
                      })}
                      <a href={v.fuente.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-micro font-semibold text-granate hover:underline">
                        El acta del Pleno
                      </a>
                    </details>
                  ) : null}
                </div>
              );
            })}
            {l.url ? (
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center text-meta font-semibold text-granate hover:underline">
                Texto de la Ley {l.ley}
              </a>
            ) : null}
          </div>
        </Bloque>
      ))}
    </div>
  );

  const politica = datos.politica ? (
    <div className="space-y-3">
      <Bloque icono="quien" titulo="Inscritos del REINFO en la política" id="reinfo-politica" pista="Cruzados por su número de documento con lo declarado a la ONPE; el número nunca se publica.">
        <dl className="grid grid-cols-2 gap-2">
          {[
            [n(datos.politica.aportantes), `personas del REINFO aportaron a partidos (de ${n(datos.politica.personas)})`],
            [soles(datos.politica.monto), `en ${n(datos.politica.aportes)} aportes declarados`],
            [n(datos.politica.candidatos), "fueron candidatas"],
          ].map(([v, e]) => (
            <div key={e} className="rounded-xl bg-paperSoft px-3 py-2">
              <dt className="sr-only">{e}</dt>
              <dd className="font-display text-bloque font-bold tabular-nums text-ink">{v}</dd>
              <dd className="text-micro leading-snug text-inkSoft">{e}</dd>
            </div>
          ))}
        </dl>
        <a href={rutaEn(base, "/aportes?desde=reinfo")} className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
          Ver a quién aportaron y quiénes postularon <IconoPixel nombre="flecha" tamano={11} />
        </a>
      </Bloque>
      {datos.autoridades ? <AutoridadesElectas a={datos.autoridades} alElegirDerecho={irA} /> : null}
      {datos.familiares ? <FamiliaresFuncionarios f={datos.familiares} alElegirDerecho={irA} /> : null}
      <Aviso titulo="Sólo vínculos documentados.">
        Un apellido igual no prueba parentesco: aquí sólo se cruza por número de documento con registros públicos (la ONPE y las declaraciones juradas
        de intereses). Aportar, postular o tener un pariente en el REINFO es legal.
      </Aviso>
    </div>
  ) : null;

  const empresas = (
    <div className="space-y-3">
      <p className="text-meta leading-relaxed text-inkSoft">Las 30 empresas con más inscripciones vigentes. Toca una para ver sus contratos con el Estado en Vigía.</p>
      <ol className="space-y-1.5">
        {datos.empresas.map((e, i) => {
          const vigia = fichaEmpresaVigia(e.ruc);
          const cuerpo: ReactNode = (
            <>
              <span className="w-6 shrink-0 font-mono text-micro text-inkSoft">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-meta font-semibold text-ink group-hover:text-granate">{e.nombre}</span>
                <span className="block text-micro text-inkSoft">
                  {e.ruc ? `RUC ${e.ruc}, ` : ""}
                  {e.departamentos.join(", ")}
                </span>
              </span>
              <span className="shrink-0 text-right font-mono text-micro font-bold tabular-nums text-ink">
                {n(e.inscripciones)}
                <span className="block font-sans font-normal text-inkSoft">{e.derechos === 1 ? "1 derecho" : `${n(e.derechos)} derechos`}</span>
              </span>
            </>
          );
          return (
            <li key={`${e.nombre}-${i}`}>
              {vigia ? (
                <a href={vigia} target="_blank" rel="noopener noreferrer" className="nat-boton gs-mira group flex min-h-12 items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 hover:border-granate/60">
                  {cuerpo}
                </a>
              ) : (
                <div className="flex min-h-12 items-center gap-2 rounded-lg border border-line px-2.5 py-1.5">{cuerpo}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );

  const panelCapas = (
    <div className="-mx-3 space-y-0.5">
      <InterruptorCapa activa={resaltar} alCambiar={setResaltar} color="rgb(var(--granate))" nombre="Resaltar sobre el fondo" texto="Atenúa la imagen del satélite para que los puntos se noten más." />
      <InterruptorCapa activa={capas.puntos} alCambiar={(v) => setCapas((c) => ({ ...c, puntos: v }))} color="rgb(var(--nat-oro))" nombre="Inscripciones del REINFO" texto="Empresas en dorado, personas en verde; con borde negro, las plantas de beneficio." />
      <InterruptorCapa
        activa={capas.concesiones}
        alCambiar={(v) => setCapas((c) => ({ ...c, concesiones: v }))}
        color="rgb(var(--nat-oro) / 0.5)"
        nombre="Concesiones donde trabajan"
        texto={`Desde el zoom 12, la forma de cada concesión con algún inscrito (catastro del INGEMMET).${pintadas ? ` Dibujadas: ${n(pintadas)}.` : ""}`}
      />
    </div>
  );

  const mapa = <div ref={div} className="h-full w-full" role="region" aria-label="Mapa de las inscripciones del REINFO" />;

  const panel = (
    <PanelApp
      criatura="draga"
      icono="mineria"
      titulo="REINFO"
      bajada="El registro de los mineros en formalización: quiénes están, dónde trabajan y quién alargó su plazo."
      cifras={[
        { valor: dias === undefined ? "…" : dias === null ? "Venció" : n(dias), etiqueta: dias === null ? "el 31 de diciembre" : "días para que venza", tono: "fuego", ir: "historia" },
        { valor: n(t.inscripciones), etiqueta: "inscripciones vigentes", tono: "oro" },
        { valor: n(t.mineros), etiqueta: "mineros distintos" },
      ]}
      activa={pestana}
      alCambiar={setPestana}
      pestanas={[
        { clave: "resumen", texto: "Resumen", contenido: resumen },
        { clave: "buscar", texto: "Buscar", contenido: <BuscarReinfo base={base} alElegirDerecho={irA} /> },
        { clave: "historia", texto: "Historia", contenido: historia },
        { clave: "votos", texto: "Votaciones", contenido: votos },
        ...(politica ? [{ clave: "politica", texto: "En la política", contenido: politica }] : []),
        { clave: "empresas", texto: "Empresas", contenido: empresas },
      ]}
      pie={
        <>
          {datos.fuente.nombre}, al {datos.actualizado ? fecha(datos.actualizado) : fecha(datos.consultado)}.{" "}
          <a href={datos.consultaWeb} target="_blank" rel="noopener noreferrer" className="underline">
            Consulta oficial del MINEM
          </a>
          .
        </>
      }
    />
  );

  return <Espacio mapa={mapa} capas={panelCapas} mb={mb} panel={panel} />;
}

/**
 * Autoridades electas (JNE) que tienen ellas mismas una inscripción vigente en el REINFO, cruzadas por documento. Van con
 * su nombre: son figuras públicas. Primero las que siguen en funciones.
 */
function AutoridadesElectas({ a, alElegirDerecho }: { a: NonNullable<DatosReinfo["autoridades"]>; alElegirDerecho: (codigo: string) => void }) {
  const [hasta, setHasta] = useState(10);
  const enFunciones = a.electos.filter((x) => x.enFunciones).length;
  return (
    <Bloque
      icono="normas"
      titulo="Autoridades electas en el REINFO"
      id="reinfo-autoridades"
      pista={`${n(a.electos.length)} personas con inscripción vigente fueron electas (${n(enFunciones)} siguen en funciones). Otras ${n(a.candidatos - a.electos.length)} postularon y no ganaron. Elecciones: ${a.elecciones.join(", ")}.`}
    >
      <ol className="space-y-1.5">
        {/* recorte: de diez en diez, con «Ver más» abajo. */}
        {a.electos.slice(0, hasta).map((x) => (
          <li key={`${x.nombre}-${x.eleccion}`} className="rounded-xl border border-line px-3 py-2">
            <p className="flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="text-meta font-semibold text-ink">{x.nombre}</span>
              {x.enFunciones ? <span className="rounded-md bg-[rgb(var(--nat-oro)/0.18)] px-1.5 py-0.5 text-micro font-bold text-ink">En funciones</span> : null}
            </p>
            <p className="text-micro text-inkSoft">
              {x.cargo} de {x.lugar}, electo en {x.eleccion} por {x.partido}
            </p>
            <p className="mt-1 text-micro text-ink">
              {x.inscripciones === 1 ? "Una inscripción" : `${n(x.inscripciones)} inscripciones`} en el REINFO ({x.departamentos.join(", ")}):
              {x.derechos.map((c) => (
                <button key={c} type="button" onClick={() => alElegirDerecho(c)} className="ml-1 rounded border border-line px-1 font-mono text-micro text-granate hover:border-granate/60">
                  {c}
                </button>
              ))}
            </p>
          </li>
        ))}
      </ol>
      {hasta < a.electos.length ? (
        <button type="button" onClick={() => setHasta((h) => h + 10)} className="nat-boton mt-2 inline-flex min-h-10 items-center rounded-lg border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60">
          Ver {n(Math.min(10, a.electos.length - hasta))} más
        </button>
      ) : null}
      <p className="mt-3 text-micro leading-relaxed text-inkSoft">
        Ningún congresista, senador ni diputado electo aparece en el REINFO. Ser autoridad e inscrito a la vez es legal; es un dato de interés público.{" "}
        <a href={a.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
          Las candidaturas, en el JNE
        </a>
        .
      </p>
    </Bloque>
  );
}

/**
 * Funcionarios que declararon en su DJI a un pariente con inscripción vigente en el REINFO: autoridades y directivos con su
 * nombre, cargo y entidad (de diez en diez); del resto, cuántos y en qué entidades. El pariente nunca se nombra.
 */
function FamiliaresFuncionarios({ f, alElegirDerecho }: { f: NonNullable<DatosReinfo["familiares"]>; alElegirDerecho: (codigo: string) => void }) {
  const [hasta, setHasta] = useState(10);
  return (
    <Bloque
      icono="quien"
      titulo="Familiares de funcionarios"
      id="reinfo-familiares"
      pista={`${n(f.total)} funcionarios de ${n(f.entidades)} entidades declararon en su DJI a un pariente con inscripción vigente en el REINFO, entre ${n(f.djisLeidas)} declaraciones leídas.`}
    >
      <ul className="flex flex-wrap gap-1.5">
        {/* recorte: los seis parentescos más frecuentes; el total va en la pista de arriba. */}
        {f.porParentesco.slice(0, 6).map((p) => (
          <li key={p.parentesco} className="rounded-md bg-paperSoft px-2 py-1 text-micro text-inkSoft">
            <b className="tabular-nums text-ink">{n(p.n)}</b> {p.parentesco.toLowerCase()}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-micro font-semibold text-inkSoft">
        Autoridades y cargos directivos: {n(f.directivos)}.{" "}
        {f.reservados ? `Nombramos a ${n(f.nombrados.length)}; de ${n(f.reservados)} sólo damos el total, porque su parentesco (hermano, hijo, primo, sobrino) dejaría reconocer al pariente.` : ""}
      </p>
      <ol className="mt-1.5 space-y-1.5">
        {/* recorte: de diez en diez, con «Ver más» abajo. */}
        {f.nombrados.slice(0, hasta).map((x) => (
          <li key={`${x.funcionario}-${x.entidad}-${x.parentesco}`} className="rounded-xl border border-line px-3 py-2">
            <p className="text-meta font-semibold text-ink">{x.funcionario}</p>
            <p className="text-micro text-inkSoft">
              {x.cargo}, {x.entidad}
            </p>
            <p className="mt-1 text-micro text-ink">
              Declaró a un pariente ({x.parentesco.toLowerCase()}) con {x.inscripciones === 1 ? "una inscripción" : `${n(x.inscripciones)} inscripciones`} en {x.departamentos.join(", ")}:
              {x.derechos.map((c) => (
                <button key={c} type="button" onClick={() => alElegirDerecho(c)} className="ml-1 rounded border border-line px-1 font-mono text-micro text-granate hover:border-granate/60">
                  {c}
                </button>
              ))}
            </p>
          </li>
        ))}
      </ol>
      {hasta < f.nombrados.length ? (
        <button type="button" onClick={() => setHasta((h) => h + 10)} className="nat-boton mt-2 inline-flex min-h-10 items-center rounded-lg border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60">
          Ver {n(Math.min(10, f.nombrados.length - hasta))} más
        </button>
      ) : null}
      <p className="mt-3 text-micro leading-relaxed text-inkSoft">
        Del resto ({n(f.total - f.directivos)}, sobre todo colaboradores) sólo damos totales. Las entidades con más:{" "}
        {/* recorte: las cinco entidades con más casos, en una frase. */}
        {f.porEntidad
          .slice(0, 5)
          .map((e) => `${e.entidad.toLowerCase()} (${e.n})`)
          .join(", ")}
        . Faltan muchas declaraciones por leer: que alguien no salga aquí no quiere decir que no tenga parientes en el REINFO.{" "}
        <a href={f.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
          Las declaraciones, en la Contraloría
        </a>
        .
      </p>
    </Bloque>
  );
}

/** El buscador: empresas por nombre o RUC 20, personas por su apellido paterno y nombres, derechos por nombre o código. */
function BuscarReinfo({ base, alElegirDerecho }: { base: string; alElegirDerecho: (codigo: string) => void }) {
  const [q, setQ] = useState("");
  const [filas, setFilas] = useState<FilaBuscar[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [elegida, setElegida] = useState<FilaBuscar | null>(null);
  useEffect(() => {
    const texto = q.trim();
    if (texto.length < 3) {
      setFilas(null);
      return;
    }
    let vivo = true;
    setCargando(true);
    const t = window.setTimeout(() => {
      buscarReinfo(texto)
        .then((r) => vivo && setFilas(r))
        .catch(() => vivo && setFilas([]))
        .finally(() => vivo && setCargando(false));
    }, 250);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [q]);

  const tipo = (f: FilaBuscar) => (f[1] === "e" ? "Empresa" : f[1] === "p" ? "Persona" : "Derecho minero");
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="text-meta font-semibold text-ink">Empresa, persona, derecho minero, código o RUC 20</span>
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setElegida(null);
          }}
          placeholder="Por ejemplo, QUISPE o MINERA"
          className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-destacado text-ink placeholder:text-mute focus:border-granate focus:outline-none focus:ring-2 focus:ring-granate/30"
        />
      </label>
      <p className="text-micro leading-relaxed text-inkSoft">Las personas salen con el apellido materno tapado: búscalas por su apellido paterno. Nunca mostramos su DNI ni su RUC.</p>
      {cargando ? <p className="nat-puntos-carga text-meta text-inkSoft">Buscando</p> : null}
      {elegida ? (
        <div className="rounded-2xl border border-line bg-paperSoft p-3">
          <p className="text-micro font-semibold text-inkSoft">{tipo(elegida)}</p>
          <p className="text-dato font-bold text-ink">{elegida[0]}</p>
          <p className="mt-0.5 text-micro text-inkSoft">
            {elegida[1] === "d" ? `${n(elegida[3])} inscritos, ${elegida[5]}` : `${n(elegida[3])} inscripciones en ${elegida[4] === 1 ? "1 derecho" : `${n(elegida[4])} derechos`}, sobre todo en ${elegida[5]}`}
          </p>
          {elegida[1] === "e" && fichaEmpresaVigia(elegida[2]) ? (
            <a href={fichaEmpresaVigia(elegida[2])!} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center text-meta font-semibold text-granate hover:underline">
              Sus contratos con el Estado en Vigía (RUC {elegida[2]})
            </a>
          ) : null}
          <p className="mt-2 text-micro font-semibold text-inkSoft">{elegida[6].length === 1 ? "Su derecho" : "Sus derechos"} (toca uno y el mapa va ahí):</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {elegida[6].map((c) => (
              <li key={c}>
                <button type="button" onClick={() => alElegirDerecho(c)} className="nat-boton min-h-9 rounded-lg border border-line bg-paper px-2 font-mono text-micro text-ink hover:border-granate/60">
                  {c}
                </button>
              </li>
            ))}
          </ul>
          {!elegida[6][0]?.startsWith("B") && elegida[1] === "d" ? (
            <a href={rutaEn(base, `/concesiones-mineras/${encodeURIComponent(elegida[6][0])}`)} className="mt-2 inline-flex min-h-9 items-center text-meta font-semibold text-granate hover:underline">
              Ficha de la concesión
            </a>
          ) : null}
        </div>
      ) : filas ? (
        filas.length ? (
          <ol className="space-y-1">
            {/* recorte: diez resultados; abajo se dice cuántos más hay y que se afine la búsqueda. */}
            {filas.slice(0, 10).map((f, i) => (
              <li key={`${f[0]}-${f[7]}-${i}`}>
                <button type="button" onClick={() => setElegida(f)} className="nat-boton gs-mira group flex min-h-11 w-full items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 text-left hover:border-granate/60">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-meta font-semibold text-ink group-hover:text-granate">{f[0]}</span>
                    <span className="block text-micro text-inkSoft">
                      {tipo(f)}, {f[5]}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{n(f[3])}</span>
                </button>
              </li>
            ))}
            {filas.length > 10 ? <li className="px-1 text-micro text-inkSoft">Y {n(filas.length - 10)} más: escribe más letras para afinar.</li> : null}
          </ol>
        ) : (
          <p className="text-meta text-inkSoft">Nada con «{q.trim()}» entre las inscripciones vigentes.</p>
        )
      ) : null}
    </div>
  );
}
