import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { MarcoProducto } from "@/components/gobserva/MarcoProducto";
import { CabeceraNaturaleza } from "@/components/naturaleza/CabeceraNaturaleza";
import { alertas, fechaCorta } from "@/lib/naturaleza-datos";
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

/** Las fuentes del pie: de dónde sale cada capa y cada cifra. */
const FUENTES = [
  { nombre: "Geobosques, Ministerio del Ambiente", url: "https://geobosques.minam.gob.pe/geobosque/view/index.php" },
  { nombre: "Servicio Nacional de Áreas Naturales Protegidas (SERNANP)", url: "https://geo.sernanp.gob.pe/visorsernanp/" },
  { nombre: "NASA GIBS y NASA FIRMS", url: "https://www.earthdata.nasa.gov/data/tools/worldview" },
  { nombre: "Global Forest Watch", url: "https://www.globalforestwatch.org/map/country/PER/" },
  { nombre: "Amazon Mining Watch", url: "https://amazonminingwatch.org" },
  { nombre: "iNaturalist", url: "https://www.inaturalist.org/places/peru" },
  { nombre: "INGEMMET (REINFO)", url: "https://geocatmin.ingemmet.gob.pe/geocatmin/" },
  { nombre: "OSINFOR, SERFOR y OEFA (Plataforma Nacional de Datos Abiertos)", url: "https://www.datosabiertos.gob.pe/" },
  { nombre: "El Peruano, normas legales", url: "https://busquedas.elperuano.pe/" },
];

/**
 * Gobserva Naturaleza (naturaleza.gobserva.cloud, 2026-11-27): abierto y sin cuenta. El bosque que se pierde (alertas de
 * Geobosques en un mapa del Perú en cuadros), el visor satelital, la deforestación de 25 años, las áreas protegidas, los
 * incendios, quién fue sancionado y las normas y metas.
 */
export default function LayoutNaturaleza({ children }: { children: ReactNode }) {
  const base = baseProducto("naturaleza");
  // La primera carga: si es la portada, la cabecera nace de vidrio (sobre la imagen del satélite).
  const ruta = headers().get("x-gobserva-ruta")?.split("?")[0] ?? "";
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
      fuentes={FUENTES}
      cabecera={<CabeceraNaturaleza base={base} actualizado={fechaCorta(alertas.consultado)} portada={portada} />}
    >
      {children}
    </MarcoProducto>
  );
}
