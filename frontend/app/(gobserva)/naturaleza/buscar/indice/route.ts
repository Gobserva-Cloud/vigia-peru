import { indice } from "@/lib/naturaleza/buscar";

/** El índice del buscador de la cabecera (/buscar/indice): se baja una vez, al abrir el buscador. */
export const revalidate = 3600;

export function GET() {
  return Response.json(indice(), { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
