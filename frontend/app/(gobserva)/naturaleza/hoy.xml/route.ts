import { novedades } from "@/lib/naturaleza/hoy";

/**
 * «Lo último» como canal Atom (v2, Fase 5): una entrada por tema, con la misma cifra, la misma fecha de corte y la misma
 * fuente que la página /hoy. Cada entrada cambia de identificador cuando cambia la fecha de su dato, así el lector la
 * muestra como nueva. Sin cuenta y sin rastreo: es un archivo.
 */
export const revalidate = 3600;

const H = "https://naturaleza.gobserva.cloud";
const x = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function GET() {
  const lista = novedades();
  const ultima = lista.map((n) => n.fecha).sort().at(-1) ?? new Date().toISOString().slice(0, 10);
  const entradas = lista
    .map((n) => {
      const cuerpo = [`${n.titular}.`, ...n.datos.map((d) => `${d.texto}: ${d.valor}.`), ...(n.ojo ? [`Ojo: ${n.ojo}`] : []), `Fuente: ${n.fuente}.`].join(" ");
      return `  <entry>
    <id>${H}/hoy?ver=${x(n.clave)}&amp;al=${x(n.fecha)}</id>
    <title>${x(`${n.tema}: ${n.cifra} ${n.cuenta}`)}</title>
    <link href="${H}/hoy?ver=${x(n.clave)}"/>
    <updated>${x(n.fecha)}T12:00:00-05:00</updated>
    <category term="${x(n.tema)}"/>
    <summary>${x(cuerpo)}</summary>
  </entry>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="es-PE">
  <id>${H}/hoy.xml</id>
  <title>Gobserva Naturaleza: lo último</title>
  <subtitle>Lo más reciente de cada fuente oficial sobre la naturaleza del Perú, con su fecha de corte.</subtitle>
  <link href="${H}/hoy.xml" rel="self" type="application/atom+xml"/>
  <link href="${H}/hoy" rel="alternate" type="text/html"/>
  <updated>${x(ultima)}T12:00:00-05:00</updated>
  <author><name>Gobserva Naturaleza</name></author>
${entradas}
</feed>
`;
  return new Response(xml, { headers: { "content-type": "application/atom+xml; charset=utf-8", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
