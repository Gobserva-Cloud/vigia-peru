import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

export interface ItemRelacionado {
  icono: NombreIconoPixel;
  titulo: string;
  texto: string;
  href?: string;
}

/** «Alrededor y relacionado» de una ficha: filas con ícono, título y una frase; las que llevan a otra ficha son enlaces. */
export function Relacionado({ items, base }: { items: ItemRelacionado[]; base: string }) {
  return (
    <ul className="space-y-2">
      {items.map((x, i) => {
        const dentro = (
          <>
            <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-granate-50 text-granate">
              <IconoPixel nombre={x.icono} tamano={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-dato font-semibold text-ink">{x.titulo}</span>
              <span className="block text-micro leading-relaxed text-inkSoft">{x.texto}</span>
            </span>
            {x.href ? <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate" /> : null}
          </>
        );
        return (
          <li key={`${i}-${x.titulo}`}>
            {x.href ? (
              <Link href={rutaEn(base, x.href)} className="nat-boton flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2.5 hover:border-granate/50">
                {dentro}
              </Link>
            ) : (
              <div className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2.5">{dentro}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Lo que hay alrededor de un punto, en filas para `Relacionado` (de `aqui()`): distrito, área protegida, fuego, minería. */
export function alrededorDe(
  q: {
    distrito?: { ubigeo: string; nombre: string } | null;
    areaCercana?: { codigo: string; nombre: string; km: number; hacia: string } | null;
    focos: { n: number; masCercanoKm?: number | null };
    mineria: { sitios: number; cerca: { ha: number } };
  },
  desde: string,
  ha: (n: number) => string,
): ItemRelacionado[] {
  const n = (v: number) => v.toLocaleString("es-PE");
  return [
    q.areaCercana
      ? { icono: "areas", titulo: q.areaCercana.nombre, texto: q.areaCercana.km < 1 ? "Área protegida en este mismo lugar." : `El área protegida más cercana, a unos ${n(q.areaCercana.km)} km hacia el ${q.areaCercana.hacia}.`, href: `/areas-protegidas/${q.areaCercana.codigo}?desde=${desde}` }
      : { icono: "areas", titulo: "Sin área protegida cerca", texto: "El SERNANP no registra ninguna alrededor." },
    { icono: "incendios", titulo: q.focos.n ? `${n(q.focos.n)} focos de calor a 25 km` : "Sin focos de calor a 25 km", texto: q.focos.n ? `En los últimos 7 días; el más cercano, a ${q.focos.masCercanoKm?.toLocaleString("es-PE")} km del centro.` : "El satélite no vio fuego cerca en los últimos 7 días.", href: q.focos.n ? `/incendios?desde=${desde}` : undefined },
    { icono: "mineria", titulo: q.mineria.sitios ? `${n(q.mineria.sitios)} sitios de minería ilegal a 25 km` : q.mineria.cerca.ha ? "Minería cerca" : "Sin minería registrada cerca", texto: q.mineria.cerca.ha ? `El satélite ve unas ${ha(q.mineria.cerca.ha)} de minería a unos 25 km a la redonda (Amazon Mining Watch).` : "El SERNANP no registra sitios a 25 km, y Amazon Mining Watch, que mide la Amazonía, no ve minería cerca.", href: q.mineria.sitios || q.mineria.cerca.ha ? `/mineria-ilegal?desde=${desde}` : undefined },
  ];
}
