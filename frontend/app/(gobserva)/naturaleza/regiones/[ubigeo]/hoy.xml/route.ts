import { alertas, rangoFechas } from "@/lib/naturaleza/datos";
import { region } from "@/lib/naturaleza/regiones";
import { incendios } from "@/lib/naturaleza/resumen";

/**
 * Lo último de una región como canal Atom (v2, Fase 5): la última entrega de alertas de bosque y los focos de calor de la
 * semana, con las mismas cifras y fechas de corte que su ficha. Cada entrada cambia de identificador cuando cambia la
 * fecha de su dato, así el lector la muestra como nueva.
 */
export const revalidate = 3600;

const H = "https://naturaleza.gobserva.cloud";
const x = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number) => v.toLocaleString("es-PE");

export async function GET(_: Request, props: { params: Promise<{ ubigeo: string }> }) {
  const params = await props.params;
  const r = /^\d{2}$/.test(params.ubigeo) ? region(params.ubigeo) : null;
  if (!r) return new Response("No hay una región con ese código.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const u = alertas.ultima;
  const url = `${H}/regiones/${r.ubigeo}`;
  const primero = r.distritos[0];
  const entradas = [
    {
      clave: "bosque",
      fecha: u.hasta,
      titulo: `${r.nombre}: ${n(r.alertasUltima)} alertas de pérdida de bosque, ${rangoFechas(u.desde, u.hasta)}`,
      cuerpo: `En lo que va de ${alertas.anio.anio} suma ${n(r.alertas)} alertas${r.puesto.alertas ? `, el puesto ${r.puesto.alertas} entre las 25 regiones` : ""}.${primero ? ` El distrito con más alertas del año es ${primero.nombre}, con ${n(primero.alertas)}.` : ""} Una alerta es un punto donde el satélite vio desaparecer el bosque, no una medida de hectáreas. Fuente: Geobosques, Ministerio del Ambiente.`,
    },
    {
      clave: "fuego",
      fecha: incendios.actualizado,
      titulo: `${r.nombre}: ${n(r.focos7d)} focos de calor en 7 días`,
      cuerpo: `${r.puesto.focos ? `Es el puesto ${r.puesto.focos} entre las 25 regiones esta semana. ` : ""}Un foco de calor no es un incendio confirmado: muchos son quemas agrícolas. Fuente: NASA FIRMS (VIIRS).`,
    },
  ];
  const ultima = entradas.map((e) => e.fecha).sort().at(-1)!;
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="es-PE">
  <id>${url}/hoy.xml</id>
  <title>Gobserva Naturaleza: lo último de ${x(r.nombre)}</title>
  <subtitle>Las alertas de bosque y los focos de calor de ${x(r.nombre)}, con su fecha de corte.</subtitle>
  <link href="${url}/hoy.xml" rel="self" type="application/atom+xml"/>
  <link href="${url}" rel="alternate" type="text/html"/>
  <updated>${x(ultima)}T12:00:00-05:00</updated>
  <author><name>Gobserva Naturaleza</name></author>
${entradas
  .map(
    (e) => `  <entry>
    <id>${url}?ver=${e.clave}&amp;al=${x(e.fecha)}</id>
    <title>${x(e.titulo)}</title>
    <link href="${url}"/>
    <updated>${x(e.fecha)}T12:00:00-05:00</updated>
    <summary>${x(e.cuerpo)}</summary>
  </entry>`,
  )
  .join("\n")}
</feed>
`;
  return new Response(xml, { headers: { "content-type": "application/atom+xml; charset=utf-8", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
