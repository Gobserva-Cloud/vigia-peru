import votacionesJson from "@/data/naturaleza/votaciones.json";
import { CONJUNTOS } from "@/lib/naturaleza-conjuntos";
import { LEYES_DETALLE } from "@/lib/naturaleza-leyes";
import { metas } from "@/lib/naturaleza-resumen";

/**
 * El catálogo de Gobserva Naturaleza en JSON (/datos/catalogo): qué conjuntos hay y cómo pedirlos, y las leyes clave con
 * su resumen, sus puntos, su línea de tiempo, sus conexiones y sus votaciones. Pensado para programas y agentes (la base de
 * un MCP): con esto un agente sabe qué puede consultar. CORS abierto: son datos públicos.
 */
export const revalidate = 3600;

const H = "https://naturaleza.gobserva.cloud";
const votaciones = votacionesJson as unknown as { leyes: { ley: string; votaciones: { id: string; fecha: string; etapa: string; organo: string; aprobado: boolean; resultado: unknown; fuente: { url: string } }[] }[] };

export function GET() {
  return Response.json(
    {
      nombre: "Gobserva Naturaleza",
      que: "Datos abiertos sobre los bosques, la minería, las áreas protegidas, los incendios, las sanciones y las leyes ambientales del Perú.",
      como_usar: "Cada conjunto se pide en /datos/{clave}?formato=json (con limite y desde para paginar) o en CSV sin parámetros. Cita siempre la fuente original de cada conjunto.",
      conjuntos: CONJUNTOS.map((c) => ({
        clave: c.clave,
        titulo: c.titulo,
        tema: c.tema,
        que: c.que,
        fuente: c.fuente,
        licencia: c.licencia,
        fecha: c.fecha,
        columnas: c.columnas,
        filas: c.filas().length,
        json: `${H}/datos/${c.clave}?formato=json`,
        csv: `${H}/datos/${c.clave}`,
      })),
      leyes: LEYES_DETALLE.map((d) => {
        const l = metas.leyes.find((x) => x.numero === d.numero);
        return {
          clave: d.clave,
          numero: d.numero,
          nombre: l?.nombre,
          fecha: l?.fecha,
          texto_oficial: l?.url,
          pagina: `${H}/normas/ley/${d.clave}`,
          en_breve: d.en_breve,
          puntos_clave: d.claves,
          linea_de_tiempo: d.hitos,
          conexiones: d.red,
          votaciones: (votaciones.leyes.find((v) => `Ley ${v.ley}` === d.numero)?.votaciones ?? []).map((v) => ({ id: v.id, fecha: v.fecha, etapa: v.etapa, organo: v.organo, aprobado: v.aprobado, resultado: v.resultado, fuente: v.fuente.url })),
        };
      }),
    },
    { headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=3600" } },
  );
}
