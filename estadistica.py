import csv

import csv

with open("dades_analisis.csv", "r") as f:
    data = csv.DictReader(f)
    for row in data:
        print(row)