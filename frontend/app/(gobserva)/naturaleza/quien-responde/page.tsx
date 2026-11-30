import type { Metadata } from "next";
import votacionesJson from "@/data/naturaleza/votaciones.json";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { PieProcedencia } from "@/components/naturaleza/piezas/Cifra";
import { Responsables } from "@/components/naturaleza/piezas/Responsables";
import { Caja, Tablero } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { mineria } from "@/lib/naturaleza/mineria";
import type { ClaveProcedencia } from "@/lib/naturaleza/procedencia";
import { ENTIDADES_QUE_RESPONDEN, OTRAS_ENTIDADES } from "@/lib/naturaleza/responsables";
import { normas, sanciones } from "@/lib/naturaleza/resumen";

export const metadata: Metadata = {
  title: "Quién responde por el bosque",
  description: "Qué le toca a cada entidad del Estado frente a la tala, la minería ilegal y la contaminación (OEFA, OSINFOR, SERFOR, SERNANP, fiscalías ambientales, gobiernos regionales), y dónde ver lo que han hecho.",
  alternates: { canonical: urlCanonica("naturaleza", "/quien-responde") },
};

export const revalidate = 3600;

const votaciones = votacionesJson as unknown as { leyes: { votaciones: unknown[] }[] };

/**
 * «Quién responde» (v2, Fase 2): la página puente del grupo. Explica en una frase qué le toca a cada entidad, según su ley,
 * y lleva a lo que el sitio tiene de cada una: sanciones, normas, votos del Congreso y aportes. Sólo instituciones.
 */
export default async function QuienResponde() {
  const base = await baseProducto("naturaleza");
  const totalSanciones = sanciones.osinfor.total + sanciones.serfor.total + sanciones.oefa.total;
  const nVotaciones = votaciones.leyes.reduce((s, l) => s + l.votaciones.length, 0);
  const puertas: { ruta: string; titulo: string; cifra: string; texto: string; icono: NombreIconoPixel; procedencia: ClaveProcedencia }[] = [
    { ruta: "/quien-incumple", titulo: "Sanciones", cifra: `${numero(totalSanciones)} sanciones`, texto: "Lo que el OSINFOR, el SERFOR y el OEFA sancionaron, con su resolución. Sólo empresas y organizaciones.", icono: "quien", procedencia: "sanciones" },
    { ruta: "/normas", titulo: "Normas y metas", cifra: `${numero(normas.normas.length)} normas recientes`, texto: "Lo que el país prometió ante el mundo y las normas ambientales que publica El Peruano.", icono: "normas", procedencia: "normas" },
    { ruta: "/normas?ver=votos", titulo: "Congreso", cifra: `${numero(nVotaciones)} votaciones de ${numero(votaciones.leyes.length)} leyes`, texto: "Cómo votó cada bancada las leyes forestal y mineras, voto por voto, según el acta.", icono: "normas", procedencia: "votaciones" },
    ...(mineria.financia
      ? [{ ruta: "/aportes", titulo: "Aportes políticos", cifra: `${numero(mineria.financia.aportantes)} aportantes del REINFO`, texto: "Cuántos mineros en formalización figuran como aportantes de partidos, sólo en totales.", icono: "mineria" as const, procedencia: "aportes" as const }]
      : []),
  ];

  return (
    <Tablero
      ruta="/quien-responde"
      base={base}
      icono="quien"
      titulo="Quién responde"
      bajada="A quién le toca actuar y dónde ver lo que hizo."
      cifras={[
        { valor: ENTIDADES_QUE_RESPONDEN.length, etiqueta: "entidades que vigilan, sancionan o investigan", tono: "acento" },
        { valor: numero(totalSanciones), etiqueta: "sanciones publicadas" },
      ]}
      navTitulo="En esta página"
      nav={[
        { href: "#entidades", texto: "Qué hace cada entidad", icono: "quien" },
        { href: "#hecho", texto: "Lo que han hecho", icono: "normas" },
        { href: "#otras", texto: "Quién decide y registra", icono: "explorar" },
      ]}
      pie={<>Aquí van instituciones, no personas: los cargos cambian y no los seguimos. Este sitio no recibe denuncias; cada botón lleva al canal oficial.</>}
    >
      <div className="space-y-4">
        <Caja id="entidades" icono="quien" titulo="Qué hace cada entidad" meta="Las seis a las que les toca vigilar, sancionar o investigar, según su ley." className="scroll-mt-24">
          <Responsables ancho lista={ENTIDADES_QUE_RESPONDEN} nota="Fiscalizar es revisar que se cumpla la ley; sancionar es castigar a quien no la cumplió; investigar un delito le toca a la fiscalía. Son entidades distintas, y por eso un mismo caso puede pasar por varias." />
        </Caja>

        <Caja id="hecho" icono="normas" titulo="Lo que han hecho" meta="Lo que el sitio tiene de cada una, con su fuente y su fecha." className="scroll-mt-24">
          <ul className="grid gap-3 sm:grid-cols-2">
            {puertas.map((p) => (
              <li key={p.ruta} className="flex min-w-0 flex-col rounded-2xl border border-line bg-paperSoft p-4">
                <Link href={rutaEn(base, p.ruta)} className="group flex items-start gap-3 outline-none focus-visible:ring-2 focus-visible:ring-granate">
                  <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
                    <IconoPixel nombre={p.icono} tamano={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-bloque font-bold leading-tight text-ink group-hover:text-granate">{p.titulo}</span>
                    <span className="mt-0.5 block font-mono text-dato font-semibold text-granate">{p.cifra}</span>
                    <span className="mt-1 block text-meta leading-snug text-inkSoft">{p.texto}</span>
                  </span>
                  <IconoPixel nombre="flecha" tamano={13} className="mt-1 shrink-0 text-granate transition-transform duration-rapido group-hover:translate-x-1" />
                </Link>
                <PieProcedencia clave={p.procedencia} base={base} valor={p.cifra} className="mt-auto border-t border-line pt-2" />
              </li>
            ))}
          </ul>
        </Caja>

        <Caja id="otras" icono="explorar" titulo="Quién decide y registra" meta="No sancionan, pero dan las reglas, los permisos o los registros de los que depende todo lo demás." className="scroll-mt-24">
          <Responsables ancho lista={OTRAS_ENTIDADES} nota="Los ministerios dirigen la política; el INGEMMET da las concesiones mineras; el Congreso cambia las leyes." />
        </Caja>
      </div>
    </Tablero>
  );
}
