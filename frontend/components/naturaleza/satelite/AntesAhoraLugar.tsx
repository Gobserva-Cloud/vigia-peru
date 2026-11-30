"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Satellite } from "lucide-react";
import { LupaImagen } from "../piezas/LupaImagen";
import { ComparadorPortada } from "./ComparadorPortada";
import { IconoPixel } from "../pixel/IconoPixel";
import { GIBS, mesCorto, tesela, ultimaClara, type Sensor } from "./fechasSatelite";

/**
 * El «antes y ahora» de un lugar cualquiera (la ficha de un área protegida): el mosaico Landsat de 2000 y la imagen de 30 m
 * más clara de los últimos meses, que se busca aquí mismo en el catálogo de la NASA (fechasSatelite.ts), con la cortina de la
 * portada. Tres por dos teselas de zoom 12 (unos 30 × 20 km) alrededor del centro.
 */
export function AntesAhoraLugar({ lon, lat, ayer, nombre, enlaceVisor }: { lon: number; lat: number; ayer: string; nombre: string; enlaceVisor: string }) {
  const [imagen, setImagen] = useState<{ fecha: string; sensor: Sensor } | null | undefined>(undefined);

  useEffect(() => {
    const c = new AbortController();
    ultimaClara(lon, lat, ayer, c.signal)
      .then((x) => !c.signal.aborted && setImagen(x))
      .catch(() => !c.signal.aborted && setImagen(null));
    return () => c.abort();
  }, [lon, lat, ayer]);

  const [x, y] = tesela(lon, lat, 12);
  const teselas = (url: (x: number, y: number) => string) => [y, y + 1].flatMap((yy) => [x - 1, x, x + 1].map((xx) => url(xx, yy)));
  const antes = teselas((xx, yy) => `${GIBS}/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/12/${yy}/${xx}.jpg`);

  return (
    <figure>
      <div className={imagen === null ? "w-full overflow-hidden rounded-xl border border-line" : "aspect-[3/2] w-full overflow-hidden rounded-xl border border-line lg:aspect-[2/1]"}>
        {imagen ? (
          <ComparadorPortada
            antes={antes}
            ahora={teselas((xx, yy) => `${GIBS}/HLS_${imagen.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${imagen.fecha}/GoogleMapsCompatible_Level12/12/${yy}/${xx}.png`)}
            columnas={3}
            rotuloAntes="2000"
            rotuloAhora={mesCorto(imagen.fecha)}
            descripcion={`${nombre} desde el satélite`}
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-paperDeep p-4 text-center text-meta text-inkSoft" aria-live="polite">
            {imagen === undefined ? "Buscando la imagen de satélite más clara de los últimos meses…" : "No hay una imagen de 30 m despejada de este punto en los últimos meses (nubes, o mar abierto). En el visor puedes elegir otra fecha."}
          </div>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-meta text-inkSoft">
        <span>
          {imagen ? <>El centro del área en 2000 (mosaico Landsat) y en {mesCorto(imagen.fecha)} (30 m). Arrastra la cortina.</> : null}
        </span>
        {imagen ? (
          <button
            type="button"
            data-mosaico={JSON.stringify({ p: `${GIBS}/HLS_${imagen.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${imagen.fecha}/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png`, lon, lat, z: 11, zmax: 12 })}
            data-titulo={`${nombre}: imagen de ${mesCorto(imagen.fecha)}`}
            className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-granate hover:underline"
          >
            <IconoPixel nombre="ampliar" tamano={13} /> Ampliar y descargar la imagen
          </button>
        ) : null}
        <Link href={enlaceVisor} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-granate hover:underline">
          <Satellite size={15} aria-hidden /> Todas sus fechas en el visor
        </Link>
      </figcaption>
      <LupaImagen />
    </figure>
  );
}
