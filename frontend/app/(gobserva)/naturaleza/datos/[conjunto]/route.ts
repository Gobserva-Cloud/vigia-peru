import { CONJUNTOS, aCsv } from "@/lib/naturaleza-conjuntos";

/**
 * Un conjunto de datos de Gobserva Naturaleza (/datos/alertas-por-distrito): en CSV para descargar (por defecto) o en JSON
 * (`?formato=json`, con `?limite=` y `?desde=` para paginar) para programas y agentes: es la base de las herramientas del
 * MCP. Sin extensión en la ruta: el middleware no reescribe al producto las rutas con extensión, y en el subdominio daría
 * 404; el nombre del archivo va en la cabecera. CORS abierto: son datos públicos.
 */
export const revalidate = 3600;

const CORS = { "access-control-allow-origin": "*", "cache-control": "public, max-age=3600" };

export async function GET(req: Request, props: { params: Promise<{ conjunto: string }> }) {
  const params = await props.params;
  const c = CONJUNTOS.find((x) => x.clave === params.conjunto);
  if (!c) {
    return Response.json({ error: "No existe ese conjunto de datos.", conjuntos: CONJUNTOS.map((x) => x.clave) }, { status: 404, headers: CORS });
  }
  const q = new URL(req.url).searchParams;
  if (q.get("formato") === "json") {
    const todas = c.filas();
    const desde = Math.max(0, Number(q.get("desde")) || 0);
    const limite = Math.min(5000, Math.max(1, Number(q.get("limite")) || 1000));
    const filas = todas.slice(desde, desde + limite).map((f) => Object.fromEntries(c.columnas.map((col, i) => [col, f[i] ?? null])));
    return Response.json(
      { conjunto: c.clave, titulo: c.titulo, tema: c.tema, que: c.que, fuente: c.fuente, licencia: c.licencia, fecha: c.fecha, columnas: c.columnas, total: todas.length, desde, filas },
      { headers: CORS },
    );
  }
  return new Response(aCsv(c), {
    headers: { ...CORS, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="gobserva-naturaleza-${c.clave}.csv"` },
  });
}
