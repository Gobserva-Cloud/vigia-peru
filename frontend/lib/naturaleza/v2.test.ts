import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { enCaja, enForma, enPoligono, type Forma } from "./geo.ts";
import { frescura, procedencias, textoCita } from "./procedencia.ts";

/**
 * La guardia de la v2 de Gobserva Naturaleza: que las rutas que no existen respondan 404, que «qué hay aquí» decida por
 * el límite real de cada área protegida y que los datos no traigan nada de una persona natural. Corre en cada despliegue.
 */
const RAIZ = join(import.meta.dirname, "..", "..");
const RUTAS = join(RAIZ, "app", "(gobserva)", "naturaleza");
const DATOS = join(RAIZ, "data", "naturaleza");
const leer = (f: string) => JSON.parse(readFileSync(join(DATOS, f), "utf8"));

function archivosDe(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivosDe(p) : [p];
  });
}

// --- 404 real -------------------------------------------------------------------------------------------------------
// Un `loading.tsx` por encima de una ruta dinámica hace que la respuesta empiece a enviarse (con código 200) antes de que
// la página pueda decir «no existe». Por eso ninguna ruta con parámetro puede tener uno en su carpeta ni en las de arriba.

test("404: ninguna ruta con parámetro tiene una pantalla de carga encima", () => {
  const paginas = archivosDe(RUTAS).filter((p) => /[\\/]page\.tsx$/.test(p) && /\[[^\]]+\]/.test(relative(RUTAS, p)));
  assert.ok(paginas.length >= 6, `sólo ${paginas.length} rutas con parámetro`);
  for (const p of paginas) {
    const partes = relative(RUTAS, p).split(sep).slice(0, -1);
    for (let i = 0; i <= partes.length; i++) {
      const carga = join(RUTAS, ...partes.slice(0, i), "loading.tsx");
      assert.ok(!existsSync(carga), `${relative(RUTAS, carga)} hace que ${relative(RUTAS, p)} responda 200 cuando no existe`);
    }
  }
});

test("404: cada ficha comprueba su clave y la ruta comodín existe", () => {
  const paginas = archivosDe(RUTAS).filter((p) => /[\\/]page\.tsx$/.test(p) && /\[[^\].]+\]/.test(relative(RUTAS, p)));
  for (const p of paginas) assert.match(readFileSync(p, "utf8"), /notFound\(\)/, `${relative(RUTAS, p)} no llama a notFound()`);
  assert.match(readFileSync(join(RUTAS, "[...resto]", "page.tsx"), "utf8"), /notFound\(\)/, "la ruta comodín no responde 404");
});

// --- Punto en polígono ----------------------------------------------------------------------------------------------

test("geometría: un cuadrado con un hueco", () => {
  const cuadrado = [0, 0, 10, 0, 10, 10, 0, 10, 0, 0];
  const hueco = [4, 4, 6, 4, 6, 6, 4, 6, 4, 4];
  assert.equal(enPoligono(5, 1, [cuadrado, hueco]), true, "adentro");
  assert.equal(enPoligono(5, 5, [cuadrado, hueco]), false, "en el hueco");
  assert.equal(enPoligono(9.999, 5, [cuadrado]), true, "pegado al borde, por dentro");
  assert.equal(enPoligono(10.001, 5, [cuadrado]), false, "pegado al borde, por fuera");
  assert.equal(enPoligono(-0.001, -0.001, [cuadrado]), false, "fuera de la esquina");
  assert.equal(enCaja(10.001, 5, [0, 0, 10, 10]), false);
});

test("geometría: el límite de un área decide, no su rectángulo", () => {
  const anp = leer("anp.json") as { areas: { codigo: string; nombre: string; centro: [number, number]; bbox: [number, number, number, number] }[] };
  const limites = (leer("anp_poligonos.json") as { areas: Record<string, Forma> }).areas;
  let esquinasFuera = 0;
  for (const a of anp.areas) {
    const f = limites[a.codigo];
    assert.ok(f?.length, `${a.codigo}: sin polígono`);
    for (const p of f) for (const r of p) assert.ok(r.length >= 8 && r.length % 2 === 0, `${a.codigo}: anillo mal formado`);
    // Los vértices del límite simplificado no se salen del rectángulo del área (con un margen de redondeo).
    const [o, s, e, n] = a.bbox;
    for (const p of f) for (let i = 0; i < p[0].length; i += 2) assert.ok(p[0][i] >= o - 0.01 && p[0][i] <= e + 0.01 && p[0][i + 1] >= s - 0.01 && p[0][i + 1] <= n + 0.01, `${a.codigo}: vértice fuera de su rectángulo`);
    // Una esquina del rectángulo casi nunca está dentro del área: es justo el caso que el rectángulo resolvía mal.
    if (!enForma(o + 1e-4, s + 1e-4, f) && enCaja(o + 1e-4, s + 1e-4, a.bbox)) esquinasFuera++;
  }
  assert.ok(esquinasFuera > anp.areas.length * 0.6, `sólo ${esquinasFuera} áreas con la esquina de su rectángulo fuera del límite`);
  // Tambopata: su centro está adentro; un punto al norte, fuera de su límite, no.
  const tambopata = anp.areas.find((x) => x.codigo === "rn09")!;
  assert.equal(enForma(tambopata.centro[0], tambopata.centro[1], limites.rn09), true, "el centro de Tambopata");
  assert.equal(enForma(tambopata.centro[0], tambopata.bbox[3] + 0.05, limites.rn09), false, "al norte de Tambopata");
});

// --- Privacidad -----------------------------------------------------------------------------------------------------
// Sólo tres campos pueden llevar el nombre de una persona: el congresista en una votación (acto público), el autor de una
// foto (su licencia obliga a nombrarlo) y «persona», que siempre va con un apellido tapado. Cualquier otro campo con forma de dato personal hace fallar el despliegue.

const CAMPO_PROHIBIDO = /^(dni|doc|documento|doc_identidad|nro_?doc|numero_documento|tipo_?doc|representante|representante_legal|apoderado|titular_persona|nombres?_persona|apellidos?|direccion|domicilio|telefono|celular|correo|email)$/i;
// «persona» es el nombre con un apellido tapado (minería y política); su forma la cuida naturaleza-datos.test.ts.
const CAMPO_CON_NOMBRE_PERMITIDO = /^(congresista|autor|persona)$/;
// Donde hay números largos que no son documentos: enlaces, identificadores de foto u observación, y capas en base64.
const CAMPO_SIN_REVISAR = /^(url|pagina|foto|medio|grande|chico|json|csv|url_ley|texto_oficial|wikipedia|servicio|capa|celdas|bosque|departamento|camino|id|archivo)$/;

test("privacidad: ningún campo de persona natural, DNI ni RUC 10 en los datos", () => {
  const archivos = readdirSync(DATOS).filter((f) => f.endsWith(".json"));
  const ver = (x: unknown, clave: string, ruta: string, archivo: string): void => {
    if (Array.isArray(x)) return x.forEach((v, i) => ver(v, clave, `${ruta}[${i}]`, archivo));
    if (x && typeof x === "object") {
      for (const [k, v] of Object.entries(x)) {
        assert.doesNotMatch(k, CAMPO_PROHIBIDO, `${archivo}${ruta}.${k}: campo de dato personal`);
        ver(v, k, `${ruta}.${k}`, archivo);
      }
      return;
    }
    if (typeof x !== "string" || CAMPO_SIN_REVISAR.test(clave) || CAMPO_CON_NOMBRE_PERMITIDO.test(clave) || /^https?:\/\//.test(x)) return;
    // Un RUC de persona natural: once cifras que empiezan con 10. Un DNI: ocho cifras solas (un ubigeo tiene seis; un RUC 20, once).
    assert.doesNotMatch(x, /(?<!\d)10\d{9}(?!\d)/, `${archivo}${ruta}: algo con forma de RUC 10`);
    if (/^(ruc|titular|nombre|razon_social)$/i.test(clave)) assert.doesNotMatch(x, /(?<!\d)\d{8}(?!\d)/, `${archivo}${ruta}: algo con forma de DNI`);
  };
  for (const f of archivos) ver(leer(f), "", "", f);
  // Los titulares de las concesiones mineras (titulares_mineros.py): toda persona natural con el apellido materno tapado.
  const tit = join(RAIZ, "public", "naturaleza", "titulares-mineros");
  if (existsSync(tit)) {
    const tapado = (nombre: string, donde: string) => assert.match(nombre, / ••• |•••$/, `${donde}: una persona sin el apellido materno tapado`);
    for (const sub of ["t", "d", "f"]) {
      const dir = join(tit, sub);
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
        const d = JSON.parse(readFileSync(join(dir, f), "utf-8")) as Record<string, { nombre?: string; tipo?: string; top?: { nombre: string; tipo: string }[]; miembros?: { nombre: string }[] }>;
        for (const [k, r] of Object.entries(d)) {
          if (sub === "t" && r.tipo === "p") tapado(r.nombre!, `titulares-mineros/t/${f} ${k}`);
          if (sub === "d") for (const x of r.top ?? []) if (x.tipo === "p") tapado(x.nombre, `titulares-mineros/d/${f} ${k}`);
          if (sub === "f") for (const x of r.miembros ?? []) tapado(x.nombre, `titulares-mineros/f/${f} ${k}`);
          ver(r, "", "", `titulares-mineros/${sub}/${f}`);
        }
      }
    }
    // El índice para buscar (titulares_indice.py): las personas y las familias, también tapadas.
    const indice = join(tit, "indice.json");
    if (existsSync(indice)) {
      const d = JSON.parse(readFileSync(indice, "utf-8")) as { t: [number, string, string][]; f: [number, string][] };
      for (const r of d.t) if (r[2] === "p") tapado(r[1], `titulares-mineros/indice.json titular ${r[0]}`);
      for (const r of d.f) tapado(r[1], `titulares-mineros/indice.json familia ${r[0]}`);
    }
  }
  // Los titulares de las concesiones forestales (concesiones_titulares.py): toda persona natural, tapada.
  const forestales = join(RAIZ, "data", "naturaleza", "concesiones_titulares.json");
  if (existsSync(forestales)) {
    const d = JSON.parse(readFileSync(forestales, "utf-8")) as { titulares: [number, string, string][] };
    for (const r of d.titulares) if (r[2] === "p") assert.match(r[1], / ••• |•••$/, `concesiones_titulares.json ${r[0]}: una persona sin el apellido materno tapado`);
  }
  // El REINFO (reinfo.py): en public/ sólo nombres tapados de personas y RUC 20 de empresas; ningún RUC 10.
  const reinfo = join(RAIZ, "public", "naturaleza", "reinfo");
  if (existsSync(reinfo)) {
    const tapado = (nombre: string, donde: string) => assert.match(nombre, / ••• |•••$/, `${donde}: una persona sin el apellido materno tapado`);
    for (const sub of ["derecho", "buscar"]) {
      const dir = join(reinfo, sub);
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
        const texto = readFileSync(join(dir, f), "utf-8");
        assert.doesNotMatch(texto, /(?<!\d)10\d{9}(?!\d)/, `reinfo/${sub}/${f}: algo con forma de RUC 10`);
        const d = JSON.parse(texto) as unknown;
        if (sub === "derecho")
          for (const [k, r] of Object.entries(d as Record<string, { inscritos: [string, string, string, string | null, number][] }>))
            for (const x of r.inscritos) {
              if (x[1] === "p") tapado(x[0], `reinfo/derecho/${f} ${k}`);
              if (x[1] === "p") assert.equal(x[3], null, `reinfo/derecho/${f} ${k}: una persona con RUC`);
            }
        if (sub === "buscar")
          for (const x of d as [string, string, string | null][]) {
            if (x[1] === "p") tapado(x[0], `reinfo/buscar/${f}`);
            if (x[1] === "p") assert.equal(x[2], null, `reinfo/buscar/${f}: una persona con RUC`);
          }
      }
    }
  }
  // El detalle de las sanciones del OEFA, que va aparte en public/ (sanciones.py): la misma revisión.
  const oefa = join(RAIZ, "public", "naturaleza", "sanciones-oefa");
  if (existsSync(oefa))
    for (const f of readdirSync(oefa).filter((x) => x.endsWith(".json"))) ver(JSON.parse(readFileSync(join(oefa, f), "utf-8")), "", "", `sanciones-oefa/${f}`);
});

test("privacidad: una sede sólo lleva datos de la oficina, y correo sólo la principal", () => {
  const s = leer("sedes.json") as { entidades: { sedes: Record<string, unknown>[] }[] };
  for (const e of s.entidades)
    for (const sede of e.sedes) {
      for (const k of Object.keys(sede)) assert.match(k, /^(sede|departamento|ubigeo|direccion_sede|telefono_sede|correo_sede|horario|principal|punto|actualizado)$/, `una sede lleva un campo de más: ${k}`);
      if (!sede.principal) assert.equal(sede.correo_sede, null, "sólo la sede principal lleva correo (el buzón general)");
    }
});

test("privacidad: los nombres de persona sólo están donde se permiten", () => {
  const v = leer("votaciones.json") as { leyes: { votaciones: { votos?: Record<string, unknown>[] }[] }[] };
  for (const l of v.leyes) for (const x of l.votaciones) for (const voto of x.votos ?? []) for (const k of Object.keys(voto)) assert.match(k, /^(congresista|bancada|voto|oral)$/, `un voto lleva un campo de más: ${k}`);
});

// --- Procedencia y frescura -----------------------------------------------------------------------------------------

test("procedencia: cada archivo dice cuándo se generó y cada cifra tiene fuente, enlace y fecha de corte", () => {
  for (const f of readdirSync(DATOS).filter((x) => x.endsWith(".json"))) {
    // Los dos dibujos del mapa (silueta y departamentos) no son datos de una fuente: salen del mapa base del sitio.
    if (/^(silueta|regiones_mapa)\.json$/.test(f)) continue;
    assert.match(String(leer(f).consultado ?? ""), /^\d{4}-\d{2}-\d{2}/, `${f}: sin fecha de generación («consultado»)`);
  }
  const datos = Object.fromEntries(["alertas", "anp", "caminos", "especies", "incendios", "mar", "mar_barcos", "metas", "mineria", "normas", "perdida_ha", "sanciones", "territorios", "votaciones"].map((n) => [n, leer(`${n}.json`)]));
  const lista = procedencias(datos);
  assert.ok(lista.length >= 17, `sólo ${lista.length} procedencias`);
  assert.equal(new Set(lista.map((p) => p.clave)).size, lista.length, "claves repetidas");
  for (const p of lista) {
    assert.ok(p.fuente && p.que, `${p.clave}: sin fuente o sin descripción`);
    assert.match(p.url, /^https?:\/\//, `${p.clave}: enlace`);
    assert.match(p.corte, /^\d{4}-\d{2}-\d{2}$/, `${p.clave}: fecha de corte «${p.corte}»`);
    assert.match(p.generado, /^\d{4}-\d{2}-\d{2}$/, `${p.clave}: fecha de generación`);
    assert.ok(p.corte <= p.generado, `${p.clave}: la fecha de corte es posterior a la de generación`);
  }
  // Aviso, no fallo: una fuente atrasada se dice en el registro del despliegue.
  const hoy = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
  const tarde = lista.filter((p) => frescura(p, hoy).estado === "retraso");
  for (const p of tarde) console.warn(`AVISO de frescura: «${p.que}» va con retraso (corte ${p.corte}, se espera ${p.frecuencia}; ${frescura(p, hoy).dias} días)`);
});

test("frescura y cita: las reglas", () => {
  assert.equal(frescura({ corte: "2026-11-27", frecuencia: "diaria" }, "2026-11-28").estado, "al-dia");
  assert.equal(frescura({ corte: "2026-11-20", frecuencia: "diaria" }, "2026-11-28").estado, "retraso");
  assert.equal(frescura({ corte: "2024-12-31", frecuencia: "anual" }, "2026-11-28").estado, "al-dia");
  assert.equal(frescura({ corte: "2019-12-31", frecuencia: "fija" }, "2026-11-28").estado, "al-dia");
  const cita = textoCita({ que: "Alertas de pérdida de bosque", fuente: "Geobosques", url: "https://geobosques.minam.gob.pe", corte: "2026-10-31" }, { valor: "71 203 alertas", urlVista: "https://naturaleza.gobserva.cloud/distritos/170102", consultado: "2026-11-28" });
  for (const parte of ["Geobosques", "31 de octubre de 2026", "Vía Gobserva Naturaleza", "/distritos/170102", "28 de noviembre de 2026", "71 203 alertas"]) assert.ok(cita.includes(parte), `la cita no trae «${parte}»`);
});
