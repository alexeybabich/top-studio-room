'use strict';
const canvas = document.querySelector('#scene');
const ctx = canvas.getContext('2d');
const form = document.querySelector('#form');
const bundled=JSON.parse(document.querySelector('#bundledLayout')?.textContent||'null');
const localProject=!bundled&&location.hostname==='127.0.0.1';
const {normalizeLayout,dividerDoors,bounds,centeredX,templates,original,initialPositions,roomConfig,roomError,valid,footprint,intersects,fits,freeSpot}=StudioModel;
const {tr,switchTo,translateItem,templateDepth,templateLabel,exportProject}=StudioI18n;
const language=document.querySelector('#language');
function itemName(m){return translateItem(m,'ru',language.value).label;}
function localizePage(code){
  language.value=document.documentElement.lang=switchTo(code);
  document.title='TOP Studio · '+tr('title');
  for(const el of document.querySelectorAll('[data-i18n]'))el.textContent=tr(el.dataset.i18n);
  for(const attr of ['title','aria-label']){
    for(const el of document.querySelectorAll('[data-'+attr+']'))el.setAttribute(attr,tr(el.getAttribute('data-'+attr)));
  }
}
localizePage('en');
const defaults=roomConfig();
function roomSizes(values){
  const room=roomConfig(values);
  return {...room,length:room.totalLength-room.reception,frontWidth:room.width};
}
let sizes=roomSizes();
const setting=k=>form.elements.namedItem(k);
function setSetting(k,mm){setting(k).value=mm;}
function readSetting(k){return setting(k).valueAsNumber;}
function fillSettings(){
  for(const k of Object.keys(defaults))setSetting(k,sizes[k]);
}
fillSettings();
form.oninput=()=>statusText('');
document.querySelector('#matchDoor').onclick=()=>{
  for(const suffix of ['W','X'])setSetting('second'+suffix,readSetting('front'+suffix));
  statusText('');
};
document.querySelector('#alignDoor').onclick=()=>{
  if(readSetting('secondW')===0)setSetting('secondW',readSetting('frontW'));
  setSetting('secondX',centeredX(readSetting('frontX'),readSetting('frontW'),readSetting('secondW')));
  statusText('');
};
form.onsubmit=e=>{e.preventDefault();applySettings();};
function applySettings(){
  const next=Object.fromEntries(Object.keys(defaults).map(k=>[k,readSetting(k)]));
  const error=roomError(next,tr);
  if(error){statusText(error);return false;}
  sizes=roomSizes(next);
  for(const m of machines())placements[m.id].x=m.x;
  statusText(tr('applied'));persistProject();redraw();
  return true;
}
function statusText(s){
  const el=document.querySelector('#status');
  el.textContent=s;el.style.color=s===tr('applied')?'var(--green)':'';
  if(s)el.scrollIntoView({block:'nearest'});
}
const mm = n => n + ' '+tr('unit');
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
  for(let x=tile;x<w-1;x+=tile)line3([x,0,z0],[x,0,z1],grout,.65);
  for(let z=z0+tile;z<z1-1;z+=tile)line3([0,0,z],[w,0,z],grout,.65);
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
  const along=w>=d,span=along?w:d,n=Math.ceil(span/480);
  for(let i=0;i<n;i++)block(x+(along?span*i/n:0),z+(along?0:span*i/n),
    along?span/n:w,along?d:span/n,base,h,colors.map((v,j)=>j===3?null:v));
}
function glazing(){
  const {frontWidth:f,height:h,frontX,frontW,frontH}=sizes;
  const dark=frame, glass='rgba(138,167,160,.23)';
  const end=frontX+frontW;
  const cuts=[0,frontX/2,frontX,frontX+frontW*.62,end,(f+end)/2,f];
  for(let i=0;i<cuts.length-1;i++){
    const x=cuts[i],wd=cuts[i+1]-x,door=i===2||i===3;
    if(wd<=0)continue;
    face([[x,40,0],[x+wd,40,0],[x+wd,h,0],[x,h,0]],glass,'#84948c');
    if(!door)block(x,0,wd,33,600,35,dark);
    block(x,0,wd,35,door?frontH-35:h*.68,35,dark);
    block(x,0,wd,40,0,40,dark);
    if(door)block((i===2?x+wd-80:x+55),40,22,50,frontH*.42,frontH*.18,dark);
  }
  for(const x of cuts)block(x-16,0,32,48,0,h,dark);
  strip(0,0,f,45,h-35,35,dark);
 }
function architecture(){
  const {width:w,length:l,frontWidth:f,reception:r,height:h}=sizes;
  const back=r+l,farLeft=Math.sin(angle)>0,farBack=Math.cos(angle)>0;
  const low=160, wall=85, leftH=farLeft?h:low,rightH=farLeft?low:h;
  const {rearX,rearW,rearH:doorH}=sizes;
  const rearH=farBack?h:low;
  for(const [z,width,len] of [[0,f,r],[r,w,l]]){
    strip(-wall,z,wall,len,0,leftH,plaster);strip(width,z,wall,len,0,rightH,plaster);
  }
  strip(0,back,rearX,wall,0,rearH,plaster);
  strip(rearX+rearW,back,w-rearX-rearW,wall,0,rearH,plaster);
  if(farBack){
    strip(rearX,back,rearW,wall,doorH,h-doorH,plaster);
    face([[rearX,140,back+50],[rearX+rearW,140,back+50],[rearX+rearW,doorH,back+50],[rearX,doorH,back+50]],'#333c36',null);
  }
  block(rearX,back-70,rearW,160,0,140,metal);
  if(!farBack)glazing();
  if(farBack){
    const beam=Math.min(320,h-doorH);
    strip(w*.48,back-170,w*.52,180,h-beam,beam,plaster);
    if(beam>230)for(let i=0;i<3;i++)block(w*(.53+i*.17),back-180,110,15,h-230,110,metal);
  }
  if(!farLeft)strip(w-170,r,170,l,h-280,280,plaster);
  for(const item of faces.sort((a,b)=>a.sort-b.sort))polygon(item.p,item.color,item.edge,.55);
  faces=[];
  const {x:rx,w:rw}=radiator();
  block(rx,back-160,rw,75,200,430,metal);
  for(let i=0;i<12;i++)block(rx+i*rw/12,back-205,rw/26,80,170,500,metal);
  const pipe=['#cdd2c7','#aab3a8','#e5e9df',null];
  strip(45,r,45,l,55,45,pipe);strip(w-80,r,45,l,55,45,pipe);
  strip(45,back-90,w-90,45,55,45,pipe);
  if(farLeft)block(15, r*.25,190,Math.min(800,r*.48),h-540,250,metal);
  faces.sort((a,b)=>a.sort-b.sort);
  for(const f of faces)polygon(f.p,f.color,f.edge,.55);
}
let fullDivider=true;
const dividerView=document.querySelector('#dividerView');
dividerView.onclick=()=>{
  fullDivider=!fullDivider;
  dividerView.setAttribute('aria-pressed',String(fullDivider));
  dividerView.textContent=fullDivider?tr('lower'):tr('raise');
  redraw();
};
function partition(){
  const {width,reception:r,height}=sizes;
  const h=fullDivider?height:150,d=85,z=r-d/2;
  const finish=['#ebece5','#bac5bc','#fcfcf7','#a5b1a6'];
  const trim=['#697f75','#485f54','#91a89c','#40594e'];
  const spans=[];
  let start=0;
  for(const door of dividerDoors(sizes)){
    spans.push([start,door.x-start,0],[door.x,door.w,door.h]);
    start=door.x+door.w;
  }
  spans.push([start,width-start,0]);
  faces=[];
  for(const [x,w,y] of spans){
    if(w<=0||y>=h)continue;
    block(x,z,w,d,y,h-y,finish);
    if(y===0)block(x,z-6,w,d+12,0,75,metal);
  }
  const paint=()=>{
    for(const f of faces.sort((a,b)=>a.sort-b.sort)){
      const points=f.p.map(project);
      path(points,f.color,f.edge,.7);
      hitFaces.push({points,id:null});
    }
    faces=[];
  };
  paint();
  if(fullDivider){
    for(const {x,w,h:top} of dividerDoors(sizes)){
      for(const u of [x-38,x+w])block(u,z-12,38,d+24,0,top,trim);
      block(x-38,z-12,w+76,d+24,top,Math.min(45,h-top),trim);
    }
    paint();
  }
}
function radiator(){
  const {width,rearX,rearW}=sizes;
  const right=width-rearX-rearW;
  const w=Math.max(0,Math.min(width*.27,Math.max(rearX,right)-100));
  const x=rearX>=w+100?Math.min(width*.32,rearX-w-50):rearX+rearW+50;
  return {x,w};
}
function plan(){
  const {width:w,length:l,frontWidth:f,reception:r}=sizes,b=r+l;
  const wall=(x,z,X,Z)=>line3([x,0,z],[X,0,Z],'#3f4a42',3);
  for(const [z,width,end] of [[0,f,r],[r,w,b]]){wall(0,z,0,end);wall(width,z,width,end);}
  const {rearX,rearW,frontX,frontW}=sizes;
  let start=0;
  for(const door of dividerDoors(sizes)){
    wall(start,r,door.x,r);
    start=door.x+door.w;
    for(const x of [door.x,start])wall(x,r-55,x,r+55);
    line3([door.x,0,r],[start,0,r],'#8ea89e',.8);
  }
  wall(start,r,w,r);
  wall(0,b,rearX,b);wall(rearX+rearW,b,w,b);
  line3([0,0,0],[frontX,0,0],'#536960',4);line3([frontX+frontW,0,0],[f,0,0],'#536960',4);
  line3([frontX,0,0],[frontX+frontW,0,0],'#91a69c',1);
  const {x,w:rw}=radiator();
  if(rw)polygon([[x,0,b-200],[x+rw,0,b-200],[x+rw,0,b-70],[x,0,b-70]],'#b5bdb1','#737f72');
  // Keep the dimension text clear of the walls at any drawing scale.
  const gap=24/scale;
  dim([-gap,0,r],[-gap,0,b],mm(l),true);dim([-gap,0,0],[-gap,0,r],mm(r),true);
  dim([0,0,b+gap],[w,0,b+gap],mm(w));dim([0,0,-gap],[f,0,-gap],mm(f));
  dim([w+gap,0,0],[w+gap,0,b],mm(sizes.totalLength),true);
}
// X is measured from the left wall, Z from reception toward the rear opening.
let equipment=original.slice(),placements=structuredClone(initialPositions),selectedId=null;
const rotateButton=document.querySelector('#rotateMachine');
let hitFaces=[],machineButtons=[];
function dimensions(m){
  return [m.length,m.depth,m.height].join(' × ');
}
function renderList(){
  machineButtons=equipment.map(m=>{
    const b=document.createElement('button');
    b.type='button';b.dataset.machine=m.id;
    b.innerHTML='<b></b><span></span><i aria-hidden="true"></i>';
    b.querySelector('b').textContent=m.id;
    const small=document.createElement('small');
    small.textContent=dimensions(m)+' '+tr('unit');
    b.querySelector('span').append(itemName(m),small);
    b.classList.toggle('drag',topView);
    bindMachine(b,m);
    return b;
  });
  document.querySelector('#items').replaceChildren(...machineButtons);
}
function machines(){
  return equipment.map(item=>{
    const p=placements[item.id],m=footprint(item,p.turns);
    const x=Math.max(0,Math.min(sizes.width-m.w,p.x));
    const zone=p.zone??'workshop',{start,length}=bounds(sizes,zone);
    return {...m,x,zone,z:start+Math.round(Math.max(0,length-m.d)*p.position)};
  });
}
const graphite=['#394743','#293731','#52635c','#314039'];
const sage=['#92aca0','#6b8c7d','#aabeb0','#526d60'];
const blue=['#8ba5b3','#637e8d','#b1c4cb','#526a76'];
const timber=['#c79156','#b17e4d','#e4ba83','#936c46'];
function machineMesh(m){
  const {length:L,depth:D,height:H}=templates[m.name];
  // u follows the long side of the machine and v its short side.
  function xyz(u,v,y){
    const du=(u/L-.5)*m.length,dv=(v/D-.5)*m.depth;
    const x=m.alongZ?dv:du,z=m.alongZ?du:dv;
    const dx=[x,z,-x,-z][m.turns],dz=[z,-x,-z,x][m.turns];
    return [m.x+m.w/2+dx,y*m.height/H,m.z+m.d/2+dz];
  }
  function part(u,v,length,width,y,height,palette){
    const [x,,z]=xyz(u,v,y),[x2,,z2]=xyz(u+length,v+width,y);
    if(topView){
      face([xyz(u,v,y+height),xyz(u+length,v,y+height),xyz(u+length,v+width,y+height),xyz(u,v+width,y+height)],palette[2],palette[3]);
    }else block(Math.min(x,x2),Math.min(z,z2),Math.abs(x2-x),Math.abs(z2-z),y*m.height/H,height*m.height/H,palette);
  }
  function roller(u,v,y,length,r,palette){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
      const v1=v+Math.cos(a)*r,v2=v+Math.cos(b)*r,h1=y+Math.sin(a)*r,h2=y+Math.sin(b)*r;
      face([xyz(u,v1,h1),xyz(u+length,v1,h1),xyz(u+length,v2,h2),xyz(u,v2,h2)],palette[Math.sin((a+b)/2)>.5?2:0],null);
    }
  }
  function stands(){
    for(const u of [80,L-160]){
      part(u,60,80,D-120,0,70,graphite);
      part(u,D*.5-50,80,100,70,760,graphite);
    }
    part(110,D*.5-30,L-220,60,300,70,graphite);
  }
  if(m.name==='laser'){
    part(80,80,L-160,D-160,0,140,graphite);
    part(0,0,L,D,140,760,sage);
    part(30,30,L-60,D-60,900,180,sage);
    part(120,140,L-480,D-340,1080,20,graphite);
    part(L-270,220,150,200,1080,20,blue);
  }else if(m.name==='printer'){
    stands();part(0,130,L,D-200,800,400,blue);
    part(80,160,L-160,D-290,1200,50,graphite);
    roller(130,D-120,570,L-260,120,metal);
    part(150,0,L-300,200,810,35,metal);
  }else if(m.name==='laminator'){
    stands();part(0,0,L,D,810,45,metal);
    for(const u of [0,L-90])part(u,110,90,D-220,855,H-855,sage);
    roller(90,D*.54,970,L-180,75,graphite);
    part(L-35,60,35,300,1050,40,graphite);
  }else if(m.name==='uvPrinter'){
    const bodyW=1188,bodyD=972,standH=800;
    const left=(L-bodyW)/2,back=(D-bodyD)/2;
    part(40,40,L-80,D-80,0,standH-40,sage);
    part(0,0,L,D,standH-40,40,graphite);
    part(left,back,bodyW,bodyD,standH,190,graphite);
    part(left,back,bodyW,bodyD,standH+190,390,metal);
    part(left+90,back+140,bodyW-280,bodyD-230,standH+580,17,graphite);
    part(left+bodyW-150,back+690,100,110,standH+580,12,blue);
  }else if(m.name==='plotter'){
    stands();part(0,120,L,D-240,810,100,graphite);
    part(0,240,L,180,960,190,metal);
    for(const u of [0,L-120])part(u,100,120,D-200,910,240,blue);
    part(L*.64,150,130,140,910,170,sage);
  }else if(m.name==='rack'){
    for(const u of [0,L-40])for(const v of [0,D-40])part(u,v,40,40,0,H,graphite);
    for(let i=0;i<5;i++)part(0,0,L,D,60+i*(H-100)/4,40,timber);
  }else if(m.name==='desk'){
    const deskStart=faces.length;
    const oak=['#b08054','#98704c','#e4bf91','#936c46'];
    part(30,50,45,D-100,0,H-50,graphite);
    part(75,D-100,L-150,35,340,350,metal);
    part(L-440,40,400,D-80,30,H-80,metal);
    for(let i=0;i<3;i++){
      part(L-430,26,380,15,50+i*215,202,plaster);
      part(L-295,15,110,12,190+i*215,15,graphite);
    }
    part(0,0,L,D,H-55,40,oak);
    // Keep the tabletop and its accessories in physical order even when
    // the back of the desk is farther from the camera than its front edge.
    const surface=faces.length-1;
    part(240,105,480,165,H-15,15,graphite);
    part(755,75,155,205,H-15,8,blue);
    part(805,120,55,100,H-7,7,metal);
    const shell=['#263342','#202b37','#536475','#16232f'];
    const alloy=['#83949e','#657985','#b6c4c9','#435562'];
    part(320,415,330,205,H-15,15,alloy);
    const front=depth(...xyz(485,495,H))>depth(...xyz(485,543,H));
    const neck=()=>part(445,543,80,46,H,295,alloy);
    if(front||topView)neck();
    const panel=faces.length;
    part(170,495,630,48,H+110,370,shell);
    for(let i=panel;i<faces.length;i++)faces[i].monitor=true;
    if(!topView){
      // All artwork lies on the visible side of the opaque shell. Local
      // coordinates follow the keyboard through every 90-degree rotation.
      const ink=(color,points)=>{
        face(points.map(([u,y])=>xyz(u,front?495:543,H+y)),color,null);
        faces.at(-1).detail=true;
      };
      if(front){
        ink('#89cdda',[[187,138],[783,138],[783,463],[187,463]]);
        ink('#fae0a2',Array.from({length:24},(_,i)=>[
          626+46*Math.cos(i*Math.PI/12),370+46*Math.sin(i*Math.PI/12)]));
        ink('#4189a1',[[187,138],[187,292],[292,355],[481,237],[712,352],[783,317],[783,138]]);
        ink('#19536c',[[187,138],[187,233],[397,315],[632,207],[783,260],[783,138]]);
        ink('#103649',[[187,138],[187,198],[340,224],[543,164],[783,230],[783,138]]);
        ink('#a3e7cc',[[730,120],[752,120],[752,126],[730,126]]);
      }else{
        ink('#394958',[[183,129],[787,129],[787,467],[183,467]]);
        for(const u of [212,618]){
          for(const y of [400,417,434])ink('#1d2b36',[[u,y],[u+140,y],[u+140,y+7],[u,y+7]]);
        }
        part(392,543,186,20,H+220,147,shell);
        neck();
      }
    }
    // The painter sorts by face center. Equal keys keep these layers together.
    const deskDepth=Math.max(...faces.slice(deskStart,surface+1).map(f=>f.sort));
    for(let i=surface;i<faces.length;i++)faces[i].sort=deskDepth;
  }else if(m.name==='chair'){
    const fabric=['#467170','#2f514e','#68918a','#274c49'];
    const cx=L/2,cz=D/2;
    function cushion(x,z,w,d,base,h,palette){
      const ring=y=>Array.from({length:20},(_,i)=>{
        const a=i*Math.PI/10,curve=t=>Math.sign(t)*Math.sqrt(Math.abs(t));
        return xyz(x+w*.5*curve(Math.cos(a)),z+d*.5*curve(Math.sin(a)),y);
      });
      const lower=ring(base),upper=ring(base+h);
      if(!topView)for(let i=0;i<20;i++){
        const j=(i+1)%20;
        face([lower[i],lower[j],upper[j],upper[i]],palette[i<10?1:0],null);
      }
      face(upper,palette[2],palette[3]);
    }
    for(let i=0;i<5;i++){
      const a=2*Math.PI*i/5,dx=Math.cos(a),dz=Math.sin(a);
      const spoke=(l,b)=>xyz(cx+l*dx-b*dz,cz+l*dz+b*dx,95);
      face([spoke(0,-24),spoke(280,-16),spoke(280,16),spoke(0,24)],graphite[2],graphite[3]);
      cushion(cx+280*dx,cz+280*dz,75,65,0,85,graphite);
    }
    cushion(cx,cz,85,85,85,345,graphite);
    cushion(cx,290,510,480,415,85,fabric);
    for(const u of [25,L-65]){
      part(u,320,40,50,390,270,graphite);
      cushion(u+20,300,85,260,660,40,graphite);
    }
    part(cx-55,540,110,45,400,560,graphite);
    cushion(cx,565,490,105,520,470,fabric);
    cushion(cx,590,320,110,995,H-995,graphite);
  }else if(m.name==='custom'){
    part(0,0,L,D,0,H,sage);
  }else{
    for(const u of [55,L-120])for(const v of [55,D-120])part(u,v,65,65,0,H-70,graphite);
    part(0,0,L,D,H-70,70,timber);
  }
}
function drawMachines(){
  const items=machines().filter(m=>placements[m.id]?.placed!==false),overlap=items.some((a,i)=>!fits(a,sizes)||
    items.slice(i+1).some(b=>intersects(a,b)));
  const note=document.querySelector('#fitNote');
  note.hidden=!overlap;
  note.textContent=overlap?tr('overlap'):'';
  faces=[];hitFaces=[];
  const frontNear=Math.cos(angle)>0;
  const near=m=>(m.zone==='reception')===frontNear;
  if(topView)paintMachines(items);
  else{
    paintMachines(items.filter(m=>!near(m)));
    partition();
    paintMachines(items.filter(near));
    if(frontNear){
      faces=[];glazing();ctx.save();ctx.globalAlpha=.65;
      for(const f of faces.sort((a,b)=>a.sort-b.sort))polygon(f.p,f.color,f.edge,.55);
      ctx.restore();
    }
  }
}
function paintMachines(items){
  faces=[];
  const screens=new Map();
  for(const item of items){const start=faces.length;machineMesh(item);for(let i=start;i<faces.length;i++)faces[i].id=item.id;}
  for(const f of faces.sort((a,b)=>a.sort-b.sort)){
    const points=f.p.map(project);
    hitFaces.push({points,id:f.id});
    if(f.monitor&&!topView){
      const box=screens.get(f.id)??{left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
      for(const [x,y] of points){
        box.left=Math.min(box.left,x);box.right=Math.max(box.right,x);
        box.top=Math.min(box.top,y);box.bottom=Math.max(box.bottom,y);
      }
      screens.set(f.id,box);
    }
    const highlight=f.id===selectedId&&!f.detail;
    path(points,f.color,highlight?'#ab631f':f.edge,highlight?1.3:.65);
  }
  for(const m of items){
    let [x,y]=project([m.x+m.w/2,m.height+60,m.z+m.d/2]);
    const screen=screens.get(m.id),radius=Math.max(10,String(m.id).length*4+2);
    if(screen&&x+radius>=screen.left&&x-radius<=screen.right&&y+radius>=screen.top&&y-radius<=screen.bottom){
      y=screen.bottom+radius+2;
    }
    hitFaces.push({mark:{x,y},id:m.id});
    ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);ctx.fillStyle=m.id===selectedId?'#a34718':'#263b31';ctx.fill();
    ctx.strokeStyle='#f5f7f1';ctx.lineWidth=1.4;ctx.stroke();
    ctx.fillStyle='white';ctx.font='600 12px "Segoe UI",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(m.id),x,y);
  }
}
function redraw(){
  document.querySelector('#workshopSize').textContent=sizes.length+' × '+mm(sizes.width);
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
  floor(f,0,r,600,'#f4f4ed','#b8c0b6');floor(w,r,r+l,400,'#d2c9b5','#aca693');
  faces=[];
  if(topView)plan();else architecture();
  if(topView)tag(tr('reception'),[f*.53,40,r*.53]);
  drawMachines();refreshSelection();
}
function updateViewText(){
  dividerView.textContent=tr(fullDivider?'lower':'raise');
  document.querySelector('#viewLabel').textContent=tr(topView?'plan':'cutaway');
  document.querySelector('#hint').textContent=tr(topView?'planHint':'orbitHint');
}
language.onchange=()=>{
  localizePage(language.value);
  updateViewText();
  statusText('');
  itemError.textContent='';
  document.querySelector('#palette').replaceChildren();
  renderList();
  redraw();
};
function mode(isTop,initialZoom=1){
  topView=isTop;zoom=initialZoom;document.querySelector('#three').setAttribute('aria-pressed',String(!isTop));
  document.querySelector('#two').setAttribute('aria-pressed',String(isTop));
  updateViewText();
  dividerView.hidden=isTop;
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
  document.querySelector('#editPlan').hidden=topView||!!m||!equipment.length;
  const placed=m && placements[m.id]?.placed!==false;
  rotateButton.hidden=!(topView && placed);
  if(!m)return;
  document.querySelector('#itemName').textContent=itemName(m);
  document.querySelector('#itemActions').hidden=!topView;
  document.querySelector('#itemSize').textContent=dimensions(m);
  document.querySelector('#rotationStatus').textContent=placed?(m.zone==='reception'?tr('reception'):tr('workshop'))+' · '+tr('rotation')+' '+(90*m.turns)+'°':tr('listed');
  const toggle=document.querySelector('#togglePlaced');
  toggle.textContent=placed?tr('unplace'):tr('replace');
  if(topView && placed){
    const [x,y]=project([m.x+m.w/2,0,m.z+m.d]);
    rotateButton.style.left=Math.max(34,Math.min(cw-34,x))+'px';
    rotateButton.style.top=Math.max(34,Math.min(ch-45,y-4))+'px';
  }
}
function selectMachine(id){
  selectedId=id;sideTab(false);
  document.querySelector('#itemError').textContent='';
  document.querySelector('#inventory').scrollTop=0;
  redraw();
}
function savePlacements(){persistProject();}
function place(m,x,z){
  const {start,length}=bounds(sizes,m.zone);
  placements[m.id]={...(m.zone==='reception'?{zone:'reception'}:{}),
    turns:m.turns,x:Math.max(0,Math.min(sizes.width-m.w,Math.round(x))),
    position:Math.max(0,Math.min(1,Math.round(z-start)/Math.max(1,length-m.d)))};
}
function dragTo(m,x,z,cursorZ){
  const zone=cursorZ<sizes.reception?'reception':'workshop';
  const target={...m,zone};
  if(!fits(target,sizes))return false;
  place(target,x,z);
  return true;
}
const zoneField=document.querySelector('#zone');
const dialog=document.querySelector('#machineDialog');
const machineForm=document.querySelector('#machineForm');
const errorText=document.querySelector('#machineError');
const itemError=document.querySelector('#itemError');
const field=name=>machineForm.elements.namedItem(name);
let initialLabel,editing=null,chosen=null,initialTurns=0;

// Render the same model as in the scene, in an independent thumbnail projection.
function thumbnail(name){
  const el=document.createElement('canvas');
  el.width=168;el.height=110;
  const c=el.getContext('2d');
  const preview={...templates[name],name,x:0,z:0,turns:0,w:templates[name].length,d:templates[name].depth,alongZ:false};
  const previous={faces,depth,angle,topView};
  let parts;
  try{
    faces=[];topView=false;angle=.5;
    depth=(x,y,z)=>x*.48-z*.88+y*.55;
    machineMesh(preview);
    parts=faces.sort((a,b)=>a.sort-b.sort);
  }finally{
    ({faces,depth,angle,topView}=previous);
  }
  const view=([x,y,z])=>[x*.88+z*.48,(x*.48-z*.88)*.45-y*.89];
  const points=parts.flatMap(o=>o.p.map(view));
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const left=Math.min(...xs),up=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-up;
  const k=Math.min(148/w,94/h);
  for(const part of parts){
    c.beginPath();
    for(const p of part.p){
      const [x,y]=view(p);
      c.lineTo(84+(x-left-w/2)*k,55+(y-up-h/2)*k);
    }
    c.closePath();c.fillStyle=part.color;c.fill();
    if(part.edge){c.strokeStyle=part.edge;c.stroke();}
  }
  return el;
}
function populate(name,values){
  chosen=name;errorText.textContent='';
  zoneField.value=values.id?(placements[values.id].zone??'workshop'):
    (name==='desk'||name==='chair'?'reception':'workshop');
  initialLabel={name,label:values.label,customLabel:values.customLabel};
  field('label').value=itemName(initialLabel);
  for(const key of ['length','depth','height'])field(key).value=values[key];
  for(const b of document.querySelectorAll('#palette button'))b.setAttribute('aria-pressed',String(b.dataset.type===name));
}
function beginEditor(action){
  const item=equipment.find(item=>item.id===selectedId);
  if(action!=='add'&&!item)return;
  if(!topView)mode(true);
  editing=action==='edit'?item:null;
  initialTurns=action==='add'?0:placements[item.id].turns;
  const palette=document.querySelector('#palette');
  palette.hidden=action!=='add';
  if(!palette.childElementCount){
    for(const [key,t] of Object.entries(templates)){
      const b=document.createElement('button');
      b.type='button';b.dataset.type=key;
      b.append(thumbnail(key),tr(key));
      b.onclick=()=>populate(key,t);
      palette.append(b);
    }
  }
  document.querySelector('#machineHeading').textContent={add:tr('add'),edit:tr('editItem'),copy:tr('copy')}[action];
  document.querySelector('#submitMachine').textContent=editing?tr('apply'):tr('place');
  if(action==='add')populate('printer',templates.printer);
  else if(action==='copy'){
    const count=templateDepth(item);
    const suffix=' · '+tr('suffix');
    populate(item.name,count===null
      ? {...item,label:item.label.slice(0,80-suffix.length)+suffix,customLabel:true}
      : {...item,label:templateLabel(item.name,count+1,'ru')});
  }else populate(item.name,item);
  dialog.showModal();
  if(action!=='add'){field('label').focus();field('label').select();}
}
document.querySelector('#addMachine').onclick=()=>beginEditor('add');
document.querySelector('#editPlan').onclick=()=>{
  mode(true);
  machineButtons[0]?.focus({preventScroll:true});
};
document.querySelector('#editMachine').onclick=()=>beginEditor('edit');
document.querySelector('#copyMachine').onclick=()=>beginEditor('copy');
document.querySelector('#cancelMachine').onclick=document.querySelector('#closeDialog').onclick=()=>dialog.close();
machineForm.oninput=()=>errorText.textContent='';
function findPlace(item,turns,zone=item.zone){
  const others=machines().filter(m=>m.id!==item.id&&placements[m.id].placed!==false);
  return freeSpot({...item,zone},sizes,others,turns);
}
machineForm.onsubmit=e=>{
  e.preventDefault();
  if(!topView)return;
  const label=field('label').value.trim();
  if(!label){errorText.textContent=tr('enterName');return;}
  const id=editing?.id??(Math.max(0,...equipment.map(m=>m.id))+1);
  const unchanged=label===itemName(initialLabel);
  const item={id,name:chosen,label:unchanged?initialLabel.label:label};
  if(!unchanged||initialLabel.customLabel)item.customLabel=true;
  for(const k of ['length','depth','height'])item[k]=field(k).valueAsNumber;
  if(![item.length,item.depth,item.height].every(n=>Number.isInteger(n)&&n>=10&&n<=100000)||item.height>8000){
    errorText.textContent=tr('itemRange');return;
  }
  const zone=zoneField.value;
  const m=footprint({...item,zone},initialTurns);
  if(!fits(m,sizes)&&!fits(footprint(m,(initialTurns+1)%4),sizes)){
    errorText.textContent=tr('noFit');return;
  }
  const old=editing&&machines().find(o=>o.id===id);
  if(old&&old.zone===zone){
    if(!fits(m,sizes)){
      errorText.textContent=tr('turnFirst');return;
    }
    if(placements[id].placed!==false&&(m.w!==old.w||m.d!==old.d))
      place(m,old.x+(old.w-m.w)/2,old.z+(old.d-m.d)/2);
  }else{
    const spot=findPlace(item,initialTurns,zone);
    if(!spot){errorText.textContent=tr('full');return;}
    const hidden=placements[id]?.placed===false;
    place(spot,spot.x,spot.z);zoom=1;
    if(hidden)placements[id].placed=false;
  }
  if(editing)equipment=equipment.map(o=>o.id===id?item:o);
  else equipment.push(item);
  dialog.close();renderList();selectMachine(id);persistProject();
};
const deleteDialog=document.querySelector('#deleteDialog');
document.querySelector('#cancelDelete').onclick=()=>deleteDialog.close();
document.querySelector('#removeMachine').onclick=()=>{
  const item=equipment.find(m=>m.id===selectedId);
  if(!topView||!item)return;
  document.querySelector('#deletePrompt').textContent=tr('confirm',{name:itemName(item)});
  deleteDialog.showModal();
};
document.querySelector('#confirmDelete').onclick=()=>{
  deleteDialog.close();
  const item=equipment.find(m=>m.id===selectedId);
  if(!topView||!item)return;
  delete placements[item.id];equipment=equipment.filter(m=>m.id!==item.id);
  renderList();selectMachine(null);persistProject();
};
document.querySelector('#togglePlaced').onclick=()=>{
  const m=machines().find(item=>item.id===selectedId);if(!m||!topView)return;
  itemError.textContent='';
  if(placements[m.id]?.placed===false){
    const occupied=machines().some(o=>o.id!==m.id&&placements[o.id].placed!==false&&intersects(m,o));
    const spot=fits(m,sizes)&&!occupied?m:findPlace(m,m.turns);
    if(!spot){itemError.textContent=tr('noSpace');return;}
    place(spot,spot.x,spot.z);
  }
  else placements[m.id]={...placements[m.id],placed:false};
  redraw();savePlacements();
};
function bindMachine(button,item){
  const id=item.id;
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
    ghost.hidden=false;ghost.textContent=itemName(item);
    ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
  };
  button.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const rect=canvas.getBoundingClientRect();
    if(topView&&drag.moved&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom){
      const [x,z]=planPoint(e),m=machines().find(item=>item.id===id);
      if(x>=0&&x<=sizes.width&&z>=0&&z<=sizes.totalLength&&dragTo(m,x-m.w/2,z-m.d/2,z)){
        selectMachine(id);savePlacements();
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
  const {start,length}=bounds(sizes,m.zone);
  const freeZ=length-newDepth;
  if(freeZ< -1e-8 || newWidth>sizes.width+1e-8){
    document.querySelector('#rotationStatus').textContent=tr('noTurn');
    return;
  }
  const x=Math.max(0,Math.min(sizes.width-newWidth,Math.round(m.x+(m.w-newWidth)/2)));
  const offset=Math.max(0,Math.min(freeZ,Math.round(m.z-start+(m.d-newDepth)/2)));
  placements[m.id]={...placements[m.id],x,position:freeZ>0?offset/freeZ:0,turns:(m.turns+1)%4};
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
  for(let k=hitFaces.length-1;k>=0;k--){
    const {points,id,mark}=hitFaces[k];
    if(mark){if(Math.hypot(x-mark.x,y-mark.y)<=11)return id;continue;}
    let inside=false;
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
    const [x,z]=planPoint(e);
    if(dragTo(pointer.m,x-pointer.dx,z-pointer.dz,z)){pointer.changed=true;redraw();}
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
renderList();
new ResizeObserver(redraw).observe(canvas.parentElement);mode(true);

function currentLayout() {
  const positions = {};
  for (const item of equipment) {
    const placed = placements[item.id] || {};
    positions[item.id] = {
      ...(placed.zone==='reception'?{zone:'reception'}:{}),
      ...(placed.placed===false?{placed:false}:{}),
      x: Math.min(sizes.width,placed.x ?? item.x),
      position: placed.position ?? item.position,
      turns: placed.turns ?? 0
    };
  }
  return { unit: 'mm', room: Object.fromEntries(Object.keys(defaults).map(k=>[k,sizes[k]])), equipment, placements: positions };
}

const planStatus = document.querySelector('#planStatus');
function showStatus(key){
  planStatus.dataset.i18n=key;
  planStatus.textContent=tr(key);
}
const retrySave = document.querySelector('#retrySave');
let serverRevision = null;
let saveQueue = Promise.resolve();
let hasConflict = false;
function applyLayout(input) {
  const layout=normalizeLayout(input);
  sizes = roomSizes(layout.room);
  equipment=(layout.equipment??original).map(item=>translateItem(item,layout.language??'ru','ru'));
  placements=structuredClone(layout.placements);
  selectedId=null;renderList();fillSettings();
  const view=layout.view;
  if(!view){redraw();return;}
  angle=view.angle;tilt=view.tilt;fullDivider=view.fullDivider;
  dividerView.setAttribute('aria-pressed',String(fullDivider));
  mode(view.topView,view.zoom);
}
function persistProject() {
  if (!serverRevision) return;
  const snapshot = JSON.stringify(currentLayout());
  showStatus('saving');
  saveQueue = saveQueue.then(async () => {
    if (hasConflict) return;
    try {
      const response = await fetch('/api/layout', {method:'PUT', headers:{
        'Content-Type':'application/json','If-Match':serverRevision}, body:snapshot});
      if (response.status === 409) {
        hasConflict = true;
        showStatus('conflict');
        retrySave.hidden = true;
        return;
      }
      if (!response.ok) throw Error();
      serverRevision = response.headers.get('ETag');
      const {state} = await response.json();
      showStatus(state);
      retrySave.hidden = state !== 'pending' && state !== 'disk';
    } catch {
      showStatus('offline');
      retrySave.hidden = false;
    }
  });
}
retrySave.onclick = persistProject;
async function openProject() {
  if(valid(bundled)){applyLayout(bundled);showStatus(location.protocol==='file:'?'standalone':'portable');return;}
  for(const path of (localProject?['/api/layout','./layout.json']:['./layout.json'])){
    try{
      const response=await fetch(path,{cache:'no-store'});
      if(!response.ok)continue;
      const layout=await response.json();if(!valid(layout))continue;
      if(path==='/api/layout')serverRevision=response.headers.get('ETag');
      applyLayout(layout);showStatus(serverRevision?'loaded':'portable');return;
    }catch{}
  }
  showStatus('fallback');
}
const saveButton=document.querySelector('#saveJson');
const loadButton=document.querySelector('#loadJson');
const fileInput=document.querySelector('#jsonFile');
const loadDialog=document.querySelector('#loadDialog');
const acceptLoad=document.querySelector('#acceptLoad');
const cancelLoad=document.querySelector('#cancelLoad');
const loadMessage=document.querySelector('#loadMessage');
let pendingProject=null;
function fileDialog(key){
  document.querySelector('#loadHeading').textContent=tr(key);
  acceptLoad.hidden=!pendingProject;
  cancelLoad.textContent=tr(pendingProject?'cancel':'close');
  loadDialog.showModal();
  cancelLoad.focus();
}
function currentProject(){
  return exportProject(StudioModel.projectFile(currentLayout(),{topView,angle,tilt,zoom,fullDivider}));
}
saveButton.onclick=()=>{
  // Avoid exporting the previous dimensions when the settings form has pending edits.
  if(Object.keys(defaults).some(key=>readSetting(key)!==sizes[key])){
    sideTab(true);
    if(!applySettings())return;
  }
  try{
    const file=currentProject();
    if(!valid(file))throw Error('invalid');
    const blob=new Blob([JSON.stringify(file,null,2)+'\n'],{type:'application/json;charset=utf-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download='TOP-Studio-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    document.body.append(link);
    try{link.click();}finally{
      link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    }
    showStatus('ready');
  }catch{showStatus('failed');}
};
loadButton.onclick=()=>fileInput.click();
fileInput.onchange=async()=>{
  const file=fileInput.files[0];
  fileInput.value='';
  if(!file)return;
  pendingProject=null;
  loadButton.disabled=true;
  document.querySelector('#fileName').textContent=file.name;
  const summary=document.querySelector('#fileSummary');
  summary.textContent='';
  try{
    const project=StudioModel.parseProject(await file.text());
    const {totalLength,width,height}=project.room;
    summary.textContent=[totalLength,width,height].join(' × ')+' '+tr('unit')+' · '+
      tr('itemCount',{count:project.equipment.length});
    loadMessage.textContent=tr('replaceNotice');
    pendingProject=project;
  }catch(error){
    loadMessage.textContent=tr(error.message==='version'?'otherVersion':'invalidFile');
  }finally{loadButton.disabled=false;}
  fileDialog(pendingProject?'replacePlan':'loadFailed');
};
function dismissFile(){
  pendingProject=null;
  loadDialog.close();
}
cancelLoad.onclick=dismissFile;
loadDialog.oncancel=()=>{pendingProject=null;};
acceptLoad.onclick=async()=>{
  if(!pendingProject)return;
  const project=pendingProject;
  // Finish outstanding saves of the previous project. Imported files stay local.
  acceptLoad.disabled=true;
  await saveQueue;
  acceptLoad.disabled=false;
  if(pendingProject!==project)return;
  serverRevision=null;
  retrySave.hidden=true;
  pointer=null;
  statusText('');
  itemError.textContent='';
  applyLayout(project);
  sideTab(false);
  document.querySelector('#inventory').scrollTop=0;
  dismissFile();
  showStatus('imported');
};
saveButton.disabled=loadButton.disabled=true;
document.querySelector('main').inert=true;
openProject().finally(()=>{
  document.querySelector('main').inert=false;
  saveButton.disabled=loadButton.disabled=false;
});
