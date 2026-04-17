/**
 * Rodovias da Grande Florianópolis
 * Base de dados com metadados geográficos
 */

window.RODOVIAS_GRANDE_FLORIANOPOLIS = {
  "rodovias": [
    {
      "codigo": "SC-281",
      "nome": "SC-281",
      "descricao": "São José → Antonio Carlos",
      "km_inicial": 0.0,
      "km_final": 18.2,
      "latitude_centro": -27.6234,
      "longitude_centro": -48.6789,
      "tipo": "estadual",
      "municipios": ["São José", "Biguaçu", "Antônio Carlos"]
    },
    {
      "codigo": "SC-400",
      "nome": "SC-400",
      "descricao": "Florianópolis - Via de Ligação",
      "km_inicial": 0.0,
      "km_final": 3.662,
      "latitude_centro": -27.5856,
      "longitude_centro": -48.5234,
      "tipo": "estadual",
      "municipios": ["Florianópolis"]
    },
    {
      "codigo": "SC-401",
      "nome": "SC-401",
      "descricao": "Florianópolis - Eixo Centro-Norte",
      "km_inicial": 0.0,
      "km_final": 40.115,
      "latitude_centro": -27.5678,
      "longitude_centro": -48.5423,
      "tipo": "estadual",
      "municipios": ["Florianópolis"]
    },
    {
      "codigo": "SC-402",
      "nome": "SC-402",
      "descricao": "Florianópolis - Eixo Sudeste",
      "km_inicial": 0.0,
      "km_final": 18.834,
      "latitude_centro": -27.6234,
      "longitude_centro": -48.4856,
      "tipo": "estadual",
      "municipios": ["Florianópolis"]
    },
    {
      "codigo": "SC-403",
      "nome": "SC-403",
      "descricao": "Florianópolis - Via Conexão",
      "km_inicial": 0.0,
      "km_final": 8.5,
      "latitude_centro": -27.5945,
      "longitude_centro": -48.5612,
      "tipo": "estadual",
      "municipios": ["Florianópolis"]
    },
    {
      "codigo": "SC-404",
      "nome": "SC-404",
      "descricao": "Florianópolis - Ramal",
      "km_inicial": 0.0,
      "km_final": 12.3,
      "latitude_centro": -27.6123,
      "longitude_centro": -48.5234,
      "tipo": "estadual",
      "municipios": ["Florianópolis"]
    },
    {
      "codigo": "SC-405",
      "nome": "SC-405",
      "descricao": "Ramal de Conexão",
      "km_inicial": 0.0,
      "km_final": 5.6,
      "latitude_centro": -27.5834,
      "longitude_centro": -48.5956,
      "tipo": "estadual",
      "municipios": ["Florianópolis"]
    }
  ],
  "centro_mapa": {
    "latitude": -27.5969,
    "longitude": -48.5496,
    "zoom_inicial": 12,
    "zoom_minimo": 8,
    "zoom_maximo": 20
  },
  "tipos_referencia": {
    "posto": { "cor": "#FF0000", "icone": "⛽", "nome": "Posto de Gasolina" },
    "pdv": { "cor": "#FFA500", "icone": "🏪", "nome": "PDV/Comércio" },
    "bar": { "cor": "#FFFF00", "icone": "🍻", "nome": "Bar/Restaurante" },
    "hotel": { "cor": "#0000FF", "icone": "🏨", "nome": "Hotel" },
    "hospital": { "cor": "#FF1493", "icone": "🏥", "nome": "Hospital" },
    "policia": { "cor": "#FF0000", "icone": "🚔", "nome": "Polícia" },
    "bombeiro": { "cor": "#FF4500", "icone": "🚒", "nome": "Bombeiros" },
    "samu": { "cor": "#FF69B4", "icone": "🚑", "nome": "SAMU" },
    "default": { "cor": "#3388FF", "icone": "📍", "nome": "Referência" }
  }
};
