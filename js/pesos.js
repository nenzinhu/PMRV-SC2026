/**
 * Módulo: Pesos e Dimensões (PBT + Dimensoes)
 * Desenvolvido para cálculos técnicos conforme Resoluções CONTRAN.
 */

const PES_LIMITES_EIXOS = {
  simples_2: {
    nome: 'Eixo Simples (2 pneus)',
    limite: 6000,
    icon: '⭕',
    desc: 'Eixo traseiro ou dianteiro com rodado simples. Comum em caminhões leves e caminhonetes.',
  },
  simples_4: {
    nome: 'Eixo Simples (4 pneus)',
    limite: 10000,
    icon: '⭕⭕',
    desc: 'Eixo com rodado duplo. Limite regulamentar de 10 toneladas (Res. 882/21).',
  },
  tandem_duplo: {
    nome: 'Tandem Duplo (8 pneus)',
    limite: 17000,
    icon: '⭕⭕=⭕⭕',
    desc: 'Dois eixos em tandem com rodado duplo. Distância entre eixos de 1,20m a 2,40m.',
  },
  tandem_triplo: {
    nome: 'Tandem Triplo (12 pneus)',
    limite: 25500,
    icon: '⭕⭕=⭕⭕=⭕⭕',
    desc: 'Três eixos em tandem com rodado duplo. Limite de 25,5 toneladas.',
  },
  direcional_duplo: {
    nome: 'Direcional Duplo (4 pneus)',
    limite: 12000,
    icon: '⭕|⭕',
    desc: 'Dois eixos direcionais (rodado simples). Comum em caminhões 8x2 ou 8x4.',
  },
};

const HELP_PBT = `<strong>Resolução CONTRAN 882/21:</strong><br><br>
- <strong>Tolerância PBT:</strong> 5% sobre o limite legal.<br>
- <strong>Tolerância Eixos:</strong> 12,5% (para pesagem em balança).<br>
- <strong>Transbordo:</strong> Obrigatório se exceder o PBT além da tolerância.<br>
- <strong>Remanejamento:</strong> Conforme Art. 10, se o PBT estiver regular mas houver excesso em eixo, pode-se tentar o remanejamento antes da autuação.`;

const HELP_DIM = `<strong>Resolução CONTRAN 210/06:</strong><br><br>
- <strong>Largura Máxima:</strong> 2,60m.<br>
- <strong>Altura Máxima:</strong> 4,40m.<br>
- <strong>Comprimento Máxima:</strong> Varia conforme o tipo de veículo (ex: 14,00m para caminhão simples, 19,80m para carretas).<br>
- <strong>Balanço Traseiro:</strong> Máximo 60% da distância entre eixos, não podendo exceder 3,50m.`;

/* global core_showHelpModal */

function pes_showHelp(topic) {
  if (topic === 'pbt') {core_showHelpModal('Ajuda: Pesos (PBT)', HELP_PBT);}
  else if (topic === 'dim') {core_showHelpModal('Ajuda: Dimensões', HELP_DIM);}
}

function pes_init() {
  console.log('Módulo de Pesos e Dimensões inicializado.');
}

/**
 * Troca entre abas de Peso e Dimensões
 */
function pes_switchTab(tab) {
  document.getElementById('pes-content-pbt').classList.toggle('hidden', tab !== 'pbt');
  document.getElementById('pes-content-dim').classList.toggle('hidden', tab !== 'dim');
  document.getElementById('pes-content-img').classList.toggle('hidden', tab !== 'img');

  document.getElementById('tab-pes-pbt').classList.toggle('btn-primary', tab === 'pbt');
  document.getElementById('tab-pes-dim').classList.toggle('btn-primary', tab === 'dim');
  document.getElementById('tab-pes-img').classList.toggle('btn-primary', tab === 'img');

  // Limpa infração ao trocar de contexto para evitar confusão
  document.getElementById('pes_infracao_box').classList.add('hidden');
}

/**
 * LÓGICA DE PESO (PBT)
 */
function pes_onMetodoChange() {
  const metodo = document.getElementById('pes_metodo').value;
  document.getElementById('pes_row_nf').classList.toggle('hidden', metodo !== 'nf');
  document.getElementById('pes_row_balanca').classList.toggle('hidden', metodo !== 'balanca');
  pes_calcular();
}

function pes_onConfigChange() {
  const select = document.getElementById('pes_config');
  const manualInput = document.getElementById('pes_limite_manual');
  if (select.value === 'MANUAL') {
    manualInput.classList.remove('hidden');
    manualInput.focus();
  } else {
    manualInput.classList.add('hidden');
  }
  pes_calcular();
}

function pes_stepConfig(delta) {
  const select = document.getElementById('pes_config');
  const idx = select.selectedIndex + delta;
  if (idx >= 0 && idx < select.options.length) {
    select.selectedIndex = idx;
    pes_onConfigChange();
  }
}

/**
 * GESTÃO DINÂMICA DE EIXOS
 */
function pes_adicionarEixo() {
  const lista = document.getElementById('pes_eixos_lista');
  const id = 'eixo_' + Date.now();

  let htmlOptions = '';
  for (const key in PES_LIMITES_EIXOS) {
    const item = PES_LIMITES_EIXOS[key];
    htmlOptions += `<option value="${key}">${item.icon} ${item.nome}</option>`;
  }

  const item = document.createElement('div');
  item.id = id;
  item.className = 'sub-box';
  item.style.padding = '8px';
  item.innerHTML = `
        <div class="flex gap-8 align-center">
            <select class="pes-eixo-tipo" style="flex:1; font-size:12px;" onchange="pes_calcular()">
                ${htmlOptions}
            </select>
            <input type="number" class="pes-eixo-peso" placeholder="Peso KG" style="flex:0 0 100px;" oninput="pes_calcular()">
            <button type="button" class="btn btn-sm btn-danger" onclick="pes_removerEixo('${id}')">🗑</button>
        </div>
        <div class="pes-eixo-res mt-4" style="font-size:11px; font-weight:700;"></div>
    `;
  lista.appendChild(item);
  pes_calcular();
}

function pes_removerEixo(id) {
  document.getElementById(id)?.remove();
  pes_calcular();
}

function pes_getById(id) {
  return document.getElementById(id);
}

function pes_getNumberValue(id) {
  const input = pes_getById(id);
  if (!input) {return 0;}
  const value = parseFloat(input.value.replace(',', '.'));
  return Number.isFinite(value) ? value : 0;
}

function pes_getEixosDados() {
  return Array.from(document.querySelectorAll('#pes_eixos_lista .sub-box')).map((el) => ({
    tipoKey: el.querySelector('.pes-eixo-tipo')?.value || '',
    peso: parseFloat(el.querySelector('.pes-eixo-peso')?.value || 0),
    resEl: el.querySelector('.pes-eixo-res'),
  }));
}

function pes_analisarEixos(eixosDados) {
  const eixosExcedentes = [];
  let maiorExcessoEixo = 0;

  eixosDados.forEach(({ tipoKey, peso, resEl }) => {
    if (!resEl) {return;}
    if (peso <= 0) {
      resEl.innerText = '';
      return;
    }

    const eixoDef = PES_LIMITES_EIXOS[tipoKey];
    if (!eixoDef) {
      resEl.innerText = '';
      return;
    }

    const limitLegalEixo = eixoDef.limite;
    const tolEixo = Math.floor(limitLegalEixo * 0.125);
    const maxEixo = limitLegalEixo + tolEixo;

    if (peso > maxEixo) {
      const excesso = peso - limitLegalEixo;
      maiorExcessoEixo = Math.max(maiorExcessoEixo, excesso);
      eixosExcedentes.push({
        nome: eixoDef.nome,
        peso,
        excesso,
        maxEixo,
      });
      resEl.innerHTML = `<span style="color:#D82A2E">⚠️ EXCESSO: ${excesso.toLocaleString('pt-BR')}kg (Máx: ${maxEixo.toLocaleString('pt-BR')}kg)</span>`;
    } else {
      resEl.innerHTML = `<span style="color:#10b981">✅ LEGAL (Máx c/ tol: ${maxEixo.toLocaleString('pt-BR')}kg)</span>`;
    }
  });

  return { eixosExcedentes, maiorExcessoEixo };
}

/**
 * Calcula o PBT (Peso Bruto Total) limite legal baseado na configuração do veículo ou eixos.
 * Base Legal: Resolução CONTRAN 882/21 (estabelece limites de pesos e dimensões).
 *
 * @param {string|number} configVeh - A configuração pré-definida do veículo (ex: "16000", "MANUAL").
 * @param {Array<Object>} eixos - Opcional. Lista de objetos contendo {tipo: string, peso: number}.
 * @returns {number} O PBT limite legal em KG.
 */
function pes_getLimiteLegal(configVeh, eixos = []) {
  // Se for manual, o limite é definido pelo usuário (tratado fora desta função ou como parâmetro)
  if (configVeh === 'MANUAL') {
    const manualInput = document.getElementById('pes_limite_manual');
    return parseFloat(manualInput.value || 0);
  }

  // Se o método for balança e houver eixos, o PBT é a soma dos limites dos eixos
  // Mas a Res. 882/21 define limites máximos por combinação.
  // Para simplificação técnica no app, retornamos o valor da configuração selecionada.
  const limiteConfig = parseFloat(configVeh);

  if (eixos.length > 0) {
    // Cálculo baseado na soma dos limites dos eixos individuais
    let somaLimitesEixos = 0;
    eixos.forEach((eixo) => {
      if (PES_LIMITES_EIXOS[eixo.tipo]) {
        somaLimitesEixos += PES_LIMITES_EIXOS[eixo.tipo].limite;
      }
    });
    // Retorna o menor entre a soma dos eixos e o limite da configuração (se aplicável)
    return limiteConfig > 0 ? Math.min(limiteConfig, somaLimitesEixos) : somaLimitesEixos;
  }

  return limiteConfig;
}

/**
 * Calcula o valor da multa por excesso de peso conforme o Art. 231, V do CTB.
 * Base Legal: Resolução CONTRAN 882/21 e Tabela de Infrações do SENATRAN.
 *
 * @param {number} excessoKG - O excesso de peso em KG (apurado - limite legal).
 * @returns {number} O valor da multa em Reais (R$).
 */
function pes_getValorMulta(excessoKG) {
  if (excessoKG <= 0) {return 0;}

  const baseMulta = 130.16; // Infração Média
  const frações = Math.ceil(excessoKG / 200);
  let valorAdicional = 0;

  // Valores conforme faixas de excesso (Res. 882/21)
  if (excessoKG <= 600) {valorAdicional = frações * 5.32;}
  else if (excessoKG <= 800) {valorAdicional = frações * 10.64;}
  else if (excessoKG <= 1000) {valorAdicional = frações * 21.28;}
  else if (excessoKG <= 3000) {valorAdicional = frações * 31.92;}
  else if (excessoKG <= 5000) {valorAdicional = frações * 42.56;}
  else {valorAdicional = frações * 53.2;}

  return baseMulta + valorAdicional;
}

function pes_calcular() {
  const metodo = pes_getById('pes_metodo')?.value || 'nf';
  const configSelect = pes_getById('pes_config');
  const configValue = configSelect?.value || '0';
  const eixosDados = metodo === 'balanca' ? pes_getEixosDados() : [];
  const limiteLegalPBT = pes_getLimiteLegal(configValue, eixosDados);

  const pbtApurado =
    metodo === 'nf'
      ? pes_getNumberValue('pes_tara') + pes_getNumberValue('pes_carga')
      : pes_getNumberValue('pes_medido');

  const tolPBT = Math.floor(limiteLegalPBT * 0.05);
  const limiteMaxPBT = limiteLegalPBT + tolPBT;
  const excessoPBT = pbtApurado - limiteLegalPBT;

  pes_getById('res_pbt_apurado').innerText = `${pbtApurado.toLocaleString('pt-BR')} kg`;
  pes_getById('res_pbt_limite').innerText = `${limiteLegalPBT.toLocaleString('pt-BR')} kg`;
  pes_getById('res_pbt_tolerancia').innerText = `${limiteMaxPBT.toLocaleString('pt-BR')} kg`;

  const { eixosExcedentes, maiorExcessoEixo } = pes_analisarEixos(eixosDados);
  const alerta = pes_getById('pes_alerta');
  const infraBox = pes_getById('pes_infracao_box');

  if (!alerta) {return;}
  if (pbtApurado <= 0 && eixosExcedentes.length === 0) {
    alerta.classList.add('hidden');
    infraBox?.classList.add('hidden');
    return;
  }

  alerta.classList.remove('hidden');

  const excessoPBTOcorre = pbtApurado > limiteMaxPBT;
  const excessoEixoOcorre = eixosExcedentes.length > 0;

  if (!excessoPBTOcorre && !excessoEixoOcorre) {
    pes_setAlerta(
      alerta,
      'legal',
      'DENTRO DO LIMITE',
      'Pesagem em conformidade (considerando tolerâncias da Res. 882/21).'
    );
    infraBox?.classList.add('hidden');
    return;
  }

  let tit = 'IRREGULARIDADE DETECTADA!';
  let desc = '';
  let detalhesInfra = '';
  let transbordo = 0;

  const excessoParaMulta = Math.max(excessoPBT, maiorExcessoEixo);
  const valorMulta = pes_getValorMulta(excessoParaMulta);
  const somenteEixo = !excessoPBTOcorre && excessoEixoOcorre;

  if (excessoPBTOcorre) {
    transbordo = pbtApurado - limiteLegalPBT;
    desc += `<strong>PBT:</strong> +${excessoPBT.toLocaleString('pt-BR')} kg (Acima da tolerância)<br>`;
    desc += `🚚 <strong>TRANSBORDO OBRIGATÓRIO:</strong> Retirar ${transbordo.toLocaleString('pt-BR')} kg<br>`;
    detalhesInfra += `EXCESSO PBT (Art. 231, V)\nLimite: ${limiteLegalPBT.toLocaleString('pt-BR')}kg | Apurado: ${pbtApurado.toLocaleString('pt-BR')}kg\nExcesso: ${excessoPBT.toLocaleString('pt-BR')}kg\nTransbordo: ${transbordo.toLocaleString('pt-BR')}kg\n`;
  }

  if (excessoEixoOcorre) {
    const remanejamento = eixosExcedentes.reduce((acc, curr) => acc + curr.excesso, 0);
    if (somenteEixo) {
      tit = 'REMANEJAMENTO OBRIGATÓRIO (Art. 10)';
      desc += '<div style="background:rgba(245,158,11,0.1);padding:8px;border-radius:8px;margin-bottom:8px;">⚖️ <strong>PBT REGULAR:</strong> Conforme Art. 10 da Res. 882/21, proceda ao remanejamento da carga. Só haverá multa se o remanejamento for impossível.</div>';
    }
    desc += `<strong>EIXOS:</strong> ${eixosExcedentes.length} irregularidades (+${remanejamento.toLocaleString('pt-BR')} kg totais)<br>`;
    detalhesInfra += `\nEXCESSO NOS EIXOS (Art. 231, V):\n${eixosExcedentes.map((eixo) => `${eixo.nome}: ${eixo.peso.toLocaleString('pt-BR')}kg (Exc: ${eixo.excesso.toLocaleString('pt-BR')}kg)`).join('\n')}`;
  }

  if (excessoPBTOcorre || (somenteEixo && valorMulta > 0)) {
    desc += `<br>💰 <strong>MULTA ESTIMADA: R$ ${valorMulta.toFixed(2).replace('.', ',')}</strong>`;
  }

  pes_setAlerta(alerta, 'excesso', tit, desc);
  const metodoTxt = metodo === 'balanca' ? 'BALANÇA' : 'NOTA FISCAL';

  let resumoInfra = '*INFRAÇÃO: EXCESSO DE PESO*\n';
  resumoInfra += 'Enquadramento: Art. 231, V do CTB\n';
  resumoInfra += 'Código da Infração: 682-31\n';
  resumoInfra += `Método: ${metodoTxt}\n`;
  resumoInfra += '----------------------------\n';
  resumoInfra += `${detalhesInfra}\n`;
  resumoInfra += '----------------------------\n';
  resumoInfra += 'Medida Adm: Retenção para transbordo ou remanejamento.\n';
  resumoInfra += `Valor Est.: R$ ${valorMulta.toFixed(2).replace('.', ',')}`;

  pes_montarInfracao('PESO (RES. 882/21)', resumoInfra);
}

/**
 * LÓGICA DE DIMENSÕES
 */
function pes_calcDimensoes() {
  const tipo = pes_getById('dim_tipo');
  const larg = pes_getNumberValue('dim_largura');
  const alt = pes_getNumberValue('dim_altura');
  const comp = pes_getNumberValue('dim_comprimento');
  const eixos = pes_getNumberValue('dim_entre_eixos');
  const balMed = pes_getNumberValue('dim_balanco_medido');

  const limComp = parseFloat(tipo?.value || '0');
  const limLarg = 2.6;
  const limAlt = 4.4;

  const limBal = Math.min(eixos * 0.6, 3.5);
  if (eixos > 0) {
    pes_getById('dim_balanco_res').innerHTML =
      `Limite Balanço: <strong>${limBal.toFixed(2)}m</strong> (60% de ${eixos}m)`;
  }

  const alerta = pes_getById('dim_alerta');
  if (!alerta) {return;}
  if (larg === 0 && alt === 0 && comp === 0) {
    alerta.classList.add('hidden');
    pes_getById('pes_infracao_box')?.classList.add('hidden');
    return;
  }
  alerta.classList.remove('hidden');

  const erros = [];
  let detalhes = '';
  if (larg > limLarg) {
    erros.push(`Largura excedente (${larg}m > ${limLarg}m)`);
    detalhes += `- Largura: ${larg}m (Limite: ${limLarg}m)\n`;
  }
  if (alt > limAlt) {
    erros.push(`Altura excedente (${alt}m > ${limAlt}m)`);
    detalhes += `- Altura: ${alt}m (Limite: ${limAlt}m)\n`;
  }
  if (comp > limComp) {
    erros.push(`Comprimento excedente (${comp}m > ${limComp}m)`);
    detalhes += `- Comprimento: ${comp}m (Limite: ${limComp}m)\n`;
  }
  if (balMed > limBal && eixos > 0) {
    erros.push(`Balanço excedente (${balMed}m > ${limBal.toFixed(2)}m)`);
    detalhes += `- Balanço: ${balMed}m (Limite: ${limBal.toFixed(2)}m)\n`;
  }

  if (erros.length === 0) {
    pes_setAlerta(
      alerta,
      'legal',
      'DIMENSÕES LEGAIS',
      'Veículo dentro dos limites da Res. 210/06.'
    );
    document.getElementById('pes_infracao_box').classList.add('hidden');
  } else {
    pes_setAlerta(alerta, 'excesso', 'DIMENSÃO EXCEDENTE!', erros.join('<br>'));

    let resumoInfra = '*INFRAÇÃO: DIMENSÕES EXCEDENTES*\n';
    resumoInfra += 'Enquadramento: Art. 231, IV do CTB\n';
    resumoInfra += 'Código da Infração: 682-32\n';
    resumoInfra += '----------------------------\n';
    resumoInfra += `Irregularidades:\n${detalhes}`;
    resumoInfra += '----------------------------\n';
    resumoInfra += 'Medida Adm: Retenção para regularização (AET se couber).';

    pes_montarInfracao('DIMENSÕES (RES. 210/06)', resumoInfra);
  }
}

/**
 * Auxiliares de UI
 */
function pes_setAlerta(el, status, titulo, desc) {
  el.style.background = status === 'legal' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(216, 42, 46, 0.15)';
  el.style.border = status === 'legal' ? '1px solid #10b981' : '1px solid #D82A2E';
  el.style.color = status === 'legal' ? '#10b981' : '#D82A2E';
  el.querySelector('[id$="_alerta_icon"]').innerText = status === 'legal' ? '✅' : '⚠️';
  el.querySelector('[id$="_alerta_titulo"]').innerText = titulo;
  el.querySelector('[id$="_alerta_desc"]').innerHTML = desc;
}

function pes_montarInfracao(tipo, detalhes) {
  const box = document.getElementById('pes_infracao_box');
  const text = document.getElementById('pes_infracao_text');
  if (box && text) {
    text.innerText = detalhes;
    box.classList.remove('hidden');
    box.style.display = 'block';
  }
}

function pes_copiarInfracao() {
  const text = document.getElementById('pes_infracao_text').innerText;
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.querySelector('[data-click="pes_copiarInfracao()"]');
    const original = btn.innerText;
    btn.innerText = '✅ Copiado!';
    setTimeout(() => (btn.innerText = original), 2000);
  });
}

// Global
window.pes_switchTab = pes_switchTab;
window.pes_onMetodoChange = pes_onMetodoChange;
window.pes_onConfigChange = pes_onConfigChange;
window.pes_stepConfig = pes_stepConfig;
window.pes_adicionarEixo = pes_adicionarEixo;
window.pes_removerEixo = pes_removerEixo;
window.pes_calcular = pes_calcular;
window.pes_calcDimensoes = pes_calcDimensoes;
window.pes_copiarInfracao = pes_copiarInfracao;
window.pes_showHelp = pes_showHelp;

document.addEventListener('DOMContentLoaded', () => {
  pes_init();
  pes_switchTab('pbt');
});
