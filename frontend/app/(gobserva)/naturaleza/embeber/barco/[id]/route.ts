import { tarjetaHtml } from "@/lib/naturaleza/embeber";
import { fichasBarcos, nombreBandera } from "@/lib/naturaleza/mar";

/** La tarjeta de un barco de pesca para insertar en otra web (lib/naturaleza/embeber.ts). Sólo la nave. */
export const revalidate = 86400;

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const f = /^\d+$/.test(id) ? fichasBarcos.fichas.find((x) => x.id === Number(id)) : null;
  if (!f) return new Response("No existe ese barco.", { status: 404 });
  const n = (v: number) => v.toLocaleString("es-PE");
  return tarjetaHtml({
    titulo: f.nombre ?? "Barco de pesca sin nombre",
    bajada: `Barco de pesca de ${nombreBandera(f.bandera ?? "SIN")}. Lo que su señal dejó ver en doce meses frente al Perú.`,
    cifras: [
      { valor: `${n(f.horas_dentro)} h`, etiqueta: "de pesca dentro de las 200 millas" },
      { valor: `${n(f.horas_franja)} h`, etiqueta: "en la franja de alta mar de afuera" },
      { valor: n(f.encuentros.total), etiqueta: "encuentros con otro barco en altamar" },
      { valor: n(f.apagones.total), etiqueta: "vacíos de más de 12 horas en su señal" },
    ],
    ruta: `/mar/barcos/${f.id}`,
    fuente: "Powered by Global Fishing Watch (CC BY-NC)",
  });
}
