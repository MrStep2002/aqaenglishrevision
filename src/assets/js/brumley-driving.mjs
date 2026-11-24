// Flat-ground driving, independent of graphics. Units are metres and seconds.
export const TAU = Math.PI * 2;
export const ROAD_HALF_WIDTH = 7;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const WAYPOINTS = [[0,0],[0,-160],[-60,-280],[-180,-320],[-310,-270],[-350,-120],[-320,20],[-230,90],[-220,220],[-110,300],[40,300],[170,230],[220,100],[200,-40],[140,-100],[80,-60],[70,120],[0,160]];
const catmull = (a,b,c,d,t) => .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);

export function makeRoute(count = 900) {
  const points=[], n=WAYPOINTS.length;
  for(let i=0;i<count;i++){
    const f=i/count*n,k=Math.floor(f),t=f-k,vertices=[-1,0,1,2].map(o=>WAYPOINTS[(k+o+n)%n]);
    points.push({x:catmull(...vertices.map(p=>p[0]),t),z:catmull(...vertices.map(p=>p[1]),t)});
  }
  let length=0;
  points.forEach((p,i)=>{
    const q=points[(i+1)%count];p.s=length;p.length=Math.hypot(q.x-p.x,q.z-p.z);
    p.tx=(q.x-p.x)/p.length;p.tz=(q.z-p.z)/p.length;p.nx=-p.tz;p.nz=p.tx;
    p.heading=Math.atan2(p.tz,p.tx);length+=p.length;
  });
  return {points,length,halfWidth:ROAD_HALF_WIDTH};
}

export function routeAt(route,distance,offset=0){
  const s=((distance%route.length)+route.length)%route.length;
  let low=0,high=route.points.length-1;
  while(low<high){const m=Math.ceil((low+high)/2);if(route.points[m].s<=s)low=m;else high=m-1;}
  const p=route.points[low],f=(s-p.s)/p.length;
  return {x:p.x+p.tx*p.length*f+p.nx*offset,z:p.z+p.tz*p.length*f+p.nz*offset,
    heading:p.heading,tx:p.tx,tz:p.tz,nx:p.nx,nz:p.nz,index:low,s};
}

export function closestRoad(route,x,z,hint){
  const points=route.points,count=hint===undefined?points.length:81,first=hint===undefined?0:hint-40;
  let result,best=Infinity;
  for(let j=0;j<count;j++){
    const index=(first+j+points.length)%points.length,p=points[index];
    const f=clamp(((x-p.x)*p.tx+(z-p.z)*p.tz)/p.length,0,1),px=p.x+p.tx*p.length*f,pz=p.z+p.tz*p.length*f;
    const distance=(x-px)**2+(z-pz)**2;
    if(distance<best){best=distance;result={x:px,z:pz,index,s:(p.s+p.length*f)%route.length,nx:p.nx,nz:p.nz,
      heading:p.heading,offset:(x-px)*p.nx+(z-pz)*p.nz};}
  }
  return result;
}

export function createCar(route,distance=0,offset=-2.2){
  const p=routeAt(route,distance,offset);
  return {x:p.x,z:p.z,heading:p.heading,vx:0,vz:0,forward:0,slip:0,steering:0,
    roadIndex:p.index,roadS:p.s,progress:distance,odometer:0,wheelRotation:0,
    collision:0,brake:0,offRoad:false,yawRate:0};
}

export function stepCar(car,input,seconds,route){
  const dt=clamp(seconds,0,1/30);if(!dt)return;
  const steering=clamp(input.steer||0,-1,1),throttle=clamp(input.throttle||0,0,1),brake=clamp(input.brake||0,0,1);
  const handbrake=Boolean(input.handbrake),cos=Math.cos(car.heading),sin=Math.sin(car.heading);
  car.steering=damp(car.steering,steering,9,dt);car.brake=brake;
  let forward=car.vx*cos+car.vz*sin,sideways=-car.vx*sin+car.vz*cos;
  const power=10*clamp(input.powerScale||1,1,1.12)*(1-Math.max(0,forward)/40),drag=.12*forward+.003*forward*Math.abs(forward);
  let acceleration=throttle*power-drag;
  if(brake)acceleration-=forward>.6?brake*16:brake*3.4;
  if(handbrake)acceleration-=Math.sign(forward)*Math.min(Math.abs(forward)/Math.max(dt,.001),6);
  if(car.offRoad)acceleration-=forward*.85;
  forward=clamp(forward+acceleration*dt,-4,26);
  if(!throttle&&!brake&&Math.abs(forward)<.035)forward=0;
  const grip=(input.grip||8.2)*(handbrake?.19:1)*(car.offRoad?.55:1);
  sideways*=Math.exp(-grip*dt);
  car.yawRate=car.steering*1.55*clamp(forward/7,-1,1)/(1+Math.abs(forward)/28)*(handbrake?1.3:1);
  car.heading=wrapAngle(car.heading+car.yawRate*dt);
  car.vx=forward*cos-sideways*sin;car.vz=forward*sin+sideways*cos;
  car.x+=car.vx*dt;car.z+=car.vz*dt;car.forward=forward;car.slip=sideways;
  car.odometer+=Math.hypot(car.vx,car.vz)*dt;car.wheelRotation+=forward*dt/.39;
  car.collision=Math.max(0,car.collision-dt*2.5);
  const road=closestRoad(route,car.x,car.z,car.roadIndex);
  let change=road.s-car.roadS;if(change>route.length/2)change-=route.length;if(change<-route.length/2)change+=route.length;
  car.progress+=change;car.roadS=road.s;car.roadIndex=road.index;
  car.offRoad=Math.abs(road.offset)>route.halfWidth-.5;
  const boundary=route.halfWidth+.6;
  if(Math.abs(road.offset)>boundary){
    const direction=Math.sign(road.offset),penetration=Math.abs(road.offset)-boundary;
    car.x-=road.nx*penetration*direction;car.z-=road.nz*penetration*direction;
    const outward=(car.vx*road.nx+car.vz*road.nz)*direction;
    if(outward>0){car.vx-=road.nx*outward*direction*1.3;car.vz-=road.nz*outward*direction*1.3;car.collision=Math.min(1,outward/7);}
  }
}

export function trafficInput(car,route,offset=2,cruise=12.5){
  const look=9+Math.abs(car.forward)*.7,ahead=routeAt(route,car.roadS+look,offset),later=routeAt(route,car.roadS+look+14,offset);
  const angle=wrapAngle(Math.atan2(ahead.z-car.z,ahead.x-car.x)-car.heading);
  const desired=cruise*(1-Math.min(.5,Math.abs(wrapAngle(later.heading-ahead.heading))*.9));
  return {steer:clamp(angle*2.3,-1,1),throttle:car.forward<desired?1:.12,brake:car.forward>desired+1.8?.4:0};
}

export function bumpCars(a,b){
  // Three overlapping circles form each car's long footprint. This keeps
  // bumpers apart without blocking cars that pass side by side.
  let contact=null;
  for(const ax of[-1.2,0,1.2])for(const bx of[-1.2,0,1.2]){
    const dx=b.x+Math.cos(b.heading)*bx-a.x-Math.cos(a.heading)*ax;
    const dz=b.z+Math.sin(b.heading)*bx-a.z-Math.sin(a.heading)*ax;
    const distance=Math.hypot(dx,dz);
    if(distance<1.8&&(!contact||distance<contact.distance))contact={dx,dz,distance};
  }
  if(!contact)return false;
  const distance=Math.max(.001,contact.distance);
  const nx=contact.distance>.001?contact.dx/distance:Math.cos(a.heading);
  const nz=contact.distance>.001?contact.dz/distance:Math.sin(a.heading);
  const overlap=(1.8-distance)*.5;
  a.x-=nx*overlap;a.z-=nz*overlap;b.x+=nx*overlap;b.z+=nz*overlap;
  const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
  if(closing>0){a.vx-=nx*closing*.6;a.vz-=nz*closing*.6;b.vx+=nx*closing*.6;b.vz+=nz*closing*.6;}
  a.collision=b.collision=.55;return true;
}
