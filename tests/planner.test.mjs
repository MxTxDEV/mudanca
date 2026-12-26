import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seedState,passwordHash,mutate,visible} from '../lib/core.mjs';
import {captureLines,isPlanned,lifeAreas,sleepMinutes} from '../public/planner-model.mjs';
const fresh=()=>seedState({email:'fixture@example.test',hash:passwordHash('Fixture-password-123')});
test('Portuguese capture splits timed plans and unscheduled ideas; recurrence shares activities',()=>{
 const s=fresh(),items=captureLines('Dentista terça 16h\nAcademia toda seg qua sex 18h\nComprar flores','2027-01-04');
 assert.equal(items[0].date,'2027-01-05');assert.equal(items[0].time,'16:00');assert.deepEqual(items[1].weekdays,[1,3,5]);assert.equal(items[2].target,'inbox');
 mutate(s,{entity:'planner',op:'capture',data:{date:'2027-01-04',items}});
 assert.equal(s.actions.length,2);assert.equal(s.planner.inbox.length,1);
 const a=s.actions[1];assert.equal(isPlanned(a,'2027-01-04'),true);assert.equal(isPlanned(a,'2027-01-05'),false);
 assert.throws(()=>mutate(s,{entity:'checks',op:'save',data:{actionId:a.id,date:'2027-01-05',done:true}}),{status:400});
 mutate(s,{entity:'checks',op:'save',data:{actionId:a.id,date:'2027-01-06',done:true}});assert.equal(s.checks.length,1);
 mutate(s,{entity:'planner',op:'inbox-plan',data:{id:s.planner.inbox[0].id,date:'2027-01-07',time:'12:30',repeat:'once'}});
 assert.equal(s.planner.inbox.length,0);assert.equal(s.actions.at(-1).time,'12:30');
});
test('Daily data, priorities and optional targets persist without duplicating health or study',()=>{
 const s=fresh();mutate(s,{entity:'actions',op:'save',data:{date:'2027-01-04',title:'Ler',repeat:'daily'}});
 const a=s.actions[0];mutate(s,{entity:'planner',op:'day',data:{date:'2027-01-04',priorities:[a.id],water:250,pages:5,mood:'bem',energy:3,line:'Um dia tranquilo'}});
 mutate(s,{entity:'planner',op:'day',data:{date:'2027-01-04',water:500}});
 assert.equal(s.planner.days[0].pages,5);assert.equal(s.planner.days[0].water,500);
 mutate(s,{entity:'planner',op:'day',data:{date:'2027-01-04',energy:null}});assert.equal(s.planner.days[0].energy,null);
 mutate(s,{entity:'planner',op:'day',data:{date:'2027-01-05',water:250}});assert.equal(s.planner.days.length,2);
 assert.equal(s.planner.days[1].pages,null);assert.equal(s.studies.length,0);assert.equal(s.health.length,0);
 mutate(s,{entity:'planner',op:'settings',data:{waterGoal:2000,pagesGoal:10}});assert.equal(visible(s).planner.settings.pagesGoal,10);
 assert.throws(()=>mutate(s,{entity:'planner',op:'day',data:{date:'2027-01-04',priorities:['invalid']}}),{status:400});
 assert.equal(sleepMinutes({bedtime:'23:00',wake:'06:30'}),450);
});
test('Private life wheel, notes and nested free-form maps use validated state',()=>{
 const s=fresh();mutate(s,{entity:'planner',op:'life',data:{date:'2027-01-01',scores:{Saúde:7,Finanças:4}}});
 assert.equal(s.planner.life[0].scores.Saúde,7);assert.equal(s.planner.life[0].scores[lifeAreas[7]],null);
 mutate(s,{entity:'planner',op:'note',data:{date:'2027-01-01',title:'Ideia',text:'Texto privado'}});
 mutate(s,{entity:'planner',op:'map-save',data:{title:'Projeto'}});
 const m=s.planner.maps[0];mutate(s,{entity:'planner',op:'node-save',data:{mapId:m.id,title:'Passo'}});
 const n=m.nodes[0];mutate(s,{entity:'planner',op:'node-save',data:{mapId:m.id,parentId:n.id,title:'Sub-ideia'}});
 assert.equal(m.nodes[1].parentId,n.id);
 assert.throws(()=>mutate(s,{entity:'planner',op:'node-delete',data:{mapId:m.id,id:n.id}}),{status:409});
 assert.throws(()=>mutate(s,{entity:'planner',op:'node-save',data:{mapId:m.id,parentId:'unknown',title:'Inválido'}}),{status:400});
 assert.equal(visible(s).planner.notes[0].title,'Ideia');assert.equal(s.goals.length,0);
});
test('Legacy actions and invalid weekly schedules',()=>{
 assert.equal(isPlanned({date:'2027-01-01',repeat:'daily'},'2027-01-02'),true);
 assert.equal(isPlanned({date:'2027-01-01',repeat:'once'},'2027-01-02'),false);
 const s=fresh();assert.throws(()=>mutate(s,{entity:'actions',op:'save',data:{date:'2027-01-01',title:'Treino',repeat:'weekly',weekdays:[]}}),{status:400});
});
