// referencias-100m.js - Referências de 100m com POIs próximos via OpenStreetMap

let ref100_rodovias = [];
let ref100_marcas = [];
let ref100_resultados = [];

function ref100_init() {
  ref100_carregarRodovias();
  ref100_setupEventListeners();
}

function ref100_setupEventListeners() {
  // Event listener para mudança de tela
  document.addEventListener('pmrv:screen-change', (event) => {
    if (event.detail?.screen === 'referencias-100m') {
      ref100_init();
    }
  });

  // Enter no campo KM
  const kmInput = document.getElementById('ref100_km');
  if (kmInput) {
    kmInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') ref100_buscar();
    });
  }
}

function ref100_carregarRodovias() {
  const select = document.getElementById('ref100_rodovia');
  if (!select) return;

  // Carregar rodovias do data/rodovias-florianopolis.js
  if (window.RODOVIAS_GRANDE_FLORIANOPOLIS?.rodovias) {
    ref100_rodovias = window.RODOVIAS_GRANDE_FLORIANOPOLIS.rodovias;
    select.innerHTML = '<option value="">-- Selecione --</option>';

    ref100_rodovias.forEach((rodovia) => {
      const option = document.createElement('option');
      option.value = rodovia.codigo;
      option.textContent = rodovia.codigo;
      select.appendChild(option);
    });
  }
}

async function ref100_buscar() {
  const rodovia = document.getElementById('ref100_rodovia')?.value;
  const kmStr = document.getElementById('ref100_km')?.value.replace(',', '.');
  const raio = parseInt(document.getElementById('ref100_raio')?.value) || 500;
  const container = document.getElementById('ref100_resultados');

  if (!rodovia) {
    ref100_mostrarMensagem('Selecione uma rodovia.', 'error');
    return;
  }

  const rodoviaData = ref100_rodovias.find((r) => r.codigo === rodovia);
  if (!rodoviaData) {
    ref100_mostrarMensagem('Rodovia não encontrada.', 'error');
    return;
  }

  ref100_mostrarMensagem('Buscando marcos de 100m...', 'loading');

  try {
    // Carregar marcos de 100m da base de dados
    const marcos = await ref100_carregarMarcos100m(rodovia);
    if (marcos.length === 0) {
      ref100_mostrarMensagem('Nenhum marco de 100m encontrado para esta rodovia.', 'error');
      return;
    }

    // Filtrar por KM se especificado
    let marcosFiltrados = marcos;
    if (kmStr && !isNaN(parseFloat(kmStr))) {
      const km = parseFloat(kmStr);
      marcosFiltrados = marcos.filter((m) => Math.abs(m.km - km) <= 1.5); // ±1.5km
    }

    if (marcosFiltrados.length === 0) {
      ref100_mostrarMensagem('Nenhum marco encontrado próximo ao KM especificado.', 'error');
      return;
    }

    ref100_mostrarMensagem(
      `Encontrados ${marcosFiltrados.length} marcos. Buscando POIs próximos...`,
      'loading'
    );

    // Para cada marco, buscar POIs próximos
    const resultados = [];
    for (const marco of marcosFiltrados.slice(0, 10)) {
      // Limitar a 10 marcos para performance
      const pois = await ref100_buscarPOIsProximos(marco.latitude, marco.longitude, raio);
      resultados.push({
        marco: marco,
        pois: pois,
      });
    }

    ref100_resultados = resultados;
    ref100_renderizarResultados(resultados);
  } catch (error) {
    console.error('Erro ao buscar referências:', error);
    ref100_mostrarMensagem('Erro ao buscar dados. Tente novamente.', 'error');
  }
}

async function ref100_carregarMarcos100m(rodovia) {
  // Carregar da base referencias_grande_florianopolis_100m.js
  if (!window.GRANDE_FLORIANOPOLIS_REFERENCIAS_100M?.rows) {
    throw new Error('Base de dados de referências 100m não carregada.');
  }

  return window.GRANDE_FLORIANOPOLIS_REFERENCIAS_100M.rows.filter((r) => r.rodovia === rodovia);
}

async function ref100_buscarPOIsProximos(lat, lon, raioMetros) {
  const raioGraus = raioMetros / 111320; // Aproximadamente metros para graus

  // Tipos de POI relevantes para PMRV
  const tipos = [
    'amenity=fuel',
    'amenity=hospital',
    'amenity=police',
    'amenity=fire_station',
    'amenity=pharmacy',
    'shop=supermarket',
    'shop=convenience',
    'amenity=restaurant',
    'tourism=hotel',
  ];

  const queries = tipos
    .map(
      (tipo) =>
        `node[${tipo}](${lat - raioGraus},${lon - raioGraus},${lat + raioGraus},${lon + raioGraus});`
    )
    .join('');

  const overpassQuery = `
        [out:json][timeout:25];
        (
            ${queries}
        );
        out body;
        >;
        out skel qt;
    `;

  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: overpassQuery,
  });

  if (!response.ok) {
    throw new Error('Erro na API Overpass');
  }

  const data = await response.json();
  const pois = data.elements || [];

  // Calcular distâncias e ordenar
  return pois
    .map((poi) => ({
      ...poi,
      distancia: ref100_calcularDistancia(lat, lon, poi.lat, poi.lon) * 1000, // metros
      tipo_label: ref100_getTipoLabel(poi.tags),
    }))
    .filter((poi) => poi.distancia <= raioMetros)
    .sort((a, b) => a.distancia - b.distancia)
    .slice(0, 5); // Máximo 5 POIs por marco
}

function ref100_calcularDistancia(lat1, lon1, lat2, lon2) {
  const R = 6371; // Raio da Terra em km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function ref100_getTipoLabel(tags) {
  if (tags.amenity === 'fuel') return '⛽ Posto';
  if (tags.amenity === 'hospital') return '🏥 Hospital';
  if (tags.amenity === 'police') return '👮 Polícia';
  if (tags.amenity === 'fire_station') return '🚒 Bombeiros';
  if (tags.amenity === 'pharmacy') return '💊 Farmácia';
  if (tags.shop === 'supermarket') return '🛒 Supermercado';
  if (tags.shop === 'convenience') return '🏪 Conveniência';
  if (tags.amenity === 'restaurant') return '🍽️ Restaurante';
  if (tags.tourism === 'hotel') return '🏨 Hotel';
  return '📍 POI';
}

function ref100_renderizarResultados(resultados) {
  const container = document.getElementById('ref100_resultados');
  if (!container) return;

  let html = `<div class="status-msg success">Encontrados ${resultados.length} marcos com POIs próximos.</div>`;

  resultados.forEach((item, index) => {
    const marco = item.marco;
    html += `
            <div class="ref100-marco-card">
                <div class="ref100-marco-header">
                    <span class="ref100-marco-km">${marco.rodovia} KM ${marco.km_label}</span>
                    <span class="ref100-marco-coords">LAT: ${marco.latitude.toFixed(6)} | LON: ${marco.longitude.toFixed(6)}</span>
                </div>
                <div class="ref100-marco-desc">${marco.descricao}</div>
                <div class="ref100-marco-actions">
                    <button class="btn btn-sm" onclick="window.open('${marco.google_maps}', '_blank')">🗺️ Google Maps</button>
                    <button class="btn btn-sm" onclick="window.open('https://www.openstreetmap.org/?mlat=${marco.latitude}&mlon=${marco.longitude}&zoom=18', '_blank')">📍 OpenStreetMap</button>
                </div>
        `;

    if (item.pois.length > 0) {
      html += `<div class="ref100-pois">`;
      item.pois.forEach((poi) => {
        html += `
                    <div class="ref100-poi-item">
                        <span class="ref100-poi-tipo">${poi.tipo_label}</span>
                        <span class="ref100-poi-nome">${poi.tags?.name || 'Sem nome'}</span>
                        <span class="ref100-poi-dist">${Math.round(poi.distancia)}m</span>
                        <button class="btn btn-xs" onclick="window.open('https://www.openstreetmap.org/?mlat=${poi.lat}&mlon=${poi.lon}&zoom=18', '_blank')">Ver</button>
                    </div>
                `;
      });
      html += `</div>`;
    } else {
      html += `<div class="ref100-no-pois">Nenhum POI encontrado próximo a este marco.</div>`;
    }

    html += `</div>`;
  });

  container.innerHTML = html;
}

function ref100_mostrarMensagem(mensagem, tipo = 'info') {
  const container = document.getElementById('ref100_resultados');
  if (!container) return;

  const classes = {
    info: 'status-msg',
    error: 'status-msg error',
    success: 'status-msg success',
    loading: 'status-msg loading',
  };

  container.innerHTML = `<div class="${classes[tipo] || 'status-msg'}">${mensagem}</div>`;
}

// Inicializar quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', () => {
  ref100_init();
});
