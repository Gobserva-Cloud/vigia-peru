/**
 * «Qué hay de nuevo» en Gobserva Naturaleza: lo que el sitio sumó, con su fecha y a dónde ir a verlo. Es una lista escrita
 * a mano (no la genera ningún modelo): cada entrada dice qué se puede hacer ahora que antes no. La página /novedades la
 * muestra y el buscador la conoce.
 */
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";

export interface NovedadSitio {
  fecha: string;
  tema: "Mar" | "Bosque" | "Minería" | "Petróleo" | "Territorios" | "Áreas protegidas" | "Datos" | "Todo el sitio";
  icono: NombreIconoPixel;
  titulo: string;
  texto: string;
  ruta: string;
  enlace: string;
}

export const NOVEDADES_SITIO: NovedadSitio[] = [
  { fecha: "2026-11-30", tema: "Minería", icono: "mineria", titulo: "Las concesiones mineras, distrito por distrito", texto: "Los distritos con más hectáreas concesionadas y, en cada uno, sus concesiones una por una con el año de cada pedido. También en la ficha de cada distrito.", ruta: "/concesiones-mineras", enlace: "Ver las concesiones" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "quien", titulo: "Cada sanción, explicada", texto: "En la ficha de cada sancionado: qué medida le impusieron y qué significa, la multa en soles, por qué (lo que el OEFA escribió que hizo la empresa y cada numeral de la ley forestal) y el número para pedir el documento.", ruta: "/quien-incumple", enlace: "Abrir una ficha" },
  { fecha: "2026-11-30", tema: "Minería", icono: "mineria", titulo: "La ficha de cada concesión minera", texto: "Toca una concesión en el mapa y abre su ficha: estado, hectáreas, desde cuándo existe, con qué se cruza y el lugar año por año desde el satélite, de 1985 a hoy, con el año del pedido marcado. Sin titulares.", ruta: "/mineria-ilegal", enlace: "Abrir el mapa de minería" },
  { fecha: "2026-11-30", tema: "Datos", icono: "descargar", titulo: "Mira los datos antes de bajarlos", texto: "Descargas se explora por tema y conjunto: sus primeras filas a la vista, sus columnas, cuántas filas trae y una cita lista para copiar.", ruta: "/datos", enlace: "Explorar los datos" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "quien", titulo: "Gráficos que filtran", texto: "En Quién incumple, toca una región, un año o un sector y los otros dos gráficos se vuelven a contar; la sanción elegida se ve entera al lado.", ruta: "/quien-incumple", enlace: "Explorar las sanciones" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "normas", titulo: "El año de normas, día por día", texto: "Un calendario con un cuadro por día: toca uno para ver lo que publicó El Peruano. Las leyes clave y las votaciones se eligen una a una.", ruta: "/normas?ver=normas", enlace: "Ver el calendario" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "play", titulo: "Para el aula, en pizarra", texto: "Elige una actividad y sus pasos salen en una pizarra, con la pregunta para discutir y el botón para empezar. El glosario se toca palabra por palabra.", ruta: "/aprende", enlace: "Elegir una actividad" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "explorar", titulo: "Un recorrido para no perderse", texto: "Las páginas para actuar y para usar los datos traen arriba su recorrido, con Obi marcando dónde estás, y abajo a dónde seguir. Cómo leer, Fuentes y Quién responde se exploran eligiendo, no bajando.", ruta: "/como-leer", enlace: "Probar el recorrido" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "quien", titulo: "Todas las sanciones, no sólo 300", texto: "Quién incumple trae ahora todas las sanciones a empresas que publican el OSINFOR, el SERFOR y el OEFA, con filtros por región, año, sector y multa.", ruta: "/quien-incumple", enlace: "Buscar una empresa" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "alerta", titulo: "Arma tu denuncia", texto: "Qué hacer si ves algo: tres pasos, botones para llamar a emergencias y un armador que deja listo el texto para pegar en el formulario de la entidad.", ruta: "/que-hacer", enlace: "Ver los pasos" },
  { fecha: "2026-11-30", tema: "Bosque", icono: "flora", titulo: "Más especies y más normas", texto: "Treinta especies por grupo en vez de doce, el doble de amenazadas y endémicas, y un año entero de normas ambientales en vez de cuatro meses.", ruta: "/flora-y-fauna", enlace: "Ver las especies" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "explorar", titulo: "Todos los mapas, con su cifra viva", texto: "Fuego, minería y áreas protegidas ya van como el mar: bloques con controles y, arriba, la cifra de lo que estás viendo en el mapa.", ruta: "/incendios", enlace: "Abrir el mapa del fuego" },
  { fecha: "2026-11-30", tema: "Todo el sitio", icono: "enlace", titulo: "Compartir, citar e imprimir", texto: "Las fichas de barcos, puertos, lotes, concesiones y humedales traen tres botones: compartir, copiar una cita con su fuente e imprimir o guardar en PDF.", ruta: "/mar/flota", enlace: "Abrir una ficha" },
  { fecha: "2026-11-30", tema: "Bosque", icono: "deforestacion", titulo: "Alertas: todo el año o la última entrega", texto: "En el mapa de deforestación eliges qué contar y la lista de regiones se reordena; arriba, la cifra de lo que estás viendo.", ruta: "/deforestacion", enlace: "Abrir el mapa" },
  { fecha: "2026-11-29", tema: "Mar", icono: "lugar", titulo: "A qué puertos entran", texto: "Cada puerto que tocaron los barcos con ficha: cuántas visitas, de qué banderas y en qué meses, con su imagen de satélite.", ruta: "/mar/puertos", enlace: "Ver los puertos" },
  { fecha: "2026-11-29", tema: "Mar", icono: "satelite", titulo: "La flota, en tarjetas", texto: "Los barcos con ficha uno por uno: filtra por bandera y ordénalos por horas dentro, vacíos de señal o encuentros.", ruta: "/mar/flota", enlace: "Ver la flota" },
  { fecha: "2026-11-29", tema: "Petróleo", icono: "mineria", titulo: "Todos los lotes, uno por uno", texto: "Cada lote con su forma, su empresa y lo que tiene adentro. Y en cada lote, los otros de la misma empresa.", ruta: "/petroleo/lotes", enlace: "Ver los lotes" },
  { fecha: "2026-11-29", tema: "Mar", icono: "normas", titulo: "¿Tiene permiso ese barco?", texto: "Cada barco de otra bandera que pescó dentro de las 200 millas, cruzado con las resoluciones de pesca del Ministerio de la Producción y con sus días de pesca.", ruta: "/mar?ver=barcos-tabla", enlace: "Ver los permisos" },
  { fecha: "2026-11-29", tema: "Mar", icono: "play", titulo: "El año de la pesca, mes a mes", texto: "Reproduce doce meses en el mapa y mira cómo llega y se va la flota. Filtra por país y por dentro o afuera de las 200 millas.", ruta: "/mar", enlace: "Abrir el mapa del mar" },
  { fecha: "2026-11-29", tema: "Mar", icono: "satelite", titulo: "234 barcos con página propia", texto: "Dónde pescó cada uno, sus puertos, sus encuentros en altamar y los vacíos de su señal, con su recorrido en el tiempo.", ruta: "/mar?ver=entran", enlace: "Buscar un barco" },
  { fecha: "2026-11-29", tema: "Mar", icono: "alerta", titulo: "Barcos que no transmiten", texto: "Una capa con los lugares donde el radar del satélite vio barcos sin señal dentro de las 200 millas.", ruta: "/mar", enlace: "Prender la capa" },
  { fecha: "2026-11-29", tema: "Áreas protegidas", icono: "hoja", titulo: "Los humedales Ramsar", texto: "Los 14 humedales de importancia internacional de la capa oficial, cada uno con su límite, lo que tiene adentro y su imagen de satélite.", ruta: "/areas-protegidas/ramsar", enlace: "Ver los humedales" },
  { fecha: "2026-11-29", tema: "Minería", icono: "mineria", titulo: "Toca una concesión minera", texto: "Con las concesiones a la vista, toca el mapa y el catastro dice su estado, su superficie y desde cuándo. Sin nombres de titulares.", ruta: "/mineria-ilegal", enlace: "Abrir el mapa de minería" },
  { fecha: "2026-11-29", tema: "Petróleo", icono: "quien", titulo: "Los lotes, por empresa y por etapa", texto: "Filtra los lotes por quién los opera, por si exploran o explotan y por si tienen comunidades o áreas protegidas adentro. Cada lote tiene su página.", ruta: "/petroleo", enlace: "Abrir el mapa de lotes" },
  { fecha: "2026-11-29", tema: "Bosque", icono: "deforestacion", titulo: "Concesiones forestales, una por una", texto: "Filtra por tipo, vigencia, región y cruces, y abre la página de cada concesión con su límite y su imagen de satélite.", ruta: "/concesiones-forestales", enlace: "Abrir el mapa" },
  { fecha: "2026-11-29", tema: "Territorios", icono: "lugar", titulo: "Quién tiene derechos en cada lugar", texto: "En la ficha de cada región, provincia, distrito y área protegida: comunidades, convenios, concesiones forestales y mineras, y lotes.", ruta: "/regiones", enlace: "Elegir una región" },
  { fecha: "2026-11-29", tema: "Datos", icono: "enlace", titulo: "Pon una tarjeta en tu web", texto: "Cada región y cada área protegida tiene una tarjeta con sus cifras que se actualiza sola, lista para pegar en un blog o un medio.", ruta: "/regiones/17", enlace: "Ver un ejemplo" },
  { fecha: "2026-11-29", tema: "Datos", icono: "fuentes", titulo: "La API, descrita", texto: "Una descripción OpenAPI de las tablas, de «qué hay en un punto», de los barcos y de las novedades, y un servidor MCP con 19 herramientas.", ruta: "/datos", enlace: "Usar los datos" },
  { fecha: "2026-11-28", tema: "Mar", icono: "satelite", titulo: "El mar, como mapa", texto: "Las 200 millas, la pesca por cuadros, las posibles manchas de petróleo con su imagen de radar y las áreas marinas.", ruta: "/mar", enlace: "Abrir el mar" },
  { fecha: "2026-11-28", tema: "Todo el sitio", icono: "explorar", titulo: "Lo último, para copiar", texto: "Lo más reciente de cada fuente en una página y en RSS, del país y de cada región.", ruta: "/hoy", enlace: "Ver lo último" },
  { fecha: "2026-11-27", tema: "Bosque", icono: "satelite", titulo: "El Perú desde el satélite", texto: "Cualquier lugar del país de 1985 a hoy, con imágenes de 30 metros y lo que hay en cada punto.", ruta: "/satelite", enlace: "Abrir el visor" },
];
