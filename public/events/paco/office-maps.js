// Author geometry in the original 1448 × 1086 artwork coordinates.
function officeFloor(floor,labels){
 const unit=n=>Math.round(n*1408/1448);
 const point=p=>p.map(unit);
 const rect=(l,t,r,b)=>[[l,t],[r,t],[r,b],[l,b]];
 const lobby=floor===1;
 const map={name:'Oficinas EI · Piso '+floor+' | '+['','Atención y soporte','Gestión y procesos','Dirección y estrategia'][floor],
  background:'office-'+floor+'.webp',width:1408,height:1056,artWidth:1448,artHeight:1086,version:'40',
  spawn:lobby?{x:664,y:716,direction:'up'}:{x:613,y:269,direction:'down'},
  player:{radius:9,height:82,speed:155,frameMs:90},collisions:[],occluders:[],interactions:[],portals:{}};
 function block(id,l,t,r,b,kind='boundary'){
  map.collisions.push({id,kind,depth:unit(b),points:rect(l,t,r,b).map(point)});
 }
 function face(id,b,points){map.occluders.push({id,depth:unit(b),points:points.map(point)})}
 function prop(id,l,t,r,b,base,points=rect(l,t,r,b)){
  block(id,l,base,r,b,'furniture');face(id,b,points);
 }
 function station(key,x,y,w=90,h=24){
  const id=key==='salida'?key:'office_'+key;
  map.interactions.push({id,label:key==='stairs'?['','Escaleras · subir','Escaleras · subir o bajar','Escaleras · bajar'][floor]:labels[id],x:unit(x-w/2),y:unit(y-h/2),w:unit(w),h:unit(h)});
 }
 function gate(key,l,t,r,b,side=1){
  map.portals[key==='salida'?key:'office_'+key]={solid:point([l,t,r,b]),side};
  station(key,(l+r)/2,side===1?b+31:t-30,r-l-12,26);
 }
 map.lift=point(lobby?[631,175,718,302]:[586,112,676,236]);
 map.flight=point(lobby?[819,163,897,318]:[768,54,871,246]);
 gate('elevator',...lobby?[612,134,734,318]:[569,89,692,243]);
 gate('stairs',...lobby?[802,130,913,331]:[750,38,890,254]);
 block('north',0,0,1448,lobby?309:240);
 block('west',0,0,lobby?59:70,1086);
 block('east',lobby?1391:1373,0,1448,1086);
 block('south',0,lobby?969:1028,1448,1086);
 if(lobby){
  gate('salida',548,810,836,979,-1);
  prop('recepcion',211,244,529,415,312,[[211,382],[211,286],[284,286],[284,282],[361,282],[361,303],[421,303],[421,277],[529,277],[529,382],[490,415],[248,415]]);
  for(const x of [582,773])block('pot'+x,x-25,295,x+25,338);
  block('bookcase',71,298,188,323);
  block('fern',79,498,137,542);block('fern_e',1330,485,1386,532);
  for(const [i,x,y,chair,cabinet] of [[1,968,245,1031,1078],[2,1150,245,1236,1162],[3,971,388,1034,1079],[4,1149,388,1236,1160]]){
   const id='pc'+i;
   prop(id,x,y,x+146,y+116,y+52,[[x,y+69],[x,y+13],[x+22,y+13],[x+22,y],[x+116,y],[x+116,y+13],[x+146,y+13],[x+146,y+69]]);
   face(id+'_cajonera',y+116,rect(cabinet,y+66,cabinet+31,y+116));
   face(id+'_silla',y+127,[[chair-22,y+52],[chair+22,y+52],[chair+22,y+99],[chair+6,y+99],[chair+6,y+115],[chair+23,y+121],[chair+23,y+127],[chair-23,y+127],[chair-23,y+121],[chair-6,y+115],[chair-6,y+99],[chair-22,y+99]]);
   block(id+'_foot',chair-21,y+109,chair+21,y+127);
  }
  for(const [id,l,r] of [['oeste',58,516],['este',855,1390]])prop(id,l,544,r,752,573);
  prop('sofa',137,729,365,829,753);prop('chaise',137,802,207,917,817);
  prop('coffee',252,812,375,922,856);
  block('pots',474,816,548,980);block('pots_e',836,816,904,980);
  prop('reunion',998,786,1282,933,808,[[997,797],[1030,797],[1030,785],[1250,785],[1250,798],[1281,798],[1281,875],[1216,875],[1216,929],[1169,929],[1169,874],[1114,874],[1114,929],[1065,929],[1065,874],[997,874]]);
  for(const x of [1070,1138,1209])face('mesa_reunion_silla_trasera_'+x,811,rect(x-21,754,x+21,790));
  station('reception',362,448,186);station('archive',934,354,36,54);
  station('service',1033,532,113,16);station('support',1236,532,110,16);
  station('print',949,778,68);station('meeting',1135,955,176,16);
  station('lounge',415,842,48,90);
 }else{
  for(const x of [532,920])block('fern'+x,x-22,214,x+22,258);
  prop('centro',580,304,868,526,356,[[580,513],[580,333],[607,333],[607,304],[842,304],[842,333],[868,333],[868,513],[834,513],[834,526],[615,526],[615,513]]);
  prop('salon',608,515,842,602,556,[[608,530],[658,515],[687,543],[715,543],[727,529],[743,545],[767,545],[793,515],[842,530],[842,590],[608,590]]);
  prop('banca',585,695,865,843,746,[[585,825],[585,736],[643,736],[670,699],[795,699],[812,739],[865,739],[865,825],[806,825],[806,842],[645,842],[645,825]]);
  for(const x of [546,898])prop('pot'+x,x-22,917,x+22,1019,980,[[x-23,1019],[x-23,969],[x-43,952],[x-14,918],[x+20,922],[x+45,956],[x+22,971],[x+22,1019]]);
  block('top_l',99,216,485,243);block('top_r',962,213,1344,244);
  block('desk_l',209,230,448,floor===2?298:287);block('desk_r',1020,224,1250,298);
  for(const [id,x,y,r,b] of [['auditoria',81,355,475,477],['compras',980,352,1366,478],['mesa_mejora',81,570,476,718],['proyectos',980,569,1341,685],['procesos',94,838,479,978],['archivo',970,838,1362,979]]){
   prop(id,x,y,r,b,y+36);
  }
  // Suspended signs occlude the helmet independently of the worktop.
  for(const [x,y,w] of [[192,329,191],[1071,329,184],[149,548,201],[1064,550,197],[171,806,198],[1066,806,196]])face('placa'+x,y+71,rect(x,y,x+w,y+42));
  block('chairs_l',179,467,406,497);block('chairs_r',1049,460,1177,497);
  block('board',161,704,385,771);block('partition',979,676,1031,761);
  block('committee',1083,680,1328,771);block('desk_bottom',113,959,391,1004);
  face('mesa_mejora_frente',771,rect(193,710,358,765));
  face('mesa_proyectos',771,rect(1108,676,1300,758));
  for(const x of [1095,1314])face('mesa_proyectos_silla_lateral_'+x,750,rect(x-10,688,x+10,738));
  const keys=floor===2?['quality','engineering','audit','procurement','improvement','projects','process','print2','break2']:['strategy','planning','kpi','exec_projects','board','committee','analysis3','archive3','lounge3'];
  [[324,321],[1140,319],[296,521],[1114,522],[276,795],[1200,796],[435,1005],[1174,1003],[724,642]].forEach(([x,y],i)=>station(keys[i],x,y,i===6?58:128,18));
 }
 return map;
}

const officeLabels={
 "office_reception": "Recepción · expediente de atención",
 "office_service": "Terminal comercial · revisar solicitud",
 "office_support": "Mesa de ayuda · verificar incidencia",
 "office_archive": "Archivo administrativo · evidencias",
 "office_print": "Impresora · documentación",
 "office_meeting": "Sala de reuniones · acuerdos",
 "office_lounge": "Sala de espera · orientación",
 "office_elevator": "Ascensor · elegir piso",
 "office_stairs": "Escaleras · bajar",
 "salida": "Salir al Campus",
 "office_quality": "Calidad · analizar el hallazgo",
 "office_audit": "Auditoría interna · contrastar evidencias",
 "office_process": "Procesos · identificar causa raíz",
 "office_engineering": "Ingeniería · consultar expediente",
 "office_projects": "Gestión de proyectos · revisar plazos",
 "office_improvement": "Mejoramiento continuo · plan de acción",
 "office_procurement": "Compras · seguimiento de orden",
 "office_print2": "Archivo e impresión · registro de cambios",
 "office_break2": "Zona de descanso",
 "office_strategy": "Gerencia · presentar propuesta",
 "office_kpi": "Indicadores · consultar resultados",
 "office_board": "Sala de juntas · validar decisión",
 "office_planning": "Planeación estratégica · priorizar",
 "office_archive3": "Archivo de dirección · políticas",
 "office_lounge3": "Sala ejecutiva · orientación",
 "office_exec_projects": "Proyectos estratégicos · consultar cartera",
 "office_committee": "Comité directivo · revisar acuerdos",
 "office_analysis3": "Análisis estratégico · evaluar resultados"
};
const officeMaps=Object.fromEntries([1,2,3].map(n=>['office'+n,officeFloor(n,officeLabels)]));
