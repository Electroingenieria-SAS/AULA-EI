// V74: navigation advice only. Never move PACO or change collision geometry.
// Bounded A* over a local grid, with swept edges and a genuine interaction goal.
const PacoMissionRoute=(()=>{
 const step=16,limit=2200,dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function plan(start,target,walkable,edge,goal,bounds){
  if(!walkable(start.x,start.y))return null;
  if(goal(start.x,start.y))return [start];
  const heap=[],best=new Map(),closed=new Set(),free=new Map();
  const key=(x,y)=>x+','+y;
  const inside=(x,y)=>x>=0&&y>=0&&x<bounds.width&&y<bounds.height;
  const h=(x,y)=>Math.hypot(x-target.x,y-target.y);
  function push(v){let i=heap.length;heap.push(v);while(i>0){const p=(i-1)>>1;if(heap[p].f<=v.f)break;heap[i]=heap[p];i=p;heap[i]=v}}
  function pop(){const v=heap[0],tail=heap.pop();if(heap.length){let i=0;heap[0]=tail;while(true){let l=2*i+1,r=l+1;if(l>=heap.length)break;let j=r<heap.length&&heap[r].f<heap[l].f?r:l;if(heap[j].f>=tail.f)break;heap[i]=heap[j];i=j;heap[i]=tail}}return v}
  function isFree(ix,iy){const k=key(ix,iy);if(!free.has(k)){const x=start.x+ix*step,y=start.y+iy*step;free.set(k,inside(x,y)&&walkable(x,y));}return free.get(k)}
  const first={ix:0,iy:0,x:start.x,y:start.y,g:0,f:h(start.x,start.y),parent:null};
  best.set('0,0',0);push(first);let explored=0;
  while(heap.length&&explored<limit){
   const n=pop(),k=key(n.ix,n.iy);
   if(closed.has(k)||n.g!==best.get(k))continue;
   closed.add(k);explored++;
   if(h(n.x,n.y)<=Math.max(120,target.reach||0)&&goal(n.x,n.y)){
    const path=[];for(let p=n;p;p=p.parent)path.push({x:p.x,y:p.y});path.reverse();
    // Only remove a bend if the same swept collision predicate allows it.
    const clean=[path[0]];let at=0;
    while(at<path.length-1){let end=Math.min(path.length-1,at+10);while(end>at+1&&!edge(path[at].x,path[at].y,path[end].x,path[end].y))end--;clean.push(path[end]);at=end}
    return clean;
   }
   for(const [dx,dy] of dirs){
    const ix=n.ix+dx,iy=n.iy+dy,nk=key(ix,iy);
    if(closed.has(nk)||!isFree(ix,iy)||dx&&dy&&(!isFree(n.ix+dx,n.iy)||!isFree(n.ix,n.iy+dy)))continue;
    const x=start.x+ix*step,y=start.y+iy*step,g=n.g+step*Math.hypot(dx,dy);
    if(g>=(best.get(nk)??Infinity)||!edge(n.x,n.y,x,y))continue;
    best.set(nk,g);push({ix,iy,x,y,g,f:g+h(x,y),parent:n});
   }
  }
  return null;
 }
 // Small luminous ground diamonds, not a solid line through the scenery.
 function markers(path,maxLength=250,spacing=21){
  const out=[];let next=spacing,total=0;
  if(!path||path.length<2)return out;
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],length=dist(a,b);
   if(length<=.01)continue;
   while(next<=total+length&&next<=maxLength){const f=(next-total)/length;out.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,angle:Math.atan2(b.y-a.y,b.x-a.x),distance:next});next+=spacing}
   total+=length;if(total>=maxLength)break;
  }
  return out;
 }
 return Object.freeze({plan,markers});
})();
