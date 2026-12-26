import {exerciseMedia} from './exercise-media.mjs';
import {groups,weightShape} from './health-model.mjs';
// Illustration: Homme en Noir (Wikimedia Commons), CC BY-SA 4.0.
// Display crop and educational group overlays: CC BY-SA 4.0; see ANATOMIA-LICENCA.txt.
export const atlasSource='https://commons.wikimedia.org/wiki/File:Vue_ant%C3%A9rieure_et_post%C3%A9rieure_des_muscles_du_corps_de_l%27homme.jpg';
export const atlasLicense='https://creativecommons.org/licenses/by-sa/4.0/';
// Coordinates traced in the source illustration's 1380 x 1000 plane. Regions are approximate training groups, not isolated clinical anatomy.
const shapes={
 front:{
  clip:'M944 5 C980 8 997 44 993 92 L982 117 L981 144 Q1015 153 1047 178 Q1073 195 1074 237 L1081 286 Q1096 324 1117 371 L1152 470 Q1179 492 1182 520 Q1198 540 1170 546 Q1152 547 1133 525 L1111 484 Q1082 446 1055 408 L1039 371 L1030 398 Q1025 435 1035 464 L1045 521 Q1055 583 1052 648 L1049 686 Q1069 744 1050 803 L1038 894 Q1058 917 1090 942 Q1115 968 1095 973 Q1054 978 1028 954 L1010 936 L995 889 L991 821 Q978 745 988 699 L981 654 L950 543 Q940 515 937 532 L919 594 L894 676 L891 712 Q882 734 869 770 L834 884 Q839 919 823 941 Q786 979 759 995 Q741 992 745 975 L770 938 L794 899 L806 815 Q801 759 817 724 L832 685 Q822 646 833 576 L846 510 Q862 460 873 430 L880 382 Q871 359 878 328 L867 291 Q844 320 825 334 L804 344 Q769 347 760 312 L748 229 L749 181 Q737 153 731 120 L738 92 Q748 80 760 108 L774 102 L787 109 L797 147 L799 193 L814 221 Q834 201 834 181 L850 180 Q892 151 910 152 L911 130 Q903 111 899 91 Q896 71 902 48 Q911 11 944 5Z',
  view:'687 -8 550 1016',center:961,
  regions:{
   shoulders:'M872 163 Q835 175 818 213 Q815 237 840 257 L877 229 Q895 204 911 183 Q893 158 872 163Z|M1002 160 Q1045 164 1062 203 Q1077 231 1066 263 L1034 244 Q1022 208 988 180Z',
   chest:'M921 188 Q891 187 870 215 Q861 235 878 260 Q905 281 953 272 L955 191Z|M978 188 Q1014 182 1040 212 Q1055 236 1034 262 Q1015 280 966 272 L966 192Z',
   biceps:'M841 243 Q821 267 814 292 Q811 314 800 324 L813 333 Q843 323 857 294 L869 258Z|M1050 248 Q1080 263 1086 294 L1100 328 Q1086 345 1071 331 Q1056 298 1045 272Z',
   forearms:'M753 198 Q781 201 794 224 L810 300 Q798 331 778 320 Q763 280 759 241Z|M1083 339 Q1102 343 1113 374 L1146 454 L1128 472 L1091 427 Q1065 385 1068 360Z',
   core:'M879 269 Q902 280 954 279 L966 279 Q1004 277 1036 268 L1031 324 L1019 383 L1025 432 L1003 476 L963 510 L926 478 L884 434 L884 382 L876 330Z',
   quads:'M873 476 Q898 489 928 524 L925 570 Q918 626 892 680 Q871 697 848 675 Q829 650 836 607 L847 547 Q854 506 873 476Z|M1009 476 Q1035 485 1045 532 Q1056 600 1049 648 L1042 678 Q1028 697 1001 677 L981 629 L957 546 Q981 500 1009 476Z'
  }
 },
 back:{
  clip:'M462 1 Q496 -2 504 28 L510 58 Q520 60 509 94 L493 116 L496 143 Q537 160 561 173 Q594 185 601 223 L621 264 L628 225 Q625 208 629 188 Q623 153 634 140 L648 155 L656 138 L674 157 Q681 176 667 192 L668 221 Q658 266 646 292 Q636 340 611 352 L592 342 Q570 303 562 273 L549 310 L544 382 Q536 408 552 448 L572 512 Q579 558 584 593 L580 650 L591 708 Q616 757 611 794 L601 842 L613 909 Q643 920 628 943 L605 960 Q579 967 575 942 L562 899 L556 851 Q536 817 535 773 L515 716 L487 646 L472 585 L460 556 L444 582 L431 637 L417 687 Q425 740 415 779 L403 835 L395 909 Q403 953 396 978 Q378 997 350 987 L315 974 Q298 967 305 949 Q329 939 355 923 L354 861 Q344 806 351 774 L361 731 Q345 661 355 596 L367 537 L369 485 Q382 440 385 418 L375 370 L360 339 L344 381 Q323 431 281 477 L264 509 Q257 540 241 557 Q212 565 202 545 L207 514 Q212 497 230 474 L255 445 Q277 408 295 361 L317 303 L322 247 Q324 216 342 191 Q365 170 411 151 L421 119 L414 91 Q404 59 416 59 L418 31 Q420 3 462 1Z',
  view:'164 -8 550 1016',center:440,
  regions:{
   shoulders:'M379 177 Q350 181 335 209 Q324 239 330 263 L356 282 Q363 257 380 237 Q406 211 418 185Z|M514 169 Q547 171 570 195 Q592 222 590 255 L565 279 Q549 244 519 224 L500 190Z',
   back:'M424 120 Q454 144 475 121 L497 146 Q511 160 535 170 L514 221 Q546 245 548 287 L544 338 Q537 380 534 417 L498 445 L475 434 L438 449 L388 420 L386 370 L371 330 L378 276 Q383 239 405 223 L411 183Z',
   triceps:'M336 248 Q355 256 363 282 L353 320 Q339 348 324 359 Q309 348 314 317 L324 272Z|M570 247 Q586 251 600 276 L611 314 Q611 340 596 345 Q578 322 564 286Z',
   forearms:'M321 352 Q335 370 325 397 L286 454 L264 480 L245 467 L267 426 Q287 388 302 363Z|M617 307 Q627 281 630 226 L647 211 Q660 245 651 280 Q639 325 619 337Z',
   glutes:'M391 423 Q423 432 458 455 L469 472 L466 522 Q451 554 416 556 Q383 547 378 513 Q373 472 391 423Z|M476 465 Q505 439 537 422 Q556 453 564 503 Q565 535 541 551 Q506 563 479 537 L470 515Z',
   hamstrings:'M382 544 Q412 562 452 549 L440 596 Q425 653 411 694 L389 715 Q368 697 362 661 Q354 604 370 564Z|M491 544 Q531 565 558 542 L576 597 Q580 650 570 687 L556 724 Q531 699 517 659 L496 600Z',
   calves:'M363 715 Q376 734 388 715 L408 729 Q424 772 407 811 Q395 838 379 830 Q355 825 351 791 Q349 755 363 715Z|M552 716 Q572 706 585 729 Q608 769 607 799 Q598 830 579 830 Q555 823 547 786 Q540 747 552 716Z'
  }
 }
};
export function bodySVG(side='front',selected=[],first=null,current=null,interactive=true){
 const data=side==='back'?shapes.back:shapes.front,id='atlas-'+side+(interactive?'':'-preview'),scale=weightShape(first,current);
 return '<svg class="muscle-model anatomical-model" viewBox="'+data.view+'" role="group" aria-label="Mapa anatômico '+(side==='back'?'posterior':'frontal')+'"><defs><clipPath id="'+id+'-clip"><path d="'+data.clip+'"/></clipPath></defs><g transform="translate('+data.center+' 0) scale('+scale+' 1) translate(-'+data.center+' 0)"><image href="/muscle-atlas.webp" width="1380" height="1000" clip-path="url(#'+id+'-clip)" pointer-events="none"/><g clip-path="url(#'+id+'-clip)">'+Object.entries(data.regions).map(([key,path])=>'<g '+(interactive?'data-act="muscle-toggle" data-muscle="'+key+'" role="button" tabindex="0" aria-label="'+groups[key]+'" aria-pressed="'+selected.includes(key)+'"':'aria-label="'+groups[key]+'"')+' class="muscle-zone atlas-zone '+(selected.includes(key)?'active':'')+'"><title>'+groups[key]+'</title>'+path.split('|').map(p=>'<path d="'+p+'" vector-effect="non-scaling-stroke"/>').join('')+'</g>').join('')+'</g></g></svg>';
}

// Original movement diagrams: start/end poses and equipment, not photographs or clinical illustrations.
const poses={
 press:[[[28,86],[70,100],[91,100],[98,128],[115,128],[49,93],[49,69]],[[28,86],[70,100],[91,100],[98,128],[115,128],[40,69],[40,38]],'bench'],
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
function schematicExercise(ex){
 const p=poses[ex.pose]??poses.curl;
 return '<svg class="exercise-illustration" viewBox="0 0 334 160" role="img" aria-label="Ilustração esquemática de início e final de '+ex.name+'">'+panel(p[0],p[2],0,'INÍCIO')+panel(p[1],p[2],176,'FINAL')+'<path d="M162 80 H172 M169 76 L173 80 169 84" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
}

export function exerciseDiagram(ex){
 const m=exerciseMedia[ex.id];if(!m)return schematicExercise(ex);
 const base='/exercise-media/'+ex.id,credit='<figcaption class="exercise-media-credit"><a href="'+m.source+'" target="_blank" rel="noopener noreferrer">'+m.author+'</a> · <a href="'+m.licenseUrl+'" target="_blank" rel="noopener noreferrer">'+m.license+'</a>'+(m.kind==='video'?' · trecho editado sem áudio':' · ilustração de referência')+'</figcaption>';
 return '<figure class="exercise-visual exercise-illustration" data-exercise-media="'+ex.id+'">'+(m.kind==='video'
  ?'<div class="exercise-video-shell"><video class="exercise-video" src="'+base+'.mp4" poster="'+base+'-poster.webp" controls playsinline muted loop preload="none" aria-label="Demonstração de '+ex.name+'; vídeo sem áudio"></video><span class="exercise-media-tag">DEMONSTRAÇÃO · '+Math.round(m.duration)+' s</span></div><p class="small exercise-media-hint">Toque em reproduzir para ver a execução. Sem áudio.</p>'
  :'<a href="'+base+'.webp" target="_blank" rel="noopener noreferrer" class="exercise-poses-link" aria-label="Ampliar demonstração de '+ex.name+'"><img class="exercise-poses" src="'+base+'.webp" alt="Ilustração realista de '+ex.name+', '+(m.frames===1?'posição de sustentação':'posições de início e fim')+'" loading="lazy" decoding="async"></a><div class="exercise-pose-labels '+(m.frames===1?'single':'')+'">'+(m.frames===1?'<span>SUSTENTAÇÃO</span>':'<span>INÍCIO</span><span>FINAL</span>')+'</div><p class="small exercise-media-hint">Imagem 3D de referência · toque para ampliar.</p>')+credit+'</figure>';
}
