/**
 * Qué es cada categoría de área protegida y qué se puede hacer adentro, en una frase sencilla, según la Ley 26834 de Áreas
 * Naturales Protegidas (artículos 21 y 22) y su reglamento. `uso`: «indirecto» (no se extrae nada: investigación, turismo,
 * educación) o «directo» (se pueden aprovechar recursos con un plan de manejo).
 */
export const CATEGORIAS: Record<string, { que: string; uso: "indirecto" | "directo" | "transitorio"; permite: string }> = {
  "Parque Nacional": { que: "Protege muestras representativas de los grandes ecosistemas del país, con carácter intangible.", uso: "indirecto", permite: "Investigación, educación y turismo. No se puede extraer recursos ni asentarse." },
  "Santuario Nacional": { que: "Protege el hábitat de una especie o una comunidad de flora y fauna, o una formación natural de interés.", uso: "indirecto", permite: "Investigación, educación y turismo. No se puede extraer recursos." },
  "Santuario Histórico": { que: "Protege espacios con valores naturales que además fueron escenario de hechos de la historia del país.", uso: "indirecto", permite: "Investigación, educación y turismo. No se puede extraer recursos." },
  "Reserva Nacional": { que: "Conserva la diversidad biológica y permite usar de forma sostenible la flora y la fauna silvestre.", uso: "directo", permite: "Aprovechar recursos con planes de manejo aprobados por la autoridad. No se permite la tala comercial." },
  "Reserva Paisajística": { que: "Protege paisajes donde la gente y la naturaleza conviven en armonía, con valores naturales y culturales.", uso: "directo", permite: "Los usos tradicionales y el turismo, sin alterar el paisaje." },
  "Refugio de Vida Silvestre": { que: "Protege hábitats que necesitan manejo activo para que sus especies se mantengan.", uso: "directo", permite: "Manejo del hábitat e investigación. No se permite aprovechar recursos con fines comerciales." },
  "Reserva Comunal": { que: "Conserva la flora y la fauna en beneficio de las comunidades vecinas, que la administran junto con el Estado.", uso: "directo", permite: "El uso tradicional de los recursos por las comunidades, con planes de manejo." },
  "Bosque de Protección": { que: "Protege cuencas altas, riberas de ríos y suelos frágiles contra la erosión.", uso: "directo", permite: "Usos que no pongan en riesgo la cobertura vegetal ni los suelos." },
  "Coto de Caza": { que: "Área para aprovechar la fauna silvestre mediante la caza deportiva regulada.", uso: "directo", permite: "La caza deportiva con autorización y reglas de manejo." },
  "Zona Reservada": { que: "Categoría transitoria: el área se protege mientras se estudia qué categoría definitiva le corresponde.", uso: "transitorio", permite: "Lo que fije su norma de creación, hasta que se categorice." },
  "Área de Conservación Regional": { que: "La crea el Estado a pedido de un gobierno regional, que la administra, por su importancia para la región.", uso: "directo", permite: "Usos sostenibles según su plan maestro." },
  "Área de Conservación Privada": { que: "Un predio privado o comunal que su dueño pide al Estado reconocer para conservarlo, por un plazo o a perpetuidad.", uso: "directo", permite: "Lo que el propietario comprometa en su ficha técnica: conservación, investigación, turismo." },
};
