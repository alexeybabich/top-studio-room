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
    custom:    {label:'Свой предмет',length:1,depth:.60,height:.90}
  };
  // The original layouts contained only five numbered placements.
  const original=['laser','printer','laminator','table','uvPrinter'].map((name,i)=>{
    const {label,length,depth,height}=templates[name];
    return {id:i+1,name,label,length,depth,height};
  });
  const fallback=[[.6,.87],[5,.12],[4.9,.62],[2.25,.40],[1.75,.03]];
  const initialPositions=Object.fromEntries(fallback.map(([x,position],i)=>[i+1,{x,position,turns:0}]));
  const doors=['gate','front','rear'];
  const round=n=>Math.round(n*1000)/1000;
  function roomConfig(room={}){
    const width=room.width??6.5;
    return {totalLength:11.6,width,reception:2.4,height:2.6,
      gateX:.25,gateW:.88,frontX:round(width*.38),frontW:round(width*.29),
      rearX:round(width*.64),rearW:round(Math.min(.86,width*.24)),...room};
  }
  const within=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  function roomError(room){
    const {totalLength,width,height,reception}=room;
    if(!within(totalLength,4,100)||!within(width,3,100)||!within(height,2.1,8))
      return 'Проверь длину, ширину и высоту помещения.';
    if(!within(reception,1,totalLength-2+1e-8))return 'Оставь для цеха не менее 2 м длины.';
    for(const key of doors){
      const x=room[key+'X'],w=room[key+'W'];
      if(!within(w,.3,width)||!within(x,0,width-w+1e-8)){
        const title={gate:'Дверь в цех',front:'Вход',rear:'Задний проём'}[key];
        return title+' выходит за стену. Сумма отступа и ширины должна быть не больше '+width.toLocaleString('ru-RU')+' м.';
      }
    }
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
      return within(p?.x,0,width)&&within(p.position,0,1)&&Number.isInteger(p.turns)&&
        within(p.turns,0,3)&&(p.placed===undefined||typeof p.placed==='boolean');
    });
  }
  function footprint(m,turns){
    const alongZ=!!templates[m.name].alongZ;
    const vertical=turns%2?!alongZ:alongZ;
    return {...m,alongZ,turns,w:vertical?m.depth:m.length,d:vertical?m.length:m.depth};
  }
  const intersects=(a,b)=>a.x<b.x+b.w-1e-8&&b.x<a.x+a.w-1e-8&&a.z<b.z+b.d-1e-8&&b.z<a.z+a.d-1e-8;
  function fits(m,s){
    return m.w<=s.width+1e-8&&m.d<=s.length+1e-8&&m.height<=s.height+1e-8;
  }
  function freeSpot(m,s,others,turns=0){
    // Search at obstacle edges, first with a gap, then allow flush placement.
    const obstacles=[...others,{x:s.gateX,w:s.gateW,z:s.reception,d:.65},
      {x:s.rearX,w:s.rearW,z:s.totalLength-.65,d:.65}];
    for(const gap of [.10,0]){
      const edges=(a,b,start)=>[start,...new Set(obstacles.map(o=>o[a]+o[b]+gap))].sort((a,b)=>a-b);
      const xs=edges('x','w',gap),zs=edges('z','d',s.reception+gap);
      for(const angle of [turns,(turns+1)%4]){
        const item=footprint(m,angle);
        if(!fits(item,s))continue;
        for(const z of zs){
          if(z+item.d>s.totalLength+1e-8)break;
          for(const x of xs){
            if(x+item.w>s.width+1e-8)break;
            const candidate={...item,x,z};
            if(!obstacles.some(o=>intersects(candidate,o)))return candidate;
          }
        }
      }
    }
  }
  return {templates,original,initialPositions,doors,roomConfig,roomError,valid,footprint,intersects,fits,freeSpot};
})();
if(typeof module!=='undefined')module.exports=StudioModel;
