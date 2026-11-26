import test from "node:test";
import assert from "node:assert/strict";
import { esPublicada, redactarResultado } from "../src/lib/publicacion.js";

/**
 * Desde el 2026-11-26 una alerta nueva nace `en_revision` (se está autoevaluando) y el agente la publica sólo si la
 * autoevaluación no la bloquea. Hacia afuera se ve como «en revisión»: oculta, sin puntaje ni señales, y con el mismo
 * estado que leen la ficha del contrato y el panel (todos comparan contra "revision").
 */
test("una alerta evaluándose se entrega como en revisión y sin lo que encontró", () => {
  const r = redactarResultado({ estado: "en_revision", score: 70, banderas: [{ regla: "x" }], mercado: {}, reglasDisparadas: ["x"] });
  assert.equal(r?.estado, "revision");
  assert.equal(r?.enRevision, true);
  assert.equal(r?.score, null);
  assert.equal(r?.banderas, null);
  assert.equal(r?.reglasDisparadas, null);
  assert.equal(esPublicada("en_revision"), false);
});

test("las publicadas y las de revisión no cambian", () => {
  assert.deepEqual(redactarResultado({ estado: "activa", score: 40 }), { estado: "activa", score: 40, enRevision: false });
  const rev = redactarResultado({ estado: "revision", score: 40 });
  assert.equal(rev?.estado, "revision");
  assert.equal(rev?.score, null);
  assert.equal(redactarResultado(null), null);
});
