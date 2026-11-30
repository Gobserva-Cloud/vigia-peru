import { sitemapDe } from "@/lib/gobserva-seo";
import { concesiones } from "@/lib/naturaleza/concesiones";
import { fichasBarcos } from "@/lib/naturaleza/mar";
import { petroleo } from "@/lib/naturaleza/petroleo";
import { puertos } from "@/lib/naturaleza/puertos";
import { ramsar } from "@/lib/naturaleza/ramsar";
import { regiones } from "@/lib/naturaleza/regiones";
import { anp } from "@/lib/naturaleza/resumen";

/** El sitemap de naturaleza.gobserva.cloud: sus páginas fijas y las fichas (regiones, áreas, lotes, barcos y concesiones grandes). */
export const dynamic = "force-static";

export function GET() {
  return sitemapDe("naturaleza", [
    { ruta: "/", prioridad: 1 },
    { ruta: "/satelite", prioridad: 0.9 },
    { ruta: "/flora-y-fauna", prioridad: 0.9 },
    { ruta: "/mineria-ilegal", prioridad: 0.9 },
    { ruta: "/deforestacion", prioridad: 0.9 },
    { ruta: "/areas-protegidas", prioridad: 0.8 },
    { ruta: "/incendios", prioridad: 0.8 },
    { ruta: "/mar", prioridad: 0.8 },
    { ruta: "/petroleo", prioridad: 0.8 },
    { ruta: "/concesiones-forestales", prioridad: 0.8 },
    { ruta: "/concesiones-mineras", prioridad: 0.7 },
    { ruta: "/concesiones-mineras/titulares", prioridad: 0.6 },
    { ruta: "/quien-incumple", prioridad: 0.8 },
    { ruta: "/normas", prioridad: 0.7 },
    { ruta: "/quien-responde", prioridad: 0.7 },
    { ruta: "/que-hacer", prioridad: 0.8 },
    { ruta: "/como-leer", prioridad: 0.7 },
    { ruta: "/aportes", prioridad: 0.6 },
    { ruta: "/regiones", prioridad: 0.9 },
    { ruta: "/regiones/comparar", prioridad: 0.7 },
    { ruta: "/distritos", prioridad: 0.8 },
    { ruta: "/territorios-indigenas", prioridad: 0.8 },
    { ruta: "/provincias", prioridad: 0.7 },
    { ruta: "/deforestacion/hectareas", prioridad: 0.8 },
    { ruta: "/hoy", prioridad: 0.9 },
    { ruta: "/novedades", prioridad: 0.6 },
    { ruta: "/mar/puertos", prioridad: 0.6 },
    { ruta: "/mar/flota", prioridad: 0.6 },
    { ruta: "/petroleo/lotes", prioridad: 0.6 },
    { ruta: "/datos", prioridad: 0.8 },
    { ruta: "/aprende", prioridad: 0.8 },
    { ruta: "/fuentes", prioridad: 0.5 },
    { ruta: "/areas-protegidas/ramsar", prioridad: 0.7 },
    ...ramsar.sitios.map((s) => ({ ruta: `/areas-protegidas/ramsar/${s.id}`, prioridad: 0.6 })),
    ...regiones().map((r) => ({ ruta: `/regiones/${r.ubigeo}`, prioridad: 0.7 })),
    ...anp.areas.map((a) => ({ ruta: `/areas-protegidas/${a.codigo}`, prioridad: 0.6 })),
    ...petroleo.lotes.map((l) => ({ ruta: `/petroleo/lotes/${encodeURIComponent(l.lote)}`, prioridad: 0.6 })),
    ...fichasBarcos.fichas.map((f) => ({ ruta: `/mar/barcos/${f.id}`, prioridad: 0.5 })),
    ...puertos().filter((p) => p.visitas >= 10).map((p) => ({ ruta: `/mar/puertos/${p.id}`, prioridad: 0.4 })),
    // recorte: las concesiones de 5 000 hectáreas o más, las mismas que trae el buscador.
    ...concesiones.concesiones.filter((f) => f[4] >= 5000).map((f) => ({ ruta: `/concesiones-forestales/${f[0]}`, prioridad: 0.4 })),
  ]);
}
