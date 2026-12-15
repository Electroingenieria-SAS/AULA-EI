// Coordinates are authored on a half-size reference of each 1408 × 1056 room.
// The contact area sits at the base. The visible contour clips only actors behind it.
function logisticsRoom(name,background,spawnY){
 const map={name,background,version:'38',width:1408,height:1056,artWidth:1448,artHeight:1086,
  spawn:{x:704,y:spawnY,direction:'up'},player:{radius:9,height:82,speed:155,frameMs:90},
  collisions:[],occluders:[],interactions:[]};
 const rect=(x,y,r,b)=>[[x,y],[r,y],[r,b],[x,b]];
 const scale=points=>points.map(([x,y])=>[2*x,2*y]);
 function wall(id,x,y,r,b){
  map.collisions.push({id,kind:'boundary',depth:2*b,points:scale(rect(x,y,r,b))});
 }
 function fixture(id,x,y,r,b,outline){
  const depth=2*b;
  map.collisions.push({id,kind:'furniture',depth,points:scale(rect(x,y,r,b))});
  map.occluders.push({id,depth,points:scale(outline)});
 }
 function station(id,label,x,y,w,h){
  map.interactions.push({id,label,x:x*2,y:y*2,w:w*2,h:h*2});
 }
 return {map,wall,fixture,station,rect};
}

const tallerMap=(()=>{
 const {map,wall,fixture,station,rect}=logisticsRoom('Taller logístico EI','workshop-ei.webp',784);
 wall('norte',0,0,704,117);
 wall('oeste',0,117,43,462);
 wall('este',662,117,704,462);
 wall('sur',0,461,704,528);
 wall('puerta',287,438,418,462);
 for(const x of [269,430])fixture('jardin_'+x,x-15,473,x+15,515,rect(x-16,455,x+16,515));
 for(const [x,y] of [[71,209],[58,314],[52,419],[644,208],[645,315],[652,416]]){
  fixture('planta_'+x,x-10,y-15,x+10,y,[[x-9,y],[x-10,y-15],[x-18,y-43],[x,y-61],[x+18,y-43],[x+9,y]]);
 }
 fixture('terminal',89,171,207,219,[[89,218],[89,175],[103,175],[103,139],[116,139],[116,128],[168,128],[168,139],[179,139],[179,159],[198,159],[198,174],[207,174],[207,218],[183,218],[183,196],[153,196],[153,222],[129,222],[129,196],[111,196],[111,218]]);
 fixture('recepcion',76,286,158,325,[[76,325],[76,274],[87,274],[89,253],[108,253],[108,271],[158,271],[158,325],[152,325],[152,299],[84,299],[84,325]]);
 fixture('cuarentena',163,282,206,325,[[163,325],[163,275],[171,275],[171,252],[197,252],[197,273],[206,273],[206,325]]);
 fixture('montacargas',69,390,208,426,[[69,424],[69,384],[95,384],[95,401],[105,401],[106,349],[150,349],[153,390],[159,390],[159,349],[175,349],[175,404],[208,404],[208,418],[177,418],[171,426]]);
 fixture('herramientas',496,169,627,220,[[496,220],[496,171],[507,171],[507,140],[540,140],[540,129],[587,129],[587,140],[623,140],[623,176],[628,176],[628,219]]);
 fixture('empaque',493,289,629,325,[[493,325],[493,274],[518,274],[526,255],[562,255],[555,276],[587,276],[593,258],[620,258],[620,273],[629,273],[629,325],[623,325],[623,297],[607,297],[607,319],[573,319],[573,325],[565,325],[565,297],[500,297],[500,325]]);
 fixture('despacho',495,381,635,422,[[495,421],[495,370],[510,370],[510,356],[536,356],[536,370],[549,370],[549,361],[568,361],[568,370],[597,370],[597,358],[626,358],[626,370],[635,370],[635,422],[625,422],[625,395],[505,395],[505,422]]);
 station('log_pc','Terminal · orden de trabajo',100,225,95,21);
 station('log_recepcion','Recepción · verificar mercancía',87,328,113,16);
 station('log_tools','Herramientas · lector y seguridad',504,223,114,21);
 station('log_pick','Alistamiento · preparar pedido',505,329,108,19);
 station('log_dispatch','Despacho · liberar pedido',508,425,113,25);
 station('enter_stock','Entrar a la bodega',293,123,118,28);
 station('salida','Salir al campus',317,412,70,20);
 return map;
})();

const warehouseMap=(()=>{
 const {map,wall,fixture,station,rect}=logisticsRoom('Bodega EI · Inventario','warehouse-ei.webp',817);
 wall('norte',0,0,704,132);
 wall('oeste',0,132,54,490);
 wall('este',650,132,704,490);
 wall('sur',0,486,704,528);
 wall('porton',256,426,449,490);
 for(const [code,x,y,product] of [[ 'A01',91,244,'conectores'],['A02',416,244,'ubicación vacía'],['B01',91,397,'cableado'],['B02',416,397,'reserva']]){
  const top=y-111;
  fixture('rack_'+code,x,top+22,x+198,y,[[x,y-17],[x,top+13],[x+7,top],[x+18,top],[x+18,top+9],[x+48,top+9],[x+56,top+3],[x+138,top+3],[x+146,top+9],[x+179,top+9],[x+179,top],[x+191,top],[x+198,top+13],[x+198,y-17],[x+192,y-17],[x+192,y],[x+3,y],[x+3,y-17]]);
  station('log_'+code.toLowerCase(),code[0]+'-'+code.slice(1)+' · '+product,x+13,y+4,170,24);
 }
 fixture('planificacion',312,268,392,301,[[312,301],[312,244],[323,244],[323,250],[335,250],[335,244],[360,244],[360,252],[392,252],[392,301],[366,301],[366,280],[338,280],[338,301]]);
 fixture('silla_plan',341,297,363,310,rect(341,283,363,310));
 station('log_plan','Planificación · conciliación',311,314,82,24);
 station('leave_stock','Volver al taller',300,398,104,25);
 return map;
})();

function logisticsMask(map){
 const surface=document.createElement('canvas');
 surface.width=map.width;
 surface.height=map.height;
 const c=surface.getContext('2d',{willReadFrequently:true});
 c.fillStyle='white';
 for(const {points} of map.collisions){
  c.beginPath();
  c.moveTo(...points[0]);
  for(const point of points.slice(1))c.lineTo(...point);
  c.closePath();
  c.fill();
 }
 return c.getImageData(0,0,map.width,map.height).data;
}
