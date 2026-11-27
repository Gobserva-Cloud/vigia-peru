import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Satellite } from "lucide-react";
import { MapaPixeles } from "@/components/naturaleza/MapaPixeles";
import { BarraCuadros, FuenteDato, Puerta } from "@/components/naturaleza/comun";
import { rutaEn } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes, mapa, mesCorto, nombreMes, rangoFechas } from "@/lib/naturaleza-datos";
import { resumenNaturaleza } from "@/lib/naturaleza-resumen";

export const metadata: Metadata = {
  title: { absolute: "Gobserva Naturaleza: el bosque que se pierde hoy en el Perú" },
  alternates: { canonical: "https://naturaleza.gobserva.cloud/" },
};

export const revalidate = 3600;

/**
 * La portada de Gobserva Naturaleza (2026-11-27): el Perú en cuadros con las alertas de pérdida de bosque de Geobosques de
 * 2026, mes a mes, y las de la última entrega parpadeando; dónde se pierde ahora (los distritos con más alertas, cada uno
 * con su enlace al satélite) y las puertas a lo demás.
 */
export default function PortadaNaturaleza() {
  const base = baseProducto("naturaleza");
  const u = alertas.ultima;
  const a = alertas.anio;
  const r = resumenNaturaleza();
  const cuadros = mapa.alertas.meses.map((m) => {
    const n = Number(m.mes.slice(5, 7));
    return { corto: mesCorto(n), largo: `${nombreMes(n)} de ${m.mes.slice(0, 4)}`, valor: m.alertas, capa: m.capa };
  });
  const ultimaPorDep = new Map(u.por_departamento.map((d) => [d.ubigeo, d.alertas]));
  const departamentos = a.por_departamento.map((d) => ({ codigo: Number(d.ubigeo), nombre: d.nombre, total: d.alertas, ultima: ultimaPorDep.get(d.ubigeo) ?? 0 }));
  const top = u.por_departamento.slice(0, 3).map((d) => d.nombre);
  const lugares = u.distritos.slice(0, 6);
  const maxLugar = Math.max(...lugares.map((l) => l.alertas));

  return (
    <div className="container-page pb-12 pt-5 sm:pt-8">
      <section aria-labelledby="nat-t">
        <h1 id="nat-t" className="text-balance font-display text-cifra font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-titulo lg:text-vitrina">
          El bosque que se pierde hoy
        </h1>
        <p className="mt-2 max-w-[62ch] text-cuerpo leading-relaxed text-inkSoft">
          <b className="font-semibold text-ink">{numero(u.alertas)} alertas</b> de pérdida de bosque {rangoFechas(u.desde, u.hasta)}, la última entrega de Geobosques.
        </p>

        <MapaPixeles
          className="mt-5"
          grilla={mapa.grilla}
          celdas={mapa.celdas}
          departamento={mapa.departamento}
          bosque={mapa.bosque}
          cuadros={cuadros}
          ultima={{ capa: mapa.alertas.ultima.capa, etiqueta: rangoFechas(u.desde, u.hasta) }}
          departamentos={departamentos}
          unidad="alertas"
          descripcion={`Mapa del Perú en cuadros: el bosque amazónico en verde y, en tierra, los cuadros con alertas de pérdida de bosque de ${a.anio}. La mayoría de la última entrega cae en ${top.join(", ")}.`}
          enlaceDepartamento={rutaEn(base, "/deforestacion?departamento={codigo}#distritos")}
          ranking={u.por_departamento.slice(0, 3).map((d) => ({ codigo: Number(d.ubigeo), nombre: d.nombre, valor: d.alertas }))}
          rankingTitulo="Dónde más, en la última entrega"
        >
          <Link
            href={rutaEn(base, "/satelite")}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-granate px-5 text-cuerpo font-bold text-paper transition-colors duration-rapido hover:bg-granate-700"
          >
            <Satellite size={18} aria-hidden /> Míralo desde el satélite
          </Link>
          <Link href={rutaEn(base, "/deforestacion")} className="mt-1 flex min-h-11 items-center justify-center gap-1.5 text-dato font-semibold text-granate hover:underline">
            Las cifras por región y distrito <ArrowRight size={15} aria-hidden />
          </Link>
        </MapaPixeles>
        <FuenteDato className="mt-4" nombre="Geobosques, Ministerio del Ambiente" url={alertas.fuente.url} fecha={diaMes(u.hasta)} />
      </section>

      <section aria-labelledby="ahora-t" className="mt-12">
        <h2 id="ahora-t" className="font-display text-seccion font-bold leading-tight text-ink sm:text-cifra">
          Dónde se pierde ahora
        </h2>
        <p className="mt-1 max-w-[62ch] text-dato text-inkSoft">Los distritos con más alertas en la última entrega. Cada uno se puede ver con imagen de satélite de 30 m, antes y ahora.</p>
        <ol className="mt-4 divide-y divide-line border-y border-line">
          {lugares.map((l, i) => (
            <li key={l.ubigeo}>
              <Link
                href={rutaEn(base, `/satelite?lugar=${l.ubigeo}`)}
                className="group grid min-h-16 grid-cols-[1.5rem_minmax(0,1fr)_auto_2.75rem] items-center gap-3 py-2.5 sm:grid-cols-[1.5rem_minmax(0,1fr)_8rem_auto_2.75rem]"
              >
                <span aria-hidden className="text-right font-display text-bloque font-bold tabular-nums text-mute">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate text-cuerpo font-semibold text-ink group-hover:text-granate">{l.distrito}</span>
                  <span className="block truncate text-meta text-inkSoft">
                    {l.provincia}, {l.departamento}
                  </span>
                </span>
                <BarraCuadros valor={l.alertas} maximo={maxLugar} className="hidden sm:inline-flex" />
                <span className="text-right text-dato font-semibold tabular-nums text-ink">
                  {numero(l.alertas)}
                  <span className="block text-micro font-normal text-inkSoft">alertas</span>
                </span>
                <span aria-hidden className="grid h-11 w-11 place-items-center rounded-lg border border-line text-granate transition-colors duration-rapido group-hover:border-granate">
                  <Satellite size={16} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Más de la naturaleza del Perú" className="mt-12 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
        <Puerta
          href={rutaEn(base, "/satelite")}
          sprite="satelite"
          titulo="El satélite"
          cifra="Imagen de 30 m y alertas de ayer"
        />
        <Puerta
          href={rutaEn(base, "/deforestacion")}
          sprite="tocon"
          titulo="Deforestación"
          cifra={`${numero(a.alertas)} alertas en ${a.anio}`}
        />
        <Puerta
          href={rutaEn(base, "/areas-protegidas")}
          sprite="letrero"
          titulo="Áreas protegidas"
          cifra={r.anp ? `${numero(r.anp.areas)} áreas, ${numero(r.anp.conDeforestacion)} con deforestación adentro` : undefined}
        />
        <Puerta
          href={rutaEn(base, "/incendios")}
          sprite="fuego"
          titulo="Incendios"
          cifra={r.incendios ? `${numero(r.incendios.focos7d)} focos de calor en 7 días` : undefined}
        />
        <Puerta
          href={rutaEn(base, "/quien-incumple")}
          sprite="balanza"
          titulo="Quién incumple"
          cifra={r.sanciones ? `${numero(r.sanciones.total)} sanciones` : undefined}
        />
        <Puerta
          href={rutaEn(base, "/normas")}
          sprite="documento"
          titulo="Normas y metas"
          cifra={r.normas ? `${numero(r.normas.recientes)} normas ambientales recientes` : undefined}
        />
      </section>
    </div>
  );
}
