import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { enCaja, enForma, enPoligono, type Forma } from "./naturaleza-geo.ts";

/**
 * La guardia de la v2 de Gobserva Naturaleza: que las rutas que no existen respondan 404, que «qué hay aquí» decida por
 * el límite real de cada área protegida y que los datos no traigan nada de una persona natural. Corre en cada despliegue.
 */
const RAIZ = join(import.meta.dirname, "..");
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
// Sólo dos campos pueden llevar el nombre de una persona: el congresista en una votación (acto público) y el autor de una
// foto (su licencia obliga a nombrarlo). Cualquier otro campo con forma de dato personal hace fallar el despliegue.

const CAMPO_PROHIBIDO = /^(dni|doc|documento|doc_identidad|nro_?doc|numero_documento|tipo_?doc|representante|representante_legal|apoderado|titular_persona|nombres?_persona|apellidos?|direccion|domicilio|telefono|celular|correo|email)$/i;
const CAMPO_CON_NOMBRE_PERMITIDO = /^(congresista|autor)$/;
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
});

test("privacidad: los nombres de persona sólo están donde se permiten", () => {
  const v = leer("votaciones.json") as { leyes: { votaciones: { votos?: Record<string, unknown>[] }[] }[] };
  for (const l of v.leyes) for (const x of l.votaciones) for (const voto of x.votos ?? []) for (const k of Object.keys(voto)) assert.match(k, /^(congresista|bancada|voto|oral)$/, `un voto lleva un campo de más: ${k}`);
});
