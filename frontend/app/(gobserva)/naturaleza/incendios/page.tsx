import type { Metadata } from "next";
import { Capitulo } from "@/components/naturaleza/Capitulo";
import Link from "next/link";
import { Satellite } from "lucide-react";
import { MapaPixeles } from "@/components/naturaleza/MapaPixeles";
import { BarraCuadros, FuenteDato, Pestanas } from "@/components/naturaleza/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes, mapa } from "@/lib/naturaleza-datos";
import { capaDePuntos } from "@/lib/naturaleza-grilla";
import { incendios } from "@/lib/naturaleza-resumen";

type Params = { ver?: string };

export const metadata: Metadata = {
  title: "Incendios y focos de calor",
  description: "Los focos de calor que vieron los satélites de la NASA en el Perú en los últimos 7 días, por día, por región y dentro de las áreas protegidas.",
  alternates: { canonical: urlCanonica("naturaleza", "/incendios") },
};

export const revalidate = 3600;

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/**
 * Incendios (Gobserva Naturaleza): los focos de calor VIIRS de NASA FIRMS de 7 días, día por día en el mapa en cuadros, y
 * por región y por área protegida en pestañas.
 */
export default function Incendios({ searchParams }: { searchParams?: Params }) {
  const base = baseProducto("naturaleza");
  const ver = searchParams?.ver === "areas" ? "areas" : "regiones";
  const ruta = rutaEn(base, "/incendios");
  const i = incendios;

  // Un cuadro de tiempo por día: los focos de ese día en la grilla.
  const porDia = new Map<string, { lat: number; lon: number }[]>();
  for (const f of i.focos_7d) porDia.set(f.fecha, [...(porDia.get(f.fecha) ?? []), f]);
  const dias = i.por_dia.filter((d) => porDia.has(d.fecha));
  const cuadros = dias.map((d) => {
    const fecha = new Date(`${d.fecha}T12:00:00Z`);
    return { corto: String(fecha.getUTCDate()), largo: `${DIAS[fecha.getUTCDay()]} ${diaMes(d.fecha)}`, valor: d.n, capa: capaDePuntos(porDia.get(d.fecha) ?? []) };
  });
  const codigos = new Map(alertas.anio.por_departamento.map((d) => [d.nombre, Number(d.ubigeo)]));
  const departamentos = i.por_departamento_7d.map((d) => ({ codigo: Number(d.ubigeo) || codigos.get(d.departamento) || 0, nombre: d.departamento, total: d.n }));
  const maxDep = Math.max(1, ...i.por_departamento_7d.map((d) => d.n));
  const maxAnp = Math.max(1, ...i.por_anp_7d.map((d) => d.n));

  return (
    <div className="container-page pb-12 pt-5 sm:pt-8">
      <Capitulo
        migas={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Incendios" }]}
        icono="incendios"
        titulo="Cuando el bosque arde."
        cifras={[{ valor: numero(i.total_24h), etiqueta: "focos de calor en 24 horas", tono: "fuego" }, { valor: numero(i.total_7d), etiqueta: "en los últimos 7 días" }, { valor: numero(i.dentro_de_anp_7d), etiqueta: "dentro de áreas protegidas" }]}
        pie={<>NASA FIRMS, satélites VIIRS.</>}
        escena="fuego"
        bajada={
          <>
            En los últimos 7 días los satélites de la NASA vieron <b className="font-semibold text-ink">{numero(i.total_7d)} focos de calor</b> en el Perú,{" "}
        {numero(i.total_24h)} en las últimas 24 horas y {numero(i.dentro_de_anp_7d)} dentro de áreas protegidas. {i.nota}
          </>
        }
      />

      <MapaPixeles
        className="mt-5"
        grilla={mapa.grilla}
        celdas={mapa.celdas}
        departamento={mapa.departamento}
        bosque={mapa.bosque}
        cuadros={cuadros}
        departamentos={departamentos}
        unidad="focos"
        tono="fuego"
        descripcion={`Mapa del Perú en cuadros con los focos de calor de los últimos 7 días, día por día. La mayoría cae en ${i.por_departamento_7d
          .slice(0, 3)
          .map((d) => d.departamento)
          .join(", ")}.`}
        ranking={departamentos.slice(0, 3).map((d) => ({ codigo: d.codigo, nombre: d.nombre, valor: d.total }))}
        rankingTitulo="Dónde más, en 7 días"
      >
        <Link
          href={rutaEn(base, "/satelite?capa=focos")}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-granate px-5 text-cuerpo font-bold text-paper transition-colors duration-rapido hover:bg-granate-700"
        >
          <Satellite size={18} aria-hidden /> Verlos sobre el satélite
        </Link>
      </MapaPixeles>

      <div className="mt-10">
        <Pestanas
          etiqueta="Dónde"
          activa={ver}
          items={[
            { clave: "regiones", texto: "Por región", href: ruta },
            { clave: "areas", texto: "En áreas protegidas", href: `${ruta}?ver=areas` },
          ]}
        />
        {ver === "regiones" ? (
          <ol className="mt-3 divide-y divide-line border-y border-line">
            {i.por_departamento_7d.slice(0, 10).map((d, k) => (
              <li key={d.departamento} className="grid min-h-12 grid-cols-[1.5rem_minmax(0,1fr)_auto_4rem] items-center gap-3 py-2">
                <span aria-hidden className="text-right text-dato font-bold tabular-nums text-mute">{k + 1}</span>
                <span className="truncate text-dato font-semibold text-ink">{d.departamento}</span>
                <BarraCuadros valor={d.n} maximo={maxDep} color="--nat-fuego" />
                <span className="text-right text-dato font-semibold tabular-nums text-ink">{numero(d.n)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <ol className="mt-3 divide-y divide-line border-y border-line">
            {i.por_anp_7d.slice(0, 10).map((d, k) => (
              <li key={d.codigo}>
                <Link
                  href={rutaEn(base, `/areas-protegidas/${d.codigo}`)}
                  className="grid min-h-12 grid-cols-[1.5rem_minmax(0,1fr)_auto_4rem] items-center gap-3 py-2 hover:bg-paperSoft"
                >
                  <span aria-hidden className="text-right text-dato font-bold tabular-nums text-mute">{k + 1}</span>
                  <span className="truncate text-dato font-semibold text-ink">{d.nombre}</span>
                  <BarraCuadros valor={d.n} maximo={maxAnp} color="--nat-fuego" />
                  <span className="text-right text-dato font-semibold tabular-nums text-ink">{numero(d.n)}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
      <FuenteDato className="mt-4" nombre={i.fuente.nombre} url={i.fuente.url} fecha={`${diaMes(i.ultimo_foco.slice(0, 10))}, ${i.ultimo_foco.slice(11)}`} />
      {i.fuente.historico ? (
        <p className="mt-1 text-meta text-inkSoft">
          El registro histórico de incendios forestales está en{" "}
          <a href={i.fuente.historico.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
            {i.fuente.historico.nombre}
          </a>
          .
        </p>
      ) : null}
    </div>
  );
}
