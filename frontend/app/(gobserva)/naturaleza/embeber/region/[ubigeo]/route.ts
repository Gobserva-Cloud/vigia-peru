import { hectareas } from "@/components/naturaleza/marco/comun";
import { alertas } from "@/lib/naturaleza/datos";
import { tarjetaHtml } from "@/lib/naturaleza/embeber";
import { region } from "@/lib/naturaleza/regiones";

/** La tarjeta de una región para insertar en otra web (lib/naturaleza/embeber.ts). */
export const revalidate = 3600;

export async function GET(_req: Request, props: { params: Promise<{ ubigeo: string }> }) {
  const { ubigeo } = await props.params;
  const r = /^\d{2}$/.test(ubigeo) ? region(ubigeo) : null;
  if (!r) return new Response("No existe esa región.", { status: 404 });
  const n = (v: number) => v.toLocaleString("es-PE");
  return tarjetaHtml({
    titulo: r.nombre,
    bajada: "Bosque, fuego, minería y áreas protegidas, con datos públicos.",
    cifras: [
      { valor: n(r.alertas), etiqueta: `alertas de pérdida de bosque en ${alertas.anio.anio}` },
      { valor: n(r.focos7d), etiqueta: "focos de calor en 7 días" },
      { valor: hectareas(r.mineriaHa), etiqueta: "de minería vista por el satélite" },
      { valor: n(r.areas.length), etiqueta: "áreas protegidas" },
    ],
    ruta: `/regiones/${r.ubigeo}`,
    fuente: "Geobosques, NASA FIRMS, Amazon Mining Watch y SERNANP",
  });
}
