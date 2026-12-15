'use strict';
// Shared by the browser, the portable viewer and the Node save endpoint. Lengths and offsets are in millimetres. Placement.position is a fraction of free depth.
const StudioModel = (() => {
  const templates = {
    laser:     {label:'CO₂-лазер',length:2050,depth:1500,height:1100},
    printer:   {label:'Рулонный принтер',length:2150,depth:800,height:1250,alongZ:true},
    laminator: {label:'Ручной ламинатор',length:1650,depth:650,height:1150,alongZ:true},
    table:     {label:'Монтажный стол',length:2500,depth:1300,height:900,alongZ:true},
    uvPrinter: {label:'УФ-принтер',length:1300,depth:1050,height:1397},
    plotter:   {label:'Режущий плоттер',length:1750,depth:650,height:1150},
    rack:      {label:'Стеллаж',length:1200,depth:500,height:2000},
    desk:      {label:'Компьютерный стол',length:1400,depth:700,height:750},
    chair:     {label:'Компьютерное кресло',length:650,depth:650,height:1150},
    custom:    {label:'Свой предмет',length:1000,depth:600,height:900}
  };
  // The original layouts contained only five numbered placements.
  const original=['laser','printer','laminator','table','uvPrinter'].map((name,i)=>{
    const {label,length,depth,height}=templates[name];
    return {id:i+1,name,label,length,depth,height};
  });
  const fallback=[[600,.87],[5000,.12],[4900,.62],[2250,.40],[1750,.03]];
  const initialPositions=Object.fromEntries(fallback.map(([x,position],i)=>[i+1,{x,position,turns:0}]));
  const doors=['front','gate','second','rear'];
  const round=Math.round;
  const centeredX=(x,w,opening)=>round(x+(w-opening)/2);
  function roomConfig(room={}){
    const width=room.width??6500;
    const s={totalLength:11600,width,reception:2400,height:2600,
      gateX:250,gateW:880,gateH:2020,frontX:round(width*.38),frontW:round(width*.29),frontH:2020,
      rearX:round(width*.64),rearW:round(Math.min(860,width*.24)),rearH:2020,
      secondW:room.frontW??round(width*.29),secondH:2020,...room};
    if(room.secondX===undefined){
      s.secondX=centeredX(s.frontX,s.frontW,s.secondW);
      // A legacy layout can already have a door opposite the entrance.
      if(room.secondW===undefined&&(s.secondX<0||s.secondX+s.secondW>width||overlapDoors(s))){
        s.secondW=0;s.secondX=0;
      }
    }
    return s;
  }
  const overlapDoors=s=>s.secondX<s.gateX+s.gateW-1e-8&&s.gateX<s.secondX+s.secondW-1e-8;
  function dividerDoors(s){
    return ['gate','second'].filter(k=>s[k+'W']>0)
      .map(k=>({x:s[k+'X'],w:s[k+'W'],h:s[k+'H']})).sort((a,b)=>a.x-b.x);
  }
  const within=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  function roomError(room,translate=key=>key){
    const {totalLength,width,height,reception}=room;
    if(!Object.keys(roomConfig()).every(k=>Number.isInteger(room[k])))return translate('whole');
    if(!within(totalLength,4000,100000)||!within(width,3000,100000)||!within(height,2100,8000))
      return translate('roomRange');
    if(!within(reception,1000,totalLength-2000))return translate('minShop');
    for(const key of doors){
      const x=room[key+'X'],w=room[key+'W'];
      if(!within(room[key+'H'],300,height))return translate('doorHeight',{door:translate(key)});
      if(key==='second'&&w===0&&within(x,0,100000))continue;
      if(!Number.isFinite(w)||w<300)return translate('doorWidth',{door:translate(key)});
      if(!within(x,0,width-w)){
        return translate('doorOutside',{door:translate(key),width});
      }
    }
    if(room.secondW&&overlapDoors(room))return translate('doorOverlap');
    return '';
  }
  // Files without a unit marker predate the move to mm. Never scale a marked file twice.
  function normalizeLayout(layout){
    if(!layout?.room || typeof layout.room!=='object' || Array.isArray(layout.room) ||
       !layout.placements || typeof layout.placements!=='object' ||
       Array.isArray(layout.placements))return null;
    if(layout.unit!==undefined)return layout.unit==='mm'?layout:null;
    const copy=structuredClone(layout);
    const asMM=n=>Number.isFinite(n)?Math.round(n*1000):NaN;
    for(const key of Object.keys(roomConfig())){
      if(Object.hasOwn(copy.room,key))copy.room[key]=asMM(copy.room[key]);
    }
    if(Array.isArray(copy.equipment)){
      for(const item of copy.equipment){
        if(!item||typeof item!=='object')return null;
        for(const k of ['length','depth','height'])item[k]=asMM(item[k]);
      }
    }
    for(const p of Object.values(copy.placements)){
      if(!p||typeof p!=='object')return null;
      p.x=asMM(p.x);
    }
    return {...copy,unit:'mm'};
  }
  function valid(input){
    const layout=normalizeLayout(input);
    if(!layout?.room||roomError(roomConfig(layout.room)))return false;
    const {width}=roomConfig(layout.room);
    const items=layout.equipment===undefined?original:layout.equipment;
    const pos=layout.placements;
    if(!Array.isArray(items)||!pos||typeof pos!=='object'||Array.isArray(pos)||
       Object.keys(pos).length!==items.length)return false;
    const seen=new Set();
    return items.every(m=>{
      if(!m||!Number.isSafeInteger(m.id)||m.id<1||seen.has(m.id)||
         typeof m.name!=='string'||!Object.hasOwn(templates,m.name)||
         typeof m.label!=='string'||!m.label.trim()||m.label.length>80||
         ![m.length,m.depth,m.height].every(Number.isInteger)||
         !within(m.length,10,100000)||!within(m.depth,10,100000)||!within(m.height,10,8000))return false;
      seen.add(m.id);
      const p=pos[m.id];
      return Number.isInteger(p?.x)&&within(p.x,0,width)&&(p.zone===undefined||p.zone==='reception'||p.zone==='workshop')&&within(p.position,0,1)&&Number.isInteger(p.turns)&&
        within(p.turns,0,3)&&(p.placed===undefined||typeof p.placed==='boolean');
    });
  }
  function footprint(m,turns){
    const alongZ=!!templates[m.name].alongZ;
    const vertical=turns%2?!alongZ:alongZ;
    return {...m,alongZ,turns,w:vertical?m.depth:m.length,d:vertical?m.length:m.depth};
  }
  const intersects=(a,b)=>a.x<b.x+b.w-1e-8&&b.x<a.x+a.w-1e-8&&a.z<b.z+b.d-1e-8&&b.z<a.z+a.d-1e-8;
  function bounds(s,zone){
    return zone==='reception'?{start:0,length:s.reception}:{start:s.reception,length:s.totalLength-s.reception};
  }
  function fits(m,s){
    return m.w<=s.width+1e-8&&m.d<=bounds(s,m.zone).length+1e-8&&m.height<=s.height+1e-8;
  }
  function freeSpot(m,s,others,turns=0){
    const zone=m.zone??'workshop',front=zone==='reception';
    const {start,length}=bounds(s,zone);
    const obstacles=[...others.filter(o=>(o.zone??'workshop')===zone),
      ...dividerDoors(s).map(({x,w})=>({x,w,z:s.reception-(front ? 650 : 0),d:650})),
      front?{x:s.frontX,w:s.frontW,z:0,d:650}:{x:s.rearX,w:s.rearW,z:s.totalLength-650,d:650}];
    for(const gap of [100,0]){
      const edges=(a,b,start)=>[start,...new Set(obstacles.map(o=>o[a]+o[b]+gap))].sort((a,b)=>a-b);
      const xs=edges('x','w',gap),zs=edges('z','d',start+gap);
      for(const angle of [turns,(turns+1)%4]){
        const item=footprint(m,angle);
        if(!fits(item,s))continue;
        for(const z of zs){
          if(z+item.d>start+length+1e-8)break;
          for(const x of xs){
            if(x+item.w>s.width+1e-8)break;
            const candidate={...item,x,z,zone};
            if(!obstacles.some(o=>intersects(candidate,o)))return candidate;
          }
        }
      }
    }
  }
  // Version 1 extends the existing project layout with the current camera.
  // Unversioned layouts include the original metre-based archives.
  const roomKeys=Object.keys(roomConfig());
  function projectFile(layout,view){
    return {format:'top-studio-room',version:1,unit:'mm',room:layout.room,
      equipment:layout.equipment,placements:layout.placements,view};
  }
  function parseProject(text){
    const data=JSON.parse(text.replace(/^\uFEFF/,''));
    if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid');
    if('format' in data||'version' in data){
      if(data.format!=='top-studio-room'||data.version!==1)throw Error('version');
      if(data.unit!=='mm'||!data.view)throw Error('invalid');
    }
    const layout=normalizeLayout(data);
    if(!layout||!valid(layout))throw Error('invalid');
    if(data.unit==='mm'&&(!data.equipment||!roomKeys.every(k=>Object.hasOwn(data.room,k))))throw Error('invalid');
    if(!roomKeys.some(k=>Object.hasOwn(layout.room,k)))throw Error('invalid');
    const view=data.view??{topView:true,angle:1.03,tilt:.58,zoom:1,fullDivider:true};
    if(typeof view.topView!=='boolean'||typeof view.fullDivider!=='boolean'||
       !Number.isFinite(view.angle)||!within(view.tilt,.24,1.25)||!within(view.zoom,.65,2.6))throw Error('invalid');
    // Import only fields used by the planner, never foreign widget state or markup.
    const config=roomConfig(layout.room);
    const room=Object.fromEntries(roomKeys.map(k=>[k,config[k]]));
    const equipment=(layout.equipment??original).map(({id,name,label,length,depth,height,customLabel})=>
      ({id,name,label,length,depth,height,...(customLabel===true?{customLabel:true}:{})}));
    const placements={};
    for(const {id} of equipment){
      const {x,position,turns,zone,placed}=layout.placements[id];
      placements[id]={x,position,turns,...(zone==='reception'?{zone}:{}),...(placed===false?{placed}:{})};
    }
    const {topView,angle,tilt,zoom,fullDivider}=view;
    const project=projectFile({room,equipment,placements},{topView,angle,tilt,zoom,fullDivider});
    if(['en','kk','ru'].includes(data.language))project.language=data.language;
    return project;
  }
  return {projectFile,parseProject,normalizeLayout,templates,original,initialPositions,doors,centeredX,dividerDoors,bounds,roomConfig,roomError,valid,footprint,intersects,fits,freeSpot};
})();
if(typeof module!=='undefined')module.exports=StudioModel;
