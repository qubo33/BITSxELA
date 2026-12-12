"""
als_pipeline.py
Procesa los cuestionarios ALSFRS-R semanales de un paciente y devuelve un JSON
con series (para graficar), métricas, riesgo y un resumen de texto.

Uso:
    python als_pipeline.py entrada.json            # un paciente
    python als_pipeline.py pacientes.json --rank   # lista priorizada (varios pacientes)

FORMATO DE ENTRADA (un paciente):
{
  "patient_id": "P001",
  "onset_date": "2025-03-01",            # opcional: inicio de síntomas (para ΔFS)
  "premorbid_weight_kg": 78.0,           # opcional: peso de referencia previo
  "entries": [
    {
      "date": "2026-01-05",              # ISO YYYY-MM-DD
      "q1": 4, "q2": 4, "q3": 3, ... "q12": 4,   # enteros 0-4 (null si falta)
      "weight_kg": 74.2,                 # opcional
      "author": "patient"                # patient | caregiver | clinician
    }
  ]
}
Para --rank, la entrada es una lista de pacientes con ese formato.
"""
from __future__ import annotations

import json
import sys
from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Optional, Protocol

DAYS_PER_MONTH = 30.44
QUESTIONS = [f"q{i}" for i in range(1, 13)]

# Subescalas ALSFRS-R (cada una 0-12)
SUBSCALES = {
    "bulbar":      ["q1", "q2", "q3"],    # habla, salivación, deglución
    "fine_motor":  ["q4", "q5", "q6"],    # escritura, cortar comida/gastrostomía, vestirse
    "gross_motor": ["q7", "q8", "q9"],    # girarse en cama, caminar, escaleras
    "respiratory": ["q10", "q11", "q12"], # disnea, ortopnea, insuficiencia respiratoria
}
SUBSCALE_LABELS = {
    "bulbar": "Bulbar", "fine_motor": "Motor fino",
    "gross_motor": "Motor grueso", "respiratory": "Respiratoria",
}
VALID_AUTHORS = {"patient", "caregiver", "clinician"}


# --------------------------------------------------------------------------- #
# 1. Validación y limpieza
# --------------------------------------------------------------------------- #
@dataclass
class Entry:
    day: date
    q: dict            # {"q1": int|None, ...}
    weight_kg: Optional[float]
    author: str


def parse_entries(raw_entries: list[dict]) -> tuple[list[Entry], list[str]]:
    """Valida, ordena por fecha y deja una sola entrada por día (la última)."""
    warnings: list[str] = []
    by_day: dict[date, Entry] = {}
    for i, r in enumerate(raw_entries):
        try:
            d = datetime.strptime(r["date"], "%Y-%m-%d").date()
        except (KeyError, ValueError, TypeError):
            warnings.append(f"Entrada {i}: fecha inválida, descartada.")
            continue
        q = {}
        for k in QUESTIONS:
            v = r.get(k)
            if v is None:
                q[k] = None
            elif isinstance(v, int) and not isinstance(v, bool) and 0 <= v <= 4:
                q[k] = v
            else:
                warnings.append(f"{d}: {k}={v!r} fuera de rango 0-4, tratado como faltante.")
                q[k] = None
        w = r.get("weight_kg")
        if w is not None and not (20 <= float(w) <= 250):
            warnings.append(f"{d}: peso {w} kg implausible, ignorado.")
            w = None
        author = r.get("author", "patient")
        if author not in VALID_AUTHORS:
            warnings.append(f"{d}: autor '{author}' desconocido, se usa 'patient'.")
            author = "patient"
        if d in by_day:
            warnings.append(f"{d}: entrada duplicada, se conserva la última.")
        by_day[d] = Entry(d, q, None if w is None else float(w), author)
    return [by_day[d] for d in sorted(by_day)], warnings


# --------------------------------------------------------------------------- #
# 2. Cálculos
# --------------------------------------------------------------------------- #
def subscale_scores(q: dict) -> dict:
    """Subescalas y total. Si falta algún ítem de un grupo, ese grupo es None
    (no se imputa: mejor un hueco que un dato inventado)."""
    out = {}
    for name, items in SUBSCALES.items():
        vals = [q[i] for i in items]
        out[name] = None if any(v is None for v in vals) else sum(vals)
    out["total"] = None if any(out[s] is None for s in SUBSCALES) else sum(out[s] for s in SUBSCALES)
    return out


def linear_slope_per_month(points: list[tuple[date, float]]) -> Optional[float]:
    """Pendiente por regresión lineal (mínimos cuadrados), en unidades/mes.
    Más robusta al ruido semanal que restar último - primero."""
    pts = [(d, y) for d, y in points if y is not None]
    if len(pts) < 3 or (pts[-1][0] - pts[0][0]).days < 14:
        return None
    x = [(d - pts[0][0]).days / DAYS_PER_MONTH for d, _ in pts]
    y = [v for _, v in pts]
    mx, my = sum(x) / len(x), sum(y) / len(y)
    den = sum((a - mx) ** 2 for a in x)
    if den == 0:
        return None
    return sum((a - mx) * (b - my) for a, b in zip(x, y)) / den


def weight_loss_pct(reference: float, current: float) -> float:
    return (reference - current) / reference * 100.0


def delta_fs(total: int, onset: date, today: date) -> Optional[float]:
    """ΔFS = (48 - ALSFRS-R actual) / meses desde inicio de síntomas.
    Índice clásico de velocidad de progresión (>1.1 suele considerarse rápido)."""
    months = (today - onset).days / DAYS_PER_MONTH
    return None if months <= 0 else (48 - total) / months


# --------------------------------------------------------------------------- #
# 3. Riesgo
# --------------------------------------------------------------------------- #
class RiskModel(Protocol):
    """Interfaz para enchufar vuestro modelo entrenado (p. ej. sklearn)."""
    feature_names: list[str]
    def predict_risk(self, features: list[float]) -> float: ...   # devuelve 0-100


FEATURE_NAMES = [
    "total", "bulbar", "fine_motor", "gross_motor", "respiratory",
    "slope_total", "slope_bulbar", "slope_respiratory",
    "weight_loss_pct", "delta_fs",
]


def heuristic_risk(f: dict) -> float:
    """Puntuación 0-100 TRANSPARENTE y NO VALIDADA. Sirve de marcador de posición
    hasta calibrar con vuestros datos históricos (o sustituir por un modelo
    entrenado). Los pesos son supuestos, no evidencia clínica."""
    score = 0.0
    if f.get("slope_total") is not None:                       # pérdida rápida de función
        score += min(1.0, max(0.0, -f["slope_total"] / 2.0)) * 40
    if f.get("respiratory") is not None:                       # lo más urgente
        score += (12 - f["respiratory"]) / 12 * 30
    if f.get("bulbar") is not None:
        score += (12 - f["bulbar"]) / 12 * 10
    if f.get("weight_loss_pct") is not None:                   # >=10 % = máximo
        score += min(1.0, max(0.0, f["weight_loss_pct"] / 10.0)) * 20
    return round(score, 1)


def risk_category(score: float) -> str:
    return "bajo" if score < 25 else "moderado" if score < 50 else "alto" if score < 75 else "muy alto"


# --------------------------------------------------------------------------- #
# 4. Pipeline principal -> JSON de salida
# --------------------------------------------------------------------------- #
def _series(name: str, unit: str, pts: list[tuple[date, Optional[float]]]) -> dict:
    return {
        "name": name,
        "unit": unit,
        "points": [{"x": d.isoformat(), "y": None if y is None else round(y, 2)} for d, y in pts],
    }


def analyze_patient(patient: dict, model: Optional[RiskModel] = None) -> dict:
    entries, warnings = parse_entries(patient.get("entries", []))
    pid = patient.get("patient_id", "desconocido")
    result: dict = {
        "patient_id": pid,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "n_entries": len(entries),
        "series": [], "metrics": {}, "risk": None, "summary": "", "warnings": warnings,
    }
    if not entries:
        result["summary"] = "Sin datos válidos."
        return result

    scores = [subscale_scores(e.q) for e in entries]

    # Series de puntuaciones
    result["series"].append(_series("ALSFRS-R total", "puntos (0-48)",
                                    [(e.day, s["total"]) for e, s in zip(entries, scores)]))
    for key, label in SUBSCALE_LABELS.items():
        result["series"].append(_series(f"Subescala {label}", "puntos (0-12)",
                                        [(e.day, s[key]) for e, s in zip(entries, scores)]))

    # Peso y % pérdida
    weights = [(e.day, e.weight_kg) for e in entries if e.weight_kg is not None]
    ref_w = patient.get("premorbid_weight_kg") or (weights[0][1] if weights else None)
    wl_now = wl_slope = None
    if weights and ref_w:
        loss_pts = [(d, weight_loss_pct(ref_w, w)) for d, w in weights]
        result["series"].append(_series("Peso", "kg", weights))
        result["series"].append(_series("Pérdida de peso", "% vs referencia", loss_pts))
        wl_now = loss_pts[-1][1]
        wl_slope = linear_slope_per_month(loss_pts)

    # Velocidades (pendiente por mes)
    slopes = {}
    for key in ["total", *SUBSCALES]:
        slopes[key] = linear_slope_per_month([(e.day, s[key]) for e, s in zip(entries, scores)])

    # Última puntuación completa
    last = next((s for s in reversed(scores) if s["total"] is not None), None)
    onset = patient.get("onset_date")
    dfs = None
    if last and onset:
        dfs = delta_fs(last["total"], datetime.strptime(onset, "%Y-%m-%d").date(), entries[-1].day)

    result["metrics"] = {
        "last_scores": last,
        "slope_per_month": {k: None if v is None else round(v, 2) for k, v in slopes.items()},
        "weight_loss_pct_now": None if wl_now is None else round(wl_now, 1),
        "weight_loss_pct_per_month": None if wl_slope is None else round(wl_slope, 2),
        "delta_fs": None if dfs is None else round(dfs, 2),
        "last_entry_date": entries[-1].day.isoformat(),
        "days_since_last_entry": (date.today() - entries[-1].day).days,
    }

    # Riesgo
    if last:
        feats = {
            **{k: last[k] for k in ["total", *SUBSCALES]},
            "slope_total": slopes["total"], "slope_bulbar": slopes["bulbar"],
            "slope_respiratory": slopes["respiratory"],
            "weight_loss_pct": wl_now, "delta_fs": dfs,
        }
        if model is not None:
            vec = [feats.get(n) if feats.get(n) is not None else 0.0 for n in model.feature_names]
            score, source = float(model.predict_risk(vec)), "modelo entrenado"
        else:
            score, source = heuristic_risk(feats), "heurística no validada"
        result["risk"] = {"score": score, "category": risk_category(score), "source": source}
        # Serie de riesgo en el tiempo (útil para ver la evolución en la app)
        hist = []
        for i, (e, s) in enumerate(zip(entries, scores)):
            if s["total"] is None:
                continue
            sub_pts = [(x.day, y["total"]) for x, y in zip(entries[: i + 1], scores[: i + 1])]
            f_i = {**{k: s[k] for k in ["total", *SUBSCALES]},
                   "slope_total": linear_slope_per_month(sub_pts),
                   "slope_respiratory": None, "slope_bulbar": None,
                   "weight_loss_pct": None, "delta_fs": None}
            if model is None:
                hist.append((e.day, heuristic_risk(f_i)))
        if hist:
            result["series"].append(_series("Riesgo (heurística, parcial)", "0-100", hist))

    result["summary"] = build_summary(result)
    return result


def build_summary(r: dict) -> str:
    m, risk = r["metrics"], r["risk"]
    parts = []
    if m.get("last_scores") and m["last_scores"]["total"] is not None:
        parts.append(f"ALSFRS-R actual: {m['last_scores']['total']}/48.")
    st = m["slope_per_month"].get("total")
    if st is not None:
        parts.append(f"Velocidad total: {st:+.2f} puntos/mes" + (" (descenso rápido)." if st <= -1.0 else "."))
    sr = m["slope_per_month"].get("respiratory")
    if sr is not None and sr < 0:
        parts.append(f"Subescala respiratoria en descenso ({sr:+.2f}/mes).")
    if m.get("weight_loss_pct_now") is not None:
        wl = m["weight_loss_pct_now"]
        parts.append(f"Pérdida de peso: {wl:.1f}%" + (" (≥5%, vigilar)." if wl >= 5 else "."))
    if risk:
        parts.append(f"Riesgo {risk['category']} ({risk['score']}/100, {risk['source']}).")
    if m["days_since_last_entry"] > 14:
        parts.append(f"Último cuestionario hace {m['days_since_last_entry']} días.")
    return " ".join(parts) or "Datos insuficientes para resumir."


# --------------------------------------------------------------------------- #
# 5. Lista priorizada para el médico
# --------------------------------------------------------------------------- #
def rank_patients(patients: list[dict], model: Optional[RiskModel] = None) -> dict:
    analyses = [analyze_patient(p, model) for p in patients]
    rows = []
    for a in analyses:
        if a["risk"]:
            rows.append({"patient_id": a["patient_id"], "risk_score": a["risk"]["score"],
                         "category": a["risk"]["category"], "summary": a["summary"]})
        else:
            rows.append({"patient_id": a["patient_id"], "risk_score": None,
                         "category": "sin datos", "summary": a["summary"]})
    rows.sort(key=lambda r: (r["risk_score"] is None, -(r["risk_score"] or 0)))
    for i, r in enumerate(rows, 1):
        r["priority"] = i
    return {"generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "ranking": rows, "patients": analyses}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    with open(sys.argv[1], encoding="utf-8") as fh:
        data = json.load(fh)
    out = rank_patients(data) if "--rank" in sys.argv else analyze_patient(data)
    print(json.dumps(out, ensure_ascii=False, indent=2))
