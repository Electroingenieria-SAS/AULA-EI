/* Library V34 art compositor: high-detail assets sampled from the approved ground-floor illustration.
   Source coordinates are native 1448 × 1086; target coordinates are the 352 × 264 art grid.
   Only the silhouette is sampled, so the old floor does not travel with the furniture. */
const PacoLibraryUpperArt=(()=>{
 const layout=[{"kind":"window","x":58,"y":7},{"kind":"window","x":163,"y":7},{"kind":"window","x":268,"y":7},{"kind":"shelf","x":19,"y":20},{"kind":"shelf","x":101,"y":20},{"kind":"shelf","x":190,"y":20},{"kind":"shelf","x":272,"y":20},{"kind":"shelf","x":34,"y":78},{"kind":"shelf","x":246,"y":78},{"kind":"shelf","x":34,"y":139},{"kind":"shelf","x":246,"y":139},{"kind":"table","x":142,"y":90},{"kind":"chair","x":148,"y":123},{"kind":"chair","x":184,"y":123},{"kind":"table","x":142,"y":163},{"kind":"chair","x":148,"y":196},{"kind":"chair","x":184,"y":196},{"kind":"settee","x":28,"y":189},{"kind":"plant","x":18,"y":213},{"kind":"lamp","x":103,"y":193},{"kind":"plant","x":22,"y":54},{"kind":"plant","x":310,"y":54},{"kind":"plant","x":22,"y":128},{"kind":"plant","x":310,"y":128},{"kind":"lamp","x":114,"y":55},{"kind":"lamp","x":230,"y":55},{"kind":"lamp","x":114,"y":153},{"kind":"lamp","x":230,"y":153}];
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
 function render(base,source){
  const out=document.createElement('canvas');out.width=1408;out.height=1056;const c=out.getContext('2d');c.imageSmoothingEnabled=true;c.drawImage(base,0,0,out.width,out.height);
  const counters={};
  function shadow(x,y,w,h,kind){if(kind==='window')return;const cx=(x+w*.52)*4,cy=(y+h*.94)*4,rx=w*.55*4,ry=Math.max(4,h*.17*4);c.save();c.translate(cx+5,cy+4);c.scale(rx,ry);const s=c.createRadialGradient(0,0,.15,0,0,1);s.addColorStop(0,'rgba(41,26,31,.46)');s.addColorStop(.58,'rgba(41,26,31,.22)');s.addColorStop(1,'rgba(41,26,31,0)');c.fillStyle=s;c.fillRect(-1,-1,2,2);c.restore()}
  for(const p of layout){const e=catalog[p.kind],i=counters[p.kind]||0;counters[p.kind]=i+1;const poly=e.variants[i%e.variants.length],xs=poly.map(v=>v[0]),ys=poly.map(v=>v[1]),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);const sx=e.w*4/(right-left),sy=e.h*4/(bottom-top);shadow(p.x,p.y,e.w,e.h,p.kind);
   c.save();c.translate(p.x*4,p.y*4);c.scale(sx,sy);c.translate(-left,-top);c.beginPath();c.moveTo(...poly[0]);for(const q of poly.slice(1))c.lineTo(...q);c.closePath();c.clip();c.drawImage(source,0,0,1448,1086);c.restore();
  }
  // Soft pools of light unify both the new wood surface and the existing detailed sprites.
  for(const p of layout.filter(p=>p.kind==='lamp')){const x=(p.x+5)*4,y=(p.y+5)*4,r=92;const glow=c.createRadialGradient(x,y,0,x,y,r);glow.addColorStop(0,'rgba(255,227,155,.13)');glow.addColorStop(1,'rgba(255,227,155,0)');c.fillStyle=glow;c.fillRect(x-r,y-r,r*2,r*2)}
  return out
 }
 return {render}
})();