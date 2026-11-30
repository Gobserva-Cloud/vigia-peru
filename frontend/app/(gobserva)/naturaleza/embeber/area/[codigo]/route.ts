import { hectareas } from "@/components/naturaleza/marco/comun";
import { tarjetaHtml } from "@/lib/naturaleza/embeber";
import { anp } from "@/lib/naturaleza/resumen";

/** La tarjeta de un área protegida para insertar en otra web (lib/naturaleza/embeber.ts). */
export const revalidate = 3600;

export async function GET(_req: Request, props: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await props.params;
  const a = anp.areas.find((x) => x.codigo === codigo);
  if (!a) return new Response("No existe esa área protegida.", { status: 404 });
  const d = a.deforestacion;
  return tarjetaHtml({
    titulo: a.nombre,
    bajada: `${a.categoria}. ${a.departamentos.join(", ")}.`,
    cifras: [
      { valor: hectareas(a.hectareas), etiqueta: "de superficie protegida" },
      { valor: d ? hectareas(d.ha) : "Sin dato", etiqueta: "de bosque perdido adentro desde 2001" },
      { valor: (a.mineria_ilegal ?? 0).toLocaleString("es-PE"), etiqueta: "sitios de minería ilegal adentro" },
      { valor: a.fecha_norma ? a.fecha_norma.slice(0, 4) : "Sin dato", etiqueta: "año en que se creó" },
    ],
    ruta: `/areas-protegidas/${a.codigo}`,
    fuente: "SERNANP y Geobosques",
  });
}
