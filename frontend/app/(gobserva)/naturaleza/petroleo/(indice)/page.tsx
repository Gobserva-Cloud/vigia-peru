import type { Metadata } from "next";
import petroleoJson from "@/data/naturaleza/petroleo.json";
import AppPetroleo, { type DatosPetroleo } from "@/components/naturaleza/apps/AppPetroleo";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza/datos";

export const metadata: Metadata = {
  title: "Petróleo y gas: los lotes, el oleoducto y los territorios que cruzan",
  description: "Los lotes de petróleo y gas con contrato en el Perú y el Oleoducto Norperuano, en el mapa: quién los opera, cuántas comunidades indígenas tienen adentro y con qué áreas protegidas se superponen. Datos de Perupetro.",
  alternates: { canonical: urlCanonica("naturaleza", "/petroleo") },
};

export const revalidate = 3600;

interface Petroleo {
  consultado: string;
  fuente: { nombre: string; url: string };
  nota: string;
  totales: { lotes: number; ha: number; con_comunidades: number; comunidades: number; nativas: number; con_areas: number; operadores: number };
  lotes: { lote: string; operador: string | null; contrato: string | null; tipo: string | null; suscrito: string | null; zona: string | null; ha: number; lon: number; lat: number; nativas: number; campesinas: number; areas: { codigo: string; nombre: string }[]; focos: number; anillos: number[][] }[];
  oleoducto: { km: number; nativas_a_5km: number; tramos: { tramo: string; desde: string | null; hasta: string | null; km: number; nativas_a_5km: number; lineas: number[][] }[] };
}
const petroleo = petroleoJson as unknown as Petroleo;

/**
 * Petróleo y gas (v2, Fase 4): la app de mapa de los lotes con contrato y del Oleoducto Norperuano, con sus cruces con
 * comunidades indígenas y áreas protegidas. Los operadores son empresas. El sitio no tiene un registro de derrames.
 */
export default async function PetroleoYGas() {
  const base = await baseProducto("naturaleza");
  const t = petroleo.totales;
  const datos: DatosPetroleo = {
    lotes: petroleo.lotes.map((l) => ({ lote: l.lote, operador: l.operador, contrato: l.contrato, zona: l.zona, suscrito: l.suscrito, ha: hectareas(l.ha), haN: l.ha, lon: l.lon, lat: l.lat, nativas: l.nativas, campesinas: l.campesinas, areas: l.areas, focos: l.focos, anillos: l.anillos })),
    oleoducto: { km: petroleo.oleoducto.km, nativas: petroleo.oleoducto.nativas_a_5km, tramos: petroleo.oleoducto.tramos.map((x) => ({ tramo: x.tramo, desde: x.desde, hasta: x.hasta, km: x.km, nativas: x.nativas_a_5km, lineas: x.lineas })) },
    cifras: [
      { valor: numero(t.lotes), etiqueta: `lotes con contrato: ${hectareas(t.ha)}`, tono: "acento", ir: "lotes" },
      { valor: numero(t.comunidades), etiqueta: `comunidades indígenas dentro de ${numero(t.con_comunidades)} lotes`, tono: "fuego", ir: "resumen" },
      { valor: numero(t.con_areas), etiqueta: "lotes sobre un área protegida", tono: "oro", ir: "areas" },
    ],
    fuente: petroleo.fuente,
    nota: "Información referencial, según Perupetro.",
    consultado: fechaCorta(petroleo.consultado),
    ayer: new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10),
  };
  return <AppPetroleo datos={datos} base={base} />;
}
