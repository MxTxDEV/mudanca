# Mudança 2027

Organizador pessoal responsivo para metas hierárquicas, ações "Eu vou", atividades, finanças, saúde, leitura/estudos, revisão semanal e Analytics. Três identidades visuais (Maré, Sessão, Trama) e modo claro/escuro independentes. Nenhuma informação pessoal ou credencial é versionada neste repositório.

## Produção

Aplicação web sem cadastro aberto, com um titular. Vercel Functions + Blob **privado e dedicado**. O estado documentário individual é criptografado com AES-256-GCM antes de persistir; a chave de criptografia só existe no ambiente seguro de produção. Usamos escritas condicionais ETag e revisão do estado para impedir que dois dispositivos sobrescrevam silenciosamente dados desatualizados. Não serve como arquitetura de SaaS multiempresa. O armazenamento tem limites de uso do plano; se indisponível, o sistema falha fechado, sem simular gravação ou resgatar dados de demonstração.

Variáveis de produção: `PUBLIC_ORIGIN` (origem HTTPS canônica), `MUDANCA_EMAIL` (titular), `MUDANCA_BOOTSTRAP_HASH` (salt:hash scrypt), `MUDANCA_DATA_KEY` (32 bytes hex), `MUDANCA_INITIAL_JSON` (metas e sugestões iniciais, não registros financeiros ou de saúde), token Blob privado conectado. Nunca coloque esses valores no Git. O hash temporário só é usado na primeira inicialização, com validade de sete dias; a troca obrigatória revoga a sessão temporária. Se o titular esquecer a senha, recuperação exige administração autorizada do armazenamento, não existe endpoint de redefinição aberto.

## Segurança e privacidade

Derivação scrypt com salt aleatório; senha de 12–128 caracteres; troca inicial obrigatória; sessões aleatórias armazenadas como hash, cookie HttpOnly/Secure/SameSite=Strict, validade de 8 horas (15 minutos antes da troca); verificação de origem nas mutações; limite persistente de cinco tentativas por 15 minutos, reservado atomicamente via CAS. Criptografia autenticada da conta e dos registros. API valida tipos, valores em centavos, datas e vínculos de meta/trilha; bloquear ciclos; autorização em leitura e escrita; auditoria sem conteúdo íntimo ou segredos. Produção sem cache de API, CSP, frame denial, nosniff, no-referrer. Sem dependência de autenticação do cliente; temas são as únicas preferências em localStorage. O documento é limitado a 1,5 MB antes da criptografia; auditoria mantém até 1.200 eventos. Proteção adicional (passkeys/MFA) não exigida neste primeiro acesso individual.

A exportação autenticada gera JSON no dispositivo do titular; guarde a cópia de forma privada. Ainda falta uma política automatizada de backups e teste de recuperação, auditoria externa, observabilidade contínua e revisão de quota; não afirmar certificação nem segurança absoluta.

## Testes locais (dados fictícios)

`npm ci`, `npm run check`, `npm test`. `npm start` abre um servidor em 127.0.0.1:4173, armazenamento em memória e conta fictícia visível em dev.mjs; jamais usa credenciais ou Blob de produção. O ambiente de teste não deve ser implantado. O build publica somente public e a função api/index.mjs; dev.mjs não é uma rota.

## Conceitos

- Metas: progresso manual numérico ou percentual de trilhas concluídas. Ramo filho ligado à mesma meta, profundidade limitada; arquivos dependentes impedem exclusão por engano.
- Atividades: ações pontuais ou diárias com registro por data. Verde: concluída, vermelho: não concluída, cinza: sem plano ou futuro.
- Financeiro: valores positivos em centavos, tipo entrada/saída, categoria e motivo opcional; saldo registrado não é saldo bancário. Não integra instituições financeiras.
- Saúde: sim/não/sem registro por hábito, horário de dormir/acordar, peso opcional, observação; não é diagnóstico clínico.
- Estudos: minutos, título, anotações. Revisão semanal: ganhos, dificuldades, próximo passo e nota opcional.
- Analytics: gráficos de registros reais; sem dados inventados. Salve cada ação para refletir no painel.

### Open Finance (pessoal)

O Mudança usa a API de leitura do Pluggy Passport, gratuita para até cinco conexões pessoais (consulte os limites do provedor). O dono autoriza seus bancos no Passport e copia as credenciais e itemIds para Financeiro. O servidor consulta somente autenticação, item, contas e transações. Não há iniciação de pagamentos. O Client Secret nunca é retornado pela API do Mudança nem incluído no backup; fica criptografado junto ao estado privado. Revogue o acesso também no Passport ao desconectar.

A atualização diária usa `CRON_SECRET` (segredo aleatório de produção) e um cron do Vercel. A atualização manual lê o último estado disponibilizado pelo provedor; não força o banco a publicar uma compra. A data inicial pode incluir até 365 dias. Atualizações posteriores reconciliam uma janela de 90 dias, sem apagar histórico; IDs de transação protegem contra duplicação dentro da mesma conexão. Reconexões com novos IDs ou lançamentos manuais exigem conferência. Pagamentos identificados de faturas e transferências internas ficam fora dos totais; classificação manual e motivo são preservados. Compras de cartão em fatura aberta contam como despesa; transações bancárias pendentes não contam. Nenhum dado externo é necessário para usar o diário.

### Painel financeiro pessoal
A visão financeira separa faturas emitidas por vencimento, empréstimos/financiamentos e posições de investimento. Dívidas externas podem ser cadastradas com campos desconhecidos em branco. O extrato percorre os dados disponíveis na Pluggy dentro da janela de 365 dias e dos limites de capacidade, preserva lançamentos anteriores e informa lacunas ou consultas desatualizadas. A sincronização diária existente e a consulta ao abrir/retomar a aplicação são somente leitura e dependem da autorização e atualização de cada banco.

A previsão de aporte é um cenário sem rendimento presumido; não é dinheiro livre confirmado. As velas semanais distinguem despesas, aportes identificados e margem do orçamento não utilizada. Não somam a margem como investimento real. O código é público: os padrões financeiros específicos do proprietário podem ser configurados na variável sensível `PROGRESS_PERSONAL_CONFIG` apenas no servidor; nunca inclua dados pessoais ou recibos no código. O endpoint autenticado fornece os padrões, e alterações do plano pelo usuário permanecem na base privada. O valor da variável deve ser JSON com `plan` (valores monetários em centavos e percentuais), `fixedCosts` (chaves, nomes, valores previstos e notas) e `displayName`; consulte `lib/personal-finance.mjs` para os campos e validação.

Na visão do mês atual, o painel de faturas considera a próxima fatura emitida por cartão quando retornada, além de referências informadas pelo proprietário em `PROGRESS_FINANCE_REFERENCES` (variável sensível, sem data de vencimento presumida e sem duplicar faturas). No histórico prevalece o vencimento do mês selecionado. A página separa saldos disponíveis por conta, despesas da semana, faturas e parcelas, e mostra lacunas das conexões. A série de velas representa o impacto acumulado de gastos e aportes registrados, um evento por vela; não é cotação ou saldo. As categorias e referências de assinaturas não substituem os valores cobrados pelo banco.

### Padrão de experiência
A interface oferece resposta visual imediata, skeleton inicial, validação ao sair do campo, valores decimais flexíveis, opções mais usadas agrupadas, defaults editáveis e feedback real de operações. O contador de espera indica o limite da resposta do cliente, não um prazo fictício de conclusão. Interações reversíveis mostram confirmação pendente e não alteram os resultados financeiros antes da confirmação do servidor.
