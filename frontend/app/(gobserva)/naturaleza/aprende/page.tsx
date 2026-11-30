import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/iconosPixel";
import { CriaturaPixel } from "@/components/naturaleza/CriaturaPixel";
import { Elegir } from "@/components/naturaleza/app/Elegir";
import { Tablero } from "@/components/naturaleza/app/ui";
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

const GLOSARIO: { termino: string; que: string; icono: NombreIconoPixel; ruta: string; ver: string }[] = [
  { termino: "Alerta temprana", que: "Un punto donde el satélite vio que el bosque desapareció. Dice dónde y cuándo, no cuántas hectáreas. Las publica Geobosques, del Ministerio del Ambiente.", icono: "deforestacion", ruta: "/deforestacion", ver: "Las alertas en el mapa" },
  { termino: "Deforestación", que: "La pérdida de bosque causada por personas: para sembrar, criar ganado, abrir caminos o sacar oro. Es distinta de la pérdida natural, por ejemplo por un río que cambia de cauce.", icono: "deforestacion", ruta: "/deforestacion/hectareas", ver: "El bosque perdido, en hectáreas" },
  { termino: "Foco de calor", que: "Un punto muy caliente que detecta un satélite. Puede ser un incendio forestal, una quema agrícola o una fuente industrial. No todo foco es un incendio.", icono: "incendios", ruta: "/incendios", ver: "Los focos de calor en el mapa" },
  { termino: "Área natural protegida", que: "Un territorio que el Estado reconoce y protege por su naturaleza. Hay parques nacionales, donde no se extrae nada, y reservas, donde se puede aprovechar con reglas.", icono: "areas", ruta: "/areas-protegidas", ver: "Las áreas protegidas" },
  { termino: "Zona de amortiguamiento", que: "La franja que rodea un área protegida. No es parte del área, pero lo que se hace ahí no debe dañarla.", icono: "areas", ruta: "/areas-protegidas", ver: "Las áreas y lo que las rodea" },
  { termino: "Minería ilegal y minería informal", que: "La ilegal opera donde está prohibido (un área protegida, un río) o con maquinaria prohibida. La informal no tiene permiso pero está en proceso de formalizarse.", icono: "mineria", ruta: "/mineria-ilegal", ver: "La minería en el mapa" },
  { termino: "REINFO", que: "El Registro Integral de Formalización Minera. Quien está inscrito puede seguir minando mientras tramita sus permisos. El Congreso ha alargado su plazo varias veces.", icono: "mineria", ruta: "/aportes", ver: "Minería y política" },
  { termino: "Título habilitante", que: "El permiso o la concesión que da el Estado para aprovechar el bosque. Quien lo tiene debe cumplir un plan de manejo; el OSINFOR lo supervisa.", icono: "deforestacion", ruta: "/concesiones-forestales", ver: "Las concesiones forestales" },
  { termino: "UIT", que: "La Unidad Impositiva Tributaria: la medida en que se fijan las multas en el Perú. Su valor en soles cambia cada año.", icono: "quien", ruta: "/quien-incumple", ver: "Las multas, en Quién incumple" },
  { termino: "NDC", que: "La meta de emisiones de gases de efecto invernadero que cada país promete ante la ONU por el Acuerdo de París.", icono: "normas", ruta: "/normas", ver: "Lo que el Perú prometió" },
  { termino: "Imagen de 30 metros", que: "Una foto de satélite donde cada punto mide 30 metros de lado (Landsat y Sentinel-2). Alcanza para ver una chacra, un camino o una poza minera.", icono: "satelite", ruta: "/satelite", ver: "El visor satelital" },
  { termino: "Especie amenazada", que: "Una especie en peligro crítico, en peligro o vulnerable, según la lista del Perú o la de la UICN.", icono: "flora", ruta: "/flora-y-fauna", ver: "Flora y fauna" },
];

/**
 * «Para el aula y para investigar» (Gobserva Naturaleza, 2026-11-28, el usuario: «debe ser de utilidad para ONG,
 * docencia»): actividades paso a paso que usan las herramientas del sitio, con una pregunta para discutir, y un glosario en
 * sencillo. Las cifras de ejemplo salen de los datos del día.
 */
export default async function Aprende(props: { searchParams?: Promise<{ a?: string; palabra?: string }> }) {
  const searchParams = await props.searchParams;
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

  const usos = [
    { t: "Descarga las tablas", d: "Todo en CSV, con su fuente y su licencia.", ruta: "/datos", icono: "descargar" as NombreIconoPixel },
    { t: "Comparte una vista exacta", d: "El visor copia un enlace con el lugar y la fecha.", ruta: "/satelite", icono: "satelite" as NombreIconoPixel },
    { t: "Verifica antes de publicar", d: "Cada cifra dice qué mide y hasta cuándo llega.", ruta: "/como-leer", icono: "fuentes" as NombreIconoPixel },
    { t: "Busca por especie o por área", d: `${numero(especies.especies_registradas)} especies y ${numero(anp.areas.length)} áreas, cada una con su ficha.`, ruta: "/areas-protegidas", icono: "flora" as NombreIconoPixel },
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
        { valor: GLOSARIO.length, etiqueta: "palabras explicadas" },
      ]}
      navTitulo="En esta página"
      nav={[
        { href: "#actividades", texto: "Actividades", icono: "play", cuenta: actividades.length },
        { href: "#glosario", texto: "Glosario", icono: "normas", cuenta: GLOSARIO.length },
      ]}
      lateral={
        <nav aria-label="Si eres una ONG, periodista o investigas" className="rounded-xl border border-line p-2">
          <p className="px-1.5 pb-1 pt-0.5 text-micro font-semibold text-inkSoft">Si eres una ONG, periodista o investigas</p>
          <ul className="grid gap-0.5">
            {usos.map((x) => (
              <li key={x.t}>
                <Link href={rutaEn(base, x.ruta)} className="nat-boton group flex min-h-11 items-start gap-2.5 rounded-lg px-1.5 py-2 hover:bg-paperSoft">
                  <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-granate-50 text-granate">
                    <IconoPixel nombre={x.icono} tamano={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-meta font-semibold leading-snug text-ink group-hover:text-granate">{x.t}</span>
                    <span className="block text-micro leading-snug text-inkSoft">{x.d}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      }
      pie={<>Todo es de uso libre en clase. Los datos llevan su fuente y su fecha: enséñalas también.</>}
    >
      <div className="space-y-8">
        <section id="actividades" aria-labelledby="t-actividades" className="scroll-mt-24">
          <h2 id="t-actividades" className="font-display text-seccion font-bold leading-tight text-ink">
            Elige una actividad
          </h2>
          <p className="mb-3 mt-0.5 text-meta text-inkSoft">Cada una usa una herramienta del sitio y termina con una pregunta para discutir. Sirven desde secundaria.</p>
          <Elegir
            param="a"
            inicial={searchParams?.a}
            nombre="Las actividades"
            pasos
            claseRaiz="space-y-4"
            claseLista="grid grid-cols-2 gap-2 md:grid-cols-4"
            opciones={actividades.map((x, i) => ({
              clave: claveDe(x.titulo),
              etiqueta: x.titulo,
              boton: (
                <span className="flex h-full flex-col gap-2 p-3">
                  <span className="flex items-center justify-between gap-2">
                    <span aria-hidden className="grid h-10 w-10 place-items-center rounded-lg bg-granate-50 text-granate transition-colors group-aria-pressed:bg-granate group-aria-pressed:text-paper">
                      <IconoPixel nombre={x.icono} tamano={20} />
                    </span>
                    <Minutos n={x.minutos} />
                  </span>
                  <span className="font-display text-dato font-bold leading-snug text-ink">
                    <span className="sr-only">Actividad {i + 1}: </span>
                    {x.titulo}
                  </span>
                  <span className="mt-auto text-micro leading-snug text-inkSoft">{x.para}</span>
                </span>
              ),
              detalle: <Pizarra x={x} href={rutaEn(base, x.ruta)} />,
            }))}
          />
        </section>

        <section id="glosario" aria-labelledby="t-glosario" className="scroll-mt-24">
          <h2 id="t-glosario" className="font-display text-seccion font-bold leading-tight text-ink">
            Glosario en sencillo
          </h2>
          <p className="mb-3 mt-0.5 text-meta text-inkSoft">Las palabras que aparecen en los mapas, sin jerga. Toca una.</p>
          <Elegir
            param="palabra"
            inicial={searchParams?.palabra}
            nombre="Las palabras del glosario"
            claseRaiz="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
            claseLista="grid grid-cols-2 content-start gap-1.5"
            claseDetalle="lg:sticky lg:top-24 lg:self-start"
            opciones={GLOSARIO.map((g) => ({
              clave: claveDe(g.termino),
              etiqueta: g.termino,
              boton: (
                <span className="flex min-h-12 items-center gap-2.5 px-2.5 py-2">
                  <IconoPixel nombre={g.icono} tamano={15} className="shrink-0 text-inkSoft transition-colors group-hover:text-granate group-aria-pressed:text-granate" />
                  <span className="text-meta font-semibold leading-tight text-ink">{g.termino}</span>
                </span>
              ),
              detalle: (
                <article className="rounded-2xl border border-line bg-paper p-5">
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-granate text-paper">
                      <IconoPixel nombre={g.icono} tamano={24} />
                    </span>
                    <h3 className="font-display text-seccion font-bold leading-tight text-ink">{g.termino}</h3>
                  </div>
                  <p className="mt-4 max-w-[60ch] text-cuerpo leading-relaxed text-ink">{g.que}</p>
                  <Link href={rutaEn(base, g.ruta)} className="nat-boton group mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-meta font-semibold text-ink hover:border-granate/60">
                    Dónde lo ves: {g.ver}
                    <IconoPixel nombre="flecha" tamano={11} className="text-granate transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Link>
                </article>
              ),
            }))}
          />
        </section>
      </div>
    </Tablero>
  );
}

/** «Cuarenta años de un mismo lugar» → «cuarenta-anos-de-un-mismo-lugar»: la clave en la dirección. */
function claveDe(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** La duración en cuadros: cada uno, cinco minutos. */
function Minutos({ n }: { n: number }) {
  const llenos = Math.round(n / 5);
  return (
    <span className="flex flex-col items-end gap-1">
      <span aria-hidden className="flex gap-[2px]">
        {Array.from({ length: 9 }, (_, k) => (
          <span key={k} className={k < llenos ? "h-2 w-1.5 rounded-[1px] bg-granate" : "h-2 w-1.5 rounded-[1px] bg-paperDeep"} />
        ))}
      </span>
      <span className="font-mono text-micro tabular-nums text-inkSoft">{n} min</span>
    </span>
  );
}

/** La actividad elegida, en una pizarra: los pasos unidos por un camino, la pregunta que hace Obi y el botón para empezar. */
function Pizarra({ x, href }: { x: Actividad; href: string }) {
  return (
    <article className="nat-noche overflow-hidden rounded-2xl border border-line bg-[rgb(var(--nat-negro))]">
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-granate text-[rgb(var(--nat-negro))]">
              <IconoPixel nombre={x.icono} tamano={24} />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-seccion font-bold leading-tight text-ink">{x.titulo}</h3>
              <p className="mt-0.5 text-meta text-inkSoft">
                {x.para}, {x.minutos} minutos
              </p>
            </div>
          </div>
          <ol className="relative mt-5 space-y-3.5">
            <span aria-hidden className="nat-camino-v absolute bottom-4 left-[0.95rem] top-4 w-1 opacity-60" />
            {x.pasos.map((p, k) => (
              <li key={k} className="relative flex gap-3">
                <span aria-hidden className="relative z-[1] grid h-8 w-8 shrink-0 place-items-center rounded-md bg-granate font-mono text-dato font-bold text-[rgb(var(--nat-negro))]">
                  {k + 1}
                </span>
                <p className="min-w-0 pt-1 text-cuerpo leading-relaxed text-ink">{p}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-start gap-3">
            <CriaturaPixel nombre="obi" escala={3} duracion={900} className="nat-flota mt-2 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="rounded-2xl rounded-tl-sm border border-line bg-paper p-4 font-display text-bloque font-bold leading-snug text-ink">{x.pregunta}</p>
              <p className="mt-1.5 px-1 text-micro text-inkSoft">Para discutir al terminar.</p>
            </div>
          </div>
          <Link href={href} className="nat-boton group mt-auto inline-flex min-h-12 items-center justify-between gap-3 rounded-xl bg-granate px-5 text-cuerpo font-bold text-[rgb(var(--nat-negro))]">
            {x.boton}
            <IconoPixel nombre="flecha" tamano={13} className="transition-transform duration-150 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </article>
  );
}
