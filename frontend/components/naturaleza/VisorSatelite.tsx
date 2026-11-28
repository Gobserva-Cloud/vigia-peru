"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type VisorSateliteCliente from "./VisorSateliteCliente";

/** El visor satelital sólo en el navegador: Leaflet toca `window` al cargarse. Mientras llega, el lugar del mapa. */
const Visor = dynamic(() => import("./VisorSateliteCliente"), {
  ssr: false,
  loading: () => <div aria-hidden className="h-[58svh] min-h-[22rem] w-full animate-pulse bg-paperDeep lg:h-[calc(100dvh-4.25rem)]" />,
});

export function VisorSatelite(props: ComponentProps<typeof VisorSateliteCliente>) {
  return <Visor {...props} />;
}
