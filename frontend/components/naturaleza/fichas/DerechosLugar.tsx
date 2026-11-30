import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { derechosDe } from "@/lib/naturaleza/derechos-lugar";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";
import { Caja } from "../piezas/ui";
import { hectareas } from "../marco/comun";

/**
 * «Quién tiene derechos aquí» (v2): en la ficha de una región, una provincia o un distrito, lo que dicen los registros
 * de comunidades, convenios de conservación, concesiones forestales, concesiones mineras y lotes de petróleo. Cada
 * tarjeta abre su mapa. Tener un derecho no es una falta: dice quién puede hacer qué, no qué pasó. Server-safe.
 */
export function DerechosLugar({ ubigeo, lugar, base, desde, className }: { ubigeo: string; lugar: string; base: string; desde: string; className?: string }) {
  const d = derechosDe(ubigeo);
  const tarjetas: { icono: NombreIconoPixel; valor: string; titulo: string; texto: string; href: string; vacio: boolean }[] = [
    {
      icono: "lugar",
      valor: numero(d.comunidades.n),
      titulo: d.comunidades.n === 1 ? "comunidad indígena" : "comunidades indígenas",
      texto: d.comunidades.n ? `${numero(d.comunidades.nativas)} nativas y ${numero(d.comunidades.campesinas)} campesinas: ${hectareas(d.comunidades.ha)}.${d.comunidades.conAlerta ? ` ${numero(d.comunidades.conAlerta)} con fuego o minería adentro.` : ""}` : "El registro del Ministerio de Cultura no trae ninguna aquí.",
      href: `/territorios-indigenas?desde=${desde}`,
      vacio: !d.comunidades.n,
    },
    {
      icono: "areas",
      valor: numero(d.convenios.vigentes),
      titulo: d.convenios.vigentes === 1 ? "convenio de conservación vigente" : "convenios de conservación vigentes",
      texto: d.convenios.n ? `De ${numero(d.convenios.n)} firmados con el Programa Bosques.${d.convenios.vigentes ? ` Comprometen ${hectareas(d.convenios.ha)} de bosque.` : ""}` : "Ninguna comunidad de aquí firmó un convenio con el Programa Bosques.",
      href: `/territorios-indigenas?p=convenios&desde=${desde}`,
      vacio: !d.convenios.n,
    },
    ...(d.forestales
      ? [
          {
            icono: "deforestacion" as const,
            valor: numero(d.forestales.n),
            titulo: d.forestales.n === 1 ? "concesión forestal" : "concesiones forestales",
            texto: d.forestales.n ? `${hectareas(d.forestales.ha)} de bosque público: ${numero(d.forestales.maderables)} para madera y ${numero(d.forestales.conservacion)} de conservación.` : "El SERFOR no registra concesiones forestales en esta región.",
            href: `/concesiones-forestales?p=regiones&desde=${desde}`,
            vacio: !d.forestales.n,
          },
        ]
      : []),
    ...(d.mineras
      ? [
          {
            icono: "mineria" as const,
            valor: numero(d.mineras.tituladas),
            titulo: d.mineras.tituladas === 1 ? "concesión minera titulada" : "concesiones mineras tituladas",
            texto: d.mineras.tituladas + d.mineras.enTramite ? `${hectareas(d.mineras.tituladasHa)}, más ${numero(d.mineras.enTramite)} petitorios en trámite. Una concesión es un derecho, no una mina en operación.` : "El catastro del INGEMMET no registra concesiones mineras aquí.",
            href: `/mineria-ilegal?p=concesiones&desde=${desde}`,
            vacio: !(d.mineras.tituladas + d.mineras.enTramite),
          },
        ]
      : []),
    ...(d.lotes
      ? [
          {
            icono: "satelite" as const,
            valor: numero(d.lotes.n),
            titulo: d.lotes.n === 1 ? "lote de petróleo o gas" : "lotes de petróleo o gas",
            // recorte: hasta seis nombres de lote; el mapa los trae todos.
            texto: d.lotes.n ? `${hectareas(d.lotes.ha)}: lotes ${d.lotes.nombres.slice(0, 6).join(", ")}${d.lotes.nombres.length > 6 ? " y más" : ""}.${d.lotes.comunidades ? ` ${numero(d.lotes.comunidades)} comunidades tienen su centro adentro.` : ""}` : "Perupetro no tiene lotes con contrato en esta región.",
            href: `/petroleo?desde=${desde}`,
            vacio: !d.lotes.n,
          },
        ]
      : []),
  ];
  return (
    <Caja className={className} icono="quien" titulo={`Quién tiene derechos en ${lugar}`} meta="Lo que dicen los registros oficiales. Tener un derecho no es una falta: dice quién puede hacer qué, no qué pasó.">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tarjetas.map((t) => (
          <li key={t.titulo} className="min-w-0">
            <Link href={rutaEn(base, t.href)} className={`nat-boton flex h-full items-start gap-3 rounded-2xl border border-line p-4 hover:border-granate/50 ${t.vacio ? "bg-paper" : "bg-paperSoft"}`}>
              <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${t.vacio ? "bg-paperDeep text-mute" : "bg-granate-50 text-granate"}`}>
                <IconoPixel nombre={t.icono} tamano={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-cifra font-bold leading-none tabular-nums text-ink">{t.valor}</span>
                <span className="mt-1 block text-dato font-semibold leading-snug text-ink">{t.titulo}</span>
                <span className="mt-1 block text-micro leading-relaxed text-inkSoft">{t.texto}</span>
              </span>
              <IconoPixel nombre="flecha" tamano={12} className="mt-1 shrink-0 text-granate" />
            </Link>
          </li>
        ))}
      </ul>
      {ubigeo.length > 2 ? <p className="mt-3 text-micro leading-relaxed text-inkSoft">Las concesiones forestales y los lotes de petróleo sólo se saben por región: están en la ficha de la región.</p> : null}
    </Caja>
  );
}
