"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import siluetaJson from "@/data/naturaleza/silueta.json";
import { rutaEn } from "@/lib/gobserva";
import { DEPARTAMENTOS } from "@/lib/naturaleza/departamentos";
import { fotosEnVivo, lugaresEnVivo, resumenEnVivo, type FotoEnVivo, type LugaresEnVivo } from "@/lib/naturaleza/inat-en-vivo";
import { MapaRegiones } from "../apps/MapaRegiones";
import { IconoPixel } from "../pixel/IconoPixel";
import { ObiBuscando } from "../pixel/ObiBuscando";
import { Caja } from "../piezas/ui";
import { iconoDeGrupo } from "./Especie";

/**
 * La ficha de una especie que no tiene sus datos preparados (Gobserva Naturaleza, 2026-12-01; el usuario: «quiero tener
 * una ficha por especie… si hay foto o no, colocamos "aún en búsqueda de su foto. ¿La tienes tú? Súbela"»): su foto, su
 * resumen y dónde y cuándo se la vio, pedidos en vivo a iNaturalist desde el navegador (lib/naturaleza/inat-en-vivo.ts).
 */

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number };
const n = (v: number) => v.toLocaleString("es-PE");
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];

function usar<T>(f: () => Promise<T>, clave: string): T | null | "error" {
  const [v, setV] = useState<T | null | "error">(null);
  useEffect(() => {
    let vivo = true;
    setV(null);
    f()
      .then((x) => vivo && setV(x))
      .catch(() => vivo && setV("error"));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return v;
}

/** La foto de arriba: la primera foto libre que haya en el Perú; si no hay, el pedido de una. */
export function FotoPrincipalEnVivo({ id, nombre, grupo, className }: { id: number; nombre: string; grupo?: string; className?: string }) {
  const fotos = usar<FotoEnVivo[]>(() => fotosEnVivo(id), `f${id}`);
  const f = Array.isArray(fotos) ? fotos[0] : null;
  if (f)
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={f.g} alt={`${nombre}`} className={className} />
        <a href={f.u} target="_blank" rel="noopener noreferrer" className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-2 py-1 text-micro text-white/90 hover:underline">
          Foto: {f.a ?? "sin nombre"}, {f.l}, tomada en el Perú
        </a>
      </>
    );
  return (
    <div className="grid h-full min-h-[18rem] w-full place-items-center bg-paperDeep px-5 py-8">
      {fotos === null ? (
        <ObiBuscando texto="Buscando una foto libre" detalle="Entre las observaciones confirmadas en el Perú" className="w-full max-w-sm" />
      ) : (
        <div className="max-w-sm text-center">
          <span aria-hidden className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border-2 border-dashed border-granate/60 text-granate">
            <IconoPixel nombre={iconoDeGrupo(grupo)} tamano={30} />
          </span>
          <p className="mt-3 font-display text-bloque font-bold leading-tight text-ink">Aún en búsqueda de su foto</p>
          <p className="mt-1 text-meta leading-relaxed text-inkSoft">Nadie compartió todavía una foto de {nombre} en el Perú con licencia libre.</p>
          <a
            href={`https://www.inaturalist.org/observations/new?taxon_id=${id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="nat-boton mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper"
          >
            ¿La tienes tú? Súbela <ArrowUpRight size={14} aria-hidden />
          </a>
          <p className="mt-2 text-micro leading-relaxed text-mute">
            Se sube a iNaturalist, gratis. Elige la licencia CC BY o CC0 en tu cuenta: cuando otras personas confirmen la especie, tu foto aparecerá aquí con tu nombre.
          </p>
        </div>
      )}
    </div>
  );
}

/** El resumen de Wikipedia en español y su enlace, si lo hay. */
export function ResumenEnVivo({ id }: { id: number }) {
  const r = usar(() => resumenEnVivo(id), `r${id}`);
  if (r === null) return <p className="mt-3 h-16 max-w-[68ch] animate-pulse rounded-lg bg-paperSoft" aria-hidden />;
  if (r === "error" || !r.texto) return null;
  return (
    <>
      <p className="mt-3 line-clamp-5 max-w-[68ch] text-cuerpo leading-relaxed text-ink">{r.texto}</p>
      {r.wikipedia ? (
        <a href={r.wikipedia} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center gap-1 text-meta font-semibold text-granate hover:underline">
          Sigue en Wikipedia <ArrowUpRight size={13} aria-hidden />
        </a>
      ) : null}
    </>
  );
}

/** Dónde y cuándo se la vio: el mapa del Perú con sus registros, las regiones y los meses. */
export function LugaresEnVivoCajas({ id, base }: { id: number; base: string }) {
  const l = usar<LugaresEnVivo>(() => lugaresEnVivo(id), `l${id}`);
  if (l === null)
    return (
      <Caja icono="lugar" titulo="Dónde se la ha visto">
        <ObiBuscando texto="Buscando dónde se la vio" detalle="Sus registros confirmados en el Perú, en iNaturalist" />
      </Caja>
    );
  if (l === "error" || !l.leidas)
    return (
      <Caja icono="lugar" titulo="Dónde se la ha visto">
        <p className="text-meta leading-relaxed text-inkSoft">
          {l === "error" ? "iNaturalist no respondió. " : "Sus registros en el Perú no traen el lugar a la vista. "}
          <a href={`https://www.inaturalist.org/observations?place_id=7513&taxon_id=${id}&subview=map`} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
            Míralos en el mapa de iNaturalist
          </a>
          .
        </p>
      </Caja>
    );
  const maxC = Math.max(1, ...l.celdas.map((c) => c[2]));
  const puntos = l.celdas.map(([lon, lat, k]): [number, number, number] => [(lon - silueta.oeste) * silueta.escala, (silueta.norte - lat) * silueta.escala, 1.6 + Math.sqrt(k / maxC) * 2.6]);
  const maxD = Math.max(1, ...l.departamentos.map((d) => d[1]));
  const intensidad = Object.fromEntries(l.departamentos.map(([u, k]) => [u, k / maxD]));
  const maxM = Math.max(1, ...l.meses);
  const mejor = l.meses.indexOf(Math.max(...l.meses));
  return (
    <>
      <Caja icono="lugar" titulo="Dónde se la ha visto" meta={`${l.leidas === 1 ? "Su único registro, consultado" : `Sus ${n(l.leidas)} registros más recientes, consultados`} ahora a iNaturalist. Toca una región para abrir su ficha.`} cuerpo="p-0">
        <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="grid place-items-center border-b border-line bg-paperSoft p-4 md:border-b-0 md:border-r">
            <MapaRegiones base={base} nombres={DEPARTAMENTOS} valores={intensidad} puntos={puntos} className="h-80 w-auto max-w-full" />
          </div>
          <ol className="space-y-2.5 p-4 sm:p-5">
            {/* recorte: las diez regiones con más registros; el mapa las muestra todas. */}
            {l.departamentos.slice(0, 10).map(([u, k]) => (
              <li key={u}>
                <a href={rutaEn(base, `/regiones/${u}`)} className="group block">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-dato font-semibold text-ink group-hover:text-granate">{DEPARTAMENTOS[u]}</span>
                    <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{n(k)}</span>
                  </span>
                  <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full rounded-sm bg-[rgb(var(--nat-oro))]" style={{ width: `${Math.max(2, (k / maxD) * 100)}%` }} />
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </Caja>
      {l.meses.some((m) => m > 0) ? (
        <Caja icono="fuentes" tono="oro" titulo="En qué meses se la ve" meta="Registros por mes del año, juntando todos los años.">
          <ol className="flex h-36 items-end gap-1 sm:gap-2">
            {l.meses.map((k, i) => (
              <li key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${MES[i]}: ${k}`}>
                <span className="font-mono text-micro tabular-nums text-inkSoft">{k}</span>
                <span aria-hidden className={`w-full rounded-sm ${i === mejor ? "bg-granate" : "bg-[rgb(var(--nat-oro))]"}`} style={{ height: `${Math.max(4, (k / maxM) * 84)}px` }} />
                <span className="font-mono text-micro uppercase text-inkSoft">{MES[i].slice(0, 1)}</span>
              </li>
            ))}
          </ol>
        </Caja>
      ) : null}
    </>
  );
}
