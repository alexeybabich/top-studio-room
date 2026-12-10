'use strict';
const canvas = document.querySelector('#scene');
const ctx = canvas.getContext('2d');
const form = document.querySelector('#form');
const initialDocument = document.documentElement.cloneNode(true);
const sourceScript = document.currentScript;
const bundled = JSON.parse(document.querySelector('#bundledLayout')?.textContent || 'null');
const localProject = !bundled && location.hostname === '127.0.0.1';
const defaults = {totalLength:11.6,width:6.5,reception:2.4,height:2.6};
function roomSizes(values) {
  const room = {...defaults,...values};
  return {...room,length:room.totalLength-room.reception,frontWidth:room.width};
}
let sizes = roomSizes(bundled?.room);
function valid(config) {
  if (!config) return false;
  const room=roomSizes(config);
  return room.length>=2 && Object.keys(defaults).every(k=>{
    const field=form.elements.namedItem(k);
    return Number.isFinite(room[k]) && room[k]>=Number(field.min) && room[k]<=Number(field.max);
  });
}
function fillSettings(){for(const k of Object.keys(defaults)) form.elements.namedItem(k).value=sizes[k];}
fillSettings();
form.onsubmit=e=>{
  e.preventDefault();
  const next=Object.fromEntries(Object.keys(defaults).map(k=>[k,form.elements.namedItem(k).valueAsNumber]));
  if(!valid(next)){statusText('Оставь для цеха не менее двух метров длины.');return;}
  sizes=roomSizes(next);statusText('Размеры применены.');persistProject();redraw();
};
function statusText(s){document.querySelector('#status').textContent=s;}
const fmt = n => Number(n.toFixed(2)).toLocaleString('ru-RU');
let angle=1.03, tilt=.58, zoom=1, topView=false, pointer=null;
let scale, ox, oy, cw, ch, depth, midX, midZ;
function raw(x,y,z) {
  x-=midX; z-=midZ;
  if(topView) return [x,-z];
  const d=x*Math.sin(angle)-z*Math.cos(angle);
  return [x*Math.cos(angle)+z*Math.sin(angle),d*Math.sin(tilt)-y*Math.cos(tilt)];
}
function project(p){const [x,y]=raw(...p);return [ox+x*scale,oy+y*scale];}
function path(points,fill,stroke,line=1){
  ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
}
const polygon=(points,fill,stroke,line)=>path(points.map(project),fill,stroke,line);
function line3(a,b,color,width=1){polygon([a,b],null,color,width);}
function tag(str,pos,primary=true){
  const [x,y]=project(pos);ctx.font=(primary?'600 14px':'13px')+' "Segoe UI", sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const w=ctx.measureText(str).width+14;
  ctx.fillStyle=primary?'rgba(254,255,252,.94)':'rgba(240,243,237,.94)';
  ctx.fillRect(x-w/2,y-10,w,20);ctx.fillStyle=primary?'#253b2f':'#526256';ctx.fillText(str,x,y);
}
function floor(w,z0,z1,tile,color,grout){
  polygon([[0,0,z0],[w,0,z0],[w,0,z1],[0,0,z1]],color,'#8a9386',1);
  for(let x=tile;x<w-.001;x+=tile)line3([x,0,z0],[x,0,z1],grout,.65);
  for(let z=z0+tile;z<z1-.001;z+=tile)line3([0,0,z],[w,0,z],grout,.65);
}
function dim(a,b,label,vertical=false) {
  const A=project(a),B=project(b);
  path([A,B],null,'#596c60',1);
  for(const [x,y] of [A,B])path([[x-3,y+3],[x+3,y-3]],null,'#596c60',1);
  const x=(A[0]+B[0])/2,y=(A[1]+B[1])/2;
  ctx.save();ctx.translate(x,y);if(vertical)ctx.rotate(-Math.PI/2);
  ctx.font='13px "Segoe UI", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const width=ctx.measureText(label).width+8;ctx.fillStyle='#eff1ed';ctx.fillRect(-width/2,-9,width,18);
  ctx.fillStyle='#334b3d';ctx.fillText(label,0,0);ctx.restore();
}
let faces=[];
function face(p,color,edge='#91988d'){
  const sort=p.reduce((a,[x,y,z])=>a+depth(x,y,z),0)/p.length;
  faces.push({p,color,edge,sort});
}
function block(x,z,w,d,base,h,colors){
  if(w<=0||d<=0||h<=0)return;
  const a=[x,base,z],b=[x+w,base,z],c=[x+w,base,z+d],e=[x,base,z+d];
  const lift=p=>[p[0],base+h,p[2]];
  const [A,B,C,E]=[a,b,c,e].map(lift);
  const [light,side,cap,edge]=colors;
  if(Math.cos(angle)>0)face([a,b,B,A],light,edge);else face([e,c,C,E],light,edge);
  if(Math.sin(angle)>0)face([b,c,C,B],side,edge);else face([a,e,E,A],side,edge);
  face([A,B,C,E],cap,edge);
}
const plaster=['#f4f3ed','#dfe3da','#fafaf5','#c2c7bc'];
const frame=['#42504b','#2c3934','#63716a','#444f49'];
const metal=['#f6f6ef','#c8cdc3','#edf0e7','#a8b0a5'];
function strip(x,z,w,d,base,h,colors){
  const along=w>=d,span=along?w:d,n=Math.ceil(span/.48);
  for(let i=0;i<n;i++)block(x+(along?span*i/n:0),z+(along?0:span*i/n),
    along?span/n:w,along?d:span/n,base,h,colors.map((v,j)=>j===3?null:v));
}
function architecture(){
  const {width:w,length:l,frontWidth:f,reception:r,height:h}=sizes;
  const back=r+l,farLeft=Math.sin(angle)>0,farBack=Math.cos(angle)>0;
  const low=.16, wall=.085, leftH=farLeft?h:low,rightH=farLeft?low:h;
  const gate=.25,gw=.88, rearX=w*.64,rearW=Math.min(.86,w*.24);
  const rearH=farBack?h:low,doorH=Math.min(2.02,h-.22);
  for(const [z,width,len] of [[0,f,r],[r,w,l]]){
    strip(-wall,z,wall,len,0,leftH,plaster);strip(width,z,wall,len,0,rightH,plaster);
  }
  strip(0,back,rearX,wall,0,rearH,plaster);
  strip(rearX+rearW,back,w-rearX-rearW,wall,0,rearH,plaster);
  if(farBack){
    strip(rearX,back,rearW,wall,doorH,h-doorH,plaster);
    face([[rearX,.14,back+.05],[rearX+rearW,.14,back+.05],[rearX+rearW,doorH,back+.05],[rearX,doorH,back+.05]],'#333c36',null);
  }
  block(rearX,back-.07,rearW,.16,0,.14,metal);
  const divider=Math.max(f,w);
  strip(0,r-wall/2,gate,wall,0,low,plaster);
  strip(gate+gw,r-wall/2,divider-gate-gw,wall,0,low,plaster);
  // The shared wall is always sectioned to expose both rooms.
  const dark=frame, glass='rgba(138,167,160,.23)';
  const cuts=[0,.19,.38,.56,.67,.83,1].map(v=>v*f);
  for(let i=0;i<cuts.length-1;i++){
    const x=cuts[i],wd=cuts[i+1]-x,door=i===2||i===3;
    face([[x,.04,0],[x+wd,.04,0],[x+wd,h,0],[x,h,0]],glass,'#84948c');
    if(!door)block(x,0,wd,.033,.60,.035,dark);
    block(x,0,wd,.035,door?doorH:h*.68,.035,dark);
    block(x,0,wd,.04,0,.04,dark);
    if(door)block(x+wd-.08,.04,.022,.05,.86,.37,dark);
  }
  for(const x of cuts)block(x-.016,0,.032,.048,0,h,dark);
  strip(0,0,f,.045,h-.035,.035,dark);
  if(farBack){
    strip(w*.48,back-.17,w*.52,.18,h-.32,.32,plaster);
    for(let i=0;i<3;i++)block(w*(.53+i*.17),back-.18,.11,.015,h-.23,.11,metal);
  }
  if(!farLeft)strip(w-.17,r,.17,l,h-.28,.28,plaster);
  for(const item of faces.sort((a,b)=>a.sort-b.sort))polygon(item.p,item.color,item.edge,.55);
  faces=[];
  const rx=w*.32,rw=w*.27;
  block(rx,back-.16,rw,.075,.2,.43,metal);
  for(let i=0;i<12;i++)block(rx+i*rw/12,back-.205,rw/26,.08,.17,.5,metal);
  const pipe=['#cdd2c7','#aab3a8','#e5e9df',null];
  strip(.045,r,.045,l,.055,.045,pipe);strip(w-.08,r,.045,l,.055,.045,pipe);
  strip(.045,back-.09,w-.09,.045,.055,.045,pipe);
  if(farLeft)block(.015, r*.25,.19,Math.min(.8,r*.48),h-.54,.25,metal);
  faces.sort((a,b)=>a.sort-b.sort);
  for(const f of faces)polygon(f.p,f.color,f.edge,.55);
}
function plan(){
  const {width:w,length:l,frontWidth:f,reception:r}=sizes,b=r+l;
  const wall=(x,z,X,Z)=>line3([x,0,z],[X,0,Z],'#3f4a42',3);
  for(const [z,width,end] of [[0,f,r],[r,w,b]]){wall(0,z,0,end);wall(width,z,width,end);}
  wall(0,r,.25,r);wall(1.13,r,Math.max(w,f),r);
  wall(0,b,w*.64,b);wall(w*.64+Math.min(.86,w*.24),b,w,b);
  line3([0,0,0],[f*.38,0,0],'#536960',4);line3([f*.67,0,0],[f,0,0],'#536960',4);
  line3([f*.38,0,0],[f*.67,0,0],'#91a69c',1);
  polygon([[w*.32,0,b-.2],[w*.59,0,b-.2],[w*.59,0,b-.07],[w*.32,0,b-.07]],'#b5bdb1','#737f72');
  dim([-.48,0,r],[-.48,0,b],fmt(l)+' м',true);dim([-.48,0,0],[-.48,0,r],fmt(r)+' м',true);
  dim([0,0,b+.53],[w,0,b+.53],fmt(w)+' м');dim([0,0,-.56],[f,0,-.56],fmt(f)+' м');
  dim([w+.58,0,0],[w+.58,0,b],fmt(sizes.totalLength)+' м',true);
}
// X is measured from the left wall, Z from reception toward the rear opening.
// Body dimensions are placeholders until the actual machines have been selected.
const equipment=[
  {id:1,name:'laser',length:2.05,depth:1.50,height:1.10,alongZ:false,x:.60,position:.87},
  {id:2,name:'printer',length:2.15,depth:.80,height:1.25,alongZ:true,x:5.00,position:.12},
  {id:3,name:'laminator',length:1.65,depth:.65,height:1.15,alongZ:true,x:4.90,position:.62},
  {id:4,name:'table',length:2.50,depth:1.30,height:.90,alongZ:true,x:2.25,position:.40},
  {id:5,name:'uvPrinter',length:1.30,depth:1.05,height:1.397,alongZ:false,x:1.75,position:.03}
];
const labels=['CO₂-лазер','Рулонный принтер','Ручной ламинатор','Монтажный стол','УФ-принтер'];
const descriptions=['Поле 130 × 90 см','Рулон 130 см','Рулон 130 см','Столешница 130 × 250 см','Mutoh XpertJet 461UF · с тумбой'];
let placements={...bundled?.placements},selectedId=null;
const machineButtons=equipment.map(m=>{
  const b=document.createElement('button');
  b.type='button';b.dataset.machine=m.id;
  b.innerHTML='<b>'+m.id+'</b><span>'+labels[m.id-1]+'<small>'+descriptions[m.id-1]+'</small></span><i aria-hidden="true">⠿</i>';
  document.querySelector('#items').append(b);
  return b;
});
const rotateButton=document.querySelector('#rotateMachine');
let hitFaces=[],hitLabels=[];
function machines(){
  return equipment.map(m=>{
    const saved=placements[m.id];
    const turns=Number.isInteger(saved?.turns)?((saved.turns%4)+4)%4:0;
    const longAlongZ=turns%2?!m.alongZ:m.alongZ;
    const w=longAlongZ?m.depth:m.length,d=longAlongZ?m.length:m.depth;
    const x=Number.isFinite(saved?.x)?Math.max(0,Math.min(sizes.width-w,saved.x)):m.x;
    const fraction=Number.isFinite(saved?.position)?Math.max(0,Math.min(1,saved.position)):m.position;
    return {...m,x,w,d,turns,z:sizes.reception+Math.max(0,sizes.length-d)*fraction};
  });
}
const graphite=['#394743','#293731','#52635c','#314039'];
const sage=['#92aca0','#6b8c7d','#aabeb0','#526d60'];
const blue=['#8ba5b3','#637e8d','#b1c4cb','#526a76'];
const timber=['#c79156','#b17e4d','#e4ba83','#936c46'];
function machineMesh(m){
  const L=m.length,D=m.depth,H=m.height;
  // u follows the long side of the machine and v its short side.
  function xyz(u,v,y){
    const x=m.alongZ?v-D/2:u-L/2,z=m.alongZ?u-L/2:v-D/2;
    const dx=[x,z,-x,-z][m.turns],dz=[z,-x,-z,x][m.turns];
    return [m.x+m.w/2+dx,y,m.z+m.d/2+dz];
  }
  function part(u,v,length,width,y,height,palette){
    const [x,,z]=xyz(u,v,y),[x2,,z2]=xyz(u+length,v+width,y);
    if(topView){
      face([xyz(u,v,y+height),xyz(u+length,v,y+height),xyz(u+length,v+width,y+height),xyz(u,v+width,y+height)],palette[2],palette[3]);
    }else block(Math.min(x,x2),Math.min(z,z2),Math.abs(x2-x),Math.abs(z2-z),y,height,palette);
  }
  function roller(u,v,y,length,r,palette){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
      const v1=v+Math.cos(a)*r,v2=v+Math.cos(b)*r,h1=y+Math.sin(a)*r,h2=y+Math.sin(b)*r;
      face([xyz(u,v1,h1),xyz(u+length,v1,h1),xyz(u+length,v2,h2),xyz(u,v2,h2)],palette[Math.sin((a+b)/2)>.5?2:0],null);
    }
  }
  function stands(){
    for(const u of [.08,L-.16]){
      part(u,.06,.08,D-.12,0,.07,graphite);
      part(u,D*.5-.05,.08,.1,.07,.76,graphite);
    }
    part(.11,D*.5-.03,L-.22,.06,.30,.07,graphite);
  }
  if(m.name==='laser'){
    part(.08,.08,L-.16,D-.16,0,.14,graphite);
    part(0,0,L,D,.14,.76,sage);
    part(.03,.03,L-.06,D-.06,.9,.18,sage);
    part(.12,.14,L-.48,D-.34,1.08,.02,graphite);
    part(L-.27,.22,.15,.20,1.08,.02,blue);
  }else if(m.name==='printer'){
    stands();part(0,.13,L,D-.20,.80,.40,blue);
    part(.08,.16,L-.16,D-.29,1.20,.05,graphite);
    roller(.13,D-.12,.57,L-.26,.12,metal);
    part(.15,0,L-.30,.20,.81,.035,metal);
  }else if(m.name==='laminator'){
    stands();part(0,0,L,D,.81,.045,metal);
    for(const u of [0,L-.09])part(u,.11,.09,D-.22,.855,H-.855,sage);
    roller(.09,D*.54,.97,L-.18,.075,graphite);
    part(L-.035,.06,.035,.30,1.05,.04,graphite);
  }else if(m.name==='uvPrinter'){
    const bodyW=1.188,bodyD=.972,standH=.80;
    const left=(L-bodyW)/2,back=(D-bodyD)/2;
    part(.04,.04,L-.08,D-.08,0,standH-.04,sage);
    part(0,0,L,D,standH-.04,.04,graphite);
    part(left,back,bodyW,bodyD,standH,.19,graphite);
    part(left,back,bodyW,bodyD,standH+.19,.39,metal);
    part(left+.09,back+.14,bodyW-.28,bodyD-.23,standH+.58,.017,graphite);
    part(left+bodyW-.15,back+.69,.10,.11,standH+.58,.012,blue);
  }else{
    for(const u of [.055,L-.12])for(const v of [.055,D-.12])part(u,v,.065,.065,0,H-.07,graphite);
    part(0,0,L,D,H-.07,.07,timber);
  }
}
function drawMachines(){
  const items=machines().filter(m=>placements[m.id]?.placed!==false),overlap=items.some((a,i)=>a.z+a.d>sizes.totalLength+.001 ||
    items.slice(i+1).some(b=>a.x<b.x+b.w && b.x<a.x+a.w && a.z<b.z+b.d && b.z<a.z+a.d));
  const note=document.querySelector('#fitNote');
  note.hidden=!overlap;
  note.textContent=overlap?'В этом положении корпуса пересекаются либо выходят за границу цеха. Проверь план сверху.':'';
  faces=[];
  for(const item of items){const start=faces.length;machineMesh(item);for(let i=start;i<faces.length;i++)faces[i].id=item.id;}
  faces.sort((a,b)=>a.sort-b.sort);
  hitFaces=faces.map(f=>({points:f.p.map(project),id:f.id}));
  for(const f of faces)polygon(f.p,f.color, f.id===selectedId?'#ab631f':f.edge,f.id===selectedId?1.3:.65);
  hitLabels=[];
  for(const m of items){
    const [x,y]=project([m.x+m.w/2,m.height+.06,m.z+m.d/2]);
    hitLabels.push({x,y,id:m.id});
    ctx.beginPath();ctx.arc(x,y,10,0,2*Math.PI);ctx.fillStyle=m.id===selectedId?'#a34718':'#263b31';ctx.fill();
    ctx.strokeStyle='#f5f7f1';ctx.lineWidth=1.4;ctx.stroke();
    ctx.fillStyle='white';ctx.font='600 12px "Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(m.id),x,y);
  }
}
function redraw(){
  document.querySelector('#workshopSize').textContent=fmt(sizes.length)+' × '+fmt(sizes.width)+' м';
  const rect=canvas.getBoundingClientRect();cw=rect.width;ch=rect.height;
  if(!cw||!ch)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(cw*ratio);canvas.height=Math.round(ch*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
  const {width:w,length:l,frontWidth:f,reception:r,height:h}=sizes;
  midX=Math.max(w,f)/2;midZ=(r+l)/2;
  depth=topView?((x,y,z)=>y):((x,y,z)=>(x*Math.sin(angle)-z*Math.cos(angle))*Math.cos(tilt)+y*Math.sin(tilt));
  const projected=[];
  for(const [ww,start,end] of [[f,0,r],[w,r,r+l]])for(const x of [0,ww])for(const z of [start,end])for(const y of [0,h])projected.push(raw(x,y,z));
  const xs=projected.map(p=>p[0]),ys=projected.map(p=>p[1]);
  const lo=Math.min(...xs),hi=Math.max(...xs),up=Math.min(...ys),down=Math.max(...ys);
  scale=Math.min((cw-(topView?90:54))/(hi-lo),(ch-(topView?170:88))/(down-up))*zoom;
  ox=cw/2-scale*(hi+lo)/2;oy=ch/2-scale*(down+up)/2;
  floor(f,0,r,.6,'#f4f4ed','#b8c0b6');floor(w,r,r+l,.4,'#d2c9b5','#aca693');
  faces=[];
  if(topView)plan();else architecture();
  drawMachines();refreshSelection();tag('Ресепшн',[f*.53,.04,r*.53]);
}
function mode(isTop){
  topView=isTop;zoom=1;document.querySelector('#three').setAttribute('aria-pressed',String(!isTop));
  document.querySelector('#two').setAttribute('aria-pressed',String(isTop));
  document.querySelector('#viewLabel').textContent=isTop?'План сверху':'3D · стены в разрезе';
  document.querySelector('#hint').textContent=isTop?'Перетащи предмет из списка или передвинь его на плане.':'Перетаскивай для обзора. Нажми на станок, чтобы узнать его габариты.';
  for(const button of machineButtons) button.classList.toggle('drag',isTop);
  canvas.style.cursor=isTop?'default':'grab';redraw();
}
function magnify(factor){zoom=Math.max(.65,Math.min(2.6,zoom*factor));redraw();}
function sideTab(settings){
  document.querySelector('#inventory').hidden=settings;document.querySelector('#settings').hidden=!settings;
  document.querySelector('#itemsTab').setAttribute('aria-pressed',String(!settings));
  document.querySelector('#settingsTab').setAttribute('aria-pressed',String(settings));
}
document.querySelector('#itemsTab').onclick=()=>sideTab(false);
document.querySelector('#settingsTab').onclick=()=>sideTab(true);
function refreshSelection(){
  const m=machines().find(item=>item.id===selectedId);
  for(const button of machineButtons){
    button.setAttribute('aria-pressed',String(Number(button.dataset.machine)===selectedId));
    button.querySelector('i').textContent=placements[button.dataset.machine]?.placed===false?'+':topView?'⠿':'';
  }
  document.querySelector('#info').hidden=!m;
  const placed=m && placements[m.id]?.placed!==false;
  rotateButton.hidden=!(topView && placed);
  if(!m)return;
  document.querySelector('#itemName').textContent=labels[m.id-1];
  document.querySelector('#itemSize').textContent=[m.length,m.depth,m.height].map(v=>fmt(v*100)).join(' × ');
  document.querySelector('#rotationStatus').textContent=placed?'Поворот '+(90*m.turns)+'°':'В списке оборудования';
  const toggle=document.querySelector('#togglePlaced');toggle.hidden=!topView;
  toggle.textContent=placed?'Убрать с плана':'Поставить на план';
  if(topView && placed){
    const [x,y]=project([m.x+m.w/2,0,m.z+m.d]);
    rotateButton.style.left=Math.max(34,Math.min(cw-34,x))+'px';
    rotateButton.style.top=Math.max(34,Math.min(ch-45,y-4))+'px';
  }
}
function selectMachine(id){selectedId=id;sideTab(false);redraw();}
function savePlacements(){persistProject();}
function place(m,x,z){
  placements[m.id]={turns:m.turns,x:Math.max(0,Math.min(sizes.width-m.w,x)),
    position:Math.max(0,Math.min(1,(z-sizes.reception)/Math.max(.001,sizes.length-m.d)))};
}
document.querySelector('#togglePlaced').onclick=()=>{
  const m=machines().find(item=>item.id===selectedId);if(!m||!topView)return;
  if(placements[m.id]?.placed===false)place(m,m.x,m.z);
  else placements[m.id]={...placements[m.id],placed:false};
  redraw();savePlacements();
};
for(const button of machineButtons){
  const id=Number(button.dataset.machine);
  button.onclick=()=>selectMachine(id);
  let drag=null;
  const ghost=document.querySelector('#ghost');
  button.onpointerdown=e=>{
    if(!topView||!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};button.setPointerCapture(e.pointerId);
  };
  button.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)drag.moved=true;
    if(!drag.moved)return;
    ghost.hidden=false;ghost.textContent=labels[id-1];
    ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
  };
  button.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const rect=canvas.getBoundingClientRect();
    if(topView&&drag.moved&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom){
      const [x,z]=planPoint(e),m=machines().find(item=>item.id===id);
      if(x>=0&&x<=sizes.width&&z>=sizes.reception&&z<=sizes.totalLength){
        place(m,x-m.w/2,z-m.d/2);selectMachine(id);savePlacements();
      }
    }
    drag=null;ghost.hidden=true;
  };
  button.onlostpointercapture=()=>{drag=null;ghost.hidden=true;};
}
rotateButton.onclick=()=>{
  if (!topView) return;
  const m=machines().find(item=>item.id===selectedId);
  if(!m)return;
  const newWidth=m.d,newDepth=m.w;
  const freeZ=sizes.length-newDepth;
  if(freeZ<0 || newWidth>sizes.width){
    document.querySelector('#rotationStatus').textContent='Для поворота не хватает места между стенами.';
    return;
  }
  const x=Math.max(0,Math.min(sizes.width-newWidth,m.x+(m.w-newWidth)/2));
  const offset=Math.max(0,Math.min(freeZ,m.z-sizes.reception+(m.d-newDepth)/2));
  placements[m.id]={x,position:freeZ>0?offset/freeZ:0,turns:(m.turns+1)%4};
  savePlacements();selectMachine(m.id);
};
function rotate(dx,dy){angle+=dx;tilt=Math.max(.24,Math.min(1.25,tilt+dy));redraw();}
document.querySelector('#three').onclick=()=>mode(false);document.querySelector('#two').onclick=()=>mode(true);
document.querySelector('#minus').onclick=()=>magnify(1/1.16);document.querySelector('#plus').onclick=()=>magnify(1.16);
document.querySelector('#home').onclick=()=>{angle=1.03;tilt=.58;zoom=1;redraw();};
function planPoint(e){
  const box=canvas.getBoundingClientRect();
  return [midX+(e.clientX-box.left-ox)/scale,midZ-(e.clientY-box.top-oy)/scale];
}
function pick3D(e){
  const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
  for(const mark of [...hitLabels].reverse())if(Math.hypot(x-mark.x,y-mark.y)<=11)return mark.id;
  for(let k=hitFaces.length-1;k>=0;k--){
    const {points,id}=hitFaces[k];let inside=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const [a,b]=points[i],[c,d]=points[j];
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
    }
    if(inside)return id;
  }
  return null;
}
canvas.onpointerdown=e=>{
  if(pointer||e.button!==0)return;
  if(topView){
    const [x,z]=planPoint(e);
    const m=machines().reverse().find(m=>placements[m.id]?.placed!==false && x>=m.x&&x<=m.x+m.w&&z>=m.z&&z<=m.z+m.d);
    selectMachine(m?.id??null);if(!m)return;
    pointer={id:e.pointerId,m,dx:x-m.x,dz:z-m.z,changed:false};
  }else pointer={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,orbit:false};
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  if(pointer.m){
    const [x,z]=planPoint(e);place(pointer.m,x-pointer.dx,z-pointer.dz);pointer.changed=true;redraw();
  }else{
    if(!pointer.orbit && Math.hypot(e.clientX-pointer.startX,e.clientY-pointer.startY)<4)return;
    pointer.orbit=true;rotate((e.clientX-pointer.x)*.009,(e.clientY-pointer.y)*.006);
    pointer.x=e.clientX;pointer.y=e.clientY;
  }
};
canvas.onpointerup=e=>{
  if(!pointer||pointer.id!==e.pointerId)return;
  if(!topView&&!pointer.orbit)selectMachine(pick3D(e));
};
canvas.onlostpointercapture=()=>{if(pointer?.changed)savePlacements();pointer=null;};
canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-.0015*e.deltaY));},{passive:false});
canvas.onkeydown=e=>{
  const dirs={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.07],ArrowDown:[0,-.07]};
  if(!topView&&dirs[e.key]){e.preventDefault();rotate(...dirs[e.key]);}
  if(e.key==='+'||e.key==='=')magnify(1.16);if(e.key==='-')magnify(1/1.16);
};
new ResizeObserver(redraw).observe(canvas.parentElement);mode(true);

function currentLayout() {
  const positions = {};
  for (const item of equipment) {
    const placed = placements[item.id] || {};
    positions[item.id] = {
      ...(placed.placed===false?{placed:false}:{}),
      x: Math.min(sizes.width,placed.x ?? item.x),
      position: placed.position ?? item.position,
      turns: placed.turns ?? 0
    };
  }
  return { room: Object.fromEntries(Object.keys(defaults).map(k=>[k,sizes[k]])), placements: positions };
}

const planStatus = document.querySelector('#planStatus');
const retrySave = document.querySelector('#retrySave');
let serverRevision = null;
let saveQueue = Promise.resolve();
let hasConflict = false;
function applyLayout(layout) {
  sizes = roomSizes(layout.room);
  placements = layout.placements;
  for (const k of Object.keys(defaults)) form.elements.namedItem(k).value = sizes[k];
  redraw();
}
function persistProject() {
  if (!serverRevision) return;
  const snapshot = JSON.stringify(currentLayout());
  planStatus.textContent = 'Сохраняю расстановку…';
  saveQueue = saveQueue.then(async () => {
    if (hasConflict) return;
    try {
      const response = await fetch('/api/layout', {method:'PUT', headers:{
        'Content-Type':'application/json','If-Match':serverRevision}, body:snapshot});
      if (response.status === 409) {
        hasConflict = true;
        planStatus.textContent = 'План изменён в другой вкладке. Сохрани свою версию кнопкой «Сохранить HTML». Обнови страницу, чтобы открыть сохранённый проект.';
        retrySave.hidden = true;
        return;
      }
      if (!response.ok) throw Error();
      serverRevision = response.headers.get('ETag');
      const {state} = await response.json();
      const messages = {
        local:'Расстановка сохранена в Git на этом компьютере.',
        disk:'Расстановка записана в файл. Создать коммит пока не удалось.',
        pending:'Коммит сохранён на компьютере. Отправка в GitHub ожидает подключения.',
        synced:'Расстановка сохранена в GitHub.'
      };
      planStatus.textContent = messages[state];
      retrySave.hidden = state !== 'pending' && state !== 'disk';
    } catch {
      planStatus.textContent = 'Сервер недоступен. Сохрани изменения в HTML.';
      retrySave.hidden = false;
    }
  });
}
retrySave.onclick = persistProject;
async function openProject() {
  if(bundled){planStatus.textContent='Автономный файл · изменения можно сохранить в HTML.';return;}
  for(const path of (localProject?['/api/layout','./layout.json']:['./layout.json'])){
    try{
      const response=await fetch(path,{cache:'no-store'});
      if(!response.ok)continue;
      const layout=await response.json();if(!valid(layout.room)||!layout.placements)continue;
      if(path==='/api/layout')serverRevision=response.headers.get('ETag');
      applyLayout(layout);planStatus.textContent=serverRevision?'Расстановка загружена из проекта.':'Изменения можно сохранить в HTML.';return;
    }catch{}
  }
  planStatus.textContent='Сохранённая конфигурация недоступна. Показана исходная модель.';
}
async function exportHtml(){
  const button=document.querySelector('#exportHtml');button.disabled=true;
  try{
    const doc=initialDocument.cloneNode(true);
    let code=sourceScript.textContent;
    if(sourceScript.src){const response=await fetch(sourceScript.src);if(!response.ok)throw Error();code=await response.text();}
    const entry=doc.querySelector('script[src],script:not([type])');
    entry.removeAttribute('src');entry.textContent=code;
    let data=doc.querySelector('#bundledLayout');
    if(!data){data=document.createElement('script');data.type='application/json';data.id='bundledLayout';entry.before(data);}
    data.textContent=JSON.stringify(currentLayout()).replaceAll('<','\\u003c');
    const url=URL.createObjectURL(new Blob(['<!doctype html>\n',doc.outerHTML],{type:'text/html;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='TOP-Studio-'+new Date().toISOString().replace(/[:.]/g,'-')+'.html';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    planStatus.textContent='HTML подготовлен к скачиванию.';
  }catch{planStatus.textContent='Не удалось подготовить HTML. Попробуй сохранить ещё раз.';}
  finally{button.disabled=false;}
}
document.querySelector('#exportHtml').onclick=exportHtml;
document.querySelector('main').inert = true;
openProject().finally(() => {document.querySelector('main').inert = false;});
