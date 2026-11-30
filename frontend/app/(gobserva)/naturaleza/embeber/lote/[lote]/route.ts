import { hectareas } from "@/components/naturaleza/marco/comun";
import { tarjetaHtml } from "@/lib/naturaleza/embeber";
import { etapa, lote as buscarLote } from "@/lib/naturaleza/petroleo";

/** La tarjeta de un lote de petróleo o gas para insertar en otra web (lib/naturaleza/embeber.ts). */
export const revalidate = 86400;

export async function GET(_req: Request, props: { params: Promise<{ lote: string }> }) {
  const params = await props.params;
  const l = buscarLote(decodeURIComponent(params.lote));
  if (!l) return new Response("No existe ese lote.", { status: 404 });
  const n = (v: number) => v.toLocaleString("es-PE");
  return tarjetaHtml({
    titulo: `Lote ${l.lote}`,
    bajada: `${l.operador ?? "Lote de petróleo o gas"}. ${etapa(l.contrato) ?? "Contrato"}${l.zona ? `, ${l.zona.toLowerCase()}` : ""}.`,
    cifras: [
      { valor: hectareas(l.ha), etiqueta: "mide el lote" },
      { valor: n(l.nativas + l.campesinas), etiqueta: "comunidades indígenas con su centro adentro" },
      { valor: n(l.areas.length), etiqueta: "áreas protegidas que se cruzan" },
      { valor: n(l.focos), etiqueta: "focos de calor adentro, en 7 días" },
    ],
    ruta: `/petroleo/lotes/${encodeURIComponent(l.lote)}`,
    fuente: "Perupetro, SERNANP, Ministerio de Cultura y NASA FIRMS",
  });
}
