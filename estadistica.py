import csv

with open("datasets/dades_analisis.csv", encoding="utf-8") as f:
    data = csv.DictReader(f)
    for row in data:
        print(row)

