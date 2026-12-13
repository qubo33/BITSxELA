# =====================================================================
# MODELO DE REGRESIÓN LOGÍSTICA ORDINAL PARA LA DEGLUCIÓN (Q3)
# =====================================================================

import csv
import os
import random
import numpy as np
import matplotlib.pyplot as plt
from statsmodels.miscmodels.ordinal_model import OrderedModel


ARCHIVO = "copiaALSFRS.csv"
SEPARADOR = ";"

COL_ID = "subject_id"
COL_Q3 = "Q3_Swallowing"
COL_Q5B = "Q5b_Cutting_with_Gastrostomy"
COL_DIAS = "ALSFRS_Delta"
COL_Q1 = "Q1_Speech"                 
COL_Q2 = "Q2_Salivation"             

UMBRAL_SONDA = 2             # Q3 <= 2  ->  indicación de sonda

# 2. LEER LOS DATOS:
visitas = {}
with open(ARCHIVO, encoding="utf-8-sig") as f:
    for fila in csv.DictReader(f, delimiter=SEPARADOR):
        if fila[COL_DIAS] == "" or fila[COL_Q3] == "":
            continue
        if fila[COL_Q1] == "" or fila[COL_Q2] == "":
            continue
        paciente = fila[COL_ID]
        dia = float(fila[COL_DIAS])
        q3 = int(float(fila[COL_Q3]))
        tiene_sonda = fila[COL_Q5B] != ""      # si responde la 5b, ya tiene sonda
        q1 = int(float(fila[COL_Q1]))         
        q2 = int(float(fila[COL_Q2]))          
        if paciente not in visitas:
            visitas[paciente] = []
        visitas[paciente].append((dia, q3, tiene_sonda, q1, q2)) 

print("Pacientes leídos:", len(visitas))


# 3. CREAR LOS EJEMPLOS PARA EL MODELO
NOMBRES_PISTAS = ["q3_hoy", "dias_en_ensayo", "dias_hasta_siguiente", "bajada_previa","velocidad",
                  "q1_hoy", "q2_hoy"]   


def pistas(q3_hoy, dia_hoy, dias_hasta, q3_anterior, velocidad, q1_hoy, q2_hoy): 
    """Devuelve la lista de pistas de una visita, en el mismo orden siempre."""
    bajada = q3_anterior - q3_hoy      
    return [q3_hoy, dia_hoy, dias_hasta, bajada, velocidad, q1_hoy, q2_hoy]    


ejemplos = {}   

for paciente in visitas:
    lista = sorted(visitas[paciente])     # visitas ordenadas por día
    ejemplos[paciente] = []
    for i in range(len(lista) - 1):
        dia_hoy, q3_hoy, sonda_hoy, q1_hoy, q2_hoy = lista[i]    
        dia_sig, q3_sig, sonda_sig, _, _ = lista[i + 1]      

        # Si HOY ya tiene sonda (Q3 <= 1 o responde la 5b) no hay nada que predecir. Además, usar la 5b como pista sería hacer trampa.
        if q3_hoy <= UMBRAL_SONDA or sonda_hoy:
            continue

        dias_hasta = dia_sig - dia_hoy
        if dias_hasta <= 0 or dias_hasta > 365:
            continue

        if i == 0:
            q3_anterior = q3_hoy           # primera visita: no hay anterior
        else:
            q3_anterior = lista[i - 1][1]

        dia_primera = lista[0][0]             
        q3_primera = lista[0][1]               
        meses = (dia_hoy - dia_primera) / 30.44
        if meses > 0:
            velocidad = (q3_primera - q3_hoy) / meses
        else:
            velocidad = 0

        x = pistas(q3_hoy, dia_hoy, dias_hasta, q3_anterior, velocidad, q1_hoy, q2_hoy)
        ejemplos[paciente].append((x, q3_sig))


# 4. SEPARAR PACIENTES: 80 % para entrenar y 20 % para comprobar
lista_pacientes = [p for p in ejemplos if len(ejemplos[p]) > 0]
random.seed(1)                  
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


# 5. ENTRENAR EL MODELO ORDINAL
modelo = OrderedModel(np.array(y_entreno), np.array(X_entreno, dtype=float),
                      distr="logit")
resultado = modelo.fit(method="bfgs", disp=False)

categorias = sorted(set(y_entreno))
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


# 6. COMPROBAR EL MODELO con los pacientes que NO ha visto
aciertos_modelo = 0
aciertos_simple = 0     
alarma = {"bien_avisado": 0, "falsa_alarma": 0, "no_avisado": 0, "bien_tranquilo": 0}

for x, y_real in zip(X_prueba, y_prueba):
    probs = probabilidades(x)
    y_predicho = max(probs, key=probs.get)        # el nivel más probable
    if y_predicho == y_real:
        aciertos_modelo += 1
    if x[0] == y_real:                            # x[0] es el Q3 de hoy
        aciertos_simple += 1

    avisa = prob_igual_o_menor(probs, UMBRAL_SONDA) > 0.05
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
print(f"\nAlarma 'Q3 <= {UMBRAL_SONDA} en la próxima visita' (probabilidad > 5 %):")
print(f"  Verdaderos positivos:            {alarma['bien_avisado']}")
print(f"  Falsos positivos: {alarma['falsa_alarma']}")
print(f"  Falsos negativos: {alarma['no_avisado']}")
print(f"  Verdaderos negativos:      {alarma['bien_tranquilo']}")

# Probar varios límites para la alarma
print("\n=== ¿QUÉ LÍMITE USAMOS PARA AVISAR? ===")
total_bajan = sum(1 for y in y_prueba if y <= UMBRAL_SONDA)
print("Visitas que bajan a Q3 <= 2:", total_bajan)

for limite in [0.1, 0.2, 0.3, 0.4, 0.5]:
    detecta = 0
    avisos = 0
    for x, y_real in zip(X_prueba, y_prueba):
        if prob_igual_o_menor(probabilidades(x), UMBRAL_SONDA) > limite:
            avisos += 1
            if y_real <= UMBRAL_SONDA:
                detecta += 1
    print(f"Límite {int(limite * 100)} %: detecta {detecta} de {total_bajan} "
          f"({100 * detecta / total_bajan:.1f} %) | avisos: {avisos} | "
          f"aciertan: {100 * detecta / max(avisos, 1):.1f} %")

# Comparación: regla simple "avisar a todos los que están en 3"
detecta = 0
avisos = 0
for x, y_real in zip(X_prueba, y_prueba):
    if x[0] == 3:
        avisos += 1
        if y_real <= UMBRAL_SONDA:
            detecta += 1
print(f"Regla 'avisar si Q3 = 3': detecta {detecta} de {total_bajan} "
      f"({100 * detecta / total_bajan:.1f} %) | avisos: {avisos} | "
      f"aciertan: {100 * detecta / max(avisos, 1):.1f} %")



# 7. EVOLUCIÓN DE UN PACIENTE:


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
    q3_hoy, dia_hoy, _, bajada, velocidad, q1_hoy, q2_hoy = x_ultimo   # NUEVO: q1_hoy, q2_hoy
    q3_anterior = q3_hoy + bajada

    # GRÁFICA PARA LA PRESENTACIÓN
    UMBRAL_GRAFICA = 50        

    # Colores de IDIBELL
    ROJO_IDIBELL = "#AF292E"   # Pantone 1805
    NEGRO_IDIBELL = "#1E1E1E"  # Process Black
    GRIS_IDIBELL = "#8D9091"   # Pantone 877C
    ROJO_SUAVE = "#F6E7E7"  
    TEXTO_SUAVE = "#6B6E6F"

    horizontes = list(range(5, 366, 5))                 # días, de 5 en 5
    meses_eje = [d / 30.44 for d in horizontes]          # los mismos puntos, en meses

    # Tres versiones del MISMO paciente: solo cambian el habla (Q1) y la saliva (Q2)
    versiones = [
        ("Habla mal y babea", 2, 2, ROJO_IDIBELL, 2.5),
        ("Paciente real", q1_hoy, q2_hoy, NEGRO_IDIBELL, 3.5),
        ("Habla bien y controla la saliva", 4, 4, GRIS_IDIBELL, 2.5),
    ]

    plt.rcParams.update({
        "font.family": ["Arial", "DejaVu Sans"],
        "font.size": 12,
        "axes.spines.top": False, "axes.spines.right": False,
        "axes.edgecolor": GRIS_IDIBELL, "axes.labelcolor": NEGRO_IDIBELL,
        "xtick.color": TEXTO_SUAVE, "ytick.color": TEXTO_SUAVE,
    })
    fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(13, 9.5), sharex=True,
                                   gridspec_kw={"height_ratios": [3, 2.2], "hspace": 0.12})
    fig.subplots_adjust(left=0.2, right=0.74, top=0.88, bottom=0.1)

    # Título y subtítulo (con fig.text para que no se corten)
    fig.text(0.2, 0.955, "¿Cuándo necesitará la sonda?", fontsize=20, fontweight="bold",
             color=NEGRO_IDIBELL)
    fig.text(0.2, 0.915, f"Mismo paciente (hoy traga con alguna dificultad, Q3 = {q3_hoy}): "
             "solo cambia cómo habla y controla la saliva", fontsize=12, color=TEXTO_SUAVE)

    # Panel de arriba: zona de riesgo alto sombreada
    ax1.axhspan(UMBRAL_GRAFICA, 100, color=ROJO_SUAVE, zorder=0, linewidth=0)
    ax1.axhline(UMBRAL_GRAFICA, color=ROJO_IDIBELL, linestyle="--", linewidth=1)
    ax1.text(0.2, 97, f"Más del {UMBRAL_GRAFICA} %: buen momento para hablar de la sonda",
             color=ROJO_IDIBELL, fontsize=11, ha="left", va="top")

    # Panel de abajo: zona de indicación de sonda (Q3 <= 2) sombreada
    ax2.axhspan(-0.2, 2, color=ROJO_SUAVE, zorder=0, linewidth=0)

    print(f"\n=== PACIENTE DE EJEMPLO (Q3 hoy = {q3_hoy}, Q1 = {q1_hoy}, Q2 = {q2_hoy}) ===")
    finales = []     # [riesgo al final, nombre, color] para escribir los nombres al final

    for n, (nombre, q1, q2, color, grosor) in enumerate(versiones):
        riesgos = []
        q3_esperado = []
        for dias in horizontes:
            probs = probabilidades(pistas(q3_hoy, dia_hoy, dias, q3_anterior, velocidad, q1, q2))
            riesgos.append(100 * prob_igual_o_menor(probs, UMBRAL_SONDA))
            q3_esperado.append(sum(nivel * probs[nivel] for nivel in probs))   # media ponderada

        ax1.plot(meses_eje, riesgos, color=color, linewidth=grosor, solid_capstyle="round")
        ax2.plot(meses_eje, q3_esperado, color=color, linewidth=grosor, solid_capstyle="round")
        finales.append([riesgos[-1], nombre, color])

        # Buscar cuándo el riesgo pasa del umbral (regla de tres entre dos puntos)
        mes_cruce = None
        for i in range(1, len(horizontes)):
            if riesgos[i - 1] < UMBRAL_GRAFICA <= riesgos[i]:
                fraccion = (UMBRAL_GRAFICA - riesgos[i - 1]) / (riesgos[i] - riesgos[i - 1])
                mes_cruce = meses_eje[i - 1] + fraccion * (meses_eje[i] - meses_eje[i - 1])
                break

        if mes_cruce is None:
            print(f"  {nombre}: no pasa del {UMBRAL_GRAFICA} % en un año")
        else:
            print(f"  {nombre}: pasa del {UMBRAL_GRAFICA} % a los {mes_cruce * 30.44:.0f} días "
                  f"(≈ {mes_cruce:.0f} meses)")
            ax1.plot([mes_cruce, mes_cruce], [0, UMBRAL_GRAFICA], color=color,
                     linestyle=":", linewidth=1.5)
            ax1.scatter([mes_cruce], [UMBRAL_GRAFICA], color=color, s=110, zorder=3,
                        edgecolor="white", linewidth=2)
            texto_meses = "≈ 1 mes" if round(mes_cruce) == 1 else f"≈ {mes_cruce:.0f} meses"
            ax1.annotate(texto_meses, (mes_cruce, UMBRAL_GRAFICA),
                         xytext=(0, -30 - 26 * n), textcoords="offset points",   # cada etiqueta más abajo
                         ha="center", color=color, fontsize=12, fontweight="bold",
                         bbox=dict(facecolor="white", edgecolor=color, linewidth=1.2,
                                   boxstyle="round,pad=0.35"))

        print(f"     Q3 esperado: hoy ≈ {q3_esperado[0]:.2f}, "
              f"a los 6 meses ≈ {q3_esperado[35]:.2f}, al año ≈ {q3_esperado[-1]:.2f}")

    # Nombre de cada línea al final de la línea (sin leyenda).
    # Si dos nombres quedan muy juntos, separamos el de abajo para que no se pisen.
    finales.sort(reverse=True)
    for i in range(1, len(finales)):
        if finales[i - 1][0] - finales[i][0] < 7:
            finales[i][0] = finales[i - 1][0] - 7
    for altura, nombre, color in finales:
        ax1.text(12.25, altura, nombre, color=color, fontsize=12, fontweight="bold", va="center")

    # Panel de arriba: ejes
    ax1.set_ylim(0, 100)
    ax1.set_yticks([0, 25, 50, 75, 100])
    ax1.set_yticklabels(["0 %", "25 %", "50 %", "75 %", "100 %"])
    ax1.set_ylabel("Riesgo de necesitar la sonda", labelpad=10)
    ax1.grid(axis="y", color="#EDEDED", linewidth=0.8)
    ax1.tick_params(length=0)

    # Panel de abajo: eje Y completo de la ALSFRS-R (de 0 a 4), en palabras
    ax2.set_ylim(-0.2, 4.2)
    ax2.set_yticks([0, 1, 2, 3, 4])
    ax2.set_yticklabels(["0 · Solo se alimenta\npor sonda",
                         "1 · Sonda como\ncomplemento",
                         "2 · Cambia la textura\n(indicación de sonda)",
                         "3 · Se atraganta\na veces",
                         "4 · Come normal"], fontsize=10.5)
    ax2.set_ylabel("Deglución esperada (Q3)", labelpad=10)
    ax2.grid(axis="y", color="#EDEDED", linewidth=0.8)
    ax2.tick_params(length=0)
    ax2.set_xlabel("Meses desde hoy", labelpad=8)
    ax2.set_xticks(range(0, 13))
    ax2.set_xlim(0, 12)

    fig.text(0.2, 0.025, "Regresión logística ordinal entrenada con datos de PRO-ACT. "
             "Pistas: deglución (Q3), habla (Q1) y saliva (Q2) de la ALSFRS-R.",
             fontsize=9, color=GRIS_IDIBELL)
    plt.savefig("grafica_presentacion.png", dpi=200, facecolor="white")
    print("\nGráfica NUEVA guardada: grafica_presentacion.png")