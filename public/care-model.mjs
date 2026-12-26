// Educational daily care catalog. Cosmetic routines aren't a treatment prescription.
export const careSteps={
 cleanAM:{area:'skin',period:'Manhã',label:'Limpeza suave',text:'Lave o rosto com água morna e um limpador compatível com sua pele. Evite esfregar.'},
 hydrateAM:{area:'skin',period:'Manhã',label:'Hidratação facial',text:'Use um hidratante adequado ao seu tipo de pele. Pele oleosa também pode precisar de hidratação.'},
 protect:{area:'skin',period:'Manhã e durante o dia',label:'Proteção solar',text:'Antes de sair, use proteção de amplo espectro FPS 30 ou maior nas áreas expostas. Reaplique conforme o rótulo e depois de suar ou nadar.'},
 cleanPM:{area:'skin',period:'Noite',label:'Limpeza facial',text:'Remova suor, resíduos e proteção solar sem abrasão. Limpe também depois de treinar, quando necessário.'},
 hydratePM:{area:'skin',period:'Noite',label:'Hidratação noturna',text:'Hidrate após a limpeza, se a sua pele tolerar. Não é preciso uma rotina cara ou cheia de ativos.'},
 scalpWash:{area:'hair',period:'Quando necessário',label:'Lavar o couro cabeludo',text:'Escolha shampoo suave conforme oleosidade e frequência que funcione para você; enxágue bem.'},
 condition:{area:'hair',period:'Após a lavagem',label:'Condicionador',text:'Aplique no comprimento conforme seu tipo de fio. Desembarace com delicadeza, sem puxar.'},
 gentle:{area:'hair',period:'Ao arrumar',label:'Cuidado com os fios',text:'Evite calor intenso, tração e químicas frequentes. Se quiser descolorir, procure um profissional experiente.'},
 scalpSun:{area:'hair',period:'Ao se expor ao sol',label:'Proteção do couro cabeludo',text:'Use boné ou chapéu e proteção solar nas áreas de couro cabeludo expostas.'}
};
export const skinTypes=['Não sei','Normal','Oleosa','Seca','Mista','Sensível'];
export const concerns=['Não observado','Habitual','Mais que o habitual','Falhas localizadas','Quebra dos fios','Não sei'];
export const scalpStates=['Sem incômodo','Coceira','Descamação','Oleosidade','Vermelhidão','Dor ou ferida','Não sei'];
export const productTypes=['Limpeza facial','Hidratação facial','Proteção solar','Shampoo','Condicionador','Cuidado capilar','Orientação profissional','Outro'];
export const careSources={
 skin:'https://sbd.org.br/publico-geral/dicas-de-cuidados-diarios-para-a-pele/',
 men:'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men',
 hair:'https://sbd.org.br/publico-geral/alopecia-androgenetica-calvicie/',
 loss:'https://www.aad.org/public/diseases/hair-loss/treatment/tips'
};
export const careDefault=()=>({days:[],products:[],profile:{skinType:'Não sei',skinGoal:'',hairGoal:'',professional:''}});
export const areaSteps=area=>Object.entries(careSteps).filter(([,x])=>x.area===area);
export function dailyCare(state,d){return (state?.days??[]).find(x=>x.date===d)??{date:d,checks:{},skinNotes:'',hairNotes:'',shedding:'',scalp:'',skinReaction:''}}
export function careTotals(state,d,area){const day=dailyCare(state,d),steps=areaSteps(area),yes=steps.filter(([k])=>day.checks[k]===true).length,no=steps.filter(([k])=>day.checks[k]===false).length;return {yes,no,registered:yes+no,total:steps.length}}
