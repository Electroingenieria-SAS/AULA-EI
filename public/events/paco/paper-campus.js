/* PACO Campus V33: layered paper diorama. World units match V32. */
const PacoPaperCampus = (() => {
  const enabled=new URLSearchParams(location.search).get('paper')==='1';
  const W=1408,H=1056,DPR=2;
  const palette={navy:'#223e55',blue:'#476e90',ivory:'#f4e6cc',grass:'#a7bc91',deep:'#5e8269',gold:'#d4ad68',ink:'#2d4549'};
  const make=(w,h,scale=1)=>{const c=document.createElement('canvas');c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);const g=c.getContext('2d');g.scale(scale,scale);return [c,g]};
  const bounds=o=>{const xs=o.points.map(p=>p[0]),ys=o.points.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};
  const path=(g,p)=>{g.beginPath();g.moveTo(...p[0]);p.slice(1).forEach(q=>g.lineTo(...q));g.closePath()};
  const fill=(g,p,color,edge)=>{path(g,p);g.fillStyle=color;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=1;g.stroke()}};
  const rect=(g,x,y,w,h,r,color,edge)=>{g.beginPath();g.roundRect(x,y,w,h,Math.min(r,w/2,h/2));g.fillStyle=color;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=1;g.stroke()}};
  const ellipse=(g,x,y,rx,ry,color)=>{g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill()};
  const line=(g,p,color,width=2)=>{g.beginPath();g.moveTo(...p[0]);p.slice(1).forEach(q=>g.lineTo(...q));g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';g.stroke()};
  const shadow=(g,p)=>{g.save();g.shadowColor='#34473660';g.shadowBlur=13;g.shadowOffsetX=7;g.shadowOffsetY=9;fill(g,p,'#738a6b');g.restore()};
  const box=(id,x,y,r,b,kind)=>({id,kind,depth:b,points:[[x,y],[r,y],[r,b],[x,b]]});
  const rng=(seed)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  let data=null;
  const trees=[],regions=[],lamps=[],festive=[];
  function terrain(g,colliders) {
    const grad=g.createLinearGradient(0,0,W,H);grad.addColorStop(0,'#c3cfa5');grad.addColorStop(1,'#8ca882');g.fillStyle=grad;g.fillRect(0,0,W,H);
    const walk=(p,w)=>{line(g,p,'#7e9278',w+14);line(g,p,'#e7d6b7',w+7);line(g,p,'#f0e1c7',w);line(g,p,'#f6ebd6',Math.max(2,w-12))};
    walk([[704,1056],[704,791],[704,627],[704,600]],102);
    walk([[704,791],[425,791],[253,855]],65);
    walk([[704,635],[422,635],[377,523],[320,334]],73);
    walk([[704,635],[1005,635],[1090,521],[1127,327]],73);
    walk([[320,334],[320,356],[600,356],[706,284],[820,356],[1127,327]],59);
    walk([[704,635],[704,590]],68);
    const random=rng(72);
    for(let i=0;i<4300;i++){const x=random()*W,y=random()*H;g.fillStyle=random()<.5?'#fff8df12':'#344b3810';g.fillRect(x,y,1+random()*2,1);}
    // Fine paper paving seams on the main arrival avenue.
    for(let y=680;y<1045;y+=26){line(g,[[657,y],[751,y]],'#c6b59b60',1);line(g,[[704+(y%52?14:-14),y],[704+(y%52?14:-14),y+26]],'#c6b59b60',1)}
    for(const o of colliders.filter(o=>o.kind==='boundary')){fill(g,o.points,'#647d69');const [x,y,r,b]=bounds(o);if(o.id==='limite_norte'){rect(g,x,y,r-x,b-y,0,'#718a73');line(g,[[x,b-7],[r,b-7]],'#d9d0af',5)}else if(o.id.startsWith('cerca_sur')){rect(g,x,y,r-x,b-y,0,'#79907a');line(g,[[x,y+7],[r,y+7]],'#d9d0af',6);for(let xx=x+12;xx<r;xx+=44)rect(g,xx,y-3,11,25,3,'#f2e2c4','#84917a')}}
  }
  const buildings={
    taller:{label:'TALLER LOGÍSTICO',door:[250,202,141,91],roof:'#778e9f',front:'#d5d9d1',trim:'#435e73',style:'warehouse'},
    oficinas:{label:'OFICINAS EI',door:[1106,237,63,51],roof:'#3c6889',front:'#e9dcc0',trim:'#2c526c',style:'office'},
    centro_misiones:{label:'CENTRO DE MISIONES',door:[669,508,73,60],roof:'#42657a',front:'#eddec5',trim:'#b18a4e',style:'hub'},
    biblioteca:{label:'BIBLIOTECA',door:[229,767,47,48],roof:'#a46955',front:'#f0dcb6',trim:'#745143',style:'library'}
  };
  function windowPanel(g,x,y,w,h){rect(g,x+2,y+3,w,h,2,'#88968d');rect(g,x,y,w,h,2,'#faf0d6','#9e9f88');rect(g,x+4,y+4,w-8,h-8,1,'#52788c');line(g,[[x+w/2,y+4],[x+w/2,y+h-4]],'#b9d1cd',2);line(g,[[x+4,y+h*.52],[x+w-4,y+h*.52]],'#b9d1cd',2);line(g,[[x+7,y+6],[x+w/2-4,y+6]],'#dce8dc',2)}
  function building(g,o){
    const b=buildings[o.id],[x,y,r,base]=bounds(o),w=r-x,c=(x+r)/2,dy=base-y;
    shadow(g,o.points);fill(g,o.points,'#c1b59a','#928d75');
    const lx=x+13,rx=r-13,top=y+25,front=base-9,roofBottom=top+dy*.48;
    const footprint=[[lx,roofBottom],[rx,roofBottom],[rx,front],[lx,front]];
    fill(g,footprint,b.front,'#b8b19d');
    fill(g,[[rx-15,roofBottom],[rx,roofBottom-13],[rx,front-5],[rx-15,front]],'#9b9d8e');
    rect(g,lx,front-10,rx-lx,12,2,'#9ca79d');rect(g,lx,front-14,rx-lx,5,1,'#f4e6cd');
    // Stacked cardstock roof, ridge, gutters and the eave shadow.
    const roof=[[lx-5,roofBottom],[lx+12,top+13],[c,top-8],[rx-12,top+13],[rx+5,roofBottom]];
    g.save();g.shadowColor='#253c4a77';g.shadowBlur=9;g.shadowOffsetY=7;fill(g,roof,b.trim);g.restore();
    fill(g,roof.map(([a,z])=>[a,z-5]),b.roof,'#e6e4d4');
    fill(g,[[lx-5,roofBottom-5],[lx+12,top+8],[c,top-13],[c,roofBottom-5]],b.roof);
    fill(g,[[c,top-13],[rx-12,top+8],[rx+5,roofBottom-5],[c,roofBottom-5]],'#263f5330');
    line(g,[[lx+12,top+8],[c,top-13],[rx-12,top+8]],'#f7e8cc',3);
    g.save();path(g,roof);g.clip();for(let a=lx+18;a<rx;a+=24)line(g,[[c+(a-c)*.55,top],[a,roofBottom]],'#24394a24',2);g.restore();
    rect(g,lx-5,roofBottom-6,rx-lx+10,8,2,'#f5e9d0');rect(g,lx-5,roofBottom+2,rx-lx+10,5,1,b.trim);
    const [dx,yy,dw,dh]=b.door;
    const wy=Math.max(roofBottom+27,Math.min(yy+8,front-56)),wh=Math.max(18,Math.min(44,front-wy-16));
    for(let xx=lx+19;xx+39<rx-13;xx+=51){if(xx+40>dx-10&&xx<dx+dw+10)continue;windowPanel(g,xx,wy,37,wh)}
    if(b.style==='office'){for(let xx=lx+18;xx+37<rx-12;xx+=48){if(xx+37>dx-10&&xx<dx+dw+10)continue;windowPanel(g,xx,roofBottom+9,32,22)}}
    rect(g,dx-6,yy-7,dw+12,dh+9,4,b.trim);rect(g,dx-2,yy-3,dw+4,dh+4,2,'#f3e5c9');rect(g,dx,yy,dw,dh,2,'#385768');line(g,[[dx+dw/2,yy+3],[dx+dw/2,yy+dh-3]],'#d5d9ce',2);
    if(b.style==='warehouse'){for(let z=yy+8;z<yy+dh;z+=9)line(g,[[dx+2,z],[dx+dw-2,z]],'#8ca0a6',2)}else{rect(g,dx+5,yy+5,dw/2-8,Math.max(8,dh*.46),1,'#7d9da8');rect(g,dx+dw/2+3,yy+5,dw/2-8,Math.max(8,dh*.46),1,'#7d9da8');ellipse(g,dx+dw/2-5,yy+dh*.66,2,2,palette.gold)}
    const labelW=Math.min(w-35,Math.max(155,b.label.length*9.8)),ly=roofBottom-29;
    rect(g,c-labelW/2+2,ly+4,labelW,30,5,'#233c4870');rect(g,c-labelW/2,ly,labelW,30,5,palette.navy,'#e8d9b9');g.fillStyle='#fff4da';g.font='bold 15px system-ui';g.textAlign='center';g.fillText(b.label,c,ly+20);
    festive.push({x:lx+10,y:roofBottom+5,w:rx-lx-20});
    regions.push({...o,points:[[lx-5,roofBottom],[lx+12,top+8],[c,top-13],[rx-12,top+8],[rx+5,roofBottom],[rx,front],[lx,front]]});
  }
  function treeArt(kind,w,h){
    const [c,g]=make(w,h,2),cx=w/2,foot=h-9,random=rng(kind==='apple'?31:73);
    // The trunk is painted separately at runtime; canopy cutouts retain their own grain.
    const leaves=kind==='pine'?['#446d57','#608669','#87a47c']:['#527d59','#78a06c','#a1ba83'];
    const tiers=kind==='pine'?[[cx,foot-16,w*.43,h*.44],[cx,foot-h*.39,w*.35,h*.34],[cx,foot-h*.60,w*.24,h*.30]]:[[cx,foot-h*.32,w*.42,h*.31],[cx-w*.15,foot-h*.48,w*.29,h*.25],[cx+w*.16,foot-h*.50,w*.28,h*.27],[cx,foot-h*.64,w*.30,h*.22]];
    tiers.forEach(([x,y,rx,ry],i)=>{const p=kind==='pine'?[[x,y-ry],[x-rx*.58,y+ry*.22],[x-rx*.42,y+ry*.22],[x-rx,y+ry],[x+rx,y+ry],[x+rx*.42,y+ry*.22],[x+rx*.58,y+ry*.22]]:Array.from({length:20},(_,j)=>{const a=j*Math.PI/10,k=j%2? .88:1;return [x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k]});g.save();g.shadowColor='#294c3970';g.shadowBlur=4;g.shadowOffsetY=4;fill(g,p,leaves[Math.min(i,2)],'#416a5040');g.restore();g.save();path(g,p);g.clip();for(let k=0;k<80;k++){g.fillStyle='#fef3cb16';g.fillRect(x-rx+random()*rx*2,y-ry+random()*ry*2,1.2,1.2)}g.restore();line(g,p.slice(0,Math.ceil(p.length/2)),'#d2d9aa38',1.3)});
    if(kind==='apple')for(let i=0;i<6;i++){let x=cx+(random()-.5)*w*.55,y=foot-h*.40-random()*h*.25;ellipse(g,x,y,4.5,4.5,'#b95f45');ellipse(g,x-1,y-2,1.4,1.2,'#f4bc7c')}
    return c;
  }
  function tree(g,t,time,level){
    const {x,y,w,h,kind,index,art}=t,foot=h-9;
    ellipse(g,x+8,y+2,w*.31,9,'#3d5d4442');fill(g,[[x-7,y],[x-5,y-37],[x+6,y-37],[x+8,y],[x+15,y+2],[x-14,y+2]],'#81664d','#665740');
    g.save();g.translate(x,y);g.rotate(Math.sin(time*.85+index*1.71)*.027+Math.sin(time*.39+index)*.013);g.drawImage(art,-w/2,-foot,w,h);
    if(level>0&&kind==='pine'){for(let j=0;j<10;j++){const yy=-h*.22-j*h*.048,xx=Math.sin(j*2.3)*w*(.30-j*.018);ellipse(g,xx,yy,3.1,3.1,j%3===0?'#d87d67':j%3===1?'#e9ca77':'#b9e0d0')}}
    if(level>=2){for(let j=0;j<3;j++){const yy=-h*(.56+j*.14),xx=Math.sin(j*2.4+index)*w*.12;ellipse(g,xx,yy,w*(.13-j*.02),3.5,'#f7f8ebda')}}
    g.restore();
  }
  function obstacle(g,o){
    const [x,y,r,b]=bounds(o),w=r-x,h=b-y,c=(x+r)/2;
    if(o.kind==='water'){
      shadow(g,o.points);fill(g,o.points,'#f4e1b8','#789180');g.save();path(g,o.points);g.clip();g.fillStyle='#6ca0ac';g.fillRect(x+7,y+7,w-14,h-14);for(let i=0;i<6;i++)ellipse(g,c+Math.sin(i)*w*.20,y+h*.17+i*28,w*.19,6,'#b1d5cf55');g.restore();return;
    }
    if(o.kind==='gate'){shadow(g,o.points);rect(g,x+9,y,w-18,h,4,'#d9c39e','#938b76');rect(g,x+5,y,w-10,15,3,'#faf0d5','#ac9a7a');rect(g,x+6,b-12,w-12,12,2,'#6b8290');regions.push(o);return}
    if(o.id.startsWith('farol')){ellipse(g,c,b-2,14,6,'#405d4845');rect(g,c-4,b-65,8,62,2,'#456375');rect(g,c-12,b-71,24,29,3,'#36576b','#d3b986');rect(g,c-8,b-66,16,19,2,'#eed9a0');fill(g,[[c-15,b-71],[c,b-84],[c+15,b-71]],'#274e62');lamps.push({x:c,y:b-56});regions.push(box(o.id,c-15,b-84,c+15,b,'lamp'));return}
    if(o.id.startsWith('banca')){shadow(g,o.points);rect(g,x+2,y,w-4,h-6,3,'#8b6a4e');rect(g,x+2,y+3,w-4,h*.46,3,'#d5ab75','#91734e');for(let k=0;k<3;k++)line(g,[[x+5,y+6+k*5],[r-5,y+6+k*5]],'#b28555',1);rect(g,x+6,b-13,5,13,1,'#425a60');rect(g,r-11,b-13,5,13,1,'#425a60');regions.push(o);return}
    if(o.id.startsWith('banderas')){shadow(g,o.points);rect(g,x+4,b-13,w-8,13,3,'#e2d5ba');for(let i=0;i<2;i++){const xx=x+16+i*33;rect(g,xx,b-100,3,88,1,'#d2c3a7');fill(g,[[xx+3,b-96],[xx+29,b-91],[xx+23,b-72],[xx+3,b-77]],i?'#d2b55f':'#456c91')}regions.push(o);return}
    if(o.id==='letrero_biblio'){shadow(g,o.points);rect(g,x+6,y+8,w-12,h-12,4,'#765b4c');rect(g,x+3,y+4,w-6,h*.45,3,'#e7d6b5');g.fillStyle='#533e36';g.font='bold 10px system-ui';g.textAlign='center';g.fillText('LECTURA',c,y+19);regions.push(o);return}
    if(o.id==='cajas_taller'||o.id==='neumaticos'){shadow(g,o.points);for(let yy=y+5;yy<b-7;yy+=23)for(let xx=x+5;xx<r-9;xx+=23){if(o.id==='neumaticos'){ellipse(g,xx+8,yy+8,9,8,'#344b51');ellipse(g,xx+8,yy+8,4,3,'#a1a99a')}else{rect(g,xx,yy,19,19,1,'#c39969','#94734f');line(g,[[xx+2,yy+2],[xx+17,yy+17]],'#e6c08e',1)}}regions.push(o);return}
    // Raised planter substrate and individual folded leaves.
    shadow(g,o.points);fill(g,o.points,'#b19a76','#7c8a66');g.save();path(g,o.points);g.clip();rect(g,x+4,y+4,w-8,h-8,Math.min(12,h/3),'#6f936a');const random=rng(Math.round(x*5+b));for(let i=0;i<Math.max(4,w*h/250);i++){const xx=x+4+random()*(w-8),yy=y+4+random()*(h-8);ellipse(g,xx,yy,4+random()*6,3+random()*3,random()>.5?'#a2b783':'#517958');if(i%7===0)ellipse(g,xx,yy-2,2.2,2.2,'#e8c8a2')}g.restore();if(h>19)regions.push(o);
  }
  function prepare(map){
    if(!enabled)return null;if(data)return data;
    const original=map.collisions,colliders=original.map(o=>{if(o.id.startsWith('arbol_')){const [x,y,r,b]=bounds(o),c=(x+r)/2;return box(o.id,c-14,b-20,c+14,b,'vegetation')}return o});
    const [art,g]=make(W,H,DPR);terrain(g,colliders);
    const ordered=original.filter(o=>o.kind!=='boundary'&&!o.id.startsWith('arbol_')).sort((a,b)=>a.depth-b.depth);
    for(const o of ordered){if(o.kind==='building')building(g,o);else obstacle(g,o)}
    for(const [index,o] of original.filter(o=>o.id.startsWith('arbol_')).entries()){const [x,y,r,b]=bounds(o),kind=o.id==='arbol_o1'?'apple':index%3===0||o.id==='arbol_c1'?'pine':'oak',w=kind==='pine'?116:137,h=kind==='pine'?148:142;trees.push({x:(x+r)/2,y:b,w,h,kind,index,art:treeArt(kind,w,h)})}
    const gate=[[615,927],[642,906],[672,883],[704,873],[736,883],[766,906],[793,927],[793,958],[765,948],[735,930],[704,924],[673,930],[643,948],[615,958]];
    shadow(g,gate);fill(g,gate,'#2b526b','#e4c88e');line(g,gate.slice(0,7),'#f2d59a',5);rect(g,647,903,114,31,7,'#213f56','#e8d2a0');g.fillStyle='#fff1d3';g.font='bold 16px system-ui';g.textAlign='center';g.fillText('CAMPUS EI',704,923);regions.push({id:'arco_porton',depth:1019,points:gate});
    const [mask,mg]=make(W,H);mg.fillStyle='#000';mg.fillRect(0,0,W,H);for(const o of colliders)fill(mg,o.points,'#fff');
    // Fixed world dimensions, generated from the same physical polygons, no pixel-art mask.
    map.collisions=colliders;map.occluders=regions;data={art,mask:mg.getImageData(0,0,W,H).data,regions,colliders,trees};
    return data;
  }
  function actors(ctx,t,level){return trees.map(o=>({id:'paper_'+o.index,depth:o.y,draw:()=>tree(ctx,o,t,level)}))}
  function atmosphere(g,time,level,eco){
    if(!data)return;
    // Water reflection stays within its physical shoreline.
    const pond=data.colliders.find(o=>o.kind==='water');if(pond&&!eco){g.save();path(g,pond.points);g.clip();for(let i=0;i<9;i++){let x=987+i*39+Math.sin(time*.65+i)*11,y=720+(i*43%139);line(g,[[x-11,y],[x+11,y]],'#e5f7ed60',1.6)}g.restore()}
    if(!level)return;
    for(const f of festive){const p=[];for(let i=0;i<=18;i++)p.push([f.x+f.w*i/18,f.y+Math.sin(i*Math.PI/3)*6]);line(g,p,'#315c4c',4);for(let i=0;i<p.length;i++){const [x,y]=p[i];const color=['#f3d284','#d7846c','#b1dfcd'][i%3];ellipse(g,x,y+2,3,3,color);if(!eco&&Math.sin(time*1.6+i)>0){const glow=g.createRadialGradient(x,y,0,x,y,12);glow.addColorStop(0,color+'77');glow.addColorStop(1,color+'00');ellipse(g,x,y,12,12,glow)}}}
    for(const {x,y} of lamps){const glow=g.createRadialGradient(x,y,2,x,y,23);glow.addColorStop(0,'#ffe1a399');glow.addColorStop(1,'#ffe1a300');ellipse(g,x,y,23,23,glow)}
  }
  return {enabled,prepare,actors,atmosphere,get data(){return data}};
})();
