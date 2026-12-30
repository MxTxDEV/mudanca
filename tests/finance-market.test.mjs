import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalBank,bankTransactionGroups,marketEvents,candleWindow,renderMarketChart} from '../public/finance-market.mjs';

const accounts=[{key:'n1',bank:'Nu Pagamentos',type:'CREDIT',itemKey:'n'},{key:'n2',bank:'Nubank',type:'BANK',itemKey:'n'},{key:'s',label:'Sicoob · Cartão',type:'CREDIT'}];
const row=(id,date,amount,accountKey='n1',extra={})=>({id,date,amount,accountKey,source:'pluggy',type:'expense',title:'Compra '+id,...extra});
const include=x=>!x.excluded&&!x.missing&&(!x.pending||x.card);
test('agrupa cartão e conta do mesmo banco, separa manual e mantém instituição observada sem dados',()=>{
 const rows=[row('a','2026-01-01',500),row('b','2026-01-02',550,'n2'),row('c','2026-01-02',700,'s'),{id:'m',date:'2026-01-01',amount:100,type:'expense'}];
 const groups=bankTransactionGroups(rows,accounts,'all',['Nubank','Sicoob','Inter','PicPay']);
 assert.deepEqual(groups.map(g=>g.bank),['Nubank','Sicoob','Inter','PicPay','Manual']);
 assert.equal(groups[0].rows.length,2);assert.equal(groups[0].accounts.length,2);
 assert.equal(groups[2].rows.length,0);assert.equal(groups[2].accounts.length,0);
 assert.equal(canonicalBank('SICCOb · Conta'),'Sicoob');
 assert.deepEqual(bankTransactionGroups([rows[2]],accounts,'s',['Nubank','Sicoob']).map(g=>g.bank),['Sicoob']);
});
test('cada despesa é uma vela de abertura e fechamento acumulados; depósito identifica valor positivo',()=>{
 const rows=[row('a','2026-01-01',1000),row('b','2026-01-02',2500,'n1',{card:true,pending:true}),row('c','2026-01-02',1000,'n2',{excluded:true,investmentTransfer:true,investmentDirection:'deposit'}),row('d','2026-01-03',999,'n1',{excluded:true,exclusionReason:'bill-payment'}),row('e','2026-01-09',500),row('f','2026-01-03',600,'n1',{missing:true})];
 const r=marketEvents(rows,{accounts},'2026-01-03',include);
 assert.equal(r.length,3);assert.deepEqual(r.map(x=>x.change),[-1000,-2500,1000]);assert.deepEqual(r.map(x=>[x.open,x.close]),[[0,-1000],[-1000,-3500],[-3500,-2500]]);
 assert.equal(r[1].pending,true);assert.equal(r[2].kind,'deposit');
});
test('deduplica compra de investimento no produto com débito identificado no extrato',()=>{
 const rows=[row('a','2026-01-01',1000,'n2',{excluded:true,investmentTransfer:true,investmentDirection:'deposit'}),row('b','2026-01-01',1000,'n2',{excluded:true,investmentTransfer:true,investmentDirection:'deposit'}),row('c','2026-01-01',3000,'n2',{excluded:true,investmentTransfer:true,investmentDirection:'deposit',pending:true})];
 const investments=[{id:'p',date:'2026-01-01',amount:1000,direction:'deposit',name:'Aplicação'},{id:'p',date:'2026-01-01',amount:1000,direction:'deposit'},{id:'q',date:'2026-01-01',amount:700,direction:'withdrawal'}];
 const r=marketEvents(rows,{accounts,investmentGroups:[{itemKey:'n',bank:'Nubank',transactions:investments}]},'2026-01-01',include);
 assert.equal(r.length,2);assert.equal(r.reduce((n,x)=>n+x.amount,0),2000);
});
test('horários reais determinam a ordem; sem horário não gera timestamp fictício',()=>{
 const rows=[row('later','2026-01-01',200,'n1',{timestamp:'2026-01-01T15:00:00Z'}),row('early','2026-01-01',100,'n1',{timestamp:'2026-01-01T12:00:00Z'}),row('date-only','2026-01-01',10)];
 const r=marketEvents(rows,{accounts},'2026-01-01',include);assert.equal(r[0].title,'Compra early');assert.equal(r[1].title,'Compra later');assert.equal(r[2].timestamp,null);
});
test('janela do gráfico não agrega eventos e tem escala segura; HTML não insere descrição insegura',()=>{
 const rows=Array.from({length:90},(_,i)=>row(String(i),'2026-01-01',100,'n1',{title:i===89?'<script>bad</script>':'Compra '+i}));
 const events=marketEvents(rows,{accounts},'2026-01-01',include),w=candleWindow(events,35,0);
 assert.equal(w.events.length,35);assert.equal(w.start,55);assert.equal(w.end,90);assert.ok(w.min<Math.min(...w.events.map(x=>x.close)));assert.ok(w.previous);assert.equal(w.next,false);
 const html=renderMarketChart(rows,{accounts},'2026-01-01',include);assert.ok(html.includes('data-market-idx'));assert.ok(!html.includes('<script>bad</script>'));assert.ok(html.includes('&lt;script&gt;bad'));
});
