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
