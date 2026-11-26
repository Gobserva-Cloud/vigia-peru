"""Salvaguardas y fallas silenciosas de la auditoría del 2026-11-26. Sin base de datos ni red.

  · El juez de respaldo mira lo que escribió el modelo razonando, lo que no se pudo verificar y lo de investigación; las
    reglas en código, el mercado y la lectura de documentos no (decisión del 2026-11-14).
  · Una bandera de juicio del modelo llega como mucho a «media» y, sin nada cotejado, no puntúa.
  · Una alerta nueva nace oculta y se publica sólo si la autoevaluación no la bloquea; una decidida por una persona no
    se toca.
  · Un agente de investigación que no respondió queda «no verificable», no «sin menciones».
  · Las respuestas de los jueces se leen con tolerancia (lista sin envoltorio, cercas ```json, texto alrededor).
  · Sin buscador web elegido no se llama a Tavily ni se gasta la búsqueda web de precios.
"""
from __future__ import annotations

import pytest

import tools.market as mk


# ─── juez de respaldo: qué cuenta como verificado en código ────────────────────────────────────────────────────
def test_que_mira_el_juez_de_respaldo():
    from tools.self_eval import _verificada_en_codigo
    ok = {"ok": True, "motivos": [], "n_checks": 2}
    assert _verificada_en_codigo({"agente_origen": "compliance_agent", "verificacion": ok}, None)
    assert _verificada_en_codigo({"agente_origen": "market_price_agent", "verificacion": ok}, None)
    assert _verificada_en_codigo({"agente_origen": "document_legal_analyst_agent", "verificacion": ok}, None)
    # Investigación, juicio del modelo y verificación caída: al juez.
    assert not _verificada_en_codigo({"agente_origen": "news_research_agent", "verificacion": ok}, None)
    assert not _verificada_en_codigo({"agente_origen": "compliance_agent", "verificacion": {**ok, "juicio_modelo": True}}, None)
    assert not _verificada_en_codigo({"agente_origen": "compliance_agent",
                                      "verificacion": {"ok": True, "n_checks": 0, "error_verificacion": True}}, None)
    # Un origen desconocido sólo con algo cotejado.
    assert not _verificada_en_codigo({"agente_origen": "otro", "verificacion": {"ok": True, "n_checks": 0}}, None)
    assert _verificada_en_codigo({"agente_origen": "otro", "verificacion": ok}, None)


def test_bandera_de_juicio_del_modelo_queda_acotada():
    from tools.persistence.alert_flags import acotar_juicio
    juicio = {"regla": "conflicto_interes_funcionario_empresa", "severidad": "alta", "_source": "orchestrator_paso_7.7",
              "verificacion": {"ok": True, "motivos": ["sin_identificadores_verificables"], "n_checks": 0}}
    b = acotar_juicio(juicio)
    assert b["severidad"] == "media" and b["puntua"] is False
    assert b["verificacion"]["juicio_modelo"] is True and b["verificacion"]["severidad_pedida"] == "alta"
    # Con algo cotejado sigue puntuando, pero como media.
    b2 = acotar_juicio({**juicio, "verificacion": {"ok": True, "n_checks": 1}})
    assert b2["severidad"] == "media" and b2.get("puntua", True) is True
    # Una regla en código no se toca.
    regla = {"regla": "ruc_ganador_muy_nuevo", "severidad": "alta", "verificacion": {"ok": True, "n_checks": 1}}
    assert acotar_juicio(regla) is regla


def test_verificacion_que_falla_queda_marcada(monkeypatch):
    from tools.persistence import shared

    def _rompe(flag, state):
        raise RuntimeError("base caída")

    monkeypatch.setattr(shared._verify, "verificar_bandera", _rompe)
    flag = {"regla": "x", "evidencia": "algo"}
    assert shared._verificar_o_descartar(flag, {}, "prueba", "compliance_agent") is True    # no tumba el guardado
    assert flag["verificacion"]["error_verificacion"] is True                                # pero el juez la mira


# ─── publicar recién después de evaluar ────────────────────────────────────────────────────────────────────────
class _Pg:
    def __init__(self, fila):
        self.sql, self.fila, self.commits = [], fila, 0

    def __call__(self):
        return self

    def cursor(self):
        return self

    def execute(self, sql, params):
        self.sql.append((" ".join(sql.split()), params))

    def fetchone(self):
        return self.fila

    def commit(self):
        self.commits += 1

    def close(self):
        pass


def test_publicar_tras_evaluar():
    from main_stream import _publicar_tras_evaluar
    pg = _Pg(("activa",))
    assert _publicar_tras_evaluar(pg, "OECE-1", False) == "activa"
    sql, params = pg.sql[-1]
    assert "SET estado = 'activa'" in sql and "estado = 'en_revision'" in sql and params == ("OECE-1",)
    pg = _Pg(("revision",))
    _publicar_tras_evaluar(pg, "OECE-1", True)
    sql = pg.sql[-1][0]
    # Bloqueada: la nueva o la publicada sin decisión humana; nunca una confirmada, descartada o publicada desde el panel.
    assert "SET estado = 'revision'" in sql and "moderacion IS NULL" in sql and "confirmada" not in sql
    pg = _Pg(None)
    assert _publicar_tras_evaluar(pg, "OECE-1", True, solo_nueva=True) is None
    assert "estado = 'en_revision' RETURNING" in pg.sql[-1][0] and "activa" not in pg.sql[-1][0]


def test_alertas_nuevas_nacen_ocultas():
    import inspect
    from tools.persistence import alert_flags, analysis_outputs
    for mod in (alert_flags, analysis_outputs):
        src = inspect.getsource(mod)
        assert "'en_revision'" in src and "'activa'," not in src.split("INSERT INTO alertas")[1][:900]


# ─── investigación que no respondió ────────────────────────────────────────────────────────────────────────────
def test_prensa_no_verificable_no_es_sin_menciones():
    from agents._shared.schemas.news import NewsOutput
    assert NewsOutput(estado="no_verificable", noticias=[]).sin_menciones_relevantes is False
    assert NewsOutput(estado="sin_dato", noticias=[]).sin_menciones_relevantes is True


def test_rellenos_de_investigacion_dicen_que_no_se_verifico():
    import inspect
    import pipeline_phases
    src = inspect.getsource(pipeline_phases)
    assert '"sin_hallazgos_relevantes": True' not in src and '"sin_menciones_relevantes": True' not in src
    assert src.count('"agente_fallo": True') >= 3 and "agente_sin_respuesta" in src


# ─── jueces: lectura tolerante ─────────────────────────────────────────────────────────────────────────────────
@pytest.mark.parametrize("texto, esperado", [
    ('{"veredictos": ["ok", "no"]}', ["ok", "no"]),
    ('["ok", "no"]', ["ok", "no"]),                                  # sin envoltorio
    ('```json\n{"veredictos": ["ok"]}\n```', ["ok"]),                # con cercas
    ('Aquí va: {"veredictos": ["no"]} listo', ["no"]),               # con texto alrededor
    ("no es json", []),
])
def test_jueces_leen_con_tolerancia(texto, esperado):
    from tools.self_eval import _leer_json, _lista_de
    assert _lista_de(_leer_json(texto), "veredictos") == esperado


def test_juez_de_una_etiqueta_en_lista(monkeypatch):
    from tools import self_eval as se

    class _R:
        text = '[{"label": "respaldada", "reason": "cita el acta"}]'

    class _Cli:
        class models:
            @staticmethod
            def generate_content(model, contents, config):
                return _R()

    monkeypatch.setattr(se, "_gemini_client", lambda: _Cli())
    assert se._judge_one_reason("¿?", ["respaldada", "no_respaldada"]) == ("respaldada", "cita el acta")


# ─── sin Tavily ni búsqueda web de precios inútil ──────────────────────────────────────────────────────────────
def test_tavily_solo_si_se_elige(monkeypatch):
    from tools import llm_compatible as lc
    monkeypatch.setenv("TAVILY_API_KEY", "x")
    monkeypatch.setenv("BUSQUEDA_PROVEEDOR", "libre")
    import requests

    def _no(*a, **k):
        raise AssertionError("no debía llamar a Tavily")

    monkeypatch.setattr(requests, "post", _no)
    assert lc.hay_buscador_web() is False and lc._tavily("arroz", 3) == []
    monkeypatch.setenv("BUSQUEDA_PROVEEDOR", "tavily")
    assert lc.hay_buscador_web() is True


def test_sin_buscador_web_no_se_lanza_la_busqueda_de_precios(monkeypatch):
    monkeypatch.setenv("LLM_BACKEND", "compatible")
    monkeypatch.setenv("BUSQUEDA_PROVEEDOR", "libre")
    monkeypatch.setenv("CATALOGO_TIENDAS_ACTIVO", "0")

    def _no(*a, **k):
        raise AssertionError("sin buscador no se gasta la búsqueda web")

    monkeypatch.setattr(mk.goods_retail, "_fanout_goods_retail", _no)
    monkeypatch.setattr(mk.goods_retail, "_consultar_referencias_internas", lambda *a, **k: [])
    st = {"ocid": "1", "ocds": {"ocid": "1", "tender": {"description": "ALIMENTOS"}},
          "market_input": {"ocid": "1", "padre_lote": None, "items": [
              {"numero": "1", "descripcion_corta": "ARROZ PILADO SUPERIOR", "unidad": "KG", "cantidad": 1000,
               "precio_unitario_ofertado": 4.7}]}}
    res = mk._mercado_goods_retail(st)
    assert res["veredicto_global"] == "sin_dato"
    assert any(r["donde"] == "market.goods_retail.sin_buscador_web" for r in st["recortes"])
