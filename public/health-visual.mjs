import {groups,weightShape} from './health-model.mjs';
const F={
shoulders:'M105 81 Q81 85 70 108 Q66 127 79 140 L100 125 Q113 108 120 92Z|M155 81 Q179 85 190 108 Q194 127 181 140 L160 125 Q147 108 140 92Z',
chest:'M116 92 Q99 104 100 132 Q104 153 127 149 L127 97Z|M144 92 Q161 104 160 132 Q156 153 133 149 L133 97Z',
biceps:'M76 139 Q66 142 61 164 Q59 186 73 196 Q82 180 88 156 L92 135Z|M184 139 Q194 142 199 164 Q201 186 187 196 Q178 180 172 156 L168 135Z',
forearms:'M58 194 Q53 211 48 231 L45 262 Q54 270 62 254 L75 201Z|M202 194 Q207 211 212 231 L215 262 Q206 270 198 254 L185 201Z',
core:'M105 151 Q105 184 113 209 L128 226 L128 151Z|M155 151 Q155 184 147 209 L132 226 L132 151Z',
quads:'M100 229 Q84 247 86 277 L93 329 Q103 354 117 349 L126 318 L127 244Z|M160 229 Q176 247 174 277 L167 329 Q157 354 143 349 L134 318 L133 244Z',
calves:'M94 356 Q87 378 95 411 L101 438 Q108 450 114 437 L120 381 L115 356Z|M166 356 Q173 378 165 411 L159 438 Q152 450 146 437 L140 381 L145 356Z'
};
const B={
shoulders:F.shoulders,
back:'M115 82 Q99 95 98 135 L112 184 L128 206 L128 90Z|M145 82 Q161 95 162 135 L148 184 L132 206 L132 90Z',
triceps:'M76 138 Q62 142 61 166 Q60 190 73 196 L90 146 L92 135Z|M184 138 Q198 142 199 166 Q200 190 187 196 L170 146 L168 135Z',
forearms:F.forearms,
glutes:'M105 208 Q89 219 91 243 Q96 260 127 253 L127 218Z|M155 208 Q171 219 169 243 Q164 260 133 253 L133 218Z',
hamstrings:'M93 254 Q85 269 91 304 L101 344 Q110 355 119 344 L127 263Z|M167 254 Q175 269 169 304 L159 344 Q150 355 141 344 L133 263Z',
calves:F.calves
};
const outline='M119 60 L119 74 Q90 79 75 99 L57 147 L44 199 L37 252 Q35 265 44 273 L51 279 L60 268 L72 216 L92 166 L100 198 L92 233 Q80 261 88 296 L96 348 L90 379 L98 439 L90 459 Q96 468 116 462 L121 449 L126 380 L130 348 L134 380 L139 449 L144 462 Q164 468 170 459 L162 439 L170 379 L164 348 L172 296 Q180 261 168 233 L160 198 L168 166 L188 216 L200 268 L209 279 L216 273 Q225 265 223 252 L216 199 L203 147 L185 99 Q170 79 141 74 L141 60Z';
export function bodySVG(side='front',selected=[],first=null,current=null,interactive=true){
 const paths=side==='back'?B:F,scale=weightShape(first,current),id='muscle-'+side+(interactive?'':'-preview');
 return '<svg class="muscle-model" viewBox="0 0 260 480" role="group" aria-label="Mapa muscular '+(side==='back'?'posterior':'frontal')+'"><defs><linearGradient id="'+id+'-base" x1="0" x2="1"><stop stop-color="#344c59"/><stop offset=".48" stop-color="#9baeb6"/><stop offset="1" stop-color="#304751"/></linearGradient><radialGradient id="'+id+'-muscle" cx=".42" cy=".28" r=".8"><stop stop-color="#aab9b9"/><stop offset=".58" stop-color="#6a8588"/><stop offset="1" stop-color="#324a51"/></radialGradient><radialGradient id="'+id+'-active" cx=".42" cy=".28" r=".8"><stop stop-color="#9df9d0"/><stop offset=".65" stop-color="#2dbb92"/><stop offset="1" stop-color="#13715d"/></radialGradient></defs><ellipse cx="130" cy="467" rx="82" ry="9" fill="#101e2b" opacity=".2"/><g transform="translate(130 0) scale('+scale+' 1) translate(-130 0)"><path d="'+outline+'" fill="url(#'+id+'-base)" stroke="#233b43" stroke-width="1.4"/><ellipse cx="130" cy="42" rx="21" ry="29" fill="url(#'+id+'-base)" stroke="#233b43" stroke-width="1.2"/>'+Object.entries(paths).map(([key,path])=>'<g '+(interactive?'data-act="muscle-toggle" data-muscle="'+key+'" role="button" tabindex="0" aria-label="'+groups[key]+'" aria-pressed="'+selected.includes(key)+'"':'aria-label="'+groups[key]+'"')+' class="muscle-zone '+(selected.includes(key)?'active':'')+'"><title>'+groups[key]+'</title>'+path.split('|').map(p=>'<path d="'+p+'" fill="url(#'+id+'-'+(selected.includes(key)?'active':'muscle')+')" stroke="#253f46" stroke-width="1.3" stroke-linejoin="round"/>').join('')+'</g>').join('')+'<path d="M130 88 L130 229 M100 350 Q109 358 119 350 M141 350 Q151 358 160 350" fill="none" stroke="#334c55" stroke-width="1.5" opacity=".65" pointer-events="none"/></g></svg>';
}
// Original movement diagrams: start/end poses and equipment, not photographs or clinical illustrations.
const poses={
 press:[[[28,100],[57,100],[78,100],[84,125],[112,126],[54,77],[52,53]],[[28,100],[57,100],[78,100],[84,125],[112,126],[57,76],[57,38]],'bench'],
 machinepress:[[[54,44],[54,83],[79,89],[84,123],[103,123],[62,61],[85,70]],[[54,44],[54,83],[79,89],[84,123],[103,123],[78,60],[105,60]],'seat'],
 pushup:[[[29,62],[54,77],[87,87],[112,106],[126,112],[53,91],[53,112]],[[29,76],[54,90],[87,99],[112,111],[126,112],[70,102],[53,112]],'floor'],
 curl:[[[68,35],[68,85],[58,114],[57,128],[73,128],[76,64],[76,95]],[[68,35],[68,85],[58,114],[57,128],[73,128],[76,64],[91,47]],'weights'],
 curlseated:[[[54,44],[54,83],[78,89],[84,123],[103,123],[68,68],[93,87]],[[54,44],[54,83],[78,89],[84,123],[103,123],[68,68],[87,47]],'seat'],
 pushdown:[[[70,35],[70,86],[65,111],[62,128],[77,128],[76,63],[103,52]],[[70,35],[70,86],[65,111],[62,128],[77,128],[76,63],[83,92]],'cable'],
 pulldown:[[[66,53],[66,91],[86,94],[93,123],[108,123],[67,32],[76,13]],[[66,53],[66,91],[86,94],[93,123],[108,123],[88,70],[74,52]],'pulley'],
 row:[[[44,47],[54,84],[91,89],[112,112],[130,112],[78,63],[113,70]],[[44,47],[54,84],[91,89],[112,112],[130,112],[55,77],[77,78]],'seat'],
 dbrow:[[[36,56],[77,73],[79,94],[93,123],[108,123],[47,85],[53,115]],[[36,56],[77,73],[79,94],[93,123],[108,123],[65,72],[68,93]],'bench'],
 lateral:[[[70,35],[70,85],[59,111],[56,128],[74,128],[77,64],[78,93]],[[70,35],[70,85],[59,111],[56,128],[74,128],[93,49],[115,46]],'weights'],
 overhead:[[[66,42],[66,85],[87,91],[93,123],[108,123],[86,62],[88,34]],[[66,42],[66,85],[87,91],[93,123],[108,123],[75,22],[76,9]],'seat'],
 hold:[[[70,35],[70,84],[57,110],[48,128],[65,128],[78,66],[79,96]],[[80,35],[80,84],[98,111],[111,128],[126,128],[88,65],[90,95]],'weights'],
 wrist:[[[48,45],[48,82],[77,87],[83,123],[100,123],[72,82],[91,88]],[[48,45],[48,82],[77,87],[83,123],[100,123],[72,82],[91,69]],'seat'],
 plank:[[[29,68],[53,82],[90,94],[116,108],[130,112],[53,104],[70,112]],[[29,68],[53,82],[90,94],[116,108],[130,112],[53,104],[70,112]],'floor'],
 deadbug:[[[28,109],[60,109],[80,83],[109,83],[109,101],[48,84],[48,56]],[[28,109],[60,109],[88,100],[118,104],[126,104],[27,88],[12,72]],'floor'],
 squat:[[[70,35],[70,86],[61,112],[58,128],[74,128],[85,60],[85,46]],[[60,55],[52,96],[83,105],[72,128],[90,128],[76,78],[76,64]],'weights'],
 legpress:[[[39,55],[63,91],[92,78],[116,43],[129,49],[64,72],[81,81]],[[39,55],[63,91],[103,66],[133,34],[143,40],[64,72],[81,81]],'legpress'],
 legextension:[[[54,43],[54,84],[84,88],[90,121],[108,121],[66,64],[82,79]],[[54,43],[54,84],[84,88],[121,90],[139,90],[66,64],[82,79]],'seat'],
 legcurl:[[[26,82],[57,88],[87,90],[122,97],[136,97],[44,106],[57,106]],[[26,82],[57,88],[87,90],[105,59],[112,44],[44,106],[57,106]],'bench'],
 hinge:[[[70,35],[70,83],[62,112],[61,128],[75,128],[78,64],[79,96]],[[39,59],[78,85],[68,112],[68,128],[83,128],[54,79],[64,107]],'weights'],
 bridge:[[[30,108],[56,108],[80,82],[109,109],[126,109],[46,99],[60,109]],[[30,108],[56,88],[80,82],[109,109],[126,109],[46,99],[60,109]],'floor'],
 calf:[[[70,35],[70,84],[64,111],[64,128],[82,128],[78,62],[79,94]],[[70,28],[70,77],[64,104],[76,123],[87,128],[78,55],[79,87]],'floor'],
 calfseated:[[[54,44],[54,83],[83,88],[88,123],[105,123],[66,66],[80,81]],[[54,44],[54,83],[83,88],[96,119],[105,123],[66,66],[80,81]],'seat']
};
const line=(x1,y1,x2,y2,extra='')=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" '+extra+'/>';
function panel(p,equip,offset,label){const [head,hip,knee,ankle,foot,elbow,hand]=p,shoulder=[head[0]+3,head[1]+18];const equipment=equip==='bench'?'<rect x="18" y="105" width="94" height="6" rx="3" fill="#899ca6"/><path d="M35 111V132 M99 111V132" stroke="#899ca6" stroke-width="3"/>':equip==='seat'?'<path d="M22 87 H90 V109 H98 M31 87 V132 M88 109 V132" fill="none" stroke="#899ca6" stroke-width="4"/>':equip==='pulley'||equip==='cable'?'<path d="M110 11 H145 V136 M145 11 H'+hand[0]+' V'+hand[1]+'" stroke="#899ca6" stroke-width="2" fill="none"/>':equip==='legpress'?'<path d="M20 51 L55 94 H108 M100 132 L148 37 M118 33 L150 48" stroke="#899ca6" stroke-width="4" fill="none"/>':'';
 const w=['weights','bench'].includes(equip)?'<rect x="'+(hand[0]-8)+'" y="'+(hand[1]-3)+'" width="16" height="6" rx="2" fill="#3e515e"/>':'';
 return '<g transform="translate('+offset+' 0)"><rect width="158" height="160" rx="11" fill="var(--shell,#eef3ef)" stroke="var(--line,#dbe1df)"/>'+equipment+'<path d="M15 132 H143" stroke="#9aaca9" stroke-width="1.5"/><g stroke="var(--chart2,#247b69)" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M'+shoulder.join(' ')+' L'+hip.join(' ')+' L'+knee.join(' ')+' L'+ankle.join(' ')+' L'+foot.join(' ')+'"/><path d="M'+shoulder.join(' ')+' L'+elbow.join(' ')+' L'+hand.join(' ')+'"/></g><circle cx="'+head[0]+'" cy="'+head[1]+'" r="10" fill="var(--chart2,#247b69)"/>'+[hip,knee,elbow].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#d6e7df"/>').join('')+w+'<text x="79" y="151" text-anchor="middle" font-size="10" font-weight="600" fill="currentColor">'+label+'</text></g>';
}
export function exerciseDiagram(ex){
 const p=poses[ex.pose]??poses.curl;
 return '<svg class="exercise-illustration" viewBox="0 0 334 160" role="img" aria-label="Ilustração esquemática de início e final de '+ex.name+'">'+panel(p[0],p[2],0,'INÍCIO')+panel(p[1],p[2],176,'FINAL')+'<path d="M162 80 H172 M169 76 L173 80 169 84" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
}
