import { derechosDe } from "@/lib/naturaleza/derechos-lugar";
import type { Metadata } from "next";
import incendiosHistoriaJson from "@/data/naturaleza/incendios_historia.json";
import mineriaHistoriaJson from "@/data/naturaleza/mineria_historia.json";
import { Comparador, type Comparable, type Medida } from "@/components/naturaleza/apps/Comparador";
import { Tablero } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { perdidaDe, perdidaHa } from "@/lib/naturaleza/bosque";
import { aqui } from "@/lib/naturaleza/aqui";
import { alertas } from "@/lib/naturaleza/datos";
import { distritos } from "@/lib/naturaleza/distritos";
import { especiesDeArea, especiesDeRegion } from "@/lib/naturaleza/especies";
import { regiones } from "@/lib/naturaleza/regiones";
import { anp } from "@/lib/naturaleza/resumen";

export const metadata: Metadata = {
  title: "Comparar dos regiones, dos distritos o dos áreas protegidas",
  description: "Dos lugares del Perú lado a lado, con las mismas medidas: bosque perdido, alertas, minería, focos de calor, áreas protegidas, sanciones y especies.",
  alternates: { canonical: urlCanonica("naturaleza", "/regiones/comparar") },
};

export const revalidate = 3600;

const incendiosHistoria = incendiosHistoriaJson as unknown as { anios: number[]; departamentos: { ubigeo: string; focos: number[] }[] };
const mineriaHistoria = mineriaHistoriaJson as unknown as { anios: number[]; departamentos: { ubigeo: string; ha: number[] }[] };

type Tipo = "region" | "distrito" | "area";
const TIPOS: { clave: Tipo; texto: string; singular: string; ruta: string }[] = [
  { clave: "region", texto: "Dos regiones", singular: "región", ruta: "/regiones/" },
  { clave: "distrito", texto: "Dos distritos", singular: "distrito", ruta: "/distritos/" },
  { clave: "area", texto: "Dos áreas protegidas", singular: "área protegida", ruta: "/areas-protegidas/" },
];

/**
 * Comparar (Gobserva Naturaleza): dos regiones, dos distritos o dos áreas protegidas, lado a lado con las mismas medidas.
 * «?a=17&b=25» abre con esas dos regiones, como siempre; «?tipo=distrito» o «?tipo=area» cambian qué se compara.
 */
export default async function Comparar(
  props: { searchParams?: Promise<{ a?: string; b?: string; tipo?: string }> }
) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const tipo: Tipo = TIPOS.some((t) => t.clave === searchParams?.tipo) ? (searchParams!.tipo as Tipo) : "region";
  const anioAlertas = alertas.anio.anio;
  const ultimoHa = perdidaHa.anios[perdidaHa.anios.length - 1];
  const ultimoFocos = incendiosHistoria.anios[incendiosHistoria.anios.length - 1];
  const ultimoMin = mineriaHistoria.anios[mineriaHistoria.anios.length - 1];

  let items: Comparable[];
  let medidas: Medida[];
  let fuentes: string;
  let porDefecto: [string, string];
  if (tipo === "region") {
    items = regiones()
      .map((r) => {
        const p = perdidaDe(r.ubigeo);
        const d = derechosDe(r.ubigeo);
        return {
          clave: r.ubigeo,
          nombre: r.nombre,
          valores: {
            alertas: r.alertas,
            perdidaUltimo: p ? p.ha[p.ha.length - 1] : null,
            perdidaTotal: p?.total ?? null,
            bosque: p?.bosque_2024 ?? null,
            mineriaHa: r.mineriaHa,
            mineriaTotal: mineriaHistoria.departamentos.find((d) => d.ubigeo === r.ubigeo)?.ha.at(-1) ?? null,
            sitiosMineria: r.sitiosMineriaIlegal,
            focos7d: r.focos7d,
            focosAnio: incendiosHistoria.departamentos.find((d) => d.ubigeo === r.ubigeo)?.focos.at(-1) ?? null,
            areas: r.areas.length,
            hectareasProtegidas: r.hectareasProtegidas,
            sanciones: r.sancionesOsinfor + r.sancionesOefa,
            reinfo: r.reinfo,
            especies: especiesDeRegion(r.ubigeo).length,
            comunidades: d.comunidades.n,
            convenios: d.convenios.vigentes,
            forestalesHa: d.forestales?.ha ?? null,
            minerasHa: d.mineras?.tituladasHa ?? null,
            lotesHa: d.lotes?.ha ?? null,
          },
        };
      })
      .sort((x, y) => x.nombre.localeCompare(y.nombre));
    medidas = [
      { clave: "alertas", texto: `Alertas de pérdida de bosque en ${anioAlertas}`, unidad: "alertas", icono: "deforestacion" },
      { clave: "perdidaUltimo", texto: `Bosque perdido en ${ultimoHa}`, unidad: "ha", icono: "deforestacion" },
      { clave: "perdidaTotal", texto: `Bosque perdido de ${perdidaHa.anios[0]} a ${ultimoHa}`, unidad: "ha", icono: "deforestacion" },
      { clave: "bosque", texto: `Bosque amazónico en pie en ${ultimoHa}`, unidad: "ha", icono: "flora" },
      { clave: "mineriaHa", texto: "Minería en la Amazonía, vista por el satélite", unidad: "ha", icono: "mineria" },
      { clave: "mineriaTotal", texto: `Toda la minería, formal e ilegal, en ${ultimoMin}`, unidad: "ha", icono: "mineria" },
      { clave: "sitiosMineria", texto: "Sitios de minería ilegal en áreas protegidas", unidad: "sitios", icono: "mineria" },
      { clave: "focos7d", texto: "Focos de calor en 7 días", unidad: "focos", icono: "incendios" },
      { clave: "focosAnio", texto: `Focos de calor en todo ${ultimoFocos}`, unidad: "focos", icono: "incendios" },
      { clave: "areas", texto: "Áreas protegidas", unidad: "áreas", icono: "areas" },
      { clave: "hectareasProtegidas", texto: "Superficie de sus áreas protegidas (hasta)", unidad: "ha", icono: "areas" },
      { clave: "sanciones", texto: "Sanciones ambientales (OSINFOR y OEFA)", unidad: "sanciones", icono: "quien" },
      { clave: "reinfo", texto: "Mineros en formalización (REINFO)", unidad: "inscritos", icono: "mineria" },
      { clave: "especies", texto: "Especies con ficha vistas en la región", unidad: "especies", icono: "flora" },
      { clave: "comunidades", texto: "Comunidades nativas y campesinas", unidad: "comunidades", icono: "lugar" },
      { clave: "convenios", texto: "Convenios de conservación vigentes", unidad: "convenios", icono: "areas" },
      { clave: "forestalesHa", texto: "Bosque público en concesión forestal", unidad: "ha", icono: "deforestacion" },
      { clave: "minerasHa", texto: "Concesiones mineras tituladas", unidad: "ha", icono: "mineria" },
      { clave: "lotesHa", texto: "Lotes de petróleo y gas con contrato", unidad: "ha", icono: "satelite" },
    ];
    fuentes = "Geobosques (MINAM), Amazon Mining Watch, MapBiomas Perú, NASA FIRMS, SERNANP, OSINFOR, OEFA, REINFO, iNaturalist, Ministerio de Cultura, Programa Bosques, SERFOR, INGEMMET y Perupetro.";
    porDefecto = [perdidaHa.departamentos[0].ubigeo, perdidaHa.departamentos[1].ubigeo];
  } else if (tipo === "distrito") {
    // Los 60 distritos con más alertas: comparar es para los que tienen algo que comparar, y así la página pesa poco.
    items = distritos()
      .slice(0, 60)
      .map((d) => {
        const q = aqui(d.centro[0], d.centro[1]);
        return {
          clave: d.ubigeo,
          nombre: d.nombre,
          detalle: d.region,
          valores: { alertas: d.alertas, ultima: d.ultima, puesto: d.puestoPais, focos: q.focos.n, sitios: q.mineria.sitios, zonaMinera: q.mineria.zona?.ha ?? null, especies: q.especies.length },
        };
      });
    medidas = [
      { clave: "alertas", texto: `Alertas de pérdida de bosque en ${anioAlertas}`, unidad: "alertas", icono: "deforestacion" },
      { clave: "ultima", texto: "Alertas en la última entrega", unidad: "alertas", icono: "alerta" },
      { clave: "focos", texto: "Focos de calor a 25 km, en 7 días", unidad: "focos", icono: "incendios" },
      { clave: "sitios", texto: "Sitios de minería ilegal a 25 km", unidad: "sitios", icono: "mineria" },
      { clave: "zonaMinera", texto: "Minería vista por el satélite en su zona", unidad: "ha", icono: "mineria" },
      { clave: "especies", texto: "Especies con ficha vistas cerca", unidad: "especies", icono: "flora" },
    ];
    fuentes = "Geobosques (MINAM), NASA FIRMS, SERNANP, Amazon Mining Watch e iNaturalist. Lo de alrededor se mide a 25 km del centro del distrito.";
    porDefecto = [items[0].clave, items[1].clave];
  } else {
    const sitios = new Map<string, number>();
    for (const s of anp.mineria_ilegal) if (s.area) sitios.set(s.area, (sitios.get(s.area) ?? 0) + 1);
    // Las áreas nacionales y regionales (las privadas son cientos y muy chicas).
    items = anp.areas
      .filter((a) => a.ambito === "nacional" || a.ambito === "regional")
      .sort((x, y) => x.nombre.localeCompare(y.nombre))
      .map((a) => ({
        clave: a.codigo,
        nombre: a.nombre,
        valores: {
          hectareas: a.hectareas,
          perdidaAnio: a.deforestacion?.ha ?? null,
          perdidaTotal: a.deforestacion?.ha_desde_2001 ?? null,
          sitios: sitios.get(a.codigo) ?? 0,
          especies: especiesDeArea(a.codigo).length,
          edad: a.fecha_norma ? new Date().getFullYear() - Number(a.fecha_norma.slice(0, 4)) : null,
        },
      }));
    medidas = [
      { clave: "hectareas", texto: "Superficie protegida", unidad: "ha", icono: "areas" },
      { clave: "perdidaAnio", texto: "Bosque perdido adentro este año", unidad: "ha", icono: "deforestacion" },
      { clave: "perdidaTotal", texto: "Bosque perdido adentro desde 2001", unidad: "ha", icono: "deforestacion" },
      { clave: "sitios", texto: "Sitios de minería ilegal registrados", unidad: "sitios", icono: "mineria" },
      { clave: "especies", texto: "Especies con ficha vistas adentro", unidad: "especies", icono: "flora" },
      { clave: "edad", texto: "Años protegida", unidad: "años", icono: "normas" },
    ];
    fuentes = "SERNANP e iNaturalist. El bosque perdido sólo se mide en las áreas que el SERNANP monitorea.";
    const conPerdida = [...items].sort((x, y) => (y.valores.perdidaAnio ?? 0) - (x.valores.perdidaAnio ?? 0));
    porDefecto = [conPerdida[0].clave, conPerdida[1].clave];
  }

  const existe = (u?: string) => (u && items.some((r) => r.clave === u) ? u : null);
  const a = existe(searchParams?.a) ?? porDefecto[0];
  const b = existe(searchParams?.b) && searchParams!.b !== a ? searchParams!.b! : a === porDefecto[1] ? porDefecto[0] : porDefecto[1];
  const actual = TIPOS.find((t) => t.clave === tipo)!;

  return (
    <Tablero
      icono="lugar"
      titulo="Comparar"
      bajada="Dos lugares lado a lado, con las mismas medidas."
      cifras={[
        { valor: medidas.length, etiqueta: `medidas de cada ${actual.singular}`, tono: "acento" },
        { valor: items.length, etiqueta: tipo === "region" ? "regiones" : tipo === "distrito" ? "distritos, los de más alertas" : "áreas nacionales y regionales" },
      ]}
      navTitulo="Qué comparar"
      nav={TIPOS.map((t) => ({ href: rutaEn(base, t.clave === "region" ? "/regiones/comparar" : `/regiones/comparar?tipo=${t.clave}`), texto: t.texto, icono: t.clave === "area" ? ("areas" as const) : ("lugar" as const), activa: t.clave === tipo }))}
      pie={<>{fuentes} Un área protegida que cruza dos regiones cuenta en las dos.</>}
    >
      <Comparador
        key={tipo}
        items={items}
        medidas={medidas}
        rutaFicha={actual.ruta}
        nombreTipo={actual.singular}
        series={tipo === "region" ? perdidaHa.departamentos.map((d) => ({ clave: d.ubigeo, nombre: d.nombre, ha: d.ha, bosque: d.bosque_2024 })) : undefined}
        anios={tipo === "region" ? perdidaHa.anios : undefined}
        base={base}
        inicialA={a}
        inicialB={b}
        fuentes={fuentes}
      />
    </Tablero>
  );
}
