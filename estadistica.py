import csv

with open("C:/Users/nqubo/OneDrive/Escritorio/UNI/Bioinformàtica/BITSxELA/datasets/dades_analisis.csv") as f:
    categories = next(f)

    patients = {}

    data = csv.reader(f)
    for row in data:
        if row[0] not in patients:
            patients[row[0]] = []
        patients[row[0]].append(row[1:])

for id in patients:
    print(id,patients[id])