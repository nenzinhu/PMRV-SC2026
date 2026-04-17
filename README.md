# PMRV-SC: App Operacional — Sistema de Apoio e Registro

Este projeto é uma ferramenta modular desenvolvida para otimizar as atividades operacionais da **Polícia Militar Rodoviária de Santa Catarina (PMRv-SC)**, com foco especial no **Posto 19**. Ele integra consultas de infrações, cálculos técnicos de peso, registro de danos veiculares e geração automatizada de relatos policiais.

---

## 📖 Manual de Uso (Passo a Passo)

### 1. Fiscalização e Trânsito
*   **Patrulhamento:** Utilize para registrar infrações em lote durante operações. Gere um resumo em TXT para anexar ao relatório de serviço.
*   **Infrações (CTB):** Pesquise por código ou palavra-chave. Toque no código para ver detalhes da medida administrativa e valor.
*   **Pesos e Dimensões:**
    1. Selecione a configuração do veículo (eixos).
    2. Escolha o método (Nota Fiscal ou Balança).
    3. Insira os pesos por eixo se estiver na balança.
    4. O sistema calcula automaticamente o excesso e o valor da multa conforme a **Resolução 882/21**.
*   **Tacógrafo:** Ferramenta para conferência de tempos de direção e descanso de motoristas profissionais.

### 2. Relato e Sinistro
*   **Envolvidos:** Registre dados de condutores e passageiros. Utilize o botão 🎙️ **Voz** para ditar o relato e anexe fotos diretamente pela câmera ou galeria.
*   **Danos (Avarias):** Escolha o tipo de veículo. Toque nos pontos numerados do diagrama para classificar o dano (Amassado, Quebrado, etc.). Salve o veículo para incluir no relatório final.
*   **Relato Policial (Posto 19):** Preencha os dados da ocorrência (SADE, VTR, Rodovia). A dinâmica do fato é gerada automaticamente com base no subtipo selecionado, permitindo edição manual.
*   **Relatório Final:** Módulo protegido por PIN que consolida todos os dados anteriores em um texto formatado pronto para compartilhamento.

### 3. Consultas e Apoio
*   **Referências Próximas:** Visualize POIs (Pontos de Interesse) próximos à sua localização GPS para preenchimento preciso de locais de sinistro.
*   **Croqui:** Ferramenta de apoio para esboço técnico da cena do sinistro.

---

## 📚 Glossário Técnico de Infrações (Exemplos)

| Código | Descrição | Base Legal (Art. CTB) | Medida Administrativa |
| :--- | :--- | :--- | :--- |
| **5010-0** | Dirigir sem CNH/PPD/ACC | Art. 162, I | Retenção do veículo até condutor habilitado |
| **5169-1** | Recusa ao teste do etilômetro | Art. 165-A | Recolhimento da CNH e Retenção do veículo |
| **5185-1** | Deixar de usar o cinto de segurança | Art. 167 | Retenção do veículo até colocação do cinto |
| **6823-1** | Transitar com excesso de peso | Art. 231, V | Retenção do veículo para transbordo |
| **6610-2** | Alteração de sistema de iluminação | Art. 230, XIII | Retenção do veículo para regularização |

---

## 🏗️ Arquitetura do Sistema

O sistema funciona inteiramente no lado do cliente (Client-side), garantindo operabilidade em locais com sinal de rede instável.

### Mapa de Relações:
1.  **Interface (HTML/CSS):** Estrutura Mobile-First que captura os inputs do policial.
2.  **Core Engine (`js/core.js`):** Gerencia a navegação entre telas, sanitização de dados e segurança (PIN).
3.  **Lógica de Cálculos (`js/pesos.js`):** Implementa as fórmulas da Resolução 882/21 do CONTRAN.
4.  **Diagrama de Avarias (`js/danos.js`):** Manipula SVGs dinâmicos e armazena o estado das peças no `localStorage`.
5.  **Banco de Dados Local:** Utiliza o `localStorage` do navegador para manter rascunhos e persistir configurações entre sessões.
6.  **Exportação:** Gera saídas em `String` formatada para WhatsApp, TXT simples ou PDF via `window.print()`.

---

## 🛠️ Notas de Refatoração

Foram identificadas funções redundantes marcadas com `@deprecated` ou notas de refatoração:
*   `pmrv_formatarKM`: Duplicada da lógica central. Substituir gradualmente por `core_formatarKM`.
*   `danGetReportModule/RenderModule`: Getters redundantes. Recomendado uso direto do namespace `PMRV`.
*   As lógicas de upload de imagens em `envolvidos.js` e `danos.js` devem ser unificadas em um único `ImageManager` em versões futuras.

---

**Desenvolvido para PMRv-SC — Posto 19 (Florianópolis)**
*Sempre confira a legislação vigente no Diário Oficial da União.*
