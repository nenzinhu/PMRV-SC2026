/**
 * Módulo: Referências Próximas
 * Base local de marcos a cada 100m — sem APIs externas.
 * Para cada marco exibe coordenadas, link Google Maps e busca direta por categoria.
 */

(function () {
  const SCREEN_CHANGE_EVENT = 'pmrv:screen-change';

  // Categorias de busca → termos para o Google Maps Search
  const CATEGORIAS = {
    posto:        'posto de gasolina',
    samu:         'hospital SAMU',
    bombeiro:     'corpo de bombeiros',
    policia:      'delegacia polícia',
    borracharia:  'borracharia',
    conveniencia: 'mercado conveniência',
    farmacia:     'farmácia',
    restaurante:  'restaurante',
    loja:         'loja',
  };

  // ─── Init ──────────────────────────────────────────────────────────────────
  window.ref_prox_init = function () {
    if (typeof gps_preencherSelects === 'function') gps_preencherSelects();
    _renderPlaceholder();
  };

  // ─── Controle de categorias ────────────────────────────────────────────────
  window.ref_prox_toggleCat = function (btn) {
    btn.classList.toggle('btn-primary');
    btn.classList.toggle('btn-outline');
  };

  function _getCategoriasSelecionadas() {
    const btns = document.querySelectorAll('#ref_prox_categorias .btn.btn-primary');
    return Array.from(btns).map(b => b.dataset.cat).filter(c => CATEGORIAS[c]);
  }

  // ─── Busca principal ───────────────────────────────────────────────────────
  window.ref_prox_buscar = function () {
    const rodovia  = document.getElementById('ref_prox_rodovia').value;
    const kmStr    = document.getElementById('ref_prox_km').value;
    const statusEl = document.getElementById('ref_prox_status');
    const btn      = document.getElementById('btn-ref-prox-buscar');

    if (!rodovia) { alert('Selecione uma rodovia primeiro.'); return; }

    let kmCentro = -1;
    if (kmStr) {
      kmCentro = parseFloat(kmStr.replace(',', '.'));
      if (isNaN(kmCentro)) kmCentro = -1;
    }

    btn.disabled = true;
    btn.innerText = 'Buscando...';
    statusEl.innerText = 'Carregando marcos...';
    document.getElementById('ref_prox_results').innerHTML = '';

    const marcos = _getMarcos(rodovia, kmCentro);

    if (marcos.length === 0) {
      statusEl.innerText = 'Nenhum marco encontrado para esta rodovia/km.';
      btn.disabled = false;
      btn.innerText = '🔍 Buscar referências';
      return;
    }

    const cats = _getCategoriasSelecionadas();
    _renderMarcos(marcos, cats, rodovia, kmCentro);

    statusEl.innerText = `${marcos.length} marcos exibidos.${cats.length ? ' Clique em "Buscar" para abrir no Google Maps.' : ''}`;
    btn.disabled = false;
    btn.innerText = '🔍 Buscar referências';
  };

  // ─── Marcos da base local ──────────────────────────────────────────────────
  function _getMarcos(rodovia, kmCentro) {
    const rows = (
      window.GRANDE_FLORIANOPOLIS_REFERENCIAS?.rows ||
      window.GRANDE_FLORIANOPOLIS_REFERENCIAS_100M?.rows || []
    ).filter(r => r.rodovia === rodovia && (r.offset_m === 0 || r.offset_m === undefined));

    if (kmCentro >= 0) {
      return rows
        .filter(r => r.km >= kmCentro - 1.5 && r.km <= kmCentro + 2.0)
        .sort((a, b) => Math.abs(a.km - kmCentro) - Math.abs(b.km - kmCentro));
    }
    return rows.sort((a, b) => a.km - b.km);
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  function _renderMarcos(marcos, cats, rodovia, kmCentro) {
    const container = document.getElementById('ref_prox_results');
    container.innerHTML = _buildHeader(rodovia, kmCentro, marcos.length);
    marcos.forEach(m => container.appendChild(_criarCard(m, cats)));
  }

  function _criarCard(marco, cats) {
    const lat = marco.latitude.toFixed(6);
    const lng = marco.longitude.toFixed(6);
    const gmUrl = `https://www.google.com/maps?q=${lat},${lng}`;

    // Monta botões de busca por categoria
    const botoesCategoria = cats.map(cat => {
      const termo = encodeURIComponent(CATEGORIAS[cat]);
      const url = `https://www.google.com/maps/search/${termo}/@${lat},${lng},16z`;
      return `<a href="${url}" target="_blank" style="text-decoration:none;">
        <button class="btn btn-sm btn-outline" style="font-size:11px; padding:3px 8px;">${CATEGORIAS[cat]}</button>
      </a>`;
    }).join('');

    const wrap = document.createElement('div');
    wrap.style.cssText = `
      background: var(--surface);
      border: 1px solid var(--border);
      border-left: 4px solid var(--primary);
      border-radius: 12px;
      padding: 14px;
      margin-bottom: 10px;
    `;

    wrap.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
        <div>
          <strong style="font-size:15px; color:var(--text);">
            ${_esc(marco.rodovia)} KM ${_esc(marco.km_label || _fmtKm(marco.km))}
          </strong>
          <div style="font-size:11px; color:var(--muted); margin-top:2px;">${_esc(marco.nome_local || marco.descricao || '')}</div>
        </div>
        <div style="flex-shrink:0; display:flex; gap:6px;">
          <button class="btn btn-sm"
            onclick="navigator.clipboard.writeText('${lat}, ${lng}').then(() => { this.innerText='✓ Copiado'; setTimeout(() => this.innerText='📋 Copiar', 2000); })"
            style="font-size:11px; padding:4px 8px;">📋 Copiar</button>
          <a href="${gmUrl}" target="_blank" style="text-decoration:none;">
            <button class="btn btn-sm" style="font-size:11px; padding:4px 8px;">📍 Ver</button>
          </a>
        </div>
      </div>
      <div style="font-size:10px; font-family:monospace; color:var(--label); background:rgba(0,0,0,0.15); padding:5px 8px; border-radius:4px; margin-bottom:${cats.length ? '8px' : '0'};">
        ${lat}, ${lng}
      </div>
      ${cats.length ? `<div style="display:flex; flex-wrap:wrap; gap:6px;">${botoesCategoria}</div>` : ''}
    `;

    return wrap;
  }

  // ─── Header e placeholder ──────────────────────────────────────────────────
  function _buildHeader(rodovia, kmCentro, total) {
    const kmInfo = kmCentro >= 0
      ? `${_esc(rodovia)} km ${_fmtKm(kmCentro)} (±2km) — ${total} marcos`
      : `${_esc(rodovia)} — ${total} marcos`;
    return `
      <div style="border:1px solid rgba(249,115,22,.24); background:linear-gradient(180deg,rgba(249,115,22,.10),rgba(0,0,0,0)); border-radius:10px; padding:12px; margin-bottom:12px;">
        <div style="font-size:10px; font-weight:800; letter-spacing:.6px; text-transform:uppercase; color:var(--primary);">REFERÊNCIAS A CADA 100M</div>
        <div style="font-size:17px; font-weight:900; color:var(--text); margin-top:4px;">${kmInfo}</div>
        <div style="font-size:11px; color:var(--label); margin-top:3px;">Base local · Links diretos para Google Maps</div>
      </div>
    `;
  }

  function _renderPlaceholder() {
    const container = document.getElementById('ref_prox_results');
    if (!container) return;
    container.innerHTML = `
      <div style="border:1px dashed var(--border); border-radius:10px; padding:16px; text-align:center; color:var(--muted);">
        <div style="font-size:28px; margin-bottom:8px;">🗺️</div>
        <div style="font-size:13px;">Selecione a rodovia, o KM e as categorias desejadas, depois clique em <strong>Buscar referências</strong>.</div>
      </div>
    `;
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────
  function _fmtKm(v) {
    return Number(v).toFixed(3).replace('.', ',');
  }

  function _esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  document.addEventListener(SCREEN_CHANGE_EVENT, event => {
    if (event?.detail?.screen === 'referencias-proximas') {
      window.ref_prox_init();
    }
  });

  window.ref_prox_atualizarReferenciaPrincipal = function () {
    _renderPlaceholder();
  };

})();
