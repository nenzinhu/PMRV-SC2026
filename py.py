import requests
import time
import pandas as pd

# ==============================
# CONFIG
# ==============================

ARQUIVO = "referencias-grande-florianopolis-150m.xlsx"
ABA = "Referencias"

OVERPASS_URL = "http://overpass-api.de/api/interpreter"
RAIO_METROS = 100
DELAY = 1

# ==============================
# TIPOS DE POI (MAXIMO POSSÍVEL)
# ==============================

TAGS = [
    '"amenity"~"bank|atm|hospital|clinic|pharmacy|police|fire_station|post_office|restaurant|fast_food|cafe|bar|pub|ice_cream|fuel|car_wash|parking|bus_station|taxi|marketplace|school"',
    '"shop"~"supermarket|convenience|bakery|butcher|clothes|electronics|hardware|car|car_repair|tyres|motorcycle|furniture"',
    '"tourism"~"hotel|motel|guest_house|hostel|attraction|museum"',
    '"leisure"~"park|fitness_centre|sports_centre|stadium"',
    '"healthcare"~"hospital|clinic|doctor|dentist"',
]

# ==============================
# FUNÇÃO OSM
# ==============================

def buscar_pois(lat, lon):
    query = f"""
    [out:json];
    (
    """
    
    for tag in TAGS:
        query += f'node(around:{RAIO_METROS},{lat},{lon})[{tag}];\n'
    
    query += """
    );
    out body;
    """

    response = requests.post(OVERPASS_URL, data=query)
    
    if response.status_code != 200:
        return []

    data = response.json()
    
    resultados = []
    
    for el in data.get("elements", []):
        tags = el.get("tags", {})
        
        resultados.append({
            "lat_poi": el.get("lat"),
            "lon_poi": el.get("lon"),
            "nome": tags.get("name"),
            "tipo": tags,
        })
    
    return resultados


# ==============================
# LER SEU EXCEL
# ==============================

df = pd.read_excel(ARQUIVO, sheet_name=ABA)

# garantir que tem lat/lon
df = df.dropna(subset=["Latitude", "Longitude"])

# ==============================
# PROCESSAMENTO
# ==============================

resultados = []

for i, row in df.iterrows():
    lat = row["Latitude"]
    lon = row["Longitude"]
    
    print(f"Processando {i+1}/{len(df)}...")
    
    pois = buscar_pois(lat, lon)
    
    for p in pois:
        p.update({
            "rodovia": row["Rodovia"],
            "km": row["KM"],
            "marco": row["Marco"],
            "lat_ref": lat,
            "lon_ref": lon
        })
    
    resultados.extend(pois)
    
    time.sleep(DELAY)

# ==============================
# DATAFRAME FINAL
# ==============================

df_final = pd.DataFrame(resultados)

# remover duplicados
df_final = df_final.drop_duplicates(subset=["lat_poi", "lon_poi"])

# salvar
df_final.to_csv("pois_encontrados.csv", index=False)

print("FINALIZADO -> pois_encontrados.csv")