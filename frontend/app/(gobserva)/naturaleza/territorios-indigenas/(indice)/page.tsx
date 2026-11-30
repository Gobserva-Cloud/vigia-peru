import type { Metadata } from "next";
import AppTerritorios, { type DatosTerritorios } from "@/components/naturaleza/apps/AppTerritorios";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";
import { convenios } from "@/lib/naturaleza/convenios";
import { territorios } from "@/lib/naturaleza/territorios";

export const metadata: Metadata = {
  title: "Territorios indígenas: comunidades nativas y campesinas, y reservas",
  description: "Las comunidades nativas y campesinas del Perú en el mapa, por pueblo indígena y por región, las reservas para pueblos en aislamiento y cuáles tienen fuego o minería adentro. Datos del Ministerio de Cultura.",
  alternates: { canonical: urlCanonica("naturaleza", "/territorios-indigenas") },
};

export const revalidate = 3600;

/**
 * Territorios indígenas (v2, Fase 4): la app de mapa de las comunidades y las reservas. Sólo nombres colectivos; de las
 * reservas para pueblos en aislamiento, sólo el límite oficial.
 */
export default async function TerritoriosIndigenas() {
  const base = await baseProducto("naturaleza");
  const t = territorios;
  const datos: DatosTerritorios = {
    totales: { comunidades: t.totales.comunidades, nativas: t.totales.nativas, campesinas: t.totales.campesinas, pueblos: t.totales.pueblos, reservas: t.totales.reservas, conFocos: t.totales.con_focos, conSitios: t.totales.con_sitios },
    pueblos: t.por_pueblo.map((p) => ({ pueblo: p.pueblo, n: p.n, ha: hectareas(p.ha) })),
    reservas: t.reservas.map((r) => ({ nombre: r.nombre, categoria: r.categoria, departamento: r.departamento, ha: hectareas(r.ha), lon: r.lon, lat: r.lat, anillos: r.anillos })),
    regiones: t.por_region.filter((r) => DEPARTAMENTOS[r.ubigeo]).map((r) => ({ ubigeo: r.ubigeo, nombre: DEPARTAMENTOS[r.ubigeo], nativas: r.nativas, campesinas: r.campesinas })),
    cifras: [
      { valor: numero(t.totales.comunidades), etiqueta: "comunidades nativas y campesinas", tono: "acento" },
      { valor: numero(t.totales.pueblos), etiqueta: "pueblos indígenas" },
      { valor: numero(t.totales.con_focos), etiqueta: "con focos de calor adentro esta semana", tono: "fuego" },
    ],
    fuente: t.fuente,
    nota: "Información referencial y no constitutiva de derechos, según el Ministerio de Cultura.",
    consultado: fechaCorta(t.consultado),
    convenios: {
      n: numero(convenios.totales.n),
      vigentes: numero(convenios.totales.vigentes),
      haVigentes: hectareas(convenios.totales.ha_vigentes),
      estados: convenios.estados,
      regiones: convenios.por_region.map((r) => ({ codigo: r.codigo, nombre: r.nombre, n: r.n, vigentes: r.vigentes })),
      fuente: convenios.fuente,
      consultado: fechaCorta(convenios.consultado),
    },
  };
  return <AppTerritorios datos={datos} base={base} />;
}
