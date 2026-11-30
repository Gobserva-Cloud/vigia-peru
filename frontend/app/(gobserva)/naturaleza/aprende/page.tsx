import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/iconosPixel";
import { Caja, Chip, Tablero } from "@/components/naturaleza/app/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { perdidaHa } from "@/lib/naturaleza-bosque";
import { alertas } from "@/lib/naturaleza-datos";
import { especies } from "@/lib/naturaleza-especies";
import { mineria } from "@/lib/naturaleza-mineria";
import { anp, incendios } from "@/lib/naturaleza-resumen";

export const metadata: Metadata = {
  title: "Para el aula y para investigar",
  description:
    "Cómo usar Gobserva Naturaleza en clase, en una ONG o en una investigación: actividades paso a paso con el satélite y los mapas, un glosario en sencillo y preguntas para discutir.",
  alternates: { canonical: urlCanonica("naturaleza", "/aprende") },
};

export const revalidate = 3600;

interface Actividad {
  titulo: string;
  icono: NombreIconoPixel;
  para: string;
  minutos: number;
  ruta: string;
  boton: string;
  pasos: string[];
  pregunta: string;
}

const GLOSARIO: { termino: string; que: string }[] = [
  { termino: "Alerta temprana", que: "Un punto donde el satélite vio que el bosque desapareció. Dice dónde y cuándo, no cuántas hectáreas. Las publica Geobosques, del Ministerio del Ambiente." },
  { termino: "Deforestación", que: "La pérdida de bosque causada por personas: para sembrar, criar ganado, abrir caminos o sacar oro. Es distinta de la pérdida natural, por ejemplo por un río que cambia de cauce." },
  { termino: "Foco de calor", que: "Un punto muy caliente que detecta un satélite. Puede ser un incendio forestal, una quema agrícola o una fuente industrial. No todo foco es un incendio." },
  { termino: "Área natural protegida", que: "Un territorio que el Estado reconoce y protege por su naturaleza. Hay parques nacionales, donde no se extrae nada, y reservas, donde se puede aprovechar con reglas." },
  { termino: "Zona de amortiguamiento", que: "La franja que rodea un área protegida. No es parte del área, pero lo que se hace ahí no debe dañarla." },
  { termino: "Minería ilegal y minería informal", que: "La ilegal opera donde está prohibido (un área protegida, un río) o con maquinaria prohibida. La informal no tiene permiso pero está en proceso de formalizarse." },
  { termino: "REINFO", que: "El Registro Integral de Formalización Minera. Quien está inscrito puede seguir minando mientras tramita sus permisos. El Congreso ha alargado su plazo varias veces." },
  { termino: "Título habilitante", que: "El permiso o la concesión que da el Estado para aprovechar el bosque. Quien lo tiene debe cumplir un plan de manejo; el OSINFOR lo supervisa." },
  { termino: "UIT", que: "La Unidad Impositiva Tributaria: la medida en que se fijan las multas en el Perú. Su valor en soles cambia cada año." },
  { termino: "NDC", que: "La meta de emisiones de gases de efecto invernadero que cada país promete ante la ONU por el Acuerdo de París." },
  { termino: "Imagen de 30 metros", que: "Una foto de satélite donde cada punto mide 30 metros de lado (Landsat y Sentinel-2). Alcanza para ver una chacra, un camino o una poza minera." },
  { termino: "Especie amenazada", que: "Una especie en peligro crítico, en peligro o vulnerable, según la lista del Perú o la de la UICN." },
];

/**
 * «Para el aula y para investigar» (Gobserva Naturaleza, 2026-11-28, el usuario: «debe ser de utilidad para ONG,
 * docencia»): actividades paso a paso que usan las herramientas del sitio, con una pregunta para discutir, y un glosario en
 * sencillo. Las cifras de ejemplo salen de los datos del día.
 */
export default async function Aprende() {
  const base = await baseProducto("naturaleza");
  const depTop = alertas.anio.por_departamento[0];
  const anpDef = anp.areas.filter((a) => (a.deforestacion?.ha ?? 0) > 0).length;
  const actividades: Actividad[] = [
    {
      titulo: "Cuarenta años de un mismo lugar",
      icono: "satelite",
      para: "Geografía, Ciencias sociales",
      minutos: 30,
      ruta: "/satelite",
      boton: "Abrir el satélite",
      pasos: [
        "Elige un distrito de la lista o busca el tuyo moviendo el mapa.",
        "En «Fechas», pon el mosaico de 1985 y luego el de este año.",
        "Activa «Antes y ahora» y arrastra la cortina de lado a lado.",
        "Anota tres cambios que veas: caminos, ríos, manchas claras donde había verde.",
      ],
      pregunta: "¿Qué cambió más: el río o lo que hizo la gente? ¿Cómo lo distingues desde arriba?",
    },
    {
      titulo: "Dónde cae el bosque este año",
      icono: "deforestacion",
      para: "Ciencia y tecnología, Estadística",
      minutos: 40,
      ruta: "/deforestacion",
      boton: "Abrir deforestación",
      pasos: [
        `Mira el mapa: la región con más alertas es ${depTop.nombre}, con ${numero(depTop.alertas)}.`,
        "Entra a esa región y ordena sus distritos. ¿Están juntos o dispersos?",
        "En «Por mes», encuentra el mes con más alertas. ¿Coincide con la época seca?",
        "Descarga la tabla por distrito y haz un gráfico de barras con los diez primeros.",
      ],
      pregunta: "Una alerta es un punto, no una hectárea. ¿Por qué no se puede decir «se perdieron tantas hectáreas» sólo con las alertas?",
    },
    {
      titulo: "El oro y el río",
      icono: "mineria",
      para: "Ciencias sociales, Economía",
      minutos: 40,
      ruta: "/mineria-ilegal",
      boton: "Abrir minería",
      pasos: [
        "Pulsa reproducir y mira cómo avanza la minería de 2018 a hoy.",
        `Hoy el satélite ve ${numero(Math.round(mineria.amw.ha))} hectáreas. ¿En qué departamento está casi toda?`,
        "Acércate a un punto rojo: es un sitio ilegal activo dentro de un área protegida.",
        "En «Quién responde», lee qué entidad debe actuar y cómo votó el Congreso los plazos.",
      ],
      pregunta: "¿Qué diferencia hay entre minería ilegal e informal? ¿A quién beneficia alargar el plazo de formalización?",
    },
    {
      titulo: "Un área protegida, por dentro",
      icono: "areas",
      para: "Ciencia y tecnología, Ciudadanía",
      minutos: 35,
      ruta: "/areas-protegidas",
      boton: "Abrir áreas protegidas",
      pasos: [
        "Busca el área protegida más cercana a tu región y abre su ficha.",
        "Lee qué categoría tiene y qué se puede hacer adentro.",
        "Mira «Qué vive aquí»: elige una especie y averigua qué come y qué la amenaza.",
        `Revisa si perdió bosque: este año ${numero(anpDef)} áreas perdieron bosque adentro.`,
      ],
      pregunta: "Si un parque nacional es intangible, ¿por qué algunos pierden bosque? ¿Quién debería impedirlo?",
    },
    {
      titulo: "Fuego: incendio o quema",
      icono: "incendios",
      para: "Ciencia y tecnología",
      minutos: 25,
      ruta: "/incendios",
      boton: "Abrir incendios",
      pasos: [
        `Esta semana hubo ${numero(incendios.total_7d)} focos de calor. Míralos día por día en la tira de abajo.`,
        "Filtra «Sólo dentro de áreas protegidas». ¿Cuántos quedan?",
        "Toca el foco más intenso y lee su potencia y su hora.",
        "Prende la imagen de ayer y busca humo cerca de los focos.",
      ],
      pregunta: "¿Por qué hay más focos al mediodía y en ciertos meses? ¿Qué relación tiene con las quemas para sembrar?",
    },
    {
      titulo: "Quién decide y cómo votó",
      icono: "normas",
      para: "Ciudadanía, Derecho",
      minutos: 45,
      ruta: "/normas?ver=votos",
      boton: "Abrir las votaciones",
      pasos: [
        "Abre la matriz: cada fila es una bancada, cada columna una ley.",
        "Elige una ley y despliega cómo votó cada congresista.",
        "Lee el resumen de la ley y su texto oficial. ¿Qué cambia en la práctica?",
        "Compara con el mapa: ¿la ley toca un problema que viste en las actividades anteriores?",
      ],
      pregunta: "¿Qué información necesita un ciudadano para evaluar un voto? ¿Qué le preguntarías a tu representante?",
    },
    {
      titulo: "De hectáreas a canchas de fútbol",
      icono: "deforestacion",
      para: "Matemática, Ciencia y tecnología",
      minutos: 35,
      ruta: "/deforestacion/hectareas",
      boton: "Abrir el bosque en hectáreas",
      pasos: [
        `En ${perdidaHa.anios[perdidaHa.anios.length - 1]} el Perú perdió ${numero(perdidaHa.pais.ha[perdidaHa.pais.ha.length - 1])} hectáreas de bosque amazónico. Toca ese año en el gráfico.`,
        "Una cancha mide 0,714 hectáreas. Calcula cuántas canchas son y compáralo con lo que dice la página.",
        "Cambia a «Acumulado» y encuentra en qué año se pasó del primer millón de hectáreas.",
        "Elige tu departamento (o el más cercano con selva) y busca su año más alto.",
      ],
      pregunta: "¿Qué pasó en el año más alto de la serie? ¿Por qué un solo año puede salirse tanto del promedio?",
    },
    {
      titulo: "Dos regiones, una comparación justa",
      icono: "lugar",
      para: "Estadística, Ciencias sociales",
      minutos: 40,
      ruta: "/regiones/comparar",
      boton: "Abrir el comparador",
      pasos: [
        "Elige dos regiones de la selva y mira las doce medidas.",
        "Anota en cuáles gana cada una. ¿La que pierde más bosque es también la que tiene más bosque en pie?",
        "Divide lo perdido entre el bosque que queda: ¿cuál pierde una parte mayor de lo suyo?",
        "Copia la comparación y escribe un párrafo que la explique a alguien que no vio los números.",
      ],
      pregunta: "¿Es justo comparar una región grande con una chica sólo por sus totales? ¿Qué medida usarías tú?",
    },
  ];

  return (
    <Tablero
      ruta="/aprende"
      base={base}
      icono="explorar"
      titulo="Para el aula y para investigar"
      bajada="Actividades listas para usar con los mapas y los datos, y un glosario en sencillo."
      cifras={[
        { valor: actividades.length, etiqueta: "actividades", tono: "acento" },
        { valor: GLOSARIO.length, etiqueta: "términos explicados" },
      ]}
      navTitulo="En esta página"
      nav={[
        { href: "#actividades", texto: "Actividades", icono: "play", cuenta: actividades.length },
        { href: "#glosario", texto: "Glosario", icono: "normas", cuenta: GLOSARIO.length },
        { href: "#usos", texto: "Si eres una ONG o investigas", icono: "quien" },
      ]}
      pie={<>Todo es de uso libre en clase. Los datos llevan su fuente y su fecha: enséñalas también.</>}
    >
      <div className="space-y-5">
        <Caja id="actividades" icono="play" titulo="Actividades paso a paso" meta="Cada una usa una herramienta del sitio y termina con una pregunta para discutir. Sirven desde secundaria." className="scroll-mt-24">
          <ol className="grid gap-3 xl:grid-cols-2">
            {actividades.map((x, i) => (
              <li key={x.titulo} className="flex min-w-0 flex-col rounded-xl border border-line bg-paperSoft p-4">
                <div className="flex items-start gap-3">
                  <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
                    <IconoPixel nombre={x.icono} tamano={20} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-cuerpo font-bold leading-snug text-ink">
                      {i + 1}. {x.titulo}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Chip tono="acento">{x.minutos} minutos</Chip>
                      <Chip>{x.para}</Chip>
                    </div>
                  </div>
                </div>
                <ol className="mt-3 space-y-1.5">
                  {x.pasos.map((p, k) => (
                    <li key={k} className="flex gap-2.5 text-meta leading-relaxed text-inkSoft">
                      <span aria-hidden className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-paper font-mono text-micro font-bold text-ink ring-1 ring-inset ring-line">
                        {k + 1}
                      </span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 rounded-lg border border-granate/30 bg-granate-50 p-3 text-meta leading-relaxed text-ink">
                  <b className="font-semibold">Para discutir:</b> {x.pregunta}
                </p>
                <div className="mt-3.5">
                  <Link href={rutaEn(base, x.ruta)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper">
                    {x.boton} <IconoPixel nombre="flecha" tamano={11} />
                  </Link>
                </div>
              </li>
            ))}
          </ol>
        </Caja>

        <Caja id="glosario" icono="normas" titulo="Glosario en sencillo" meta="Las palabras que aparecen en los mapas, sin jerga." className="scroll-mt-24">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {GLOSARIO.map((g) => (
              <div key={g.termino} className="rounded-xl border border-line bg-paperSoft p-3.5">
                <dt className="font-display text-cuerpo font-bold text-ink">{g.termino}</dt>
                <dd className="mt-1 text-meta leading-relaxed text-inkSoft">{g.que}</dd>
              </div>
            ))}
          </dl>
        </Caja>

        <Caja id="usos" icono="quien" titulo="Si eres una ONG, periodista o investigas" meta="Cómo sacarle más." className="scroll-mt-24">
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { t: "Descarga las tablas", d: "Todo está en CSV, con su fuente y su licencia, listo para Excel o para un análisis propio.", ruta: "/datos", b: "Datos para descargar" },
              { t: "Comparte una vista exacta", d: "En el visor, «Compartir esta vista» copia un enlace con el lugar, la fecha y la comparación.", ruta: "/satelite", b: "Visor satelital" },
              { t: "Verifica antes de publicar", d: "Cada cifra enlaza a su fuente oficial. Revisa qué mide y hasta qué fecha llega.", ruta: "/fuentes", b: "Fuentes y método" },
              { t: `Busca por especie o por área`, d: `${numero(especies.especies_registradas)} especies registradas y ${numero(anp.areas.length)} áreas protegidas, cada una con su ficha.`, ruta: "/areas-protegidas", b: "Áreas protegidas" },
            ].map((x) => (
              <li key={x.t} className="flex flex-col rounded-xl border border-line bg-paperSoft p-3.5">
                <b className="font-display text-cuerpo font-bold text-ink">{x.t}</b>
                <span className="mt-1 text-meta leading-relaxed text-inkSoft">{x.d}</span>
                <Link href={rutaEn(base, x.ruta)} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate hover:underline">
                  {x.b} <IconoPixel nombre="flecha" tamano={11} />
                </Link>
              </li>
            ))}
          </ul>
        </Caja>
      </div>
    </Tablero>
  );
}
