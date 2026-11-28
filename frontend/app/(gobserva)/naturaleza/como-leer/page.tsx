import type { Metadata } from "next";
import Link from "next/link";
import { Frescura } from "@/components/naturaleza/app/Cifra";
import { Caja, Tablero } from "@/components/naturaleza/app/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { fechaCorta } from "@/lib/naturaleza-datos";
import { FRECUENCIA_TEXTO, type ClaveProcedencia } from "@/lib/naturaleza-procedencia";
import { PROCEDENCIAS } from "@/lib/naturaleza-procedencia-servidor";

export const metadata: Metadata = {
  title: "Cómo leer los datos",
  description: "Qué mide cada cifra de Gobserva Naturaleza, con qué detalle, con cuánto retraso y qué no puede decir: alertas, hectáreas, focos de calor, minería, manchas de petróleo, barcos y más.",
  alternates: { canonical: urlCanonica("naturaleza", "/como-leer") },
};

export const revalidate = 3600;

/** Qué mide cada cifra, con qué detalle, y qué no dice. Una entrada por clave de procedencia. */
const LECTURA: Partial<Record<ClaveProcedencia, { mide: string; detalle: string; limite: string }>> = {
  alertas: { mide: "Puntos donde el satélite vio desaparecer bosque en el año en curso.", detalle: "Imágenes Landsat de 30 m. Geobosques las publica cada dos a cuatro semanas.", limite: "Una alerta es un punto, no una medida de hectáreas. Avisa pronto, pero no es la cifra anual definitiva." },
  "bosque-ha": { mide: "Las hectáreas de bosque húmedo amazónico perdidas cada año.", detalle: "Tabla oficial por departamento, de 2001 al último año cerrado.", limite: "No cuenta el bosque seco de la costa norte ni los bosques andinos. Un claro más chico que 30 m puede no contarse." },
  caminos: { mide: "Kilómetros de caminos nuevos abiertos dentro del bosque.", detalle: "Detectados por satélite, por año.", limite: "Un camino no es un delito: puede ser legal. Importa porque por ahí suelen entrar la tala y los cultivos." },
  focos: { mide: "Puntos calientes que ve el satélite: fuego o una superficie muy caliente.", detalle: "Sensor VIIRS, de 375 m, varias pasadas al día. La serie por años usa un solo satélite.", limite: "Un foco no es un incendio confirmado: muchas son quemas agrícolas. Con nubes, el satélite no ve." },
  "mineria-satelite": { mide: "Suelo removido por minería en la Amazonía, visto por un modelo en imágenes de satélite.", detalle: "Sentinel-2, de 10 m, por año desde 2018.", limite: "El satélite ve minería, no si es legal o ilegal." },
  "mineria-sitios": { mide: "Sitios de minería ilegal que el SERNANP registra en áreas protegidas y sus alrededores.", detalle: "Un punto por sitio, con su estado.", limite: "Es un registro de campo, no una detección por satélite: fuera de las áreas protegidas no hay." },
  reinfo: { mide: "Personas y empresas inscritas para formalizar su actividad minera.", detalle: "Registro del INGEMMET y el MINEM, por departamento.", limite: "Estar inscrito no prueba minería ilegal, ni da permiso para minar en cualquier lugar." },
  aportes: { mide: "Inscritos del REINFO que figuran como aportantes o candidatos en lo declarado a la ONPE.", detalle: "Cruce por número de documento, que nunca se publica. Las personas salen con un apellido tapado.", limite: "Sólo ve lo que los partidos declararon. El dinero no declarado no aparece." },
  areas: { mide: "Las áreas naturales protegidas y el bosque que el SERNANP ve perderse adentro.", detalle: "Límites oficiales; aquí, simplificados a unos 220 m para ubicar un punto.", limite: "El bosque perdido sólo se mide en las áreas que el SERNANP monitorea. Muy cerca del borde, «estás adentro» puede fallar." },
  especies: { mide: "Especies registradas por la gente, con foto y lugar.", detalle: "Observaciones confirmadas de iNaturalist. Las amenazadas llevan el lugar oscurecido a propósito.", limite: "Dice dónde hay gente mirando, no dónde vive la especie: un lugar sin registros no es un lugar sin animales." },
  "especies-oficial": { mide: "Cuántas especies de cada grupo se conocen en el país.", detalle: "Cifras del Ministerio del Ambiente, de 2019.", limite: "Es un inventario fechado: desde entonces se han descrito más especies." },
  sanciones: { mide: "Sanciones a empresas y organizaciones por faltas ambientales o forestales.", detalle: "Registros del OSINFOR, el SERFOR y el OEFA.", limite: "Sólo se nombran personas jurídicas. Una sanción puede estar apelada; el registro no siempre lo dice." },
  normas: { mide: "Normas del sector ambiente publicadas en El Peruano.", detalle: "Las de los últimos meses, con su enlace al diario.", limite: "No es todo el marco legal: es lo publicado recientemente." },
  metas: { mide: "Lo que el Perú prometió reducir de sus emisiones y cuánto emite.", detalle: "Compromisos ante la ONU y estimaciones internacionales.", limite: "Las emisiones son estimaciones con varios años de retraso." },
  votaciones: { mide: "Cómo votó cada congresista las leyes forestales y mineras.", detalle: "Tomado del acta de cada sesión del Pleno.", limite: "Sólo las leyes cargadas; un voto no explica sus razones." },
  "mar-manchas": { mide: "Posibles manchas de petróleo en el mar, vistas por un modelo en imágenes de radar.", detalle: "Radar Sentinel-1; sólo las de confianza alta con un posible origen cerca.", limite: "No son derrames confirmados. Si hay más cada año puede ser porque hay más satélites mirando." },
  "mar-barcos": { mide: "Horas de pesca estimadas por bandera, dentro y junto a las 200 millas.", detalle: "Un modelo lee la señal de posición de cada barco (AIS). Celdas de unos 11 km.", limite: "Un barco puede apagar su señal. La flota peruana usa sobre todo otro sistema y aquí se ve poco. Pescar fuera de las 200 millas es legal." },
  "mar-anchoveta": { mide: "Toneladas de anchoveta descargadas en cada puerto.", detalle: "Datos del Ministerio de la Producción, por puerto.", limite: "Es lo declarado en la descarga, no lo que hay en el mar." },
  "mar-temperatura": { mide: "La temperatura del agua en la orilla.", detalle: "Medida cada día en ocho laboratorios del IMARPE; aquí, el promedio de cada año.", limite: "Son pocos puntos de la costa, no todo el mar. Los años a medias no se muestran." },
};

const GLOSARIO: [string, string][] = [
  ["Hectárea", "Un cuadrado de 100 metros de lado. Una cancha de fútbol mide 0,714 hectáreas."],
  ["Fecha de corte", "Hasta qué día llegan los datos de una fuente. No es el día en que se consultó."],
  ["Al día o con retraso", "Compara la fecha de corte con lo que esa fuente suele tardar en actualizarse."],
  ["Ubigeo", "El código del INEI de un lugar: dos cifras para la región, cuatro para la provincia y seis para el distrito."],
  ["200 millas", "La franja de mar bajo dominio del Perú, unos 370 km desde la costa."],
  ["AIS", "La señal de radio con la que un barco transmite su posición. Es pública."],
  ["REINFO", "El registro de quienes están en proceso de formalizar su actividad minera."],
];

/**
 * «Cómo leer los datos» (v2, Fase 4): qué mide cada cifra, con qué detalle y qué no puede decir, junto a su fecha y su
 * frescura. Reúne los avisos que estaban repartidos por el sitio y un glosario corto.
 */
export default function ComoLeer() {
  const base = baseProducto("naturaleza");
  const filas = PROCEDENCIAS.filter((p) => LECTURA[p.clave]);
  return (
    <Tablero
      icono="fuentes"
      titulo="Cómo leer los datos"
      bajada="Qué mide cada cifra, con qué detalle y qué no puede decir."
      cifras={[
        { valor: filas.length, etiqueta: "cifras explicadas", tono: "acento" },
        { valor: GLOSARIO.length, etiqueta: "palabras en el glosario" },
      ]}
      navTitulo="En esta página"
      nav={[
        { href: "#cifras", texto: "Cada cifra", icono: "fuentes" },
        { href: "#glosario", texto: "Glosario", icono: "normas" },
        { href: rutaEn(base, "/fuentes#frescura"), texto: "Qué tan al día está cada dato", icono: "alerta" },
        { href: rutaEn(base, "/aprende"), texto: "Para el aula", icono: "play" },
      ]}
      pie={<>Ninguna cifra del sitio está escrita a mano: cada una sale de un archivo generado desde su fuente, con su fecha.</>}
    >
      <div className="space-y-4">
        <Caja id="cifras" icono="fuentes" titulo="Cada cifra" meta="Qué mide, con qué detalle y su límite. A la derecha, hasta qué fecha llega y si va al día." cuerpo="p-2" className="scroll-mt-24">
          <ul>
            {filas.map((p) => {
              const l = LECTURA[p.clave]!;
              return (
                <li key={p.clave} id={p.clave} className="scroll-mt-24 rounded-xl px-3 py-3 target:bg-granate-50">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="font-display text-bloque font-bold text-ink">{p.que}</h3>
                    <span className="flex flex-wrap items-center gap-1.5 font-mono text-micro text-inkSoft">
                      al {fechaCorta(p.corte)} <Frescura clave={p.clave} />
                    </span>
                  </div>
                  <dl className="mt-1.5 grid gap-x-4 gap-y-1 text-meta leading-relaxed sm:grid-cols-[7rem_minmax(0,1fr)]">
                    <dt className="font-semibold text-ink">Qué mide</dt>
                    <dd className="text-inkSoft">{l.mide}</dd>
                    <dt className="font-semibold text-ink">Con qué detalle</dt>
                    <dd className="text-inkSoft">
                      {l.detalle} Se actualiza {FRECUENCIA_TEXTO[p.frecuencia]}.
                    </dd>
                    <dt className="font-semibold text-ink">Su límite</dt>
                    <dd className="text-inkSoft">{l.limite}</dd>
                  </dl>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center text-micro font-semibold text-granate underline-offset-2 hover:underline">
                    {p.fuente}
                  </a>
                </li>
              );
            })}
          </ul>
        </Caja>

        <Caja id="glosario" icono="normas" titulo="Glosario" className="scroll-mt-24">
          <dl className="grid gap-3 sm:grid-cols-2">
            {GLOSARIO.map(([t, d]) => (
              <div key={t} className="rounded-xl border border-line bg-paperSoft p-3.5">
                <dt className="font-display text-bloque font-bold text-ink">{t}</dt>
                <dd className="mt-1 text-meta leading-relaxed text-inkSoft">{d}</dd>
              </div>
            ))}
          </dl>
          <Link href={rutaEn(base, "/aprende")} className="mt-3 inline-flex min-h-9 items-center text-meta font-semibold text-granate underline-offset-2 hover:underline">
            Más palabras y actividades, en «Para el aula»
          </Link>
        </Caja>
      </div>
    </Tablero>
  );
}
