"use client";

import { useEffect, useState } from "react";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * «Volver a donde estabas» (Gobserva Naturaleza, 2026-11-28, el usuario: «clickeo y me manda a un apartado ajeno, sin
 * posibilidad de volver»). Dos mitades:
 *
 *   guardarUrl   Cada app guarda su vista en la URL sin navegar (la pestaña en `p`, el mapa en `m`, el año en `a`) y, de
 *                paso, en la sesión del navegador, por sección. Así «atrás» y un enlace compartido abren la misma vista.
 *   VolverDesde  Un enlace que saca de una sección lleva `?desde=mineria`; la página de destino muestra este botón
 *                arriba, que vuelve a la última vista guardada de esa sección (o a su inicio, si se llegó de fuera).
 */
const SECCIONES: Record<string, { texto: string; ruta: string }> = {
  portada: { texto: "la portada", ruta: "/" },
  mineria: { texto: "Minería ilegal", ruta: "/mineria-ilegal" },
  deforestacion: { texto: "Deforestación", ruta: "/deforestacion" },
  incendios: { texto: "Incendios", ruta: "/incendios" },
  areas: { texto: "Áreas protegidas", ruta: "/areas-protegidas" },
  satelite: { texto: "el satélite", ruta: "/satelite" },
  normas: { texto: "Normas y metas", ruta: "/normas" },
  sanciones: { texto: "Quién incumple", ruta: "/quien-incumple" },
  flora: { texto: "Flora y fauna", ruta: "/flora-y-fauna" },
  hoy: { texto: "Lo último", ruta: "/hoy" },
  aprende: { texto: "Para el aula", ruta: "/aprende" },
  regiones: { texto: "la región", ruta: "/regiones" },
  distritos: { texto: "el distrito", ruta: "/distritos" },
  provincias: { texto: "la provincia", ruta: "/provincias" },
  aportes: { texto: "Aportes políticos", ruta: "/aportes" },
  mar: { texto: "Mar", ruta: "/mar" },
  petroleo: { texto: "Petróleo y gas", ruta: "/petroleo" },
  concesiones: { texto: "Concesiones forestales", ruta: "/concesiones-forestales" },
  catastro: { texto: "Concesiones mineras", ruta: "/concesiones-mineras" },
  titulares: { texto: "Titulares mineros", ruta: "/concesiones-mineras/titulares" },
  territorios: { texto: "Territorios indígenas", ruta: "/territorios-indigenas" },
};
const CLAVE = "nat-vista:";

export function VolverDesde({ className }: { className?: string }) {
  const [destino, setDestino] = useState<{ texto: string; href: string } | null>(null);
  useEffect(() => {
    const s = SECCIONES[new URLSearchParams(window.location.search).get("desde") ?? ""];
    if (!s) return;
    // En el subdominio no hay prefijo; en desarrollo las páginas cuelgan de /naturaleza.
    const base = window.location.pathname.startsWith("/naturaleza") ? "/naturaleza" : "";
    const ruta = `${base}${s.ruta === "/" ? "" : s.ruta}` || "/";
    let guardada: string | null = null;
    try {
      guardada = sessionStorage.getItem(CLAVE + ruta);
    } catch {
      // Sin sesión (modo privado estricto): se vuelve al inicio de la sección.
    }
    setDestino({ texto: s.texto, href: guardada ?? ruta });
  }, []);
  if (!destino) return null;
  return (
    <a href={destino.href} className={`nat-boton inline-flex min-h-10 items-center gap-2 rounded-xl border border-granate/40 bg-granate-50 px-3 text-meta font-semibold text-ink ${className ?? ""}`}>
      <IconoPixel nombre="flecha" tamano={11} className="rotate-180 text-granate" /> Volver a {destino.texto}
    </a>
  );
}

/** La raíz de la sección de una ruta: «/regiones/17» y «/regiones» son la misma sección (con el prefijo de desarrollo). */
function raiz(pathname: string): string {
  const base = pathname.startsWith("/naturaleza") ? "/naturaleza" : "";
  const primero = pathname.slice(base.length).split("/").filter(Boolean)[0];
  return primero ? `${base}/${primero}` : base || "/";
}

/** Para las fichas (un área, una región, una ley): recuerda que estabas aquí, y «Volver a…» regresa a esta ficha. */
export function RecordarVista() {
  useEffect(() => guardarUrl({}), []);
  return null;
}

/** Lee un parámetro de la URL (en el navegador, después de montar). */
export function leerUrl(clave: string): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(clave);
}

/** Guarda (o quita, con null) parámetros en la URL sin navegar, y recuerda esa vista para el botón de volver. */
export function guardarUrl(valores: Record<string, string | number | null | undefined>) {
  if (typeof window === "undefined") return;
  const u = new URL(window.location.href);
  for (const [k, v] of Object.entries(valores)) {
    if (v == null || v === "") u.searchParams.delete(k);
    else u.searchParams.set(k, String(v));
  }
  // «desde» es de la llegada, no de la vista: no se guarda (si no, al volver aquí saldría un «volver» de más).
  const vista = new URL(u.href);
  vista.searchParams.delete("desde");
  try {
    sessionStorage.setItem(CLAVE + raiz(u.pathname), `${vista.pathname}${vista.search}`);
  } catch {
    // Sin sesión no se recuerda; la URL sigue sirviendo.
  }
  const nueva = `${u.pathname}${u.search}${u.hash}`;
  if (nueva !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(window.history.state, "", nueva);
}
