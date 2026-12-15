/* Library V34 art compositor: high-detail assets sampled from the approved ground-floor illustration.
   Source coordinates are native 1448 × 1086; target coordinates are the 352 × 264 art grid.
   Only the silhouette is sampled, so the old floor does not travel with the furniture. */
const PacoLibraryUpperArt=(()=>{
 const layout=[{"kind":"window","x":58,"y":7},{"kind":"window","x":163,"y":7},{"kind":"window","x":268,"y":7},{"kind":"shelf","x":19,"y":20,"height":42},{"kind":"shelf","x":101,"y":16,"height":48},{"kind":"shelf","x":190,"y":16,"height":48},{"kind":"shelf","x":272,"y":20,"height":42},{"kind":"shelf","x":34,"y":78},{"kind":"shelf","x":246,"y":78},{"kind":"shelf","x":34,"y":139},{"kind":"shelf","x":246,"y":139},{"kind":"table","x":142,"y":90},{"kind":"chair","x":148,"y":123},{"kind":"chair","x":184,"y":123},{"kind":"table","x":142,"y":163},{"kind":"chair","x":148,"y":196},{"kind":"chair","x":184,"y":196},{"kind":"settee","x":28,"y":189},{"kind":"plant","x":18,"y":213},{"kind":"lamp","x":103,"y":193},{"kind":"plant","x":22,"y":54},{"kind":"plant","x":310,"y":54},{"kind":"plant","x":22,"y":128},{"kind":"plant","x":310,"y":128},{"kind":"lamp","x":114,"y":55},{"kind":"lamp","x":230,"y":55},{"kind":"lamp","x":114,"y":153},{"kind":"lamp","x":230,"y":153}];
 const catalog={
  window:{w:26,h:39,variants:[[[350,157],[350,78],[354,59],[368,42],[388,33],[407,33],[427,40],[443,55],[452,75],[454,157]],[[990,157],[990,78],[996,59],[1008,43],[1027,34],[1048,34],[1067,43],[1083,61],[1090,79],[1091,157]]]},
  shelf:{w:69,h:44,variants:[
   [[373,347],[381,330],[397,323],[411,333],[419,343],[561,343],[567,353],[567,447],[385,447],[385,370],[374,364]],
   [[881,347],[897,343],[1016,343],[1025,331],[1042,326],[1063,332],[1071,345],[1062,364],[1060,447],[882,447]],
   [[407,478],[416,460],[432,449],[449,452],[465,465],[603,465],[608,475],[608,578],[421,578],[421,493]],
   [[844,478],[853,462],[868,452],[887,453],[902,465],[1011,465],[1016,475],[1016,578],[849,578]],
   [[450,668],[533,668],[541,651],[554,644],[573,650],[596,662],[597,779],[450,779]],
   [[846,671],[852,653],[868,644],[886,649],[902,667],[996,667],[1001,779],[851,779]]
  ]},
  table:{w:64,h:39,variants:[[[1051,505],[1060,488],[1085,488],[1088,476],[1124,476],[1128,488],[1237,488],[1244,478],[1260,471],[1284,470],[1306,487],[1314,500],[1311,624],[1303,635],[1303,670],[1287,670],[1287,638],[1074,638],[1074,670],[1058,670],[1058,635],[1051,623]]]},
  chair:{w:17,h:26,variants:[[[1102,632],[1152,632],[1163,642],[1163,679],[1159,698],[1147,698],[1147,685],[1115,685],[1115,698],[1103,698],[1098,680],[1097,646]],[[1193,632],[1246,632],[1256,644],[1256,680],[1252,698],[1241,698],[1241,685],[1206,685],[1206,698],[1194,698],[1189,680],[1188,646]]]},
  settee:{w:47,h:37,variants:[[[112,800],[123,782],[142,768],[161,751],[183,753],[205,770],[222,753],[240,748],[253,760],[257,780],[282,765],[306,752],[327,763],[343,784],[355,803],[355,841],[344,863],[322,883],[282,896],[183,896],[143,883],[123,864],[113,843]]]},
  plant:{w:21,h:26,variants:[[[46,766],[51,748],[65,735],[77,724],[94,730],[104,743],[124,750],[122,770],[112,782],[108,801],[111,828],[99,845],[66,845],[52,835],[52,807],[59,786]],[[1323,774],[1337,758],[1352,751],[1367,758],[1384,771],[1388,786],[1377,803],[1373,824],[1373,846],[1363,858],[1331,858],[1320,845],[1320,818],[1326,803]]]},
  lamp:{w:10,h:24,variants:[[[578,760],[587,749],[601,749],[610,760],[614,780],[606,799],[605,820],[619,832],[623,841],[623,863],[575,863],[575,841],[580,832],[591,820],[591,800],[582,788]],[[832,760],[842,750],[856,750],[866,760],[870,780],[862,799],[861,820],[875,832],[879,841],[879,863],[830,863],[830,841],[836,832],[847,820],[847,800],[837,788]]]}
 };
 const balcony={left:474,right:1022,edge:964,bottom:1056};
 function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function texture(c){
  c.save();
  c.beginPath();c.rect(77,206,1254,794);c.rect(484,266,424,598);c.rect(108,752,344,216);c.clip('evenodd');
  for(let y=211;y<1000;y+=6){
   for(let i=0;i<19;i++){
    const x=80+(y*73+i*93+i*i*17)%1240;
    const length=8+(x+y*13)%37;
    rect(c,x,y,length,1,i%3===0?'#fee3a027':'#3e282520');
    if(i%4===0)rect(c,x+4,y+1,length/2,1,'#ffe9ba1d');
   }
  }
  c.restore();
 }
 function joinery(c){
  const upper=12;
  for(const x of [64,442,648,864,1248]){
   rect(c,x,upper,22,168,'#263038');rect(c,x+2,upper,16,168,'#72523d');
   rect(c,x+4,upper,4,166,'#b18457');rect(c,x+9,upper,5,168,'#8c6447');
   for(const y of [12,20,64,160,171]){
    rect(c,x-4,y,29,4,'#3f3531');rect(c,x-4,y-2,29,2,'#c49865');
   }
  }
  rect(c,38,15,1332,8,'#916744');
  rect(c,38,15,1332,2,'#cb9f6e');
  for(const side of [50,1319]){
   for(let y=236;y<941;y+=74){
    rect(c,side,y,26,61,'#283c40');rect(c,side+2,y+2,22,55,'#476061');
    rect(c,side+3,y+3,19,2,'#778177');rect(c,side+2,y+55,22,2,'#223439');
   }
  }
 }
 function stair(c){
  const x=1052,y=840,w=228,h=160;
  const recess=c.createLinearGradient(x,y,x,y+h);
  recess.addColorStop(0,'#281f29');recess.addColorStop(.5,'#3c2b31');recess.addColorStop(1,'#181d29');
  rect(c,x-7,y-4,w+14,h+4,'#513b35');rect(c,x,y,w,h,recess);
  for(let i=0;i<10;i++){
   const stepY=y+8+i*15,left=x+18+i*2,right=x+w-18-i*2,k=right-left;
   rect(c,left,stepY,k,12,['#b28758','#a37851','#946e4d','#7e5943','#694a3c'][Math.floor(i/2)]);
   rect(c,left,stepY,k,2,i<5?'#e3b77b':'#bd9061');
   rect(c,left+3,stepY+6,k-6,1,'#d5a57555');
   rect(c,left,stepY+11,k,4,'#3c2b2d');
   for(let j=0;j<5;j++)rect(c,left+8+j*24,stepY+4+(j%2)*3,8+(j*7+i)%18,1,'#442e303f');
  }
  for(const side of [x,x+w-14]){
   rect(c,side,y-3,14,h+3,'#644436');rect(c,side+2,y-4,9,h+4,'#a9764c');
   rect(c,side+3,y-4,3,h+4,'#dbaf72');
   for(const yy of [y-12,y+45,y+100,y+146]){
    rect(c,side-4,yy,21,14,'#553833');rect(c,side-4,yy,21,5,'#d8a367');rect(c,side-2,yy-2,17,2,'#ffde9d');
   }
  }
 }
 function below(c,source){
  const {left,right,edge,bottom}=balcony,w=right-left;
  c.save();c.beginPath();c.rect(left,edge,w,bottom-edge);c.clip();
  c.drawImage(source,414,480,617,235,left-6,edge-28,w+12,154);
  rect(c,left,edge,w,bottom-edge,'#14243e89');
  const fall=c.createLinearGradient(0,edge,0,edge+75);
  fall.addColorStop(0,'#141823ee');fall.addColorStop(.55,'#151b2c3a');fall.addColorStop(1,'#151b2c00');
  rect(c,left,edge,w,80,fall);
  rect(c,left,edge,w,14,'#372833');rect(c,left,edge,w,4,'#a37450');
  rect(c,left,edge+14,9,bottom-edge,'#5e3a31');rect(c,right-9,edge+14,9,bottom-edge,'#51372f');
  c.restore();
 }
 const posts=Array.from({length:15},(_,i)=>balcony.left+i*(balcony.right-balcony.left)/14);
 const galleryDepth=[
  {id:'galeria_pasamanos',depth:964,points:[[474,929],[1022,929],[1022,942],[474,942]]},
  ...posts.map((x,i)=>({id:'galeria_balaustre_'+i,depth:964,points:[[x-4,941],[x+4,941],[x+4,965],[x-4,965]]}))
 ];
 function balconyRail(c){
  const {left,right,edge}=balcony,w=right-left;
  rect(c,left,edge-6,w,10,'#99694b');rect(c,left,edge-6,w,2,'#e3b680');
  for(const [i,x] of posts.entries()){
   const size=i%7===0?12:8;
   rect(c,Math.round(x-size/2),edge-25,size,25,'#654437');
   rect(c,Math.round(x-size/2)+1,edge-25,2,21,'#c49158');
   rect(c,Math.round(x-size/2),edge-14,size,3,'#aa7950');
  }
  rect(c,left,edge-35,w,13,'#724c39');rect(c,left,edge-35,w,4,'#d2a16d');
  rect(c,left+2,edge-34,w-4,1,'#f5d29e');
 }
 const furnitureIds=[
  null,null,null,null,null,null,null,
  'archivo_1_1','archivo_2_1','archivo_1_2','archivo_2_2',
  'mesa_1','silla_1_1','silla_1_2','mesa_2','silla_2_1','silla_2_2',
  'rincon_lectura','maceta_rincon','lampara_rincon',
  'planta_1','planta_2','planta_3','planta_4','farol_1','farol_2','farol_3','farol_4'
 ];
 const counters={};
 const props=layout.map((p,i)=>{
  const e=catalog[p.kind],variant=counters[p.kind]||0;counters[p.kind]=variant+1;
  const source=e.variants[variant%e.variants.length],xs=source.map(v=>v[0]),ys=source.map(v=>v[1]);
  const x=Math.min(...xs),y=Math.min(...ys),sx=e.w*4/(Math.max(...xs)-x),sy=(p.height||e.h)*4/(Math.max(...ys)-y);
  const left=p.x*4-x*sx,top=p.y*4-y*sy;
  const points=source.map(([px,py])=>[left+px*sx,top+py*sy]);
  return {left,top,sx,sy,points,id:furnitureIds[i]};
 });
 function occluders(map){
  const byId=new Map(map.occluders.map(o=>[o.id,o]));
  for(const p of props){
   if(p.id&&byId.has(p.id))byId.set(p.id,{...byId.get(p.id),points:p.points});
  }
  for(const o of galleryDepth)byId.set(o.id,o);
  return [...byId.values()];
 }
 function render(base,source){
  const out=document.createElement('canvas');out.width=1408;out.height=1056;
  const c=out.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(base,0,0,out.width,out.height);
  texture(c);joinery(c);stair(c);below(c,source);
  for(const p of props){
   c.save();c.beginPath();c.moveTo(...p.points[0]);for(const q of p.points.slice(1))c.lineTo(...q);
   c.closePath();c.clip();c.setTransform(p.sx,0,0,p.sy,p.left,p.top);
   c.drawImage(source,0,0,1448,1086);c.restore();
  }
  balconyRail(c);
  return out;
 }
 return {render,occluders};
})();
