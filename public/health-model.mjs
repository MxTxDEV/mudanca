// Original educational catalog. General templates, not individual prescriptions.
export const groups={chest:'Peito',back:'Costas',shoulders:'Ombros',biceps:'Bíceps',triceps:'Tríceps',forearms:'Antebraços',core:'Abdômen',quads:'Quadríceps',hamstrings:'Posteriores da coxa',glutes:'Glúteos',calves:'Panturrilhas'};
export function toggleMuscle(selected,key){if(!Object.hasOwn(groups,key))return [...selected];return selected.includes(key)?selected.filter(x=>x!==key):[...selected,key]}
const ex=(id,name,group,equipment,pose,steps,unit='reps',sets=2,min=8,max=12)=>({id,name,group,equipment,pose,steps,unit,sets,min,max});
export const exercises=[
 ex('db-bench','Supino reto com halteres','chest','Halteres e banco','press',['Deite com pés apoiados e escápulas estáveis.','Desça os halteres com controle até uma amplitude confortável, mantendo punhos alinhados.','Empurre para cima sem quicar nem forçar os ombros.']),
 ex('chest-machine','Supino na máquina','chest','Máquina','machinepress',['Ajuste o assento para as pegadas ficarem próximas ao meio do peito.','Mantenha costas apoiadas e empurre as pegadas à frente.','Retorne devagar, sem deixar o peso bater.']),
 ex('pushup','Flexão de braços','chest','Peso corporal','pushup',['Apoie as mãos um pouco além da largura dos ombros; use banco inclinado se necessário.','Mantenha tronco e quadril alinhados ao descer.','Empurre o chão e retorne sem desabar o quadril.']),
 ex('curl','Rosca direta com halteres','biceps','Halteres','curl',['Fique em pé com braços ao lado do tronco e palmas à frente.','Flexione cotovelos sem balançar o corpo.','Desça lentamente mantendo o cotovelo estável.']),
 ex('hammer','Rosca martelo','biceps','Halteres','curl',['Segure halteres com palmas voltadas uma para a outra.','Flexione cotovelos perto do tronco.','Retorne com controle sem embalo.']),
 ex('curl-machine','Rosca na máquina','biceps','Máquina','curlseated',['Ajuste o assento e apoie os braços no suporte.','Flexione os cotovelos com punhos neutros.','Estenda com controle, sem arrancar o peso.']),
 ex('pushdown','Tríceps na polia com corda','triceps','Polia','pushdown',['Fique de frente para a polia, cotovelos junto ao tronco.','Estenda os cotovelos levando a corda para baixo.','Retorne lentamente, mantendo os braços estáveis.']),
 ex('tricepsmachine','Extensão de tríceps na máquina','triceps','Máquina','pushdown',['Ajuste o apoio e alinhe os cotovelos ao eixo da máquina.','Estenda os cotovelos sem usar o tronco.','Retorne sem bater a pilha de pesos.']),
 ex('lat-pulldown','Puxada frontal na polia','back','Polia alta','pulldown',['Ajuste o apoio das coxas e segure a barra com firmeza.','Puxe em direção à parte superior do peito, mantendo o tronco estável.','Suba a barra controladamente; não puxe atrás da cabeça.']),
 ex('seated-row','Remada baixa sentada','back','Polia baixa','row',['Sente com pés apoiados e coluna neutra.','Puxe a pegada em direção ao abdômen, cotovelos próximos ao tronco.','Estenda os braços com controle sem balançar.']),
 ex('db-row','Remada unilateral com halter','back','Halter e banco','dbrow',['Apoie uma mão no banco e mantenha coluna neutra.','Puxe o halter para perto do quadril sem girar o tronco.','Desça devagar e troque o lado.']),
 ex('lateral','Elevação lateral','shoulders','Halteres','lateral',['Segure os halteres ao lado do corpo, cotovelos levemente flexionados.','Eleve lateralmente até uma altura confortável, sem encolher ombros.','Desça sem balanço.']),
 ex('shoulderpress','Desenvolvimento na máquina','shoulders','Máquina','overhead',['Ajuste a altura do assento e mantenha costas apoiadas.','Empurre as pegadas para cima, em amplitude confortável.','Retorne sem forçar extensão lombar.']),
 ex('farmer','Caminhada do fazendeiro','forearms','Halteres','hold',['Segure halteres confortáveis ao lado do tronco.','Caminhe em espaço livre, sem perder postura ou prender a respiração.','Apoie os pesos com cuidado ao terminar.'],'seconds',2,20,30),
 ex('wrist','Flexão de punho apoiado','forearms','Halter leve','wrist',['Apoie o antebraço numa superfície estável.','Mova apenas o punho em amplitude confortável.','Retorne lentamente; use carga leve.']),
 ex('plank','Prancha frontal','core','Peso corporal','plank',['Apoie antebraços e pés ou joelhos.','Mantenha a coluna neutra e respire normalmente.','Pare antes de perder o alinhamento.'],'seconds',2,15,30),
 ex('deadbug','Dead bug','core','Peso corporal','deadbug',['Deite de costas, braços para cima e quadris e joelhos flexionados.','Estenda um braço e a perna oposta mantendo o tronco estável.','Retorne e alterne, sem forçar a lombar.']),
 ex('goblet','Agachamento goblet','quads','Halter','squat',['Segure uma carga confortável junto ao peito, pés estáveis.','Flexione quadris e joelhos em amplitude confortável, mantendo joelhos na direção dos pés.','Suba com o corpo controlado; não force profundidade.']),
 ex('legpress','Leg press','quads','Máquina','legpress',['Ajuste banco e travas; posicione os pés firmemente na plataforma.','Desça até uma amplitude em que a lombar fique apoiada.','Empurre com controle, sem travar os joelhos.']),
 ex('legextension','Cadeira extensora','quads','Máquina','legextension',['Alinhe o joelho ao eixo da máquina e ajuste o rolo acima do tornozelo.','Estenda os joelhos com controle.','Retorne devagar em amplitude confortável.']),
 ex('legcurl','Mesa flexora','hamstrings','Máquina','legcurl',['Alinhe os joelhos ao eixo da máquina e ajuste o apoio.','Flexione os joelhos levando os calcanhares em direção aos glúteos.','Retorne lentamente sem arquear a lombar.']),
 ex('rdl','Levantamento romeno com halteres','hamstrings','Halteres','hinge',['Com joelhos levemente flexionados, leve o quadril para trás.','Mantenha os halteres próximos às pernas e coluna neutra.','Retorne estendendo o quadril, sem hiperestender a lombar.']),
 ex('bridge','Ponte de glúteos','glutes','Peso corporal','bridge',['Deite com joelhos dobrados e pés apoiados.','Eleve o quadril até alinhar tronco e coxas, sem arquear a lombar.','Retorne devagar.']),
 ex('hipthrust','Elevação de quadril no banco','glutes','Banco e carga opcional','bridge',['Apoie a parte alta das costas em banco firme, pés apoiados.','Eleve o quadril sem hiperestender a lombar.','Desça com controle, respeitando a amplitude confortável.']),
 ex('calf','Elevação de panturrilha em pé','calves','Peso do corpo ou máquina','calf',['Mantenha os pés estáveis e use apoio se necessário.','Eleve os calcanhares, sem quicar.','Desça lentamente com controle.']),
 ex('calfseated','Panturrilha sentada','calves','Máquina','calfseated',['Ajuste a carga e apoie a parte dianteira dos pés.','Eleve os calcanhares de forma controlada.','Desça sem deixar o peso cair.'])
];
export const exerciseById=id=>exercises.find(x=>x.id===id);
export const groupExercises=group=>exercises.filter(x=>x.group===group);
export function suggestedExercises(selected,max=10){return [...new Set(selected)].flatMap(g=>groupExercises(g).slice(0,2)).slice(0,max)}
export const workoutChecked=(workout,checks)=>checks.find(c=>c.actionId===workout.actionId&&c.date===workout.date)?.done??null;
export const validGroups=list=>Array.isArray(list)&&list.length>0&&list.length<=Object.keys(groups).length&&list.every(g=>Object.hasOwn(groups,g))&&new Set(list).size===list.length;
export function lastLoads(workouts,exerciseId,beforeDate='9999-12-31'){
 return workouts.filter(w=>w.type==='strength'&&w.date<=beforeDate).sort((a,b)=>a.date.localeCompare(b.date)).flatMap(w=>w.exercises.filter(e=>e.exerciseId===exerciseId).map(e=>{const sets=e.series.filter(s=>s.done&&Number.isFinite(s.kg));return sets.length?{date:w.date,weight:Math.max(...sets.map(s=>s.kg)),sets:sets.length}:null}).filter(Boolean));
}
export function weightShape(first,current){if(!Number.isFinite(first)||!Number.isFinite(current)||first<=0)return 1;return Math.max(.88,Math.min(1.12,1+(current-first)/first*.45))}
export const mealTypes={breakfast:'Café da manhã',lunch:'Almoço',snack:'Lanche',dinner:'Jantar',other:'Outra refeição'};
export const recipes=[
 {title:'Omelete de legumes',time:'10 min',meal:'breakfast',ingredients:'Ovos, tomate, cebola, cenoura, ervas e uma fruta se quiser.',steps:'Bata os ovos, misture os legumes picados e cozinhe completamente numa frigideira antiaderente. Sirva com fruta ou pão integral, conforme fome e orientação.'},
 {title:'Marmita de arroz, feijão e frango',time:'25–35 min',meal:'lunch',ingredients:'Arroz, feijão cozido, frango, cenoura, brócolis e temperos naturais.',steps:'Cozinhe os legumes e grelhe o frango até ficar completamente cozido. Monte com arroz e feijão. Divida em porções e refrigere ou congele adequadamente.'},
 {title:'Iogurte com banana e aveia',time:'5 min',meal:'snack',ingredients:'Iogurte natural, banana e aveia.',steps:'Misture, acrescente canela se gostar e leve em pote refrigerado. Ajuste porção conforme fome e orientação.'},
 {title:'Sanduíche de ovo e salada',time:'10 min',meal:'snack',ingredients:'Pão, ovo cozido, tomate, alface e temperos.',steps:'Cozinhe o ovo, amasse e monte com salada higienizada. Mantenha refrigerado até consumir.'},
 {title:'Sopa de legumes com feijão',time:'25 min',meal:'dinner',ingredients:'Feijão cozido, abóbora, cenoura, batata, cebola e alho.',steps:'Cozinhe tudo até ficar macio, ajuste temperos naturais e sirva com fonte de proteína conforme preferência.'},
 {title:'Peixe assado com batata e salada',time:'30 min',meal:'dinner',ingredients:'Peixe, batata, limão, azeite, tomate e folhas.',steps:'Asse o peixe e a batata até cozimento completo; acompanhe com salada higienizada.'}
];
export const healthSources={acsm:'https://acsm.org/resistance-training-guidelines-update-2026/',activity:'https://bvsms.saude.gov.br/bvs/publicacoes/guia_atividade_fisica_populacao_brasileira.pdf',food:'https://bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2ed_atualizada.pdf',ace:'https://www.acefitness.org/resources/everyone/exercise-library/'};
