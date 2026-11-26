"""Rango ESTIMADO para lo que se queda sin precio de mercado (tools/market/estimacion.py, 2026-11-26). Sin red ni base.

  · Junta evidencia: tiendas en otra presentación, variedades del mayorista y compras del Estado sin listas ni lotes.
  · El rango del modelo se valida en código: orden, ancho, ids de evidencia reales; sin evidencia citada, confianza baja.
  · Nunca toca el veredicto, la mediana ni el Δ: no puede producir una bandera de sobreprecio.
"""
from __future__ import annotations

import pytest

from tools.market import estimacion as E


def test_validar_rango():
    ev = [{"id": "t1"}, {"id": "m2"}]
    r = E.validar_rango({"minimo": 5, "maximo": 3, "probable": 9, "base": ["t1", "x9"], "confianza": "alta"}, ev)
    assert (r["minimo"], r["maximo"], r["probable"]) == (3.0, 5.0, 4.0)        # ordenado; probable fuera → al medio
    assert [b["id"] for b in r["base"]] == ["t1"] and r["confianza"] == "media"  # id inventado fuera; alta con 1 → media
    sin_base = E.validar_rango({"minimo": 2, "maximo": 4, "probable": 3, "base": [], "confianza": "alta"}, ev)
    assert sin_base["confianza"] == "baja" and sin_base["metodo"] == "conocimiento_previo_del_modelo"
    assert E.validar_rango({"minimo": 1, "maximo": 50}, ev) is None             # 50 veces: no informa
    assert E.validar_rango({"minimo": "x", "maximo": 3}, ev) is None


def test_frente_a_pagado():
    r = {"minimo": 3.0, "maximo": 5.0}
    assert E.frente_a_pagado(4, r) == "dentro_del_rango"
    assert E.frente_a_pagado(6.5, r) == "sobre_el_rango" and E.frente_a_pagado(2, r) == "bajo_el_rango"
    assert E.frente_a_pagado(None, r) is None


def test_compra_de_varias_cosas_no_es_evidencia():
    assert E._es_lista("APIO, BETERRAGA, CEBOLLA ROJA, PORO, NABO")
    assert not E._es_lista("BETERRAGA FRESCA DE PRIMERA")


def test_estimar_rangos_sin_precio_y_sin_tocar_el_veredicto(monkeypatch):
    monkeypatch.setenv("MARKET_ESTIMACION_RANGO", "1")
    vistos = {}

    def _evidencia(it, hasta, depto):
        return [{"id": "t1", "fuente": "metro.pe", "producto": "Beterraga x atado", "precio": 6.89, "presentacion": "atado"}]

    def _pedir(tanda, objeto):
        vistos["items"] = [it["descripcion_corta"] for it, _ in tanda]
        return [{"numero": "1.6", "minimo": 4.5, "maximo": 7.5, "probable": 6.0, "base": ["t1"],
                 "razonamiento": "un atado de 4 beterragas pesa ~1 kg", "confianza": "media"}]

    monkeypatch.setattr(E, "evidencia_del_item", _evidencia)
    monkeypatch.setattr(E, "_pedir", _pedir)
    items = [{"numero": "1.6", "descripcion_corta": "BETERRAGA", "unidad": "KG", "cantidad": 2028},
             {"numero": "1.4", "descripcion_corta": "TOMATE", "unidad": "KG", "cantidad": 7100}]
    findings = [{"item_numero": "1.6", "cantidad": 2028, "unidad": "KG", "precio_unitario_ofertado": 4.0,
                 "precio_mediana_mercado": None, "veredicto": "sin_dato", "diff_pct": None},
                {"item_numero": "1.4", "cantidad": 7100, "unidad": "KG", "precio_unitario_ofertado": 3.5,
                 "precio_mediana_mercado": 6.5, "veredicto": "barato", "diff_pct": -46.2}]
    n = E.estimar_rangos(findings, items, "VÍVERES FRESCOS", {})
    assert n == 1 and vistos["items"] == ["BETERRAGA"]                          # sólo lo que no tenía mediana
    f = findings[0]
    assert f["rango_estimado"]["minimo"] == 4.5 and f["rango_estimado"]["unidad"] == "KG"
    assert f["estimacion_frente_a_pagado"] == "bajo_el_rango"
    assert f["veredicto"] == "sin_dato" and f["precio_mediana_mercado"] is None and f["diff_pct"] is None
    assert "rango_estimado" not in findings[1]


def test_modelo_caido_no_rompe_el_mercado(monkeypatch):
    monkeypatch.setenv("MARKET_ESTIMACION_RANGO", "1")
    monkeypatch.setattr(E, "evidencia_del_item", lambda it, h, d: [])

    def _cae(tanda, objeto):
        raise RuntimeError("429")

    monkeypatch.setattr(E, "_pedir", _cae)
    st: dict = {}
    findings = [{"item_numero": "1", "precio_mediana_mercado": None}]
    assert E.estimar_rangos(findings, [{"numero": "1", "descripcion_corta": "LECHUGA"}], "X", st) == 0
    assert "rango_estimado" not in findings[0] and st["descartes"][0]["donde"] == "market.estimacion_rango"


def test_apagado_no_hace_nada(monkeypatch):
    monkeypatch.setenv("MARKET_ESTIMACION_RANGO", "0")
    monkeypatch.setattr(E, "_pedir", lambda *a: pytest.fail("apagado no llama al modelo"))
    assert E.estimar_rangos([{"item_numero": "1"}], [{"numero": "1"}], "X", {}) == 0


@pytest.mark.parametrize("texto", [
    '{"items": [{"numero": "1", "minimo": 1, "maximo": 2}]}',
    '[{"numero": "1", "minimo": 1, "maximo": 2}]',
    '{"numero": "1", "minimo": 1, "maximo": 2}',
])
def test_respuesta_del_modelo_en_cualquier_forma(texto):
    assert E._leer(texto)[0]["numero"] == "1"
