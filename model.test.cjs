const {test} = require('node:test');
const assert = require('node:assert/strict');
const model = require('./dist/model.js');

test('original placements and independent copies round-trip', () => {
  const old = {room:{reception:2.4,height:2.6},placements:structuredClone(model.initialPositions)};
  assert.ok(model.valid(old));
  const next = {...old,equipment:structuredClone(model.original)};
  next.equipment.push({...next.equipment[1],id:6,length:1.7});
  next.placements[6]={x:1,position:.1,turns:1};
  assert.ok(model.valid(JSON.parse(JSON.stringify(next))));
  assert.equal(next.equipment[1].length,2.15);
  next.equipment[5].id=2;
  assert.equal(model.valid(next),false);
  next.equipment.pop();
  assert.equal(model.valid(next),false);
  assert.ok(model.valid({room:old.room,placements:{},equipment:[]}));
});

test('all openings stay inside the room', () => {
  for(const key of model.doors){
    const room=model.roomConfig({[key+'X']:5.5,[key+'W']:1});
    assert.equal(model.roomError(room),'');
    room[key+'X']+=.01;
    assert.ok(model.roomError(room));
  }
});

test('second doorway aligns with the entrance and can be hidden', () => {
  const s=model.roomConfig();
  assert.equal(model.dividerDoors(s).length,2);
  assert.ok(Math.abs(s.frontX+s.frontW/2-s.secondX-s.secondW/2)<.00051);
  for(const key of model.doors)assert.ok(model.roomError({...s,[key+'H']:s.height+.01}));
  assert.ok(model.roomError({...s,secondX:s.gateX}));
  assert.equal(model.dividerDoors({...s,secondW:0}).length,1);
  const old=model.roomConfig({gateX:3,gateW:1});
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
      assert.ok(!model.intersects(item,{x,w,z:room.reception-.65,d:.65}));
    }
    assert.ok(!model.intersects(item,{x:room.frontX,w:room.frontW,z:0,d:.65}));
    others.push(item);
  }
  assert.equal(model.fits({...others[0],d:3},room),false);
  assert.equal(model.fits({...others[0],zone:'workshop',d:3},room),true);
});

test('placement respects other machines, doors, rotations and height', () => {
  const room={...model.roomConfig(),length:9.2};
  const occupied=[];
  for(const [name,t] of Object.entries(model.templates)){
    const item=model.freeSpot({...t,name},room,occupied);
    assert.ok(item&&model.fits(item,room));
    assert.ok(!occupied.some(other=>model.intersects(item,other)));
    assert.ok(!model.intersects(item,{x:room.gateX,z:room.reception,w:room.gateW,d:.65}));
    const rotated=model.footprint(item,(item.turns+1)%4);
    assert.equal(rotated.w,item.d);
    assert.equal(rotated.d,item.w);
    occupied.push(item);
  }
  assert.equal(model.freeSpot({...occupied[0],height:3},room,[]),undefined);
  assert.equal(model.freeSpot(occupied[0],room,[{x:0,z:room.reception,w:room.width,d:room.length}]),undefined);
});
