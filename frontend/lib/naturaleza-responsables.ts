/**
 * Quién responde por cada tema de Gobserva Naturaleza: la entidad del Estado, qué le toca según su ley de creación o su
 * reglamento, y su página oficial. Sólo instituciones (ninguna persona): los cargos cambian y aquí no se siguen.
 * Sin "server-only": las apps de mapa (cliente) también lo usan.
 */
export interface Responsable {
  sigla: string;
  nombre: string;
  /** Qué le toca, en una frase. */
  rol: string;
  url: string;
  /** Si recibe denuncias de cualquier persona. */
  denuncia?: { texto: string; url: string };
}

const R = {
  minam: { sigla: "MINAM", nombre: "Ministerio del Ambiente", rol: "Dirige la política ambiental del país y publica las alertas de pérdida de bosque (Geobosques).", url: "https://www.gob.pe/minam" },
  serfor: {
    sigla: "SERFOR",
    nombre: "Servicio Nacional Forestal y de Fauna Silvestre",
    rol: "Autoridad nacional de bosques y fauna silvestre: da las reglas, lleva el registro de infractores y monitorea los incendios forestales.",
    url: "https://www.gob.pe/serfor",
    denuncia: { texto: "Denunciar tala o tráfico de fauna", url: "https://www.gob.pe/10305-denunciar-un-delito-o-infraccion-en-materia-forestal-o-de-fauna-silvestre" },
  },
  osinfor: { sigla: "OSINFOR", nombre: "Organismo de Supervisión de los Recursos Forestales y de Fauna Silvestre", rol: "Supervisa las concesiones y permisos forestales y sanciona a quien no cumple su plan de manejo.", url: "https://www.gob.pe/osinfor" },
  gore: { sigla: "GORE", nombre: "Gobiernos regionales", rol: "Dan los permisos y concesiones forestales en su región y controlan la tala fuera de ellos.", url: "https://www.gob.pe/estado/gobiernos-regionales" },
  sernanp: { sigla: "SERNANP", nombre: "Servicio Nacional de Áreas Naturales Protegidas por el Estado", rol: "Administra y vigila las áreas protegidas nacionales, con sus guardaparques.", url: "https://www.gob.pe/sernanp" },
  oefa: {
    sigla: "OEFA",
    nombre: "Organismo de Evaluación y Fiscalización Ambiental",
    rol: "Fiscaliza y sanciona a las empresas que contaminan o incumplen sus obligaciones ambientales.",
    url: "https://www.gob.pe/oefa",
    denuncia: { texto: "Presentar una denuncia ambiental (SINADA)", url: "https://www.gob.pe/913-servicio-de-informacion-nacional-y-denuncias-ambientales-sinada" },
  },
  fema: { sigla: "FEMA", nombre: "Fiscalías Especializadas en Materia Ambiental (Ministerio Público)", rol: "Investigan los delitos ambientales: minería ilegal, tala ilegal, tráfico de fauna.", url: "https://www.gob.pe/mpfn", denuncia: { texto: "Denunciar un delito ante el Ministerio Público", url: "https://www.gob.pe/11324-presentar-denuncia-ante-el-ministerio-publico" } },
  minem: { sigla: "MINEM", nombre: "Ministerio de Energía y Minas", rol: "Conduce la formalización de la pequeña minería y la minería artesanal, y administra el REINFO.", url: "https://www.gob.pe/minem" },
  ingemmet: { sigla: "INGEMMET", nombre: "Instituto Geológico, Minero y Metalúrgico", rol: "Otorga las concesiones mineras y publica el catastro minero.", url: "https://www.gob.pe/ingemmet" },
  indeci: { sigla: "INDECI", nombre: "Instituto Nacional de Defensa Civil", rol: "Coordina la respuesta a las emergencias, entre ellas los incendios forestales.", url: "https://www.gob.pe/indeci" },
  congreso: { sigla: "Congreso", nombre: "Congreso de la República", rol: "Aprueba y cambia las leyes forestales, mineras y de áreas protegidas.", url: "https://www.congreso.gob.pe" },
} satisfies Record<string, Responsable>;

export const RESPONSABLES: Record<"deforestacion" | "mineria" | "areas" | "incendios" | "sanciones" | "normas", Responsable[]> = {
  deforestacion: [R.minam, R.serfor, R.gore, R.osinfor, R.fema],
  mineria: [R.minem, R.ingemmet, R.gore, R.fema, R.sernanp, R.oefa],
  areas: [R.sernanp, R.minam, R.gore, R.fema],
  incendios: [R.serfor, R.indeci, R.gore, R.sernanp],
  sanciones: [R.osinfor, R.serfor, R.oefa, R.fema],
  normas: [R.congreso, R.minam, R.serfor, R.minem],
};

/** Las entidades que fiscalizan, sancionan o investigan (la página «Quién responde»), y las demás que deciden o registran. */
export const ENTIDADES_QUE_RESPONDEN: Responsable[] = [R.oefa, R.osinfor, R.serfor, R.sernanp, R.fema, R.gore];
export const OTRAS_ENTIDADES: Responsable[] = [R.minam, R.minem, R.ingemmet, R.indeci, R.congreso];
