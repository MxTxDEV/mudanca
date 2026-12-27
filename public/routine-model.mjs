// A rotina é um quadro de planejamento, não um registro de execução.
export const routineDays=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
export const routineSections={
 schedule:{title:'Cronograma',subtitle:'Planejamento da semana',max:7},
 day:{title:'Plano do dia',subtitle:'A sequência do seu dia',max:14},
 week:{title:'Esta semana',subtitle:'Prioridades da semana',max:10},
 goals:{title:'Metas',subtitle:'O que quero construir',max:10},
 focus:{title:'Foco atual',subtitle:'O que merece minha atenção',max:10}
};
export function routineDefault(){return {
 schedule:['Definir treino ou descanso','Definir treino ou descanso','Definir treino ou descanso','Definir treino ou descanso','Definir treino ou descanso','Atividade opcional','Descanso ou lazer'],
 day:['Rotina da manhã','Café da manhã','Trabalho','Almoço','Treino ou descanso','Jantar','Leitura ou estudo','Rotina da noite'],
 week:['Pessoal: dormir mais cedo','Saúde: manter a constância','Estudos: um assunto de cada vez','Negócios: priorizar uma entrega'],
 goals:['Cuidar da saúde','Fortalecer a disciplina','Aprender com constância','Construir estabilidade financeira'],
 focus:['Executar com constância','Criar mais do que consumir','Organizar rotina e fluxo de trabalho','Estar presente com quem amo'],
 customized:[]}}
export function routineView(saved){const d=routineDefault();return Object.fromEntries([...Object.keys(routineSections).map(k=>[k,Array.isArray(saved?.[k])?[...saved[k]]:d[k]]),['customized',Array.isArray(saved?.customized)?[...saved.customized]:[]]])}
export function weekdayIndex(day){const n=new Date(day+'T12:00:00Z').getUTCDay();return (n+6)%7}
