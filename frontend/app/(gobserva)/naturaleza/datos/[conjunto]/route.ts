import { CONJUNTOS, aCsv } from "@/lib/naturaleza-conjuntos";

/**
 * La descarga en CSV de un conjunto de datos de Gobserva Naturaleza (/datos/alertas-por-distrito). Sin extensión en la
 * ruta: el middleware no reescribe al producto las rutas con extensión, y en el subdominio daría 404; el nombre del archivo
 * va en la cabecera.
 */
export const revalidate = 3600;

export function generateStaticParams() {
  return CONJUNTOS.map((c) => ({ conjunto: c.clave }));
}

export function GET(_req: Request, { params }: { params: { conjunto: string } }) {
  const c = CONJUNTOS.find((x) => x.clave === params.conjunto);
  if (!c) return new Response("No existe ese conjunto de datos.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(aCsv(c), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="gobserva-naturaleza-${c.clave}.csv"`,
      "cache-control": "public, max-age=3600",
    },
  });
}
