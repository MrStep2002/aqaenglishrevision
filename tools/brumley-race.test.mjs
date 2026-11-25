import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoute,routeAt,createCar,stepCar,trafficInput,bumpCars,closestRoad} from '../src/assets/js/brumley-driving.mjs';
import {createEnquiry,collectWord,missClue,nextClue} from '../src/assets/js/brumley-enquiry-core.mjs';
import {makeAnswerCourse,crossesPickup,pickupContacts,claimPickup,createRivals,regroupDistantRivals,createAnswerRace,rivalClaimsAnswer,playerClaimsAnswer,rivalInput,arrangeAnswerLabels} from '../src/assets/js/brumley-race.mjs';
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

test('a rival removes the answer, wins once, and moves the student to the next clue without credit',()=>{
  const bank=Array.from({length:6},(_,i)=>({...clue,id:'clue-'+i,level:1}));
  const game=createEnquiry(bank,1,random),race=createAnswerRace(),hidden=new Set();
  const first=game.deck[0].id;
  assert.deepEqual(claimPickup(race,hidden,1,0,clue.answer,clue.answer),{correct:true,collector:0});
  assert(hidden.has(1));
  assert.equal(claimPickup(race,hidden,1,'player',clue.answer,clue.answer),null);
  assert.equal(claimPickup(race,hidden,1,1,clue.answer,clue.answer),null);
  missClue(game);
  assert.equal(collectWord(game,clue.answer),null);
  assert.equal(game.correctCount,0);assert.equal(game.firstTime,0);
  nextClue(game);assert.equal(game.phase,'searching');assert.notEqual(game.deck[game.index].id,first);
  assert.equal(playerClaimsAnswer(race),false);assert.equal(race.winner,0);
  const other=createAnswerRace();assert.equal(playerClaimsAnswer(other),true);
  assert.equal(rivalClaimsAnswer(other,1,clue.answer,clue.answer),false);assert.equal(other.winner,'player');
});

test('the first physical contact wins even if both cars cross in one frame',()=>{
  const pickups=[{x:0,z:0,word:'correct'}],hidden=new Set(),race=createAnswerRace();
  const beforePlayer={x:0,z:10},player={x:0,z:-10};
  const beforeRivals=[{x:0,z:5}],rivals=[{x:0,z:-15}];
  const contacts=pickupContacts(beforePlayer,player,beforeRivals,rivals,pickups,hidden);
  assert.equal(contacts[0].collector,0);assert(contacts[0].time<contacts[1].time);
  const claims=contacts.map(contact=>claimPickup(race,hidden,contact.index,contact.collector,'correct','correct')).filter(Boolean);
  assert.equal(claims.length,1);assert.equal(race.winner,0);assert(hidden.has(0));
  assert.equal(pickupContacts(beforePlayer,player,beforeRivals,rivals,pickups,hidden).length,0);
});

test('a player can win before a rival, while wrong rival pickups disappear without a point',()=>{
  const hidden=new Set(),race=createAnswerRace();
  assert.deepEqual(claimPickup(race,hidden,0,1,'wrong','correct'),{correct:false,collector:1});
  assert(hidden.has(0));assert.equal(race.winner,null);
  assert.equal(claimPickup(race,hidden,0,'player','wrong','correct'),null);
  const contacts=pickupContacts({x:0,z:3},{x:0,z:-9},[{x:0,z:12}],[{x:0,z:-3}],[{x:0,z:0}],new Set());
  assert.equal(contacts[0].collector,'player');
  assert.deepEqual(claimPickup(race,hidden,1,'player','correct','correct'),{correct:true,collector:'player'});
  assert.equal(claimPickup(race,hidden,1,0,'correct','correct'),null);
  assert.equal(race.winner,'player');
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

test('unequal answer labels fit between the header, lap clock and route map',()=>{
  const items=[
    {index:0,x:508,y:-66,width:143,height:71,distance:163},
    {index:1,x:420,y:-60,width:120,height:71,distance:209},
    {index:2,x:365,y:-29,width:110,height:71,distance:263},
  ];
  const hud=[
    {left:0,right:950,top:0,bottom:89},{left:761,right:926,top:85,bottom:224},
    {left:25,right:110,top:102,bottom:170},{left:365,right:585,top:363,bottom:392},
  ];
  const placed=arrangeAnswerLabels(items,950,650,hud);
  const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  placed.forEach((box,i)=>assert(![...hud,...placed.slice(0,i)].some(other=>overlaps(box,other))));
});

test('the Christmas race regroups distant rivals before a new delivery, including on later laps',()=>{
  const route=makeRoute(),progress=route.length+70;
  const nearby=createCar(route,progress+23);
  const [same,returned]=regroupDistantRivals(route,progress,[nearby,createCar(route,progress+265)]);
  assert.equal(same,nearby);
  assert(returned.progress<progress && returned.progress>progress-30);
  assert.equal(returned.roadIndex,routeAt(route,returned.progress).index);
});
