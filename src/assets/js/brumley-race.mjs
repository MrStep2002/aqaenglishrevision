import {routeAt,closestRoad,createCar,clamp,wrapAngle} from './brumley-driving.mjs?v=4';

export const PICKUP_RADIUS=2;
export const ANSWER_COLOURS=['#72d6db','#edc267','#c3a4ed'];

function shuffle(items,random){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}

// Answer order, driving line and distance are separate choices. A wrong word
// can sit in front of the correct one without making the last word always right.
export function makeAnswerCourse(route,clue,progress,distance=155,random=Math.random){
  const words=shuffle(clue.choices,random),offsets=shuffle([-4.1,0,4.1],random);
  const correct=words.indexOf(clue.answer);
  if(correct>0)offsets[correct-1]=clamp(offsets[correct]+(random()<.5?-.45:.45),-4.6,4.6);
  let ahead=progress+distance;
  return words.map((word,index)=>{
    if(index)ahead+=45+random()*15;
    return {...routeAt(route,ahead,offsets[index]),word,progress:ahead,offset:offsets[index],colour:ANSWER_COLOURS[index]};
  });
}

// Swept contact also catches a pickup when a fast frame crosses its centre.
export function crossesPickup(before,after,point,radius=PICKUP_RADIUS){
  const dx=after.x-before.x,dz=after.z-before.z,length=dx*dx+dz*dz;
  const t=length?clamp(((point.x-before.x)*dx+(point.z-before.z)*dz)/length,0,1):0;
  return Math.hypot(before.x+dx*t-point.x,before.z+dz*t-point.z)<=radius;
}

// Compare the first contact within a physics step, rather than always giving
// the player priority when two cars cross the same pickup in that step.
function pickupEntryTime(before,after,point,radius=PICKUP_RADIUS){
  const x=before.x-point.x,z=before.z-point.z,c=x*x+z*z-radius*radius;
  if(c<=0)return 0;
  const dx=after.x-before.x,dz=after.z-before.z,a=dx*dx+dz*dz;
  if(!a)return null;
  const b=2*(x*dx+z*dz),discriminant=b*b-4*a*c;
  if(discriminant<0)return null;
  const t=(-b-Math.sqrt(discriminant))/(2*a);
  return t>=0&&t<=1?t:null;
}
export function pickupContacts(beforePlayer,player,beforeRivals,rivals,pickups,hidden){
  const cars=[{before:beforePlayer,after:player,collector:'player'},
    ...rivals.map((car,index)=>({before:beforeRivals[index],after:car,collector:index}))];
  const contacts=[];
  pickups.forEach((point,index)=>{
    if(hidden.has(index))return;
    for(const car of cars){
      const time=pickupEntryTime(car.before,car.after,point);
      if(time!==null)contacts.push({index,collector:car.collector,time});
    }
  });
  return contacts.sort((a,b)=>a.time-b.time);
}
export function claimPickup(race,hidden,index,collector,word,answer){
  if(hidden.has(index))return null;
  hidden.add(index);
  if(word!==answer)return {correct:false,collector};
  const won=collector==='player'?playerClaimsAnswer(race):rivalClaimsAnswer(race,collector,word,answer);
  return won?{correct:true,collector}:null;
}

export function createRivals(route,progress=0){
  return [createCar(route,progress+6,2.6),createCar(route,progress-8,-1.8)];
}

// Bring a distant sleigh back into contention between parcels. Keeping it
// behind the player gives them a chance to read and reach the next answer.
export function regroupDistantRivals(route,progress,rivals){
  return rivals.map((car,index)=>Math.abs(car.progress-progress)>110
    ? createCar(route,progress-14-index*9,index?-2.6:2.6)
    : car);
}

export function createAnswerRace(){return {winner:null,claimedRivals:new Set()};}
export function rivalClaimsAnswer(race,index,word,answer){
  if(word!==answer||race.claimedRivals.has(index))return false;
  race.claimedRivals.add(index);
  if(race.winner!==null)return false;
  race.winner=index;return true;
}
export function playerClaimsAnswer(race){
  if(race.winner!==null)return false;
  race.winner='player';return true;
}

export function rivalInput(car,player,route,answers,answer,index=0,pace=1){
  const correct=answers.find(point=>point.word===answer);
  const distance=correct?correct.progress-car.progress:Infinity;
  const gap=player.progress-car.progress;
  const playerRoad=closestRoad(route,player.x,player.z,player.roadIndex);
  let offset=index?-2.4:2.4;
  if(distance>-5&&distance<210)offset=correct.offset;

  // Pass a car on the open road; contest its line as the answer approaches.
  if(Math.abs(gap)<7&&distance>85)offset=playerRoad.offset>0?-2.7:2.7;
  if(Math.abs(gap)<5&&distance>0&&distance<85){
    offset=clamp(offset*.78+(playerRoad.offset+(index?.7:-.7))*.22,-4.8,4.8);
  }
  const obstacle=answers.find(point=>point.word!==answer&&point.progress>car.progress-2
    &&point.progress-car.progress<48&&Math.abs(point.offset-offset)<2.2);
  if(obstacle)offset=obstacle.offset>0?-2.8:2.8;

  const speed=Math.abs(car.forward),look=7+speed*.58;
  const ahead=routeAt(route,car.roadS+look,offset),previewDistance=28+speed*.7;
  const now=routeAt(route,car.roadS),later=routeAt(route,car.roadS+previewDistance);
  const curvature=Math.abs(wrapAngle(later.heading-now.heading))/previewDistance;
  const cornerSpeed=Math.sqrt(5.8/Math.max(curvature,.0005));
  const cruise=clamp(22+gap*.085,16,24.2)*pace;
  const desired=Math.min(cruise,Math.max(8.5,cornerSpeed));
  const angle=wrapAngle(Math.atan2(ahead.z-car.z,ahead.x-car.x)-car.heading);
  return {steer:clamp(angle*2.7,-1,1),throttle:car.forward<desired?1:.08,
    brake:car.forward>desired+1.1?.55:0,powerScale:gap>6?1.1:1};
}

// Keep large, projected labels separate without making their road positions
// or answer order depend on which option is correct.
export function arrangeAnswerLabels(items,width,height,obstacles=[]){
  const top=84,bottom=Math.max(top+105,Math.min(height*.54,height-110));
  const placed=[];
  for(const item of [...items].sort((a,b)=>a.distance-b.distance)){
    const halfW=Math.min(item.width,width-24)/2,halfH=item.height/2;
    const left=halfW+12,right=width-halfW-12,first=top+halfH,last=bottom-halfH;
    const anchorX=clamp(item.x,left,right),anchorY=clamp(item.y,first,last);
    const xs=new Set([anchorX,left,right]),ys=new Set([anchorY,first,last]);
    // Include the usable strips immediately next to actual boxes. Equally
    // spaced rows can miss a whole strip just underneath a HUD element.
    for(const box of [...placed,...obstacles]){
      xs.add(clamp(box.left-halfW-8,left,right));xs.add(clamp(box.right+halfW+8,left,right));
      ys.add(clamp(box.top-halfH-8,first,last));ys.add(clamp(box.bottom+halfH+8,first,last));
    }
    const collides=(x,y,box)=>x+halfW+7>box.left&&x-halfW-7<box.right&&y+halfH+7>box.top&&y-halfH-7<box.bottom;
    let bestX=anchorX,bestY=anchorY,bestCost=Infinity;
    for(const x of xs)for(const y of ys){
      const collisions=placed.filter(box=>collides(x,y,box)).length*100000
        +obstacles.filter(box=>collides(x,y,box)).length*2000;
      const cost=collisions+Math.abs(y-anchorY)+Math.abs(x-anchorX)*.55;
      if(cost<bestCost){bestCost=cost;bestX=x;bestY=y;}
    }
    placed.push({...item,x:bestX,y:bestY,left:bestX-halfW,right:bestX+halfW,top:bestY-halfH,bottom:bestY+halfH});
  }
  return placed;
}
