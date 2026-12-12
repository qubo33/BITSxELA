import csv

with open("C:/Users/nqubo/OneDrive/Escritorio/UNI/Bioinformàtica/BITSxELA/datasets/dades_analisis.csv") as f:
    categories = next(f)

    patients = {}

    data = csv.reader(f)
    for row in data:
        if row[0] not in patients:
            patients[row[0]] = []
        patients[row[0]].append(row[1:])



type_ELA = {'Bulbar':[], 'Spine':[], 'Limb':[], 'Other':[], 'NA':[]}

with open("C:/Users/nqubo/OneDrive/Escritorio/UNI/Bioinformàtica/BITSxELA/datasets/classify.csv") as f:
    type = ['Bulbar', 'Limb', 'Spine', 'Other', 'NA']
    caps = next(f)
    classified = csv.reader(f)
    for row in classified:
        if row[0] in patients:
            
            t = find('1',row[1:])
            #print(row[0],row[1:],"->",t)
            type_ELA[type[t]].append(row[0])

for key in type_ELA:
    print(key,len(type_ELA[key]))