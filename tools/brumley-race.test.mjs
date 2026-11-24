import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoute,routeAt,createCar,stepCar,trafficInput,bumpCars,closestRoad} from '../src/assets/js/brumley-driving.mjs';
import {createEnquiry,collectWord} from '../src/assets/js/brumley-enquiry-core.mjs';
import {makeAnswerCourse,crossesPickup,createRivals,createAnswerRace,rivalClaimsAnswer,playerClaimsAnswer,rivalInput,arrangeAnswerLabels} from '../src/assets/js/brumley-race.mjs';
const route=makeRoute(),clue={answer:'correct',choices:['wrong','correct','other']};
let seed=41;const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;

test('answers occupy distinct points along the road and the correct depth varies',()=>{
  const original=JSON.stringify(clue),depths=new Set();
  for(let run=0;run<120;run++){
    const progress=run*23,course=makeAnswerCourse(route,clue,progress,155,random);
    assert.equal(course.length,3);assert.equal(new Set(course.map(p=>p.word)).size,3);
    assert.equal(course[0].progress-progress,155);
    for(let i=1;i<3;i++)assert(course[i].progress-course[i-1].progress>=45);
    for(const point of course)assert(Math.abs(closestRoad(route,point.x,point.z,point.index).offset)<4.7);
    const correct=course.findIndex(p=>p.word===clue.answer);depths.add(correct);
    if(correct>0)assert(Math.abs(course[correct].offset-course[correct-1].offset)<=.451);
  }
  assert.deepEqual(depths,new Set([0,1,2]));assert.equal(JSON.stringify(clue),original);
});

test('a same-line wrong answer can be dodged before returning to the correct marker',()=>{
  let course;
  do{course=makeAnswerCourse(route,clue,0,155,random);}while(course[0].word===clue.answer);
  const correctIndex=course.findIndex(p=>p.word===clue.answer),wrong=course[correctIndex-1],right=course[correctIndex];
  assert(crossesPickup(routeAt(route,wrong.progress-1,right.offset),routeAt(route,wrong.progress+1,right.offset),wrong));
  const passingOffset=wrong.offset>0?-3:3;
  assert(!crossesPickup(routeAt(route,wrong.progress-1,passingOffset),routeAt(route,wrong.progress+1,passingOffset),wrong));
  assert(crossesPickup(routeAt(route,right.progress-1,right.offset),routeAt(route,right.progress+1,right.offset),right));
});

test('fast pickup contact is swept and a nearby driving line can miss it',()=>{
  const point={x:0,z:0};
  assert(crossesPickup({x:0,z:8},{x:0,z:-8},point));
  assert(!crossesPickup({x:3,z:8},{x:3,z:-8},point));
});

test('rivals start within the pack and physically pursue the correct marker',()=>{
  const cars=createRivals(route);assert.equal(cars[0].progress,6);assert.equal(cars[1].progress,-8);
  for(let run=0;run<8;run++){
    const course=makeAnswerCourse(route,clue,0,155,random),target=course.find(p=>p.word===clue.answer);
    const rival=createRivals(route)[run%2],player=createCar(route);let hit=false;
    for(let i=0;i<120*35;i++){
      const before={x:rival.x,z:rival.z};stepCar(rival,rivalInput(rival,player,route,course,clue.answer,run%2),1/120,route);
      if(crossesPickup(before,rival,target)){hit=true;break;}
    }
    assert(hit,'A rival must be able to drive through the answer it is targeting.');
  }
});

test('racing lines produce real vehicle contact while the player remains recoverable',()=>{
  const player=createCar(route),rivals=createRivals(route);
  const target={...routeAt(route,220,0),progress:220,offset:0,word:clue.answer};let contacts=0;
  for(let i=0;i<120*16;i++){
    stepCar(player,trafficInput(player,route,0,21),1/120,route);
    rivals.forEach((rival,k)=>{stepCar(rival,rivalInput(rival,player,route,[target],clue.answer,k),1/120,route);if(bumpCars(player,rival))contacts++;});
    bumpCars(...rivals);
  }
  assert(contacts>0);assert(player.progress>100);assert(Math.abs(closestRoad(route,player.x,player.z,player.roadIndex).offset)<8);
});

test('only the first correct arrival wins a race point, and a rival cannot complete the student’s clue',()=>{
  const bank=Array.from({length:6},(_,i)=>({...clue,id:'clue-'+i,level:1}));
  const game=createEnquiry(bank,1,random),race=createAnswerRace();
  assert.equal(rivalClaimsAnswer(race,0,'wrong',clue.answer),false);
  assert.equal(rivalClaimsAnswer(race,0,clue.answer,clue.answer),true);
  assert.equal(rivalClaimsAnswer(race,0,clue.answer,clue.answer),false);
  assert.equal(rivalClaimsAnswer(race,1,clue.answer,clue.answer),false);
  assert.equal(game.evidence.length,0);assert.equal(game.phase,'searching');
  assert.equal(collectWord(game,clue.answer).correct,true);assert.equal(game.evidence.length,1);
  assert.equal(playerClaimsAnswer(race),false);assert.equal(race.winner,0);
  const other=createAnswerRace();assert.equal(playerClaimsAnswer(other),true);
  assert.equal(rivalClaimsAnswer(other,1,clue.answer,clue.answer),false);assert.equal(other.winner,'player');
});

test('large sky labels remain on screen and separate around the HUD',()=>{
  const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  for(const [width,height]of[[390,844],[1280,800],[844,390]]){
    const obstacles=[{left:width-125,right:width,top:80,bottom:190},{left:0,right:85,top:185,bottom:260}];
    const items=Array.from({length:3},(_,index)=>({index,x:width/2,y:170,width:170,height:44,distance:160+index*50}));
    const arranged=arrangeAnswerLabels(items,width,height,obstacles);
    assert.equal(arranged.length,3);
    for(const item of arranged){assert(item.left>=0&&item.right<=width);assert(item.top>=84&&item.bottom<height*.6);}
    for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert(!overlaps(arranged[i],arranged[j]),`${width}px: answers must remain readable`);
  }
});
