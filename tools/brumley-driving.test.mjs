import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoute,routeAt,closestRoad,createCar,stepCar,trafficInput,bumpCars,wrapAngle} from '../src/assets/js/brumley-driving.mjs';
const route=makeRoute();
const advance=(car,input,seconds,dt=1/120)=>{for(let i=0;i<Math.round(seconds/dt);i++)stepCar(car,input,dt,route);};

test('the town circuit closes in both directions and its road normals remain perpendicular',()=>{
  assert(route.length>2000&&route.length<3500);
  for(const d of[-20,0,100,route.length-1]){
    const a=routeAt(route,d),b=routeAt(route,d+route.length);
    assert(Math.hypot(a.x-b.x,a.z-b.z)<1e-8);
    assert(Math.abs(a.tx*a.nx+a.tz*a.nz)<1e-10);
  }
});
test('holding the accelerator builds speed, coasting preserves momentum and braking slows the car',()=>{
  const car=createCar(route,0,0);advance(car,{throttle:1},3);
  assert(car.forward>10);const speed=car.forward,travelled=car.odometer;
  advance(car,{},.5);assert(car.forward>speed*.8&&car.forward<speed);assert(car.odometer>travelled);
  advance(car,{brake:1},.6);assert(car.forward<speed*.5);
});
test('continuous steering produces an arc, with a gradual steering response',()=>{
  const car=createCar(route,0,0);advance(car,{throttle:1},1.5);const before=car.heading;
  stepCar(car,{steer:1,throttle:1},1/120,route);assert(car.steering>0&&car.steering<.2);
  advance(car,{steer:.6,throttle:1},.8);
  assert(Math.abs(wrapAngle(car.heading-before))>.25);
  assert(Math.abs(closestRoad(route,car.x,car.z,car.roadIndex).offset)>.4);
});
test('the handbrake releases lateral grip and produces more slide',()=>{
  const a=createCar(route,0,0);a.forward=12;a.vx=Math.cos(a.heading)*12;a.vz=Math.sin(a.heading)*12;
  const b=structuredClone(a);
  advance(a,{steer:.65,throttle:.3},.65);advance(b,{steer:.65,throttle:.3,handbrake:true},.65);
  assert(Math.abs(b.slip)>Math.abs(a.slip)*1.25);
});
test('driving is consistent at 60 and 120 simulation steps per second',()=>{
  const a=createCar(route,0,0),b=structuredClone(a);
  advance(a,{throttle:1,steer:.12},3,1/120);advance(b,{throttle:1,steer:.12},3,1/60);
  assert(Math.hypot(a.x-b.x,a.z-b.z)<.3);
  assert(Math.abs(a.forward-b.forward)<.1);
});
test('roadside collisions keep the motorcar out of buildings and reverse remains available',()=>{
  const car=createCar(route,0,7.3);car.heading+=Math.PI/2;
  advance(car,{throttle:1},2);
  assert(Math.abs(closestRoad(route,car.x,car.z,car.roadIndex).offset)<7.9);
  const reverse=createCar(route,0,0);advance(reverse,{brake:1},1);
  assert(reverse.forward<-.5);assert(reverse.progress<0);
});
test('traffic can complete a circuit without leaving the road',()=>{
  const car=createCar(route,0,2.3);let maxOffset=0;
  for(let i=0;i<120*250;i++){
    stepCar(car,trafficInput(car,route,2.3,13),1/120,route);
    maxOffset=Math.max(maxOffset,Math.abs(closestRoad(route,car.x,car.z,car.roadIndex).offset));
  }
  assert(car.progress>route.length);assert(maxOffset<route.halfWidth-1.2);
});
test('vehicle contact separates the cars and transfers their closing momentum',()=>{
  const a=createCar(route,0,0),b=createCar(route,.8,0);a.vx=5;b.vx=0;a.x=0;a.z=0;b.x=1;b.z=0;
  assert.equal(bumpCars(a,b),true);assert(Math.hypot(a.x-b.x,a.z-b.z)>=1.74);assert(a.vx<5&&b.vx>0);
});
test('collectible positions fit across the road around the whole circuit',()=>{
  for(let s=0;s<route.length;s+=17)for(const offset of[-4.1,0,4.1]){
    const p=routeAt(route,s,offset),near=closestRoad(route,p.x,p.z,p.index);
    assert(Math.abs(near.offset)<4.2);
  }
});

test('front-to-back vehicle contact happens at the bumpers, not at the centres',()=>{
  const a=createCar(route),b=createCar(route);a.heading=b.heading=0;a.x=0;a.z=0;b.x=3.5;b.z=0;
  assert.equal(bumpCars(a,b),true);assert(b.x-a.x>4.1);
  const side=createCar(route);side.heading=0;side.x=0;side.z=2.2;
  a.x=0;a.z=0;assert.equal(bumpCars(a,side),false);
});
test('a stationary car at the start never reports a road distance equal to a full lap',()=>{
  const car=createCar(route);for(let i=0;i<20;i++)stepCar(car,{},1/120,route);
  assert(car.roadS>=0&&car.roadS<route.length);
});

test('the touring car accelerates past 45 mph and settles near 50 mph on a clear straight',()=>{
  const coordinates=[...Array.from({length:100},(_,i)=>[0,-i*100]),...Array.from({length:100},(_,i)=>[1000,-9900+i*100])];
  let length=0;
  const points=coordinates.map(([x,z],i)=>{
    const [nextX,nextZ]=coordinates[(i+1)%coordinates.length],segment=Math.hypot(nextX-x,nextZ-z);
    const tx=(nextX-x)/segment,tz=(nextZ-z)/segment;
    const point={x,z,s:length,length:segment,tx,tz,nx:-tz,nz:tx,heading:Math.atan2(tz,tx)};
    length+=segment;return point;
  });
  const straight={length,halfWidth:7,points},car=createCar(straight,500,0);
  for(let i=0;i<120*8;i++)stepCar(car,{throttle:1},1/120,straight);
  assert(car.forward*2.23694>45,'The car should reach an appreciably higher speed promptly.');
  for(let i=0;i<120*22;i++)stepCar(car,{throttle:1},1/120,straight);
  assert(car.forward*2.23694>49&&car.forward*2.23694<53);
});
