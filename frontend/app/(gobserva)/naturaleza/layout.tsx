import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { MarcoProducto } from "@/components/gobserva/MarcoProducto";
import { CabeceraNaturaleza } from "@/components/naturaleza/marco/CabeceraNaturaleza";
import { alertas, fechaCorta } from "@/lib/naturaleza/datos";
import { FUENTES_NATURALEZA } from "@/lib/naturaleza/fuentes";
import { PRODUCTOS } from "@/lib/gobserva";
import { metadatosApp } from "@/lib/gobserva-pwa";
import { baseProducto } from "@/lib/gobserva-servidor";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${PRODUCTOS.naturaleza.host}`),
  title: { default: "Gobserva Naturaleza: el bosque que se pierde hoy en el Perú", template: "%s | Gobserva Naturaleza" },
  description: PRODUCTOS.naturaleza.lema,
  openGraph: { siteName: "Gobserva Naturaleza", locale: "es_PE", type: "website" },
  ...metadatosApp("naturaleza"),
};


/**
 * Gobserva Naturaleza (naturaleza.gobserva.cloud, 2026-11-27): abierto y sin cuenta. El bosque que se pierde (alertas de
 * Geobosques en un mapa del Perú en cuadros), el visor satelital, la deforestación de 25 años, las áreas protegidas, los
 * incendios, quién fue sancionado y las normas y metas.
 */
export default async function LayoutNaturaleza({ children }: { children: ReactNode }) {
  const base = await baseProducto("naturaleza");
  // La primera carga: si es la portada, la cabecera nace de vidrio (sobre la imagen del satélite).
  const ruta = (await headers()).get("x-gobserva-ruta")?.split("?")[0] ?? "";
  const portada = (ruta.replace(/\/+$/, "") || "/") === "/";
  return (
    <MarcoProducto
      producto="naturaleza"
      base={base}
      menu={[
        // Siete, con nombres cortos: con ocho el menú se montaba sobre la marca a 1440 px. «Fuentes» queda en la portada y en el pie.
        { ruta: "/flora-y-fauna", etiqueta: "Flora y fauna" },
        { ruta: "/mineria-ilegal", etiqueta: "Minería" },
        { ruta: "/deforestacion", etiqueta: "Deforestación" },
        { ruta: "/areas-protegidas", etiqueta: "Áreas protegidas" },
        { ruta: "/incendios", etiqueta: "Incendios" },
        { ruta: "/quien-incumple", etiqueta: "Sanciones" },
        { ruta: "/normas", etiqueta: "Normas" },
      ]}
      accion={{ ruta: "/satelite", etiqueta: "Ver el satélite" }}
      fuentes={FUENTES_NATURALEZA}
      pie={false}
      cabecera={<CabeceraNaturaleza base={base} actualizado={fechaCorta(alertas.consultado)} portada={portada} />}
    >
      {children}
    </MarcoProducto>
  );
}
