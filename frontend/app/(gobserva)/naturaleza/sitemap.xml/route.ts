import { sitemapDe } from "@/lib/gobserva-seo";

/** El sitemap de naturaleza.gobserva.cloud: sus páginas fijas. */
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
    { ruta: "/datos", prioridad: 0.8 },
    { ruta: "/aprende", prioridad: 0.8 },
    { ruta: "/fuentes", prioridad: 0.5 },
  ]);
}
