/**
 * Módulo: Mapa Interativo - Bing Maps
 * Visualiza rodovias da Grande Florianópolis + referências + GPS
 */

(function() {
  let map = null;
  let entityLayer = null;
  let userLocation = null;
  let currentRoad = null;
  let bingScriptRequested = false;
  let bingReady = false;

  function ensureBingScript() {
    if (typeof Microsoft !== 'undefined' && Microsoft.Maps) {
      bingReady = true;
      window.mapa_onScriptsLoaded();
      return;
    }

    if (bingScriptRequested) return;

    bingScriptRequested = true;
    const existingScript = document.querySelector('script[data-bing-maps="pmrv"]');
    if (existingScript) return;

    const script = document.createElement('script');
    script.src = 'https://www.bing.com/api/maps/mapcontrol?key=AveX5DP08DT0kPdtUEbOLjx8y5EYVCeI59K4uAKgMCI&callback=mapa_onScriptsLoaded';
    script.async = true;
    script.defer = true;
    script.dataset.bingMaps = 'pmrv';
    script.onerror = function() {
      bingScriptRequested = false;
      console.error('Falha ao carregar Bing Maps');
    };
    document.head.appendChild(script);
  }

  window.mapa_init = function() {
    // Popular select de rodovias imediatamente (não depende do Bing Maps)
    mapa_preencherRodovias();
    ensureBingScript();
  };

  window.mapa_onScriptsLoaded = function() {
    bingReady = true;
    
    const mapDiv = document.getElementById('mapa-container');
    if (!mapDiv) {
      console.error('Container do mapa não encontrado');
      return;
    }

    if (map) {
      Microsoft.Maps.Events.invoke(map, 'resize', null);
      mapa_exibirReferencias();
      return;
    }

    // Centro inicial: Grande Florianópolis
    const center = new Microsoft.Maps.Location(-27.5969, -48.5496);

    // Criar mapa
    map = new Microsoft.Maps.Map(mapDiv, {
      center: center,
      zoom: 12,
      mapTypeId: Microsoft.Maps.MapTypeId.road,
      showDashboard: false,
      enableClickableLogo: false,
      showScaleBar: true,
      showCopyright: false,
      disableBirdseye: true,
      maxZoom: 20,
      minZoom: 8
    });

    entityLayer = new Microsoft.Maps.EntityCollection();
    map.layers.insert(entityLayer);

    // Obter localização do usuário
    mapa_obterGPS();

    // Preencher select de rodovias
    mapa_preencherRodovias();

    // Exibir todas as referências inicialmente
    mapa_exibirReferencias();
  };

  window.mapa_preencherRodovias = function() {
    const select = document.getElementById('mapa-rodovia-select');
    if (!select) return;

    // Tenta obter rodovias da base GPS (mesma fonte do gps_preencherSelects)
    let rodovias = [];
    const gpsBase = window.GPS_RODOVIAS_SC || window.GPS_RODOVIAS_BASE;
    if (gpsBase && typeof gpsBase === 'object') {
      rodovias = Object.keys(gpsBase).sort((a, b) => {
        if (a.startsWith('SC-') && !b.startsWith('SC-')) return -1;
        if (!a.startsWith('SC-') && b.startsWith('SC-')) return 1;
        return a.localeCompare(b);
      });
    } else {
      // Fallback: obter rodovias únicas dos dados de referências
      const refs = window.GRANDE_FLORIANOPOLIS_REFERENCIAS?.rows ||
                   window.GRANDE_FLORIANOPOLIS_REFERENCIAS_100M?.rows || [];
      rodovias = [...new Set(refs.map(r => r.rodovia))].sort();
    }

    select.innerHTML = '<option value="">-- Todas as Rodovias --</option>';
    rodovias.forEach(rod => {
      const option = document.createElement('option');
      option.value = rod;
      option.textContent = rod;
      select.appendChild(option);
    });
  };

  window.mapa_exibirReferencias = function() {
    if (!map || !entityLayer) {
      console.error('Mapa não inicializado');
      return;
    }

    // Limpar pins anteriores
    entityLayer.clear();

    // Obter filtros
    const rodovia = document.getElementById('mapa-rodovia-select')?.value || '';
    const refs = (window.GRANDE_FLORIANOPOLIS_REFERENCIAS?.rows ||
                  window.GRANDE_FLORIANOPOLIS_REFERENCIAS_100M?.rows || [])
                  .filter(r => r.offset_m === 0 || r.offset_m === undefined); // só eixo principal

    // Filtrar referências
    let filtradas = rodovia ? refs.filter(r => r.rodovia === rodovia) : refs;

    // Limitar pins para não travar (máx 300 no modo "todas", sem limite por rodovia)
    const MAX_PINS = rodovia ? filtradas.length : 300;
    const step = filtradas.length > MAX_PINS ? Math.ceil(filtradas.length / MAX_PINS) : 1;
    const aExibir = filtradas.filter((_, i) => i % step === 0);

    // Cores por tipo de referência
    const cores = {
      'posto': '#FF0000',
      'pdv': '#FFA500',
      'bar': '#FFFF00',
      'hotel': '#0000FF',
      'hospital': '#FF1493',
      'policia': '#FF0000',
      'bombeiro': '#FF4500',
      'default': '#3388FF'
    };

    // Adicionar pins em lotes para não bloquear a UI
    let idx = 0;
    function addBatch() {
      const batchSize = 50;
      const end = Math.min(idx + batchSize, aExibir.length);
      for (; idx < end; idx++) {
        const ref = aExibir[idx];
        const tipo = (ref.tipo || 'default').toLowerCase();
        const cor = cores[tipo] || cores.default;
        const location = new Microsoft.Maps.Location(ref.latitude, ref.longitude);
        const pin = new Microsoft.Maps.Pushpin(location, { color: cor });
        Microsoft.Maps.Events.addHandler(pin, 'click', (function(r) {
          return function() { mapa_mostrarDetalhes(r); };
        }(ref)));
        entityLayer.add(pin);
      }
      if (idx < aExibir.length) {
        setTimeout(addBatch, 0);
      }
    }
    addBatch();

    // Ajustar zoom para mostrar todos os pins
    if (aExibir.length > 0) {
      const bounds = Microsoft.Maps.LocationRect.fromLocations(
        aExibir.map(r => new Microsoft.Maps.Location(r.latitude, r.longitude))
      );
      map.setView({ bounds: bounds, padding: 50 });
    }
  };

  window.mapa_mostrarDetalhes = function(ref) {
    const infoBox = document.getElementById('mapa-info-box');
    if (!infoBox) return;

    const distancia = userLocation ? 
      mapa_calcularDistancia(userLocation, ref.latitude, ref.longitude) : 
      'N/A';

    infoBox.innerHTML = `
      <div style="background:#1a1a1a; border:1px solid #f58220; border-radius:8px; padding:12px; color:#fff; font-size:12px;">
        <div style="font-weight:bold; font-size:14px; margin-bottom:8px; color:#f58220;">
          ${ref.rodovia} km ${Number(ref.km).toFixed(3).replace('.', ',')}
        </div>
        <div style="margin-bottom:6px;"><strong>Tipo:</strong> ${ref.tipo || 'Referência'}</div>
        <div style="margin-bottom:6px;"><strong>Descrição:</strong> ${ref.descricao || 'N/A'}</div>
        <div style="margin-bottom:6px;"><strong>Coordenadas:</strong> ${ref.latitude.toFixed(4)}, ${ref.longitude.toFixed(4)}</div>
        ${distancia !== 'N/A' ? `<div style="margin-bottom:6px;"><strong>Distância:</strong> ${distancia}</div>` : ''}
        <button class="btn btn-sm" style="width:100%; margin-top:8px;" onclick="window.open('https://www.bing.com/maps?where=${ref.latitude},${ref.longitude}', '_blank')">
          🗺️ Abrir no Bing Maps
        </button>
      </div>
    `;
  };

  window.mapa_obterGPS = function() {
    if (typeof gps_obterLocalizacao === 'function') {
      gps_obterLocalizacao();
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        function(position) {
          userLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          
          const location = new Microsoft.Maps.Location(userLocation.lat, userLocation.lng);
          
          // Mostrar localização do usuário
          const userPin = new Microsoft.Maps.Pushpin(location, {
            color: '#00FF00',
            text: '📍'
          });
          
          entityLayer.add(userPin);
          map.setView({ center: location, zoom: 14 });
          
        },
        function(error) {
          console.warn('Erro ao obter GPS:', error);
        }
      );
    }
  };

  window.mapa_calcularDistancia = function(loc1, lat2, lng2) {
    const R = 6371; // Raio da Terra em km
    const dLat = (lat2 - loc1.lat) * Math.PI / 180;
    const dLng = (lng2 - loc1.lng) * Math.PI / 180;
    
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(loc1.lat * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    if (distance < 1) {
      return `${(distance * 1000).toFixed(0)} m`;
    }
    return `${distance.toFixed(1)} km`;
  };

  window.mapa_centralizarRodovia = function() {
    if (!map) return;
    
    const rodovia = document.getElementById('mapa-rodovia-select')?.value;
    if (!rodovia) return;

    const refs = window.GRANDE_FLORIANOPOLIS_REFERENCIAS?.rows || [];
    const refsPorRodovia = refs.filter(r => r.rodovia === rodovia);
    
    if (refsPorRodovia.length === 0) return;

    const bounds = Microsoft.Maps.LocationRect.fromLocations(
      refsPorRodovia.map(r => new Microsoft.Maps.Location(r.latitude, r.longitude))
    );
    
    map.setView({ bounds: bounds, padding: 50 });
  };

  window.mapa_zoomControles = function(tipo) {
    if (!map) return;
    
    const zoom = map.getZoom();
    if (tipo === 'in') {
      map.setView({ zoom: zoom + 1 });
    } else if (tipo === 'out') {
      map.setView({ zoom: zoom - 1 });
    }
  };

  window.mapa_isReady = function() {
    return bingReady && !!map;
  };
})();
