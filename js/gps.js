/**
 * PMRV-SC: Módulo GPS & Localização Especializada (Refatorado)
 * Otimizado para Performance Espacial, Resiliência Offline e Acessibilidade.
 */

const GPS_RODOVIAS_BASE = {
  "SC-401": [
    { km: 0, lat: -27.581512, lng: -48.513470 },
    { km: 19.3, lat: -27.434800, lng: -48.463500 }
  ]
};

const GPS_CONFIG = {
  DISTANCIA_ALERTA_OFFROAD: 500, // metros
  TIMEOUT_GEO: 10000,
  PRECISAO_MINIMA: 50, // metros
  WINDOW_SIZE: 0.015 // ~1.5km para indexação espacial simples
};

const GPS_REVERSE_CACHE = new Map();

const GPS_MONITOR_STATE = {
  watchId: null,
  activeScreen: 'home',
  unsupportedLogged: false
};

const GPS_RODOVIA_ALIASES = {
  'SC-401': ['rodovia josé carlos daxavier', 'rodovia jose carlos daxavier', 'sc 401', 'sc-401'],
  'SC-405': ['rodovia governador aderbal ramos da silva', 'aderbal ramos da silva', 'sc 405', 'sc-405'],
  'SC-406': ['rodovia armando calil bulos', 'armando calil bulos', 'sc 406', 'sc-406'],
  'BR-282': ['br 282', 'br-282', 'via expressa', 'rodovia governador pedro ivo campos']
};

/**
 * Formatação de KM (Padrão 000.000)
 */
export const formatarKm = (km) => {
  return typeof km === 'number' ? km.toFixed(3).replace('.', ',') : '---';
};

/**
 * Normalização de texto para comparação segura
 */
export const normalizarTexto = (value) => {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
};

/**
 * Cálculo de Distância Haversine (Otimizado)
 */
export const calcularDistancia = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Projeta ponto sobre segmento de reta
 */
export const projetarPonto = (px, py, ax, ay, bx, by) => {
  const r2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
  if (r2 === 0) return { lat: ax, lng: ay };
  let t = ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / r2;
  t = Math.max(0, Math.min(1, t));
  return {
    lat: ax + t * (bx - ax),
    lng: ay + t * (by - ay)
  };
};

/**
 * Identifica a Rodovia e KM mais próximos (Otimizado com Indexação Espacial)
 */
export const identificarRodoviaKM = (lat, lng) => {
  let melhorRodovia = null;
  let melhorKm = 0;
  let menorDistanciaSq = Infinity;

  const bancoRodovias = window.GPS_RODOVIAS_SC || GPS_RODOVIAS_BASE;
  const { WINDOW_SIZE } = GPS_CONFIG;

  for (const rodovia in bancoRodovias) {
    const pontos = bancoRodovias[rodovia];

    for (let i = 0; i < pontos.length - 1; i++) {
      const p1 = pontos[i];
      const p2 = pontos[i + 1];

      // Indexação Espacial Simples: Filtro de Janela (Bounding Box)
      const minLat = Math.min(p1.lat, p2.lat) - WINDOW_SIZE;
      const maxLat = Math.max(p1.lat, p2.lat) + WINDOW_SIZE;
      const minLng = Math.min(p1.lng, p2.lng) - WINDOW_SIZE;
      const maxLng = Math.max(p1.lng, p2.lng) + WINDOW_SIZE;

      if (lat < minLat || lat > maxLat || lng < minLng || lng > maxLng) continue;

      const projetado = projetarPonto(lat, lng, p1.lat, p1.lng, p2.lat, p2.lng);
      const dLat = lat - projetado.lat;
      const dLng = lng - projetado.lng;
      const distSq = dLat * dLat + dLng * dLng;

      if (distSq < menorDistanciaSq) {
        menorDistanciaSq = distSq;
        melhorRodovia = rodovia;

        const d12Sq = (p2.lat - p1.lat) * (p2.lat - p1.lat) + (p2.lng - p1.lng) * (p2.lng - p1.lng);
        const d1pSq = (projetado.lat - p1.lat) * (projetado.lat - p1.lat) + (projetado.lng - p1.lng) * (projetado.lng - p1.lng);
        const proporcao = d12Sq > 0 ? Math.sqrt(d1pSq / d12Sq) : 0;
        melhorKm = p1.km + (p2.km - p1.km) * proporcao;
      }
    }
  }

  if (melhorRodovia) {
    // Validação de proximidade real (threshold de 1km para match positivo)
    const distMetros = Math.sqrt(menorDistanciaSq) * 111320; // Aproximação deg to m
    if (distMetros < 1000) {
      if (distMetros > GPS_CONFIG.DISTANCIA_ALERTA_OFFROAD && typeof window.core_showToast === 'function') {
        window.core_showToast(`Atenção: Você está a ${Math.round(distMetros)}m da rodovia.`, 'warning');
      }
      return { rodovia: melhorRodovia, km: melhorKm, distanciaMetros: distMetros };
    }
  }

  return null;
};

/**
 * Resolve endereço por Geocoding Reverso com Fallback Offline
 */
export const resolverEndereco = async (lat, lng, pontoProximo) => {
  // Otimização de Cache: Reduz precisão para cachear áreas próximas (aprox 10m)
  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (GPS_REVERSE_CACHE.has(cacheKey)) return GPS_REVERSE_CACHE.get(cacheKey);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=pt-BR`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    
    if (!response.ok) throw new Error('Network error');
    
    const data = await response.json();
    const endereco = data.display_name || 'Endereço aproximado';
    GPS_REVERSE_CACHE.set(cacheKey, endereco);
    return endereco;
  } catch (error) {
    console.warn('GPS Offline: Usando estimativa.');
    if (pontoProximo) {
      return `Rodovia ${pontoProximo.rodovia}, KM ${formatarKm(pontoProximo.km)} - Próximo a ${pontoProximo.rodovia}`;
    }
    return `Localização Offline (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  }
};

/**
 * Preenche selects de rodovias de forma assíncrona
 */
export const preencherSelects = async () => {
  let banco = GPS_RODOVIAS_BASE;
  try {
    const data = await window.PMRV?.dataManager?.loadResource('gps_data', 'data/gps_data_sc.json');
    if (data) {
      window.GPS_RODOVIAS_SC = data;
      banco = data;
    }
  } catch (err) {
    console.error('Base GPS fallback:', err);
  }

  const rodovias = Object.keys(banco).sort((a, b) => a.localeCompare(b));
  const selectQuery = ['pmrv_rodovia', 'pat_manual_rodovia', 'ref_rodovia', 'ref_prox_rodovia']
    .map(id => `#${id}`)
    .join(',');
    
  document.querySelectorAll(selectQuery).forEach(el => {
    const isManualOrRef = el.id === 'pat_manual_rodovia' || el.id === 'ref_prox_rodovia';
    if (isManualOrRef && el.options.length > 2) return;

    const valorAtual = el.value;
    el.innerHTML = '';

    const needsDefault = el.id === 'pmrv_rodovia' || el.id === 'ref_prox_rodovia';
    if (needsDefault) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '-- Selecione --';
      el.appendChild(opt);
    }

    rodovias.forEach(rod => {
      const opt = document.createElement('option');
      opt.value = rod;
      opt.textContent = rod;
      el.appendChild(opt);
    });

    if (el.id === 'pat_manual_rodovia') {
      const opt = document.createElement('option');
      opt.value = 'OUTRA';
      opt.textContent = 'Outra...';
      el.appendChild(opt);
    }

    if (valorAtual) el.value = valorAtual;
  });
};

/**
 * Atualiza UI com resultados de localização
 */
export const setResultado = (payload) => {
  const box = document.getElementById('pmrv_gps_result');
  if (!box || !payload) return;

  const { accuracy, rotuloLocal, km, referencia, descricao, mensagem, encontrado } = payload;

  const updates = {
    'pmrv_gps_rodovia': rotuloLocal || '---',
    'pmrv_gps_km': (encontrado && typeof km === 'number') ? formatarKm(km) : '---',
    'pmrv_gps_acc': typeof accuracy === 'number' ? `${accuracy.toFixed(0)} m` : '---',
    'pmrv_gps_desc': referencia || descricao || '---',
    'pmrv_gps_msg': mensagem || ''
  };

  Object.entries(updates).forEach(([id, text]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  });

  box.classList.remove('hidden');
};

/**
 * Descreve o local baseado em coordenadas
 */
export const descreverLocal = async (lat, lng) => {
  const resultado = identificarRodoviaKM(lat, lng);
  const endereco = await resolverEndereco(lat, lng, resultado);

  if (resultado) {
    const localStr = `Rodovia ${resultado.rodovia} km ${formatarKm(resultado.km)}`;
    return {
      encontrado: true,
      rodovia: resultado.rodovia,
      km: resultado.km,
      rotuloLocal: `Rodovia ${resultado.rodovia}`,
      localPrincipal: localStr,
      referencia: endereco,
      descricao: `${localStr} | ${endereco}`,
      mensagem: 'Rodovia identificada automaticamente.'
    };
  }

  return {
    encontrado: false,
    rodovia: null,
    km: null,
    rotuloLocal: 'Endereço',
    localPrincipal: endereco,
    referencia: '',
    descricao: endereco,
    mensagem: 'Localização por endereço aproximado.'
  };
};

/**
 * Simulação de Localização (Modo Teste)
 */
export const simularLocalizacao = async () => {
  const pontos = [
    { lat: -27.5000, lng: -48.4900, msg: 'SC-401 próximo ao Square' },
    { lat: -27.6550, lng: -48.4980, msg: 'SC-405 Rio Tavares' }
  ];

  const ponto = pontos[Math.floor(Math.random() * pontos.length)];
  const resultado = await descreverLocal(ponto.lat, ponto.lng);
  
  setResultado({ ...resultado, accuracy: 0, mensagem: `[TESTE] ${ponto.msg}` });
  alert(`MODO TESTE\n\n${ponto.msg}\n\n${resultado.descricao}`);
};

/**
 * Obtém localização do dispositivo
 */
export const obterLocalizacao = () => {
  if (!navigator.geolocation) return alert('GPS não suportado.');

  const btn = document.querySelector('.btn-gps-localizar, .btn-gps-minimal');
  const originalText = btn?.innerHTML;
  if (btn) {
    btn.innerHTML = 'Buscando...';
    btn.disabled = true;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      const res = await descreverLocal(latitude, longitude);

      if (res.encontrado) {
        // Atualiza campos de formulário se existirem
        const rodEl = document.getElementById('pmrv_rodovia');
        const kmEl = document.getElementById('pmrv_km');
        if (rodEl) {
          rodEl.value = res.rodovia;
          window.pmrv_verificarRodovia?.();
        }
        if (kmEl) {
          kmEl.value = formatarKm(res.km);
          window.pmrv_atualizar?.();
        }
      }

      setResultado({ ...res, accuracy });
      if (btn) {
        btn.innerHTML = originalText;
        btn.disabled = false;
      }
      alert(`📍 Localização identificada!\n\n${res.descricao}`);
    },
    (err) => {
      alert(`Erro GPS: ${err.message}`);
      if (btn) {
        btn.innerHTML = originalText;
        btn.disabled = false;
      }
    },
    { enableHighAccuracy: true, timeout: 15000 }
  );
};

/**
 * Calcula a posição de referência em relação à rodovia (Eixo ou Margem).
 * Especialmente útil para registros na Grande Florianópolis / Granja.
 */
export const calcularReferencia100Metros = (lat, lng, rodovia, km) => {
  const bancoRodovias = window.GPS_RODOVIAS_SC || GPS_RODOVIAS_BASE;
  const pontos = bancoRodovias[rodovia];

  if (!Array.isArray(pontos) || pontos.length < 2) return null;

  let menorDistanciaMetros = Infinity;
  let kmFinal = km;

  for (let i = 0; i < pontos.length - 1; i++) {
    const p1 = pontos[i];
    const p2 = pontos[i + 1];

    if (Math.abs(lat - p1.lat) > 0.015 && Math.abs(lat - p2.lat) > 0.015) continue;

    const p = projetarPonto(lat, lng, p1.lat, p1.lng, p2.lat, p2.lng);
    const dist = calcularDistancia(lat, lng, p.lat, p.lng) * 1000;

    if (dist < menorDistanciaMetros) {
      menorDistanciaMetros = dist;
      const d12Sq = (p2.lat - p1.lat) ** 2 + (p2.lng - p1.lng) ** 2;
      const d1pSq = (p.lat - p1.lat) ** 2 + (p.lng - p1.lng) ** 2;
      const proporcao = d12Sq > 0 ? Math.sqrt(d1pSq / d12Sq) : 0;
      kmFinal = p1.km + (p2.km - p1.km) * proporcao;
    }
  }

  if (menorDistanciaMetros < 100) {
    return {
      referencia: `Rodovia ${rodovia} km ${formatarKm(kmFinal)}`,
      km: kmFinal,
      status: 'eixo'
    };
  } else if (menorDistanciaMetros < 1000) {
    return {
      referencia: `Margem da Rodovia ${rodovia} km ${formatarKm(kmFinal)}`,
      km: kmFinal,
      status: 'margem',
      distancia: menorDistanciaMetros
    };
  }

  return null;
};

// Exportações para compatibilidade legada se necessário
window.gps_preencherSelects = preencherSelects;
window.gps_obterLocalizacao = obterLocalizacao;
window.gps_simularLocalizacao = simularLocalizacao;
window.calcularReferencia100Metros = calcularReferencia100Metros;

document.addEventListener('DOMContentLoaded', () => {
  preencherSelects();
});
