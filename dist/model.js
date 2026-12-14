'use strict';
// Shared by the browser, the portable viewer and the Node save endpoint. Units are metres.
const StudioModel = (() => {
  const templates = {
    laser:     {label:'CO₂-лазер',length:2.05,depth:1.50,height:1.10},
    printer:   {label:'Рулонный принтер',length:2.15,depth:.80,height:1.25,alongZ:true},
    laminator: {label:'Ручной ламинатор',length:1.65,depth:.65,height:1.15,alongZ:true},
    table:     {label:'Монтажный стол',length:2.50,depth:1.30,height:.90,alongZ:true},
    uvPrinter: {label:'УФ-принтер',length:1.30,depth:1.05,height:1.397},
    plotter:   {label:'Режущий плоттер',length:1.75,depth:.65,height:1.15},
    rack:      {label:'Стеллаж',length:1.20,depth:.50,height:2},
    desk:      {label:'Компьютерный стол',length:1.4,depth:.7,height:.75},
    chair:     {label:'Компьютерное кресло',length:.65,depth:.65,height:1.15},
    custom:    {label:'Свой предмет',length:1,depth:.60,height:.90}
  };
  // The original layouts contained only five numbered placements.
  const original=['laser','printer','laminator','table','uvPrinter'].map((name,i)=>{
    const {label,length,depth,height}=templates[name];
    return {id:i+1,name,label,length,depth,height};
  });
  const fallback=[[.6,.87],[5,.12],[4.9,.62],[2.25,.40],[1.75,.03]];
  const initialPositions=Object.fromEntries(fallback.map(([x,position],i)=>[i+1,{x,position,turns:0}]));
  const doors=['front','gate','second','rear'];
  const round=n=>Math.round(n*1000)/1000;
  const centeredX=(x,w,opening)=>round(x+(w-opening)/2);
  function roomConfig(room={}){
    const width=room.width??6.5;
    const s={totalLength:11.6,width,reception:2.4,height:2.6,
      gateX:.25,gateW:.88,gateH:2.02,frontX:round(width*.38),frontW:round(width*.29),frontH:2.02,
      rearX:round(width*.64),rearW:round(Math.min(.86,width*.24)),rearH:2.02,
      secondW:.9,secondH:2.02,...room};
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
  function roomError(room){
    const {totalLength,width,height,reception}=room;
    if(!within(totalLength,4,100)||!within(width,3,100)||!within(height,2.1,8))
      return 'Проверь длину, ширину и высоту помещения.';
    if(!within(reception,1,totalLength-2+1e-8))return 'Оставь для цеха не менее 2 м длины.';
    for(const key of doors){
      const x=room[key+'X'],w=room[key+'W'];
      const title={gate:'Дверь в цех',front:'Вход',rear:'Задний проём',second:'Второй вход'}[key];
      if(!within(room[key+'H'],.3,height))return title+' — высота должна быть от 0,3 м до высоты потолка.';
      if(key==='second'&&w===0&&within(x,0,100))continue;
      if(!within(w,.3,width)||!within(x,0,width-w+1e-8)){
        return title+' выходит за стену. Сумма отступа и ширины должна быть не больше '+width.toLocaleString('ru-RU')+' м.';
      }
    }
    if(room.secondW&&overlapDoors(room))return 'Два проёма в перегородке пересекаются. Измени ширину или отступ.';
    return '';
  }
  function valid(layout){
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
         !within(m.length,.01,100)||!within(m.depth,.01,100)||!within(m.height,.01,8))return false;
      seen.add(m.id);
      const p=pos[m.id];
      return within(p?.x,0,width)&&(p.zone===undefined||p.zone==='reception'||p.zone==='workshop')&&within(p.position,0,1)&&Number.isInteger(p.turns)&&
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
      ...dividerDoors(s).map(({x,w})=>({x,w,z:s.reception-(front ? .65 : 0),d:.65})),
      front?{x:s.frontX,w:s.frontW,z:0,d:.65}:{x:s.rearX,w:s.rearW,z:s.totalLength-.65,d:.65}];
    for(const gap of [.10,0]){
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
  return {templates,original,initialPositions,doors,centeredX,dividerDoors,bounds,roomConfig,roomError,valid,footprint,intersects,fits,freeSpot};
})();
if(typeof module!=='undefined')module.exports=StudioModel;
