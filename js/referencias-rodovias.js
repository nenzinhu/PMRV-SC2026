/**
 * REFERENCIAS DE RODOVIAS - GRANDE FLORIANOPOLIS
 * Modulo para exibir POIs da base local pois_encontrados.csv.
 */

let refRodMapa = null;
let refRodMarcadores = [];
let refRodTiposAtivos = new Set(['fuel', 'hospital', 'police']);
let refRodPoisCache = null;

function refRodInit() {
  refRodCarregarRodovias();
  refRodInitMapa();
}

function refRodCarregarRodovias() {
  const select = document.getElementById('ref_rod_rodovia');
  if (!select) return;

  select.innerHTML = '<option value="">-- Selecione --</option>';

  if (window.RODOVIAS_GRANDE_FLORIANOPOLIS?.rodovias) {
    window.RODOVIAS_GRANDE_FLORIANOPOLIS.rodovias.forEach((rodovia) => {
      const option = document.createElement('option');
      option.value = rodovia.codigo;
      option.textContent = `${rodovia.codigo} - ${rodovia.nome}`;
      select.appendChild(option);
    });
  }
}

function refRodCarregarRodovia() {
  const rodovia = document.getElementById('ref_rod_rodovia').value;
  if (!rodovia || !refRodMapa) return;

  const rodoviaData = window.RODOVIAS_GRANDE_FLORIANOPOLIS?.rodovias?.find((r) => r.codigo === rodovia);
  if (rodoviaData) {
    refRodMapa.setView([rodoviaData.latitude_centro, rodoviaData.longitude_centro], 12);
  }
}

function refRodInitMapa() {
  if (typeof L === 'undefined') {
    console.warn('Leaflet nao carregado.');
    return;
  }

  const container = document.getElementById('ref_rod_mapa');
  if (!container || refRodMapa) return;

  refRodMapa = L.map(container).setView([-27.5969, -48.5496], 10);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(refRodMapa);
}

function refRodToggleTipo(btn) {
  const tipo = btn.getAttribute('data-tipo');
  if (refRodTiposAtivos.has(tipo)) {
    refRodTiposAtivos.delete(tipo);
    btn.classList.remove('btn-primary');
    btn.classList.add('btn-outline');
  } else {
    refRodTiposAtivos.add(tipo);
    btn.classList.remove('btn-outline');
    btn.classList.add('btn-primary');
  }
}

async function refRodBuscar() {
  const rodovia = document.getElementById('ref_rod_rodovia').value;
  const raioKm = parseInt(document.getElementById('ref_rod_raio').value, 10) || 5;
  const container = document.getElementById('ref_rod_resultados');

  if (!rodovia) {
    alert('Selecione uma rodovia primeiro.');
    return;
  }

  if (!refRodMapa) {
    alert('Mapa nao inicializado.');
    return;
  }

  if (container) {
    container.innerHTML =
      '<p style="text-align:center; color:var(--label);">Carregando POIs da base local...</p>';
  }

  refRodLimparMarcadores();

  try {
    const results = await refRodBuscarBaseLocal(rodovia, raioKm);
    refRodExibirResultados(results, rodovia, raioKm);
  } catch (error) {
    console.error('Erro ao carregar POIs locais:', error);
    if (container) {
      container.innerHTML =
        '<p style="text-align:center; color:var(--danger);">Erro ao carregar pois_encontrados.csv.</p>';
    }
  }
}

async function refRodBuscarBaseLocal(rodovia, raioKm) {
  const rows = await refRodCarregarPoisBaseLocal();
  const raioMetros = raioKm * 1000;

  return rows
    .filter((row) => row.rodovia === rodovia)
    .map((row) => {
      const tags = row.tags || {};
      const tipo = refRodClassificarTipo(tags);
      const distancia = refRodCalcularDistancia(row.lat_ref, row.lon_ref, row.lat, row.lon) * 1000;

      return {
        ...row,
        tags,
        tipo,
        distancia,
      };
    })
    .filter((row) => row.tipo && refRodTiposAtivos.has(row.tipo) && row.distancia <= raioMetros)
    .sort((a, b) => {
      if (a.km !== b.km) return a.km - b.km;
      return a.distancia - b.distancia;
    });
}

async function refRodCarregarPoisBaseLocal() {
  if (refRodPoisCache) return refRodPoisCache;

  const response = await fetch('./pois_encontrados.csv', { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error('Falha ao carregar pois_encontrados.csv');
  }

  const csvText = await response.text();
  refRodPoisCache = refRodParseCsv(csvText)
    .map((row) => refRodNormalizarLinha(row))
    .filter(
      (row) =>
        Number.isFinite(row.lat) &&
        Number.isFinite(row.lon) &&
        Number.isFinite(row.lat_ref) &&
        Number.isFinite(row.lon_ref)
    );
  return refRodPoisCache;
}

function refRodParseCsv(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(Boolean);
  if (lines.length < 2) return [];

  const headers = refRodParseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = refRodParseCsvLine(line);
    return headers.reduce((acc, header, index) => {
      acc[header] = values[index] || '';
      return acc;
    }, {});
  });
}

function refRodParseCsvLine(line) {
  const values = [];
  let current = '';
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  values.push(current);
  return values;
}

function refRodNormalizarLinha(row) {
  return {
    lat: parseFloat(row.lat_poi),
    lon: parseFloat(row.lon_poi),
    nome: row.nome || '',
    rodovia: row.rodovia,
    km: parseFloat(row.km),
    marco: row.marco,
    lat_ref: parseFloat(row.lat_ref),
    lon_ref: parseFloat(row.lon_ref),
    tags: refRodParseTags(row.tipo),
  };
}

function refRodParseTags(value) {
  if (!value) return {};

  let normalized = value.trim();
  if (!normalized) return {};

  normalized = normalized
    .replace(/None/g, 'null')
    .replace(/True/g, 'true')
    .replace(/False/g, 'false')
    .replace(/'/g, '"');

  try {
    return JSON.parse(normalized);
  } catch (error) {
    return refRodParseTagsFallback(value);
  }
}

function refRodParseTagsFallback(value) {
  const result = {};
  const matches = value.match(/'[^']+'\s*:\s*(?:"[^"]*"|'[^']*'|[^,}]+)/g);

  if (!matches) return result;

  matches.forEach((entry) => {
    const separatorIndex = entry.indexOf(':');
    if (separatorIndex === -1) return;

    const key = entry.slice(0, separatorIndex).trim().replace(/^'+|'+$/g, '');
    let rawValue = entry.slice(separatorIndex + 1).trim();

    rawValue = rawValue.replace(/^'+|'+$/g, '').replace(/^"+|"+$/g, '');
    result[key] = rawValue;
  });

  return result;
}

function refRodClassificarTipo(tags) {
  if (tags.amenity === 'fuel') return 'fuel';
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') return 'hospital';
  if (tags.amenity === 'police') return 'police';
  if (tags.amenity === 'restaurant' || tags.amenity === 'cafe') return 'restaurant';
  if (tags.shop) return 'shop';
  return null;
}

function refRodGetTipoLabel(tags, fallbackTipo) {
  if (tags.amenity === 'fuel') return 'Posto';
  if (tags.amenity === 'hospital') return 'Hospital';
  if (tags.amenity === 'clinic') return 'Clinica';
  if (tags.amenity === 'police') return 'Policia';
  if (tags.amenity === 'restaurant') return 'Restaurante';
  if (tags.amenity === 'cafe') return 'Cafe';
  if (tags.shop) return `Loja (${tags.shop})`;

  const labels = {
    fuel: 'Posto',
    hospital: 'Hospital',
    police: 'Policia',
    restaurant: 'Restaurante',
    shop: 'Loja',
  };
  return labels[fallbackTipo] || 'POI';
}

function refRodExibirResultados(elements, rodovia, raioKm) {
  const container = document.getElementById('ref_rod_resultados');
  if (!container) return;

  container.innerHTML = '';

  if (elements.length === 0) {
    container.innerHTML = `<p style="text-align:center; color:var(--label);">Nenhum POI encontrado em ${rodovia} dentro de ${raioKm} km do marco de referencia.</p>`;
    return;
  }

  elements.forEach((element) => {
    if (Number.isFinite(element.lat) && Number.isFinite(element.lon)) {
      const marker = L.marker([element.lat, element.lon])
        .addTo(refRodMapa)
        .bindPopup(refRodFormatPopup(element));
      refRodMarcadores.push(marker);
    }

    const item = document.createElement('div');
    item.className = 'result-item';
    item.style.padding = '12px';
    item.style.border = '1px solid var(--border)';
    item.style.borderRadius = '8px';
    item.style.marginBottom = '8px';
    item.innerHTML = `
      <strong>${element.nome || 'POI sem nome'}</strong><br>
      <small>${refRodGetTipoLabel(element.tags, element.tipo)}</small><br>
      <small>${element.rodovia} | KM ${refRodFormatKm(element.km)} | Marco ${element.marco || '-'}</small><br>
      <small>Distancia do marco: ${Math.round(element.distancia)} m</small><br>
      <small>Lat: ${element.lat.toFixed(6)}, Lon: ${element.lon.toFixed(6)}</small>
    `;
    container.appendChild(item);
  });

  if (refRodMarcadores.length > 0) {
    const group = new L.featureGroup(refRodMarcadores);
    refRodMapa.fitBounds(group.getBounds().pad(0.1));
  }
}

function refRodFormatPopup(element) {
  const name = element.nome || element.tags?.name || 'POI';
  const type = refRodGetTipoLabel(element.tags || {}, element.tipo);
  return `
    <strong>${name}</strong><br>
    Tipo: ${type}<br>
    ${element.rodovia} KM ${refRodFormatKm(element.km)}<br>
    Marco: ${element.marco || '-'}<br>
    Distancia do marco: ${Math.round(element.distancia)} m
  `;
}

function refRodFormatKm(km) {
  return Number.isFinite(km) ? km.toFixed(2).replace('.', ',') : '-';
}

function refRodCalcularDistancia(lat1, lon1, lat2, lon2) {
  const R = 6371;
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

function refRodLimparMarcadores() {
  refRodMarcadores.forEach((marker) => refRodMapa.removeLayer(marker));
  refRodMarcadores = [];
}

window.ref_rod_carregarRodovia = refRodCarregarRodovia;
window.ref_rod_toggleTipo = refRodToggleTipo;
window.ref_rod_buscar = refRodBuscar;

document.addEventListener('pmrv:screen-change', (event) => {
  if (event.detail?.screen === 'referencias-rodovias') {
    setTimeout(refRodInit, 100);
  }
});
