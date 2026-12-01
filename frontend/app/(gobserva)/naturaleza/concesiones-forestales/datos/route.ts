import titularesJson from "@/data/naturaleza/concesiones_titulares.json";
import { concesiones } from "@/lib/naturaleza/concesiones";
import { sancionados } from "@/lib/naturaleza/empresas";

/**
 * Las concesiones forestales para el mapa: una por fila, compactas, con su contorno. La app las pide al abrirse, para que
 * la página no cargue medio mega de entrada. Datos públicos del SERFOR.
 *
 * Quién la tiene (2026-12-01, el usuario: «por concesión, por persona, por empresa»):
 *   titulares     [id, nombre, «e» empresa o «p» persona, concesiones, ha] del visor del SERFOR (concesiones_titulares.py):
 *                 las personas con el apellido materno tapado, como en Vigía; nunca su documento ni su RUC.
 *   porConcesion  {id de la concesión: id del titular}.
 *   sanciones     [id de la concesión, clave de la ficha de sanciones, sanciones del OSINFOR] cuando el OSINFOR sancionó a
 *                 una persona jurídica con el código del contrato.
 */
export const revalidate = 86400;

const norma = (s: string | null | undefined) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const tit = titularesJson as unknown as { titulares: [number, string, "e" | "p", number, number][]; por_concesion: Record<string, number> };

export function GET() {
  const porContrato = new Map<string, number[]>();
  for (const f of concesiones.concesiones) {
    const k = norma(f[2]);
    if (k.length >= 6) porContrato.set(k, [...(porContrato.get(k) ?? []), f[0]]);
  }
  const sanciones: [number, string, number][] = [];
  const vistos = new Set<number>();
  for (const s of sancionados()) {
    const osinfor = s.hechos.filter((h) => h.fuente === "osinfor");
    for (const h of osinfor)
      for (const id of porContrato.get(norma(h.permiso?.codigo)) ?? []) {
        if (vistos.has(id)) continue;
        vistos.add(id);
        sanciones.push([id, s.clave, osinfor.length]);
      }
  }
  return Response.json(
    { filas: concesiones.concesiones, titulares: tit.titulares, porConcesion: tit.por_concesion, sanciones },
    { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } },
  );
}
