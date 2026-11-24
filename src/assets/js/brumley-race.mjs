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

export function createRivals(route,progress=0){
  return [createCar(route,progress+6,2.6),createCar(route,progress-8,-1.8)];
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

export function rivalInput(car,player,route,answers,answer,index=0){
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
  const cruise=clamp(22+gap*.085,16,24.2);
  const desired=Math.min(cruise,Math.max(8.5,cornerSpeed));
  const angle=wrapAngle(Math.atan2(ahead.z-car.z,ahead.x-car.x)-car.heading);
  return {steer:clamp(angle*2.7,-1,1),throttle:car.forward<desired?1:.08,
    brake:car.forward>desired+1.1?.55:0,powerScale:gap>6?1.1:1};
}

// Keep large, projected labels separate without making their road positions
// or answer order depend on which option is correct.
export function arrangeAnswerLabels(items,width,height,obstacles=[]){
  const top=84,bottom=Math.max(top+105,Math.min(height*.43,height-180));
  const placed=[];
  for(const item of [...items].sort((a,b)=>a.distance-b.distance)){
    const halfW=Math.min(item.width,width-24)/2,halfH=item.height/2;
    const anchorX=clamp(item.x,halfW+12,width-halfW-12);
    const xs=[anchorX,clamp(anchorX-item.width-12,halfW+12,width-halfW-12),clamp(anchorX+item.width+12,halfW+12,width-halfW-12),halfW+12,width-halfW-12];
    const ys=[clamp(item.y,top+halfH,bottom-halfH)];
    for(let y=top+halfH;y<=bottom-halfH;y+=item.height+10)ys.push(y);
    const collides=(x,y,box)=>x+halfW+7>box.left&&x-halfW-7<box.right&&y+halfH+7>box.top&&y-halfH-7<box.bottom;
    let bestX=anchorX,best=ys[0],bestCost=Infinity;
    for(const x of xs)for(const y of ys){
      const collisions=placed.filter(p=>collides(x,y,p)).length*1500+obstacles.filter(p=>collides(x,y,p)).length*2000;
      const cost=collisions+Math.abs(y-item.y)+Math.abs(x-anchorX)*.55;
      if(cost<bestCost){bestCost=cost;best=y;bestX=x;}
    }
    const x=bestX;
    placed.push({...item,x,y:best,left:x-halfW,right:x+halfW,top:best-halfH,bottom:best+halfH});
  }
  return placed;
}
