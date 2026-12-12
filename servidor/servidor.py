"""
servidor.py
Puerta entre la app (Expo) y el programa estadístico de Sara (als_pipeline.py).
También guarda los PACIENTES DE PRUEBA (beta) y sus cuestionarios, para que el
médico y el paciente puedan usar dispositivos distintos en la demo.

    app  --POST /analizar-->  traducir_entrada()  -->  analyze_patient()  -->  traducir_salida()  -->  app

    Pacientes beta (se guardan en datos_demo.json, en esta carpeta):
      GET    /pacientes                    lista de pacientes beta con sus cuestionarios
      POST   /pacientes                    crear paciente beta (devuelve código y PIN)
      DELETE /pacientes/{id}               borrar paciente beta
      POST   /login-paciente               entrar con código y PIN
      POST   /pacientes/{id}/registros     guardar un cuestionario semanal

El script de Sara NO se toca: si cambia el formato de la app o del script,
solo hay que ajustar las dos funciones de traducción de este archivo.

Arrancar (desde la carpeta servidor/, con el entorno virtual activado):
    uvicorn servidor:app --host 0.0.0.0 --port 8000 --reload
o simplemente:
    python servidor.py

Probar a mano: abrir http://localhost:8000/docs en el navegador.
"""
from __future__ import annotations

import json
import math
import random
import threading
from datetime import date, datetime, timedelta
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from als_pipeline import analyze_patient

DIAS_POR_MES = 30.44
MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun",
                "jul", "ago", "sep", "oct", "nov", "dic"]

# Autores: la app los envía en castellano y el script de Sara los espera en inglés
AUTORES = {"paciente": "patient", "cuidador": "caregiver", "profesional": "clinician"}

# Subescalas que se dibujan juntas en una sola gráfica
SUBESCALAS = ["Subescala Bulbar", "Subescala Motor fino",
              "Subescala Motor grueso", "Subescala Respiratoria"]


# --------------------------------------------------------------------------- #
# 1. Traductor de ENTRADA: formato de la app -> formato de Sara
# --------------------------------------------------------------------------- #
def _leer_fecha(texto: str | None) -> date | None:
    if not texto:
        return None
    try:
        return datetime.strptime(texto[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def traducir_entrada(datos_app: dict) -> dict:
    """Convierte el JSON que envía la app al formato que espera analyze_patient()."""
    paciente = datos_app.get("paciente") or {}
    registros = datos_app.get("registros") or []
    if not registros:
        raise ValueError("No hay registros para analizar.")

    # Las visitas de consulta de la demo no traen fecha, solo el mes de seguimiento.
    # Se les pone una fecha aproximada: la última consulta, una semana antes del
    # primer registro de casa (o de hoy), y las anteriores cada 'mes' hacia atrás.
    fechas_casa = [f for f in (_leer_fecha(r.get("fecha")) for r in registros if r.get("origen") == "casa") if f]
    referencia = min(fechas_casa) if fechas_casa else date.today()
    meses = [r.get("mes") for r in registros if r.get("fecha") is None and r.get("mes") is not None]
    ultimo_mes = max(meses) if meses else 0

    entries = []
    for r in registros:
        fecha = _leer_fecha(r.get("fecha"))
        if fecha is None and r.get("mes") is not None:
            dias_atras = (ultimo_mes - r["mes"]) * DIAS_POR_MES + 7
            fecha = referencia - timedelta(days=round(dias_atras))
        if fecha is None:
            continue  # sin fecha ni mes: no se puede situar en el tiempo

        entrada = {
            "date": fecha.isoformat(),
            "author": AUTORES.get(r.get("autor"), "patient"),
        }
        for i in range(1, 13):
            entrada[f"q{i}"] = r.get(f"q{i}")
        if r.get("peso_kg") is not None:
            entrada["weight_kg"] = r["peso_kg"]
        entries.append(entrada)

    # Inicio de síntomas: fecha del primer registro menos los meses previos
    primera = min(datetime.strptime(e["date"], "%Y-%m-%d").date() for e in entries)
    meses_previos = paciente.get("meses_previos")
    onset = None
    if meses_previos is not None:
        onset = (primera - timedelta(days=round(meses_previos * DIAS_POR_MES))).isoformat()

    datos_sara = {"patient_id": paciente.get("paciente_id", "desconocido"), "entries": entries}
    if onset:
        datos_sara["onset_date"] = onset
    return datos_sara


# --------------------------------------------------------------------------- #
# 2. Traductor de SALIDA: formato de Sara -> formato de la app
# --------------------------------------------------------------------------- #
def _etiqueta(d: date) -> str:
    return f"{d.day} {MESES_CORTOS[d.month - 1]}"


def _puntos(serie: dict, inicio: date) -> list[dict]:
    """Fechas -> semanas desde el primer registro (número para el eje X) + etiqueta."""
    puntos = []
    for p in serie["points"]:
        d = datetime.strptime(p["x"], "%Y-%m-%d").date()
        puntos.append({
            "x": round((d - inicio).days / 7, 1),
            "y": p["y"],
            "etiqueta": _etiqueta(d),
        })
    return puntos


def _limites(puntos: list[dict], margen: float = 2) -> tuple[float, float]:
    valores = [p["y"] for p in puntos if p["y"] is not None]
    if not valores:
        return 0, 1
    return math.floor(min(valores) - margen), math.ceil(max(valores) + margen)


def traducir_salida(resultado: dict) -> dict:
    """Convierte la salida de analyze_patient() al formato que dibuja la app."""
    series = {s["name"]: s for s in resultado.get("series", [])}

    # Fecha de inicio para el eje X: el primer punto de cualquier serie
    fechas = [datetime.strptime(p["x"], "%Y-%m-%d").date()
              for s in series.values() for p in s["points"]]
    inicio = min(fechas) if fechas else date.today()

    graficas = []

    if "ALSFRS-R total" in series:
        graficas.append({
            "titulo": "ALSFRS-R total", "unidad": "puntos", "y_min": 0, "y_max": 48, "umbral": None,
            "series": [{"nombre": "Total", "puntos": _puntos(series["ALSFRS-R total"], inicio)}],
        })

    sub = [n for n in SUBESCALAS if n in series]
    if sub:
        graficas.append({
            "titulo": "Subescalas", "unidad": "puntos", "y_min": 0, "y_max": 12, "umbral": None,
            "series": [{"nombre": n.replace("Subescala ", ""), "puntos": _puntos(series[n], inicio)} for n in sub],
        })

    if "Pérdida de peso" in series:
        puntos = _puntos(series["Pérdida de peso"], inicio)
        _, maximo = _limites(puntos)
        graficas.append({
            "titulo": "Pérdida de peso", "unidad": "%", "y_min": 0, "y_max": max(12, maximo), "umbral": 10,
            "series": [{"nombre": "Pérdida de peso", "puntos": puntos}],
        })

    if "Peso" in series:
        puntos = _puntos(series["Peso"], inicio)
        minimo, maximo = _limites(puntos)
        graficas.append({
            "titulo": "Peso", "unidad": "kg", "y_min": minimo, "y_max": maximo, "umbral": None,
            "series": [{"nombre": "Peso", "puntos": puntos}],
        })

    riesgos = [n for n in series if n.startswith("Riesgo")]
    for n in riesgos:
        graficas.append({
            "titulo": n, "unidad": "puntos", "y_min": 0, "y_max": 100, "umbral": None,
            "series": [{"nombre": "Riesgo", "puntos": _puntos(series[n], inicio)}],
        })

    # Resumen: el texto de Sara partido en frases + los avisos de validación
    texto = resultado.get("summary", "")
    resumen = [f.strip() + ("" if f.strip().endswith(".") else ".")
               for f in texto.split(". ") if f.strip()]
    resumen += [f"Aviso: {w}" for w in resultado.get("warnings", [])]

    riesgo_general = resultado.get("risk")
    return {
        "version": 1,
        "paciente_id": resultado.get("patient_id"),
        "generado": resultado.get("generated_at"),
        "version_modelo": riesgo_general["source"] if riesgo_general else "sin riesgo",
        # La app espera riesgo de sonda y VNI por separado. El script de Sara da un
        # riesgo general, así que se deja vacío (la app no muestra la tarjeta) y el
        # riesgo general va en el resumen y en "riesgo_general".
        "riesgo": None,
        "riesgo_general": riesgo_general,
        "resumen": resumen,
        "graficas": graficas,
        "metricas": resultado.get("metrics", {}),
    }


# --------------------------------------------------------------------------- #
# 3. Almacén de pacientes de prueba (archivo JSON)
# --------------------------------------------------------------------------- #
# Solo para la demo: datos inventados, sin cifrar, en un archivo local.
# No uséis esto con pacientes reales.
ARCHIVO_DATOS = Path(__file__).with_name("datos_demo.json")
_candado = threading.Lock()


def _leer_almacen() -> dict:
    if ARCHIVO_DATOS.exists():
        return json.loads(ARCHIVO_DATOS.read_text(encoding="utf-8"))
    return {"pacientes": {}, "registros": {}}


def _guardar_almacen(datos: dict) -> None:
    ARCHIVO_DATOS.write_text(json.dumps(datos, ensure_ascii=False, indent=2), encoding="utf-8")


def _paciente_publico(almacen: dict, pid: str) -> dict:
    """Paciente con sus cuestionarios (para la vista del médico)."""
    return {**almacen["pacientes"][pid], "registros": almacen["registros"].get(pid, [])}


def listar_pacientes() -> list[dict]:
    with _candado:
        almacen = _leer_almacen()
        return [_paciente_publico(almacen, pid) for pid in sorted(almacen["pacientes"])]


def crear_paciente(datos: dict) -> dict:
    with _candado:
        almacen = _leer_almacen()
        numeros = [int(pid.split("-")[1]) for pid in almacen["pacientes"] if pid.startswith("BETA-")]
        pid = f"BETA-{(max(numeros) + 1 if numeros else 1):03d}"
        paciente = {
            "id": pid,
            "pin": f"{random.randint(0, 9999):04d}",
            "creado": datetime.now().isoformat(timespec="seconds"),
            "nombre": str(datos.get("nombre") or "Paciente beta"),
            "edad": datos.get("edad"),
            "sexo": datos.get("sexo"),
            "inicioBulbar": 1 if datos.get("inicioBulbar") else 0,
            "mesesPrevios": datos.get("mesesPrevios"),
            "pesoInicial": datos.get("pesoInicial"),
            "fvcInicial": datos.get("fvcInicial"),
        }
        almacen["pacientes"][pid] = paciente
        almacen["registros"][pid] = []
        _guardar_almacen(almacen)
        return paciente


def borrar_paciente(pid: str) -> None:
    with _candado:
        almacen = _leer_almacen()
        if pid not in almacen["pacientes"]:
            raise KeyError(pid)
        del almacen["pacientes"][pid]
        almacen["registros"].pop(pid, None)
        _guardar_almacen(almacen)


def login_paciente(codigo: str, pin: str) -> dict:
    with _candado:
        almacen = _leer_almacen()
        paciente = almacen["pacientes"].get((codigo or "").strip().upper())
        if not paciente or paciente["pin"] != str(pin):
            raise PermissionError("Código de paciente o PIN incorrectos")
        return paciente


def guardar_registro(pid: str, registro: dict) -> None:
    with _candado:
        almacen = _leer_almacen()
        if pid not in almacen["pacientes"]:
            raise KeyError(pid)
        lista = almacen["registros"].setdefault(pid, [])
        if not any(r.get("id") == registro.get("id") for r in lista):  # sin duplicados al reintentar
            lista.append({**registro, "pacienteId": pid})
        _guardar_almacen(almacen)


# --------------------------------------------------------------------------- #
# 4. Servidor
# --------------------------------------------------------------------------- #
app = FastAPI(title="Pròxima · programa estadístico")

# CORS: deja que la versión web de la app (otro puerto) llame al servidor
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def estado() -> dict:
    """Para comprobar que el servidor está encendido."""
    return {"estado": "ok"}


@app.post("/analizar")
def analizar(datos_app: dict) -> dict:
    """Recibe los datos de la app, los analiza con el script de Sara y devuelve el resultado."""
    try:
        datos_sara = traducir_entrada(datos_app)
        resultado = analyze_patient(datos_sara)
        return traducir_salida(resultado)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:  # cualquier otro fallo: se devuelve el motivo
        raise HTTPException(status_code=500, detail=f"Error al analizar: {error}") from error


@app.get("/pacientes")
def ruta_listar_pacientes() -> list[dict]:
    return listar_pacientes()


@app.post("/pacientes")
def ruta_crear_paciente(datos: dict) -> dict:
    return crear_paciente(datos)


@app.delete("/pacientes/{pid}")
def ruta_borrar_paciente(pid: str) -> dict:
    try:
        borrar_paciente(pid)
    except KeyError as error:
        raise HTTPException(status_code=404, detail="Ese paciente no existe") from error
    return {"ok": True}


@app.post("/login-paciente")
def ruta_login_paciente(datos: dict) -> dict:
    try:
        return login_paciente(datos.get("codigo", ""), datos.get("pin", ""))
    except PermissionError as error:
        raise HTTPException(status_code=401, detail=str(error)) from error


@app.post("/pacientes/{pid}/registros")
def ruta_guardar_registro(pid: str, registro: dict) -> dict:
    try:
        guardar_registro(pid, registro)
    except KeyError as error:
        raise HTTPException(status_code=404, detail="Ese paciente no existe") from error
    return {"ok": True}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("servidor:app", host="0.0.0.0", port=8000, reload=True)
