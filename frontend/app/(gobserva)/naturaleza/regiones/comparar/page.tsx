import type { Metadata } from "next";
import { ComparadorRegiones, type RegionComparable } from "@/components/naturaleza/app/ComparadorRegiones";
import { Tablero } from "@/components/naturaleza/app/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { perdidaDe, perdidaHa } from "@/lib/naturaleza-bosque";
import { alertas } from "@/lib/naturaleza-datos";
import { especiesDeRegion } from "@/lib/naturaleza-especies";
import { regiones } from "@/lib/naturaleza-regiones";

export const metadata: Metadata = {
  title: "Comparar dos regiones",
  description: "Dos regiones del Perú lado a lado: bosque perdido en hectáreas de 2001 a 2024, alertas, minería, focos de calor, áreas protegidas y sanciones.",
  alternates: { canonical: urlCanonica("naturaleza", "/regiones/comparar") },
};

export const revalidate = 3600;

/**
 * Comparar dos regiones (Gobserva Naturaleza, 2026-11-28; el usuario: «que no queden páginas sin información ni
 * interacción»): las doce medidas del sitio para dos departamentos, con sus barras, y la serie de bosque perdido de las
 * dos. ?a=17&b=25 abre con esas dos; por defecto, las dos con más bosque perdido.
 */
export default function Comparar({ searchParams }: { searchParams?: { a?: string; b?: string } }) {
  const base = baseProducto("naturaleza");
  const lista: RegionComparable[] = regiones()
    .map((r) => {
      const p = perdidaDe(r.ubigeo);
      return {
        ubigeo: r.ubigeo,
        nombre: r.nombre,
        alertas: r.alertas,
        perdidaTotal: p?.total ?? null,
        perdidaUltimo: p ? p.ha[p.ha.length - 1] : null,
        bosque: p?.bosque_2024 ?? null,
        mineriaHa: r.mineriaHa,
        focos7d: r.focos7d,
        areas: r.areas.length,
        hectareasProtegidas: r.hectareasProtegidas,
        sitiosMineria: r.sitiosMineriaIlegal,
        sanciones: r.sancionesOsinfor + r.sancionesOefa,
        reinfo: r.reinfo,
        especies: especiesDeRegion(r.ubigeo).length,
      };
    })
    .sort((x, y) => x.nombre.localeCompare(y.nombre));
  const existe = (u?: string) => (u && lista.some((r) => r.ubigeo === u) ? u : null);
  const [primera, segunda] = perdidaHa.departamentos;
  const a = existe(searchParams?.a) ?? primera.ubigeo;
  const b = existe(searchParams?.b) && searchParams!.b !== a ? searchParams!.b! : a === segunda.ubigeo ? primera.ubigeo : segunda.ubigeo;

  return (
    <Tablero
      icono="lugar"
      titulo="Comparar regiones"
      bajada="Dos regiones lado a lado, con las mismas medidas."
      cifras={[
        { valor: 12, etiqueta: "medidas de cada región", tono: "acento" },
        { valor: `${perdidaHa.anios[0]}–${perdidaHa.anios[perdidaHa.anios.length - 1]}`, etiqueta: "bosque perdido, año por año" },
      ]}
      navTitulo="Regiones"
      nav={[
        { href: rutaEn(base, "/regiones/comparar"), texto: "Comparar dos", icono: "explorar", activa: true },
        { href: rutaEn(base, "/regiones"), texto: "Las 25 regiones", icono: "lugar" },
        { href: rutaEn(base, "/deforestacion/hectareas"), texto: "El bosque perdido en hectáreas", icono: "deforestacion" },
      ]}
      pie={<>Geobosques, Amazon Mining Watch, NASA FIRMS, SERNANP, OSINFOR, OEFA, REINFO e iNaturalist. Un área protegida que cruza dos regiones cuenta en las dos.</>}
    >
      <ComparadorRegiones
        regiones={lista}
        series={perdidaHa.departamentos.map((d) => ({ clave: d.ubigeo, nombre: d.nombre, ha: d.ha, bosque: d.bosque_2024 }))}
        anios={perdidaHa.anios}
        anioAlertas={alertas.anio.anio}
        base={base}
        inicialA={a}
        inicialB={b}
      />
    </Tablero>
  );
}
