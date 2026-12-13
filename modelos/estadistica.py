import csv
import matplotlib.pyplot as plt

def find(x,ls):
    if x in ls :
        return ls.index(x)
    else:
        return (4)

def plot_development(origin):
    plt.figure(figsize=(10, 6))

    for id in origin:
        points = []
        k=0
        for session in patients[id]:
            try:
                x = int(patients[id][k][3])  # 4th position -> x axis
                y = int(patients[id][k][0])   # 1st position -> y axis
                points.append((x, y))
            except (ValueError, IndexError):
                pass  # skip sessions with empty or non-numeric values
            k+=1

        if not points:
            continue

        points.sort()  # order by x, so the line goes forward in time
        xs = [p[0] for p in points]
        ys = [p[1] for p in points]
        plt.plot(xs, ys, marker="o", label=id)

    if len(patients) <= 15:
        plt.legend(title="Patient")
    plt.grid(alpha=0.3)
    plt.tight_layout()
    plt.show()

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

plot_development(type_ELA['Bulbar'])
plot_development(type_ELA['Spine'])
plot_development(type_ELA['Limb'])