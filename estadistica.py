import csv

file_path = "C:/Users/nqubo/OneDrive/Escritorio/UNI/Bioinformàtica/BITSxELA/dades_analisis.ods"

with open(file_path) as inp:
    data = csv.DictReader(inp)
    for row in data:
        print(row)