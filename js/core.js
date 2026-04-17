/* ---------------------------------------------------------------
   NAMESPACE GLOBAL PMRV - CORE ENGINE
--------------------------------------------------------------- */
/* global PMRV */
window.PMRV = window.PMRV || {};

/**
 * Formata o campo de KM impedindo caracteres não numéricos e garantindo o formato '000.000'.
 * @param {HTMLInputElement} input - O elemento de entrada do KM.
 */
function core_formatarKM(input) {
  // Remove tudo que não for dígito
  let val = input.value.replace(/\D/g, '');

  // Limita a 6 caracteres (000.000)
  if (val.length > 6) {
    val = val.substring(0, 6);
  }

  // Completa com zeros à esquerda se necessário
  val = val.padStart(6, '0');

  // Aplica a máscara 000.000
  const parteInteira = val.substring(0, 3);
  const parteDecimal = val.substring(3, 6);

  input.value = `${parteInteira}.${parteDecimal}`;

  // Dispara evento de input para atualizar cálculos dependentes
  input.dispatchEvent(new Event('input'));
}

function core_validarNumero(input, min, max) {
  const val = parseFloat(input.value);
  if (isNaN(val)) {
    input.value = min;
  } else if (val < min) {
    input.value = min;
  } else if (val > max) {
    input.value = max;
  }
  input.dispatchEvent(new Event('input'));
}

window.core_formatarKM = core_formatarKM;
window.core_validarNumero = core_validarNumero;

PMRV.core = (function () {
  const SCREENS = [
    'home',
    'assumir',
    'patrulhamento',
    'infracoes',
    'envolvidos',
    'pmrv',
    'danos',
    'relatorio',
    'pesos',
    'tacografo',
    'croqui',
    'referencias-rodovias',
    'referencias-100m',
    'docs',
    'prazos-transito',
    'contatos',
    'help',
    'ended',
    'module-missing',
  ];
  const APP_WIDE_SCREENS = new Set(['infracoes', 'croqui']);
  const SCREEN_CHANGE_EVENT = 'pmrv:screen-change';

  function getById(id) {
    return document.getElementById(id);
  }

  function setText(el, text) {
    if (el) {el.textContent = text;}
  }

  function getExistingScreen(name) {
    return getById('screen-' + name) ? name : null;
  }

  function go(name) {
    const requestedTarget = getExistingScreen(name);
    const fallbackTarget = getExistingScreen('module-missing') || 'home';
    const target = requestedTarget || (name === 'home' ? 'home' : fallbackTarget);

    if (!requestedTarget && name !== 'home') {
      const missingModuleName = getById('missing-module-name');
      if (missingModuleName) {setText(missingModuleName, name);}
    }

    SCREENS.forEach((id) => {
      const el = getById('screen-' + id);
      if (!el) {return;}

      const isActive = id === target;
      el.classList.toggle('active', isActive);
      if (!isActive) {return;}

      el.scrollTop = 0;

      setTimeout(() => {
        const heading = el.querySelector('h1, h2, .card-title, .btn');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus();
        }
      }, 250);
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      const btnId = btn.id.replace('nav-', '');
      btn.classList.toggle('active', btnId === target || (target === 'home' && btnId === 'home'));
    });

    const app = document.querySelector('.app');
    if (app) {app.classList.toggle('app-wide', APP_WIDE_SCREENS.has(target));}

    const container = getById('main-container');
    if (container) {container.scrollTop = 0;}

    document.dispatchEvent(
      new CustomEvent(SCREEN_CHANGE_EVENT, {
        detail: {
          requested: name,
          screen: target,
          exists: !!requestedTarget,
        },
      })
    );

    if (target === 'pesos' && typeof window.pes_init === 'function') {window.pes_init();}
    if (target === 'tacografo' && typeof window.tac_init === 'function') {window.tac_init();}
    if (target === 'prazos-transito' && typeof window.prazos_init === 'function')
    {window.prazos_init();}
    if (target === 'patrulhamento' && typeof window.pat_init === 'function') {window.pat_init();}
    if (target === 'pmrv' && typeof window.pmrv_init === 'function') {window.pmrv_init();}
    if (target === 'infracoes' && typeof window.infra_init === 'function') {window.infra_init();}
    if (target === 'danos' && typeof window.danPrepararTela === 'function')
    {window.danPrepararTela();}
    if (typeof window.gps_onScreenChange === 'function') {window.gps_onScreenChange(target);}
    if (target === 'docs') {docs_switchTab('bases');}
  }

  function cic_switchTab(tab) {
    const contentRegras = getById('cic-content-regras');
    const contentDecisao = getById('cic-content-decisao');
    const tabRegras = getById('tab-cic-regras');
    const tabDecisao = getById('tab-cic-decisao');

    if (contentRegras && contentDecisao) {
      contentRegras.classList.toggle('hidden', tab !== 'regras');
      contentDecisao.classList.toggle('hidden', tab !== 'decisao');
      tabRegras?.classList.toggle('btn-primary', tab === 'regras');
      tabDecisao?.classList.toggle('btn-primary', tab === 'decisao');
    }
  }

  function docs_switchTab(tab) {
    const tabs = ['bases', 'ciclomotores', 'estrangeiros', 'aet', 'pops'];
    tabs.forEach((id) => {
      getById('docs-content-' + id)?.classList.toggle('hidden', id !== tab);
      getById('tab-docs-' + id)?.classList.toggle('btn-primary', id === tab);
    });

    if (tab === 'ciclomotores') {docs_ciclomotoresSwitchTab('');}
  }

  function docs_ciclomotoresSwitchTab(tab) {
    const tabs = [
      'lei',
      'fiscalizar',
      'como-fazer',
      'autuar',
      'nao-autuar',
      'equipamentos',
      'documentos',
    ];
    tabs.forEach((id) => {
      getById('docs-ciclomotores-' + id)?.classList.toggle('hidden', !tab || id !== tab);
      getById('tab-docs-ciclomotores-' + id)?.classList.toggle('btn-primary', id === tab);
    });
    getById('docs-ciclomotores-placeholder')?.classList.toggle('hidden', !!tab);
  }

  function sin_zoom(code, title, desc, img) {
    const modal = getById('sin-zoom-modal');
    const codeEl = getById('sin-zoom-code');
    const titleEl = getById('sin-zoom-title');
    const descEl = getById('sin-zoom-desc');
    const imgEl = getById('sin-zoom-img');
    if (!modal || !codeEl || !titleEl || !descEl || !imgEl) {return;}

    setText(codeEl, code);
    setText(titleEl, title);
    setText(descEl, desc);
    imgEl.src = 'img/sinistros/' + img;
    modal.classList.add('show');
  }

  function sin_closeZoom() {
    getById('sin-zoom-modal')?.classList.remove('show');
  }

  function sin_closeZoomOnBackdrop(event) {
    if (event.target.id === 'sin-zoom-modal') {sin_closeZoom();}
  }

  function core_zoomImage(src) {
    const modal = getById('core-zoom-modal');
    const img = getById('core-zoom-img');
    if (!modal || !img || !src) {return;}
    img.src = src;
    modal.classList.add('show');
  }

  function core_fecharZoom() {
    getById('core-zoom-modal')?.classList.remove('show');
  }

  function core_fecharZoomOnBackdrop(event) {
    if (event.target.id === 'core-zoom-modal') {core_fecharZoom();}
  }

  async function limparCache() {
    Object.keys(window.localStorage || {})
      .filter((key) => key.startsWith('pmrv_'))
      .forEach((key) => window.localStorage.removeItem(key));

    Object.keys(window.sessionStorage || {})
      .filter((key) => key.startsWith('pmrv_'))
      .forEach((key) => window.sessionStorage.removeItem(key));

    if (PMRV.dataManager?.clearCache) {
      await PMRV.dataManager.clearCache();
    }

    if ('caches' in window) {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.filter((name) => name.startsWith('pmrv-4em1')).map((name) => caches.delete(name))
      );
    }
  }

  async function confirmarLimpezaCompleta() {
    const ok = window.confirm(
      'ATENÇÃO: Isso apagará todos os dados salvos e caches offline do app. Deseja continuar?'
    );
    if (!ok) {return;}

    try {
      await limparCache();
      window.location.reload();
    } catch (err) {
      console.error('[PMRV] Falha ao limpar dados locais.', err);
      window.alert('Não foi possível concluir a limpeza completa dos dados locais.');
    }
  }

  function splitArguments(argsSource) {
    const args = [];
    let current = '';
    let quote = '';

    for (let i = 0; i < argsSource.length; i++) {
      const char = argsSource[i];
      const prev = argsSource[i - 1];

      if ((char === '"' || char === "'") && prev !== '\\') {
        if (!quote) {
          quote = char;
        } else if (quote === char) {
          quote = '';
        }
        current += char;
        continue;
      }

      if (char === ',' && !quote) {
        args.push(current.trim());
        current = '';
        continue;
      }

      current += char;
    }

    if (current.trim()) {args.push(current.trim());}
    return args;
  }

  function parseDeclarativeArg(raw, target, event) {
    if (raw === 'this') {return target;}
    if (raw === 'event') {return event;}
    if (raw === 'true') {return true;}
    if (raw === 'false') {return false;}
    if (raw === 'null') {return null;}
    if (raw === 'undefined') {return undefined;}

    if ((raw.startsWith("'") && raw.endsWith("'")) || (raw.startsWith('"') && raw.endsWith('"'))) {
      return raw.slice(1, -1).replace(/\\'/g, "'").replace(/\\"/g, '"');
    }

    if (/^-?\d+(\.\d+)?$/.test(raw)) {
      return Number(raw);
    }

    throw new Error(`Argumento declarativo não suportado: ${raw}`);
  }

  function executeDeclarativeHandler(attr, target, event) {
    const code = target.getAttribute(attr)?.trim();
    if (!code) {return;}

    const match = code.match(/^([A-Za-z_$][\w$]*)\s*\((.*)\)$/);
    if (!match) {
      throw new Error(`Handler declarativo inválido: ${code}`);
    }

    const fnName = match[1];
    const fn = window[fnName];
    if (typeof fn !== 'function') {
      throw new Error(`Função declarativa não encontrada: ${fnName}`);
    }

    const argsSource = match[2].trim();
    const args = argsSource
      ? splitArguments(argsSource).map((arg) => parseDeclarativeArg(arg, target, event))
      : [];
    return fn.apply(window, args);
  }

  function bindDeclarativeHandlers() {
    document.addEventListener('click', (event) => {
      const target = event.target.closest('[data-click]');
      if (!target) {return;}
      try {
        executeDeclarativeHandler('data-click', target, event);
      } catch (err) {
        console.error(err);
      }
    });

    document.addEventListener('input', (event) => {
      const target = event.target.closest('[data-input]');
      if (!target) {return;}
      try {
        executeDeclarativeHandler('data-input', target, event);
      } catch (err) {
        console.error(err);
      }
    });

    document.addEventListener('change', (event) => {
      const target = event.target.closest('[data-change]');
      if (!target) {return;}
      try {
        executeDeclarativeHandler('data-change', target, event);
      } catch (err) {
        console.error(err);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') {return;}
      const target = event.target.closest('[data-keydown-enter]');
      if (!target) {return;}
      event.preventDefault();
      try {
        executeDeclarativeHandler('data-keydown-enter', target, event);
      } catch (err) {
        console.error(err);
      }
    });
  }

  function core_showHelpModal(title, content) {
    const modal = getById('core-help-modal');
    const titleEl = getById('core-help-title');
    const contentEl = getById('core-help-content');
    if (!modal || !titleEl || !contentEl) {return;}

    setText(titleEl, title);
    contentEl.innerHTML = content;
    modal.classList.add('show');
  }

  function core_fecharHelpModal() {
    getById('core-help-modal')?.classList.remove('show');
  }

  function help_switchTab(tab) {
    const tabs = ['uso', 'legislacao', 'contato'];
    tabs.forEach((id) => {
      getById('help-content-' + id)?.classList.toggle('hidden', id !== tab);
      getById('tab-help-' + id)?.classList.toggle('btn-primary', id === tab);
    });
  }

  function stepper(inputId, delta) {
    const input = getById(inputId);
    if (!input) {return;}
    let val = parseInt(input.value) || 0;
    val += delta;
    if (val < 0) {val = 0;}
    input.value = val;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
  }

  /**
   * Sanitiza strings para evitar Injeção de Script (XSS).
   * @param {string} str - A string a ser sanitizada.
   * @returns {string} String limpa.
   */
  function sanitize(str) {
    if (typeof str !== 'string') {return str;}
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '/': '&#x2F;',
    };
    const reg = /[&<>"'/]/gi;
    return str.replace(reg, (match) => map[match]);
  }

  /**
   * Proteção por PIN para acesso a dados sensíveis.
   */
  async function validarAcessoPIN() {
    const pinSalvo = localStorage.getItem('pmrv_access_pin') || '1234'; // PIN padrão
    const inputPin = window.prompt('Digite o PIN de acesso (Padrão: 1234):');

    if (inputPin === pinSalvo) {
      return true;
    } else {
      alert('PIN Incorreto! Acesso negado.');
      return false;
    }
  }

  function configurarPIN() {
    const novoPin = window.prompt('Defina o novo PIN de 4 dígitos:');
    if (novoPin && novoPin.length === 4 && /^\d+$/.test(novoPin)) {
      localStorage.setItem('pmrv_access_pin', novoPin);
      alert('PIN configurado com sucesso!');
    } else {
      alert('PIN inválido. Use apenas 4 números.');
    }
  }

  /**
   * Exporta conteúdo como arquivo TXT.
   */
  function baixarTXT(nomeArquivo, conteudo) {
    const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${nomeArquivo}.txt`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  /**
   * Dispara o modo de impressão para gerar PDF formatado.
   */
  function imprimirRelatorio() {
    window.print();
  }

  /**
   * Navegação protegida por PIN.
   */
  async function goProtected(screen) {
    const ok = await validarAcessoPIN();
    if (ok) {
      go(screen);
    }
  }

  return {
    go,
    goProtected,
    stepper,
    sanitize,
    validarAcessoPIN,
    configurarPIN,
    baixarTXT,
    imprimirRelatorio,
    cic_switchTab,
    docs_switchTab,
    docs_ciclomotoresSwitchTab,
    sin_zoom,
    sin_closeZoom,
    sin_closeZoomOnBackdrop,
    core_zoomImage,
    core_fecharZoom,
    core_fecharZoomOnBackdrop,
    core_showHelpModal,
    core_fecharHelpModal,
    help_switchTab,
    SCREEN_CHANGE_EVENT,
    limparCache,
    confirmarLimpezaCompleta,
    bindDeclarativeHandlers,
  };
})();

window.help_switchTab = PMRV.core.help_switchTab;

window.core_showHelpModal = PMRV.core.core_showHelpModal;
window.core_fecharHelpModal = PMRV.core.core_fecharHelpModal;

window.go = PMRV.core.go;
window.goProtected = PMRV.core.goProtected;
window.stepper = PMRV.core.stepper;
window.core_sanitize = PMRV.core.sanitize;
window.core_validarAcessoPIN = PMRV.core.validarAcessoPIN;
window.core_configurarPIN = PMRV.core.configurarPIN;
window.core_baixarTXT = PMRV.core.baixarTXT;
window.core_imprimirRelatorio = PMRV.core.imprimirRelatorio;
window.cic_switchTab = PMRV.core.cic_switchTab;
window.docs_switchTab = PMRV.core.docs_switchTab;
window.docs_ciclomotoresSwitchTab = PMRV.core.docs_ciclomotoresSwitchTab;
window.sin_zoom = PMRV.core.sin_zoom;
window.sin_closeZoom = PMRV.core.sin_closeZoom;
window.sin_closeZoomOnBackdrop = PMRV.core.sin_closeZoomOnBackdrop;
window.core_zoomImage = PMRV.core.core_zoomImage;
window.core_fecharZoom = PMRV.core.core_fecharZoom;
window.core_fecharZoomOnBackdrop = PMRV.core.core_fecharZoomOnBackdrop;
window.core_limparCache = PMRV.core.limparCache;
window.core_confirmarLimpezaCompleta = PMRV.core.confirmarLimpezaCompleta;

document.addEventListener('DOMContentLoaded', PMRV.core.bindDeclarativeHandlers);
