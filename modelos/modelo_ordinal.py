# =====================================================================
# MODELO DE REGRESIÓN LOGÍSTICA ORDINAL PARA LA DEGLUCIÓN (Q3)
# =====================================================================

import csv
import json
import random
from datetime import datetime
from pathlib import Path

import matplotlib
matplotlib.use("Agg")                 # guarda la gráfica sin abrir ventanas
import matplotlib.pyplot as plt
import numpy as np
from statsmodels.miscmodels.ordinal_model import OrderedModel


# ---------------------------------------------------------------------
# 1. CONFIGURACIÓN (copiad los nombres EXACTOS de vuestras columnas)
# ---------------------------------------------------------------------
# Rutas RELATIVAS al repositorio: funcionan en cualquier ordenador (Windows o Mac).
# Este script está en  BITSxELA/modelos/  -> la raíz del repositorio es la carpeta de arriba.
RAIZ = Path(__file__).resolve().parent.parent
ARCHIVO = RAIZ / "datasets" / "dades_analisis.csv"
CARPETA_FIGURAS = RAIZ / "docs" / "figuras"
SALIDA_APP = RAIZ / "proxima" / "src" / "modelo" / "modelo_q3.json"   # lo lee la app
SEPARADOR = ","

COL_ID = "subject_id"
COL_Q3 = "Q3_Swallowing"
COL_Q5B = "Q5b_Cutting_with_Gastrostomy"
COL_DIAS = "ALSFRS_Delta"

UMBRAL_SONDA = 1             # Q3 <= 1  ->  indicación de sonda (definición del plan)


# ---------------------------------------------------------------------
# 2. LEER LOS DATOS:  visitas = { paciente: [(dia, q3, tiene_sonda), ...] }
# ---------------------------------------------------------------------
visitas = {}
with open(ARCHIVO, encoding="utf-8", newline="") as f:
    for fila in csv.DictReader(f, delimiter=SEPARADOR):
        if fila[COL_DIAS] == "" or fila[COL_Q3] == "":
            continue
        paciente = fila[COL_ID]
        dia = float(fila[COL_DIAS])
        q3 = int(float(fila[COL_Q3]))
        tiene_sonda = fila[COL_Q5B] != ""      # si responde la 5b, ya tiene sonda
        if paciente not in visitas:
            visitas[paciente] = []
        visitas[paciente].append((dia, q3, tiene_sonda))

print("Pacientes leídos:", len(visitas))


# ---------------------------------------------------------------------
# 3. CREAR LOS EJEMPLOS PARA EL MODELO
#    Cada ejemplo = una visita (HOY) + la visita siguiente (FUTURO).
#    Pistas (X):  Q3 de hoy, días en el ensayo, días hasta la próxima
#                 visita y cuánto bajó Q3 desde la visita anterior.
#    Respuesta (y): Q3 en la próxima visita.
# ---------------------------------------------------------------------
NOMBRES_PISTAS = ["q3_hoy", "dias_en_ensayo", "dias_hasta_siguiente", "bajada_previa"]


def pistas(q3_hoy, dia_hoy, dias_hasta, q3_anterior):
    """Devuelve la lista de pistas de una visita, en el mismo orden siempre."""
    bajada = q3_anterior - q3_hoy          # cuántos puntos bajó desde la visita anterior
    return [q3_hoy, dia_hoy, dias_hasta, bajada]


ejemplos = {}     # { paciente: [ (pistas, q3_siguiente), ... ] }

for paciente in visitas:
    lista = sorted(visitas[paciente])     # visitas ordenadas por día
    ejemplos[paciente] = []
    for i in range(len(lista) - 1):
        dia_hoy, q3_hoy, sonda_hoy = lista[i]
        dia_sig, q3_sig, sonda_sig = lista[i + 1]

        # Si HOY ya tiene sonda (Q3 <= 1 o responde la 5b) no hay nada que
        # predecir. Además, usar la 5b como pista sería hacer trampa.
        if q3_hoy <= UMBRAL_SONDA or sonda_hoy:
            continue

        dias_hasta = dia_sig - dia_hoy
        if dias_hasta <= 0 or dias_hasta > 365:
            continue

        if i == 0:
            q3_anterior = q3_hoy           # primera visita: no hay anterior
        else:
            q3_anterior = lista[i - 1][1]

        x = pistas(q3_hoy, dia_hoy, dias_hasta, q3_anterior)
        ejemplos[paciente].append((x, q3_sig))


# ---------------------------------------------------------------------
# 4. SEPARAR PACIENTES: 80 % para entrenar y 20 % para comprobar
#    (por PACIENTE, nunca por visita: así el modelo no "ve" al paciente
#    que luego tiene que predecir)
# ---------------------------------------------------------------------
lista_pacientes = [p for p in ejemplos if len(ejemplos[p]) > 0]
random.seed(1)                   # para que salga siempre igual
random.shuffle(lista_pacientes)
corte = int(len(lista_pacientes) * 0.8)
pac_entreno = lista_pacientes[:corte]
pac_prueba = lista_pacientes[corte:]

X_entreno, y_entreno, X_prueba, y_prueba = [], [], [], []
for p in pac_entreno:
    for x, y in ejemplos[p]:
        X_entreno.append(x)
        y_entreno.append(y)
for p in pac_prueba:
    for x, y in ejemplos[p]:
        X_prueba.append(x)
        y_prueba.append(y)

print("Pacientes para entrenar:", len(pac_entreno), "| ejemplos:", len(y_entreno))
print("Pacientes para comprobar:", len(pac_prueba), "| ejemplos:", len(y_prueba))


# ---------------------------------------------------------------------
# 5. ENTRENAR EL MODELO ORDINAL
# ---------------------------------------------------------------------
modelo = OrderedModel(np.array(y_entreno), np.array(X_entreno, dtype=float),
                      distr="logit")
resultado = modelo.fit(method="bfgs", disp=False)

categorias = sorted(set(y_entreno))      # los niveles de Q3 que ha visto, p. ej. [0,1,2,3,4]
print("\nNiveles de Q3 que ha aprendido:", categorias)

print("\nPeso de cada pista (negativo = empuja hacia Q3 más BAJO, peor):")
for nombre, coef in zip(NOMBRES_PISTAS, resultado.params[:len(NOMBRES_PISTAS)]):
    print(f"  {nombre:22s} {coef:+.3f}")


def probabilidades(x):
    """Probabilidad de cada nivel de Q3 para una visita. Devuelve un diccionario."""
    p = resultado.predict(np.array([x], dtype=float))[0]
    return {cat: p[i] for i, cat in enumerate(categorias)}


def prob_igual_o_menor(probs, nivel):
    """P(Q3 <= nivel): suma de las probabilidades de ese nivel y los de debajo."""
    return sum(probs[c] for c in probs if c <= nivel)


# ---------------------------------------------------------------------
# 6. COMPROBAR EL MODELO con los pacientes que NO ha visto
# ---------------------------------------------------------------------
aciertos_modelo = 0
aciertos_simple = 0          # comparación: "la próxima visita será igual que hoy"
alarma = {"bien_avisado": 0, "falsa_alarma": 0, "no_avisado": 0, "bien_tranquilo": 0}

for x, y_real in zip(X_prueba, y_prueba):
    probs = probabilidades(x)
    y_predicho = max(probs, key=probs.get)        # el nivel más probable
    if y_predicho == y_real:
        aciertos_modelo += 1
    if x[0] == y_real:                            # x[0] es el Q3 de hoy
        aciertos_simple += 1

    avisa = prob_igual_o_menor(probs, UMBRAL_SONDA) > 0.5
    pasa = y_real <= UMBRAL_SONDA
    if avisa and pasa:
        alarma["bien_avisado"] += 1
    elif avisa and not pasa:
        alarma["falsa_alarma"] += 1
    elif not avisa and pasa:
        alarma["no_avisado"] += 1
    else:
        alarma["bien_tranquilo"] += 1

n = len(y_prueba)
print("\n=== COMPROBACIÓN (pacientes nuevos) ===")
print(f"Acierta el nivel exacto de Q3: {100 * aciertos_modelo / n:.1f} %")
print(f"Regla simple 'igual que hoy':  {100 * aciertos_simple / n:.1f} %  (el modelo debería ganar)")
print(f"\nAlarma 'Q3 <= {UMBRAL_SONDA} en la próxima visita' (probabilidad > 50 %):")
print(f"  Avisa y pasa (bien):            {alarma['bien_avisado']}")
print(f"  Avisa y no pasa (falsa alarma): {alarma['falsa_alarma']}")
print(f"  No avisa y pasa (se le escapa): {alarma['no_avisado']}")
print(f"  No avisa y no pasa (bien):      {alarma['bien_tranquilo']}")


# ---------------------------------------------------------------------
# 7. EVOLUCIÓN DE UN PACIENTE: desde su última visita sin sonda,
#    ¿qué probabilidad hay de Q3 <= UMBRAL_SONDA dentro de 30, 60... 365 días?
# ---------------------------------------------------------------------
# Elegimos un paciente de prueba que tenga al menos 3 ejemplos
paciente = None
for p in pac_prueba:
    if len(ejemplos[p]) >= 3:
        paciente = p
        break

if paciente is None:
    print("\nNo hay ningún paciente de prueba con 3 o más visitas útiles.")
else:
    x_ultimo = ejemplos[paciente][-1][0]     # pistas de su última visita útil
    q3_hoy, dia_hoy, _, _ = x_ultimo
    q3_anterior = q3_hoy + x_ultimo[3]

    horizontes = [30, 60, 90, 180, 270, 365]
    p_sonda = []
    print(f"\n=== PACIENTE {paciente} (Q3 hoy = {q3_hoy}, día {dia_hoy:.0f}) ===")
    for dias in horizontes:
        probs = probabilidades(pistas(q3_hoy, dia_hoy, dias, q3_anterior))
        p_sonda.append(100 * prob_igual_o_menor(probs, UMBRAL_SONDA))
        print(f"  dentro de {dias:3d} días:  P(Q3 <= {UMBRAL_SONDA}) = {p_sonda[-1]:5.1f} %")

    plt.figure(figsize=(7, 4))
    plt.plot(horizontes, p_sonda, marker="o", label=f"P(Q3 ≤ {UMBRAL_SONDA}): indicación de sonda")
    plt.axhline(50, color="grey", linestyle="--", label="50 %")
    plt.xlabel("Días desde la última visita")
    plt.ylabel("Probabilidad (%)")
    plt.ylim(0, 100)
    plt.title(f"Evolución prevista de la deglución: paciente {paciente}")
    plt.legend()
    plt.tight_layout()
    CARPETA_FIGURAS.mkdir(parents=True, exist_ok=True)
    ruta_figura = CARPETA_FIGURAS / "evolucion_paciente.png"
    plt.savefig(ruta_figura, dpi=150)
    print("\nGráfica guardada:", ruta_figura)


# ---------------------------------------------------------------------
# 8. EXPORTAR EL MODELO PARA LA APP  ->  proxima/src/modelo/modelo_q3.json
#    La app calcula las mismas probabilidades en el móvil con estos números.
#    Fórmula de statsmodels (logit):
#        P(Q3 <= k) = 1 / (1 + e^-(umbral_k - suma(coef_i * pista_i)))
# ---------------------------------------------------------------------
n_pistas = len(NOMBRES_PISTAS)
coeficientes = resultado.params[:n_pistas]

# OJO: statsmodels guarda los umbrales "transformados" (el primero tal cual y
# los demás como logaritmo de la diferencia). transform_threshold_params los
# devuelve reales, con -inf y +inf en los extremos, que se quitan.
umbrales = modelo.transform_threshold_params(resultado.params)[1:-1]

# Un ejemplo calculado aquí, para que la app compruebe que da lo mismo
x_ejemplo = X_prueba[0] if X_prueba else X_entreno[0]
probs_ejemplo = probabilidades(x_ejemplo)

exportado = {
    "nota": "Generado por modelos/modelo_ordinal.py. No editar a mano: volver a ejecutar el script.",
    "esEjemplo": False,
    "tipo": "logistica_ordinal",
    "generado": datetime.now().isoformat(timespec="seconds"),
    "variable": "q3",
    "descripcion": "Nivel de la pregunta 3 (tragar) en la próxima visita",
    "umbral_sonda": UMBRAL_SONDA,
    "categorias": [int(c) for c in categorias],
    "pistas": NOMBRES_PISTAS,
    "coeficientes": {nombre: float(c) for nombre, c in zip(NOMBRES_PISTAS, coeficientes)},
    "umbrales": [float(u) for u in umbrales],
    "dias_maximos": 365,
    "metricas": {
        "pacientes_entreno": len(pac_entreno),
        "pacientes_prueba": len(pac_prueba),
        "ejemplos_prueba": n,
        "acierto_nivel_exacto": round(aciertos_modelo / n, 3),
        "acierto_regla_simple": round(aciertos_simple / n, 3),
        "alarma_sonda": alarma,
    },
    "ejemplo_prueba": {
        "pistas": {nombre: float(v) for nombre, v in zip(NOMBRES_PISTAS, x_ejemplo)},
        "probabilidades": {str(int(c)): float(p) for c, p in probs_ejemplo.items()},
    },
}

SALIDA_APP.parent.mkdir(parents=True, exist_ok=True)
with open(SALIDA_APP, "w", encoding="utf-8") as f:
    json.dump(exportado, f, ensure_ascii=False, indent=2)
print("\nModelo exportado para la app:", SALIDA_APP)
