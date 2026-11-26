"""Rango ESTIMADO para el ítem que se quedó sin precio de mercado (2026-11-26).

Pedido del usuario: «que ESTIME según lógica e historia… que proponga rango». En 1217017 la lechuga escarola y la
beterraga quedaban «sin dato»: las tiendas venden la beterraga por atado (S/ 5.99 el atado de 4) y el ítem va por kilo, el
Mercado Mayorista no tiene la escarola pero sí otras lechugas, y las compras del Estado sólo traían listas de varias
verduras. Nada de eso alcanza para una REFERENCIA (tres precios del mismo bien en la misma unidad), pero sí para razonar
un rango.

Cómo:
  1. Evidencia, en código y gratis: el producto en las tiendas en cualquier presentación, las variedades del Mercado
     Mayorista con la misma palabra, y compras del Estado de hasta 6 años del mismo bien en cualquier unidad (sin lotes ni
     listas de varios productos).
  2. El modelo propone, por ítem y en SU unidad, un mínimo, un máximo y el más probable, citando qué evidencia usó y
     convirtiendo presentaciones (un atado de 4 beterragas pesa ~1 kg). Sin evidencia, sólo su conocimiento previo, y la
     confianza queda «baja».
  3. El código valida (mínimo ≤ probable ≤ máximo, rango no absurdo, ids de evidencia que existen) y compara lo pagado.

El rango es una ESTIMACIÓN: va en `rango_estimado` y `estimacion_frente_a_pagado` del hallazgo y nunca toca
`precio_mediana_mercado`, `diff_pct` ni `veredicto`; así no puede producir una bandera de sobreprecio ni mover el total.
"""
from __future__ import annotations

import concurrent.futures
import json
import os
import re

from .compras_estado import _buscar, _palabras, raiz, unidad_canonica

ESTIMACION_RANGO_MAX = int(os.getenv("MARKET_ESTIMACION_RANGO_MAX", "15"))      # ítems por contrato, los de más valor
ESTIMACION_TANDA = int(os.getenv("MARKET_ESTIMACION_TANDA", "4"))                # ítems por llamada al modelo
_RANGO_ANCHO_MAX = 6.0      # máximo / mínimo: más ancho no informa nada

_INSTRUCCIONES = """Eres un analista de precios de compras públicas en el Perú. Para cada ítem propón un RANGO de precio
unitario en soles, en la UNIDAD DEL ÍTEM (la que dice `unidad`), con el mínimo, el máximo y el valor más probable.

Usa primero la EVIDENCIA del ítem (ids t…, m…, e…): tiendas en otra presentación, variedades del Mercado Mayorista de
Lima, compras de otras entidades. Convierte presentaciones con lógica y dilo (un atado de 4 beterragas pesa ~1 kg; una
lata de 425 g; una caja de 12). Un precio mayorista es más bajo que el de una compra con entrega a una entidad; el de
supermercado, más alto. Si la evidencia no sirve, usa tu conocimiento previo de precios en el Perú y pon confianza
"baja". Nunca inventes una tienda, una compra ni una cifra «de una fuente». Si de verdad no hay base, no lo incluyas.

Responde SOLO JSON: {"items": [{"numero": "<n>", "minimo": <n>, "maximo": <n>, "probable": <n>,
"base": ["<ids de evidencia usados>"], "razonamiento": "<una o dos frases con la conversión>",
"confianza": "alta|media|baja"}]}"""


def _llano(s: str) -> str:
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if not unicodedata.combining(c)).lower()


def _es_lista(desc: str) -> bool:
    """«APIO, BETERRAGA, CEBOLLA ROJA, PORO…»: una compra de varias cosas no da el precio de una."""
    return desc.count(",") >= 2 or len(re.findall(r"\by\b", _llano(desc))) >= 2


def evidencia_del_item(it: dict, hasta: str | None = None, departamento: str = "") -> list[dict]:
    from . import catalogos as C
    desc = it.get("descripcion_corta") or it.get("descripcion") or ""
    palabras = _palabras(C.termino_busqueda(desc, max_palabras=3))
    if not palabras:
        return []
    cabeza = raiz(palabras[0])
    ev: list[dict] = []
    try:
        for c in C.candidatos(" ".join(palabras[:2])):
            if cabeza in _llano(c.get("producto") or "") and len([e for e in ev if e["id"].startswith("t")]) < 8:
                ev.append({"id": f"t{len(ev) + 1}", "fuente": c.get("tienda"), "producto": (c.get("producto") or "")[:120],
                           "precio": c.get("precio"), "presentacion": c.get("unidad_medida")})
    except Exception:  # noqa: BLE001  (sin tiendas se razona con lo demás)
        pass
    if unidad_canonica(it.get("unidad")) == "kilogramo":
        try:
            d = C._worker("/mayorista", {"q": palabras[0], "dias": 60, **({"hasta": hasta} if hasta else {})}) or {}
            for v in [v for v in d.get("variedades") or [] if v.get("mediana")][:5]:
                ev.append({"id": f"m{len(ev) + 1}", "fuente": "Mercado Mayorista de Lima (EMMSA)",
                           "producto": v.get("variedad"), "precio": v.get("mediana"), "presentacion": "kg",
                           "p25": v.get("p25"), "p75": v.get("p75")})
        except Exception:  # noqa: BLE001
            pass
    try:
        n_estado = 0
        for c in _buscar(palabras[:1], hasta or "", 6, departamento, raices=True):
            if (c["posible_lote"] or _es_lista(c["descripcion"] or "")
                    or not (c["moneda"] or "PEN").upper().startswith(("PEN", "SOL", "S/"))):
                continue
            ev.append({"id": f"e{len(ev) + 1}", "fuente": f"compra de {c.get('entidad') or 'una entidad'} ({c.get('fecha')})",
                       "producto": (c["descripcion"] or "")[:120], "precio": c["precio_unitario"], "presentacion": c["unidad"]})
            n_estado += 1
            if n_estado >= 8:
                break
    except Exception:  # noqa: BLE001
        pass
    return ev


def _leer(texto: str) -> list[dict]:
    from tools.self_eval import _leer_json, _lista_de
    datos = _leer_json(texto)
    if isinstance(datos, dict) and "numero" in datos and "items" not in datos:
        datos = [datos]
    return [r for r in _lista_de(datos, "items") if isinstance(r, dict)]


def _num(x) -> float | None:
    try:
        v = float(str(x).replace(",", ""))
        return v if v > 0 else None
    except (TypeError, ValueError):
        return None


def validar_rango(r: dict, evidencia: list[dict]) -> dict | None:
    """El rango que propuso el modelo, revisado en código; None si no se sostiene."""
    mn, mx, pr = _num(r.get("minimo")), _num(r.get("maximo")), _num(r.get("probable"))
    if mn is None or mx is None:
        return None
    if mn > mx:
        mn, mx = mx, mn
    if pr is None or not (mn <= pr <= mx):
        pr = round((mn + mx) / 2, 4)
    if mx / mn > _RANGO_ANCHO_MAX * 2:
        return None
    ids = {e["id"] for e in evidencia}
    base = [b for b in (r.get("base") or []) if isinstance(b, str) and b in ids]
    conf = str(r.get("confianza") or "baja").lower()
    conf = conf if conf in ("alta", "media", "baja") else "baja"
    if not base or mx / mn > _RANGO_ANCHO_MAX:
        conf = "baja"            # sin evidencia citada (sólo el modelo) o rango muy ancho
    elif conf == "alta" and len(base) < 2:
        conf = "media"
    return {"minimo": round(mn, 4), "maximo": round(mx, 4), "probable": round(pr, 4), "confianza": conf,
            "razonamiento": str(r.get("razonamiento") or "")[:400],
            "base": [e for e in evidencia if e["id"] in base],
            "metodo": "estimacion_razonada" if base else "conocimiento_previo_del_modelo"}


def _pedir(tanda: list[tuple[dict, list[dict]]], objeto: str) -> list[dict]:
    from google.genai import types
    from tools._core import _gemini_client
    entrada = [{"numero": str(it.get("numero")), "descripcion": (it.get("descripcion_corta") or "")[:200],
                "unidad": it.get("unidad"), "cantidad": it.get("cantidad"), "evidencia": ev} for it, ev in tanda]
    cfg = types.GenerateContentConfig(temperature=0.2, max_output_tokens=4000, response_mime_type="application/json",
                                      labels={"etapa": "mercado_estimacion_rango"})
    resp = _gemini_client().models.generate_content(
        model=os.getenv("MARKET_ESTIMACION_MODELO", os.getenv("MARKET_JUDGE_MODEL", "gemini-3.5-flash-lite")),
        contents=f"{_INSTRUCCIONES}\n\nOBJETO DEL CONTRATO: {objeto[:300]}\n\nÍTEMS:\n"
                 f"{json.dumps(entrada, ensure_ascii=False, default=str)}", config=cfg)
    return _leer(getattr(resp, "text", "") or "")


def frente_a_pagado(pagado, rango: dict) -> str | None:
    p = _num(pagado)
    if p is None:
        return None
    return "sobre_el_rango" if p > rango["maximo"] else "bajo_el_rango" if p < rango["minimo"] else "dentro_del_rango"


def estimar_rangos(findings: list[dict], items: list[dict], objeto: str, state: dict,
                   hasta: str | None = None, departamento: str = "") -> int:
    """Pone `rango_estimado` en los hallazgos sin precio de mercado (los de más valor, hasta ESTIMACION_RANGO_MAX).
    Devuelve cuántos recibieron rango. No cambia ningún veredicto."""
    if os.getenv("MARKET_ESTIMACION_RANGO", "1") == "0":
        return 0
    from .normalizar import _norm_num, _registrar_descarte, _registrar_recorte
    por_num = {_norm_num(it.get("numero")): it for it in items if isinstance(it, dict)}
    sin_precio = [f for f in findings if isinstance(f, dict)
                  and f.get("precio_mediana_mercado") is None and f.get("precio_mediana_comparacion") is None
                  and _norm_num(f.get("item_numero")) in por_num]

    def _valor(f):
        try:
            return float(f.get("cantidad") or 0) * float(f.get("precio_unitario_ofertado") or 0)
        except (TypeError, ValueError):
            return 0.0

    sin_precio.sort(key=_valor, reverse=True)
    if len(sin_precio) > ESTIMACION_RANGO_MAX:
        _registrar_recorte(state, "market.estimacion_rango", ESTIMACION_RANGO_MAX, len(sin_precio) - ESTIMACION_RANGO_MAX)
        sin_precio = sin_precio[:ESTIMACION_RANGO_MAX]
    if not sin_precio:
        return 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        evidencias = list(ex.map(lambda f: evidencia_del_item(por_num[_norm_num(f["item_numero"])], hasta, departamento),
                                 sin_precio))
    pares = list(zip(sin_precio, evidencias))
    tandas = [pares[i:i + ESTIMACION_TANDA] for i in range(0, len(pares), ESTIMACION_TANDA)]

    def _una(tanda):
        try:
            return tanda, _pedir([(por_num[_norm_num(f["item_numero"])], ev) for f, ev in tanda], objeto)
        except Exception as e:  # noqa: BLE001
            _registrar_descarte(state, "market.estimacion_rango", "error_modelo", f"{type(e).__name__}: {str(e)[:160]}")
            return tanda, []

    n = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
        for tanda, respuestas in ex.map(_una, tandas):
            por_resp = {_norm_num(r.get("numero")): r for r in respuestas}
            for f, ev in tanda:
                r = por_resp.get(_norm_num(f["item_numero"]))
                rango = validar_rango(r, ev) if r else None
                if not rango:
                    continue
                rango["unidad"] = f.get("unidad")
                f["rango_estimado"] = rango
                f["estimacion_frente_a_pagado"] = frente_a_pagado(f.get("precio_unitario_ofertado"), rango)
                n += 1
    return n
