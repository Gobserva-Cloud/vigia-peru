"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * La respuesta a tocar un enlace (2026-11-22). En el celular, con datos lentos, el servidor tarda uno o dos segundos en
 * armar la página de destino y la pantalla se quedaba quieta: no se sabía si el toque había entrado. Ahora, apenas se toca
 * un enlace de la misma web, arriba se enciende una franja del color del producto que avanza en escalones de píxel
 * (globals.css, `.gs-nav`) y se completa cuando llega la página. Si llega antes de 120 ms, no se ve nada.
 *
 * Sólo enlaces de este mismo sitio que cambian de página o de filtros: no los de otra pestaña, ni las descargas, ni los
 * que llevan a un ancla de la misma página. Si en 10 s no cambió la dirección (un enlace que la página intercepta), se
 * apaga sola.
 */
export function ProgresoNavegacion() {
  const ruta = usePathname();
  const [estado, setEstado] = useState<"quieta" | "cargando" | "llega">("quieta");
  const esperando = useRef(false);

  // La página llegó: cambió la ruta, o cambió sólo la búsqueda (lo ve el vigía de abajo).
  const llego = useRef(() => {});
  llego.current = () => {
    if (!esperando.current) return;
    esperando.current = false;
    setEstado("llega");
    window.setTimeout(() => setEstado((e) => (e === "llega" ? "quieta" : e)), 450);
  };
  useEffect(() => {
    llego.current();
  }, [ruta]);

  useEffect(() => {
    let limite: ReturnType<typeof setTimeout> | undefined;
    let vigia: ReturnType<typeof setInterval> | undefined;
    const alTocar = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      let destino: URL;
      try {
        destino = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (destino.origin !== window.location.origin) return;
      if (destino.pathname === window.location.pathname && destino.search === window.location.search) return;
      esperando.current = true;
      setEstado("cargando");
      clearTimeout(limite);
      clearInterval(vigia);
      // Sin useSearchParams (que pedía un Suspense en el marco de todos los productos): la dirección se mira cada 120 ms
      // hasta que cambia, y así también se nota cuando sólo cambian los filtros.
      const desde = window.location.pathname + window.location.search;
      vigia = setInterval(() => {
        if (window.location.pathname + window.location.search === desde) return;
        clearInterval(vigia);
        llego.current();
      }, 120);
      limite = setTimeout(() => {
        clearInterval(vigia);
        if (!esperando.current) return;
        esperando.current = false;
        setEstado("quieta");
      }, 10_000);
    };
    document.addEventListener("click", alTocar, true);
    return () => {
      document.removeEventListener("click", alTocar, true);
      clearTimeout(limite);
      clearInterval(vigia);
    };
  }, []);

  return <div aria-hidden className="gs-nav" data-estado={estado} />;
}
