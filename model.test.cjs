const {test} = require('node:test');
const assert = require('node:assert/strict');
const model = require('./dist/model.js');

test('original placements and independent copies round-trip', () => {
  const old = {unit:'mm',room:{reception:2400,height:2600},placements:structuredClone(model.initialPositions)};
  assert.ok(model.valid(old));
  const next = {...old,equipment:structuredClone(model.original)};
  next.equipment.push({...next.equipment[1],id:6,length:1700});
  next.placements[6]={x:1000,position:.1,turns:1};
  assert.ok(model.valid(JSON.parse(JSON.stringify(next))));
  assert.equal(next.equipment[1].length,2150);
  next.equipment[5].id=2;
  assert.equal(model.valid(next),false);
  next.equipment.pop();
  assert.equal(model.valid(next),false);
  assert.ok(model.valid({unit:old.unit,room:old.room,placements:{},equipment:[]}));
});

test('all openings stay inside the room', () => {
  for(const key of model.doors){
    const room=model.roomConfig({[key+'X']:5500,[key+'W']:1000});
    assert.equal(model.roomError(room),'');
    room[key+'X']+=1;
    assert.ok(model.roomError(room));
  }
});

test('second doorway aligns with the entrance and can be hidden', () => {
  const s=model.roomConfig();
  assert.equal(model.dividerDoors(s).length,2);
  assert.equal(s.secondW,s.frontW);
  assert.equal(s.secondX,s.frontX);
  const custom=model.roomConfig({frontX:2000,frontW:2150});
  assert.equal(custom.secondW,2150);
  assert.equal(custom.secondX,2000);
  assert.equal(model.roomConfig({...custom,secondW:1250}).secondW,1250);
  assert.equal(model.roomError({...s,secondW:2300}),'');
  assert.ok(model.roomError({...s,secondW:4100}));
  assert.ok(Math.abs(s.frontX+s.frontW/2-s.secondX-s.secondW/2)<=.5);
  for(const key of model.doors)assert.ok(model.roomError({...s,[key+'H']:s.height+1}));
  assert.ok(model.roomError({...s,secondX:s.gateX}));
  assert.equal(model.dividerDoors({...s,secondW:0}).length,1);
  const old=model.roomConfig({gateX:3000,gateW:1000});
  assert.equal(model.roomError(old),'');
  assert.equal(old.secondW,0);
});

test('reception furniture stays in its zone and leaves both entrances free', () => {
  const room=model.roomConfig(),others=[];
  for(const name of ['desk','chair']){
    const item=model.freeSpot({...model.templates[name],name,zone:'reception'},room,others);
    assert.ok(item&&item.z>=0&&item.z+item.d<=room.reception);
    assert.ok(!others.some(o=>model.intersects(item,o)));
    for(const {x,w} of model.dividerDoors(room)){
      assert.ok(!model.intersects(item,{x,w,z:room.reception-650,d:650}));
    }
    assert.ok(!model.intersects(item,{x:room.frontX,w:room.frontW,z:0,d:650}));
    others.push(item);
  }
  assert.equal(model.fits({...others[0],d:3000},room),false);
  assert.equal(model.fits({...others[0],zone:'workshop',d:3000},room),true);
});

test('placement respects other machines, doors, rotations and height', () => {
  const room={...model.roomConfig(),length:9200};
  const occupied=[];
  for(const [name,t] of Object.entries(model.templates)){
    const item=model.freeSpot({...t,name},room,occupied);
    assert.ok(item&&model.fits(item,room));
    assert.ok(!occupied.some(other=>model.intersects(item,other)));
    assert.ok(!model.intersects(item,{x:room.gateX,z:room.reception,w:room.gateW,d:650}));
    const rotated=model.footprint(item,(item.turns+1)%4);
    assert.equal(rotated.w,item.d);
    assert.equal(rotated.d,item.w);
    occupied.push(item);
  }
  assert.equal(model.freeSpot({...occupied[0],height:3000},room,[]),undefined);
  assert.equal(model.freeSpot(occupied[0],room,[{x:0,z:room.reception,w:room.width,d:room.length}]),undefined);
});

test('legacy plans convert once and keep relative placement and rotation', () => {
  const archived=require('./layouts/2026-12-08T23-40-45.json');
  assert.ok(model.valid(archived));
  const layout=model.normalizeLayout(archived);
  assert.equal(layout.unit,'mm');
  assert.equal(layout.room.reception,2400);
  assert.equal(layout.placements[1].x,188);
  assert.equal(layout.placements[1].position,archived.placements[1].position);
  assert.equal(layout.placements[2].turns,archived.placements[2].turns);
  assert.deepEqual(model.normalizeLayout(layout),layout);
  const old={room:{width:6.5,frontW:1.885,secondW:0},placements:{1:{x:.05,position:.5,turns:1}},
    equipment:[{id:1,name:'uvPrinter',label:'UV',length:1.3,depth:1.05,height:1.397}]};
  const next=model.normalizeLayout(old);
  assert.ok(model.valid(next));
  assert.deepEqual(next.room,{width:6500,frontW:1885,secondW:0});
  assert.equal(next.equipment[0].height,1397);
  assert.equal(next.placements[1].x,50);
  assert.equal(old.room.width,6.5);
  assert.ok(!model.valid({...next,unit:'unknown'}));
});

test('millimetre increments in room, openings and equipment survive JSON export', () => {
  const data=structuredClone(require('./dist/layout.json'));
  assert.equal(data.unit,'mm');
  assert.ok(model.valid(data));
  const room=model.roomConfig();
  assert.equal(model.centeredX(2000,1885,1200),2343);
  for(const key of Object.keys(room)){
    assert.equal(model.roomError({...room,[key]:room[key]+1}),'');
    assert.ok(model.roomError({...room,[key]:room[key]+0.5}));
  }
  data.equipment[0].length+=1;
  assert.ok(model.valid(JSON.parse(JSON.stringify(data))));
  data.equipment[0].length+=0.5;
  assert.ok(!model.valid(data));
});

test('all interface keys resolve in English, Kazakh and Russian',()=>{
  const fs=require('node:fs');
  const {tr,switchTo}=require('./dist/i18n.js');
  const html=fs.readFileSync(__dirname+'/dist/index.html','utf8');
  const script=fs.readFileSync(__dirname+'/dist/room.js','utf8');
  const keys=[...Object.keys(model.templates),
    ...Array.from(html.matchAll(/data-(?:i18n|aria-label|title)="(\w+)"/g),m=>m[1]),
    ...Array.from(script.matchAll(/(?:tr|showStatus)\('(\w+)'/g),m=>m[1])];
  assert.equal(tr('room'),'Room');
  assert.match(html,/value="en".*value="kk".*value="ru"/);
  for(const [language,unit] of [['en','mm'],['kk','мм'],['ru','мм']]){
    switchTo(language);
    for(const key of new Set(keys))assert.ok(tr(key,{name:'Test'}).trim(),key);
    const message=model.roomError({...model.roomConfig(),secondW:4200},tr);
    assert.ok(message.includes(tr('second'))&&message.includes('6500 '+unit));
    assert.equal(tr('unit'),unit);
  }
  assert.equal(switchTo('unknown'),'en');
});

test('JSON project restores a rotated view, hidden items and custom names',()=>{
  const layout=structuredClone(require('./dist/layout.json'));
  layout.equipment[0].label='Қабылдау </script> №1';
  layout.placements[1].placed=false;
  const view={topView:false,angle:1.97,tilt:.52,zoom:1.36,fullDivider:false};
  const file=model.projectFile(layout,view);
  assert.deepEqual(model.parseProject('\uFEFF'+JSON.stringify(file)),file);
  assert.deepEqual(model.parseProject(JSON.stringify(layout)).room,layout.room);
  const old=model.parseProject(JSON.stringify(require('./layouts/2026-12-08T23-40-45.json')));
  assert.equal(old.room.reception,2400);
  assert.equal(old.equipment.length,5);
  assert.equal(old.view.topView,true);
});

test('reject malformed, incomplete and incompatible workshop files',()=>{
  const data=model.parseProject(JSON.stringify(require('./dist/layout.json')));
  assert.throws(()=>model.parseProject('{'));
  for(const patch of [{version:2},{format:'foreign'},{unit:'cm'},{room:{}},{placements:{}},
    {room:{...data.room,gateX:-1}},{view:{...data.view,zoom:0}},
    {equipment:[...data.equipment,data.equipment[0]]},
    {placements:{...data.placements,1:{...data.placements[1],turns:4}}}]){
    assert.throws(()=>model.parseProject(JSON.stringify({...data,...patch})));
  }
});

test('export uses the active language without mutating template names or camera state',()=>{
  const i18n=require('./dist/i18n.js');
  const layout=structuredClone(require('./dist/layout.json'));
  layout.equipment=layout.equipment.map(item=>i18n.translateItem(item,layout.language??'ru','ru'));
  layout.language='ru';
  layout.equipment[5].label+=' · копия';
  layout.placements[6].placed=false;
  const input=model.parseProject(JSON.stringify(layout));
  const before=structuredClone(input);
  const labels={en:['Roll printer','Computer desk · copy'],kk:['Орамды принтер','Компьютер үстелі · көшірме'],ru:['Рулонный принтер','Компьютерный стол · копия']};
  for(const [code,[printer,desk]] of Object.entries(labels)){
    i18n.switchTo(code);
    const file=i18n.exportProject(input);
    assert.equal(file.language,code);
    assert.equal(file.equipment[1].label,printer);
    assert.equal(file.equipment[5].label,desk);
    assert.deepEqual(input,before);
    const imported=model.parseProject(JSON.stringify(file));
    assert.deepEqual(imported,file);
    for(const target of Object.keys(labels)){
      i18n.switchTo(target);
      const rows=imported.equipment.map(m=>i18n.translateItem(m,imported.language,'ru'));
      const next=i18n.exportProject({...imported,equipment:rows});
      assert.deepEqual([next.equipment[1].label,next.equipment[5].label],labels[target]);
      assert.deepEqual(next.placements,before.placements);
      assert.deepEqual(next.view,before.view);
      assert.deepEqual(rows,before.equipment);
    }
  }
  i18n.switchTo('en');
});

test('localized exports preserve custom labels and repeated copies of every template',()=>{
  const i18n=require('./dist/i18n.js');
  for(const [name,template] of Object.entries(model.templates)){
    for(const code of ['en','kk','ru']){
      i18n.switchTo(code);
      for(const depth of [0,1,2,7,12]){
        const original={name,label:i18n.templateLabel(name,depth,'ru')};
        const [row]=i18n.exportProject({equipment:[original]}).equipment;
        assert.ok(row.label.length<=80);
        if(!depth)assert.equal(row.label,i18n.tr(name));
        assert.deepEqual(i18n.translateItem(row,code,'ru'),original);
      }
      for(const label of ['Жұмыс үстелі 01',template.label,i18n.tr(name),template.label+' · копия A']){
        const custom={name,label,customLabel:true};
        const [row]=i18n.exportProject({equipment:[custom]}).equipment;
        assert.deepEqual(i18n.translateItem(row,code,'ru'),custom);
      }
    }
  }
  i18n.switchTo('en');
});
