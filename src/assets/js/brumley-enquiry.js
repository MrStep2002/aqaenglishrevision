import {makeRoute,createCar,stepCar,bumpCars} from './brumley-driving.mjs?v=4';
import {makeAnswerCourse,pickupContacts,claimPickup,createRivals,regroupDistantRivals,createAnswerRace,rivalInput} from './brumley-race.mjs?v=5';
import {createClueDealer,currentClue,collectWord,missClue,nextClue} from './brumley-enquiry-core.mjs?v=4';
import {createWorld} from './brumley-enquiry-world.mjs?v=8';

const dialog=document.querySelector('dialog[data-driving-game]');
const launch=dialog && document.getElementById('play-'+dialog.id);
if(dialog&&launch)initialise();

function initialise(){
  const $=selector=>dialog.querySelector(selector),all=selector=>[...dialog.querySelectorAll(selector)];
  const canvas=$('.be-canvas'),route=makeRoute(),bank=JSON.parse($('.be-data').textContent);
  const setting=JSON.parse(dialog.dataset.setting);
  const winter=dialog.id==='christmas-eve-dash';
  const deal=createClueDealer(bank,setting.cycleKey);
  const levelNames=all('.be-levels label span').map(span=>span.firstChild.textContent.trim());
  const keys=new Set(),pointers=new Map(),sticky=new Set();
  const touchButtons=all('[data-drive]'),sentence=$('.be-sentence');
  const state={phase:'intro',player:createCar(route),traffic:[createCar(route,85,2.3),createCar(route,-85,-2.1)],
    handbrake:false,elapsed:0,enquiry:null,hiddenPickups:new Set(),pickupS:0,pickupLocations:[],auto:false,raceStarted:false,race:createAnswerRace(),playerWins:0,rivalScores:[0,0]};
  let world,frame=0,last=0,accumulator=0,hudClock=0,toastTime=0,collectedTime=0;
  let soundEnabled=true,audio,disposed=false;
  const map=$('.be-minimap'),mapContext=map.getContext('2d');
  const extent=route.points.reduce((b,p)=>({x0:Math.min(b.x0,p.x),x1:Math.max(b.x1,p.x),z0:Math.min(b.z0,p.z),z1:Math.max(b.z1,p.z)}),{x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity});
  const keyMap={ArrowUp:'throttle',w:'throttle',W:'throttle',ArrowDown:'brake',s:'brake',S:'brake',ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',' ':'handbrake',Shift:'handbrake'};
  const held=name=>keys.has(name)||sticky.has(name)||[...pointers.values()].includes(name);

  function clearInput(){
    keys.clear();pointers.clear();sticky.clear();state.handbrake=false;
    touchButtons.forEach(button=>{button.classList.remove('is-held');button.setAttribute('aria-pressed','false');});
  }
  function showPhase(){
    const phase=state.phase,active=phase!=='intro';dialog.dataset.phase=phase;
    $('.be-intro').hidden=phase!=='intro';$('.be-paused').hidden=phase!=='paused';$('.be-finished').hidden=phase!=='complete';
    $('.be-pause').disabled=!['driving','paused'].includes(phase);
    $('.be-pause').textContent=phase==='paused'?'Resume':'Pause';
    $('.be-pause').setAttribute('aria-label',phase==='paused'?'Resume driving':'Pause driving');
    for(const selector of['.be-map','.be-lap','.be-speed','.be-race'])$(selector).hidden=!active;
    $('.be-touch').hidden=phase!=='driving';
    $('.be-evidence').hidden=!active||phase==='complete';world?.updateLayout();
  }
  function toast(text,seconds=3,kind='info'){$('.be-status').textContent=text;$('.be-status').dataset.kind=kind;toastTime=seconds;}
  function writeSentence(clue,completed=false){
    const [before,after]=clue.sentence.split('{gap}'),gap=document.createElement('mark');
    gap.textContent=completed?clue.answer:'…';if(!completed){gap.className='be-gap';gap.setAttribute('aria-label','missing word');}
    sentence.replaceChildren(before,gap,after);
  }
  function spawnEvidence(distance=155){
    const quiz=state.enquiry,clue=currentClue(quiz);if(!clue||quiz.phase!=='searching')return;
    if(winter)state.traffic=regroupDistantRivals(route,state.player.progress,state.traffic);
    state.hiddenPickups.clear();
    state.pickupLocations=makeAnswerCourse(route,clue,state.player.progress,distance);
    state.pickupS=Math.max(...state.pickupLocations.map(point=>point.progress));
    world.setPickups(state.pickupLocations);
    writeSentence(clue);$('.be-evidence').dataset.collected='false';
    $('.be-case-label').textContent=`${setting.label} ${quiz.index+1} · ${levelNames[quiz.level-1]}`;
    $('.be-count').textContent=`${quiz.evidence.length} / 6 answered`;
    $('.be-hint').textContent=clue.explanation;$('.be-hint').hidden=true;
    $('.be-hint-toggle').setAttribute('aria-expanded','false');
  }
  function start(){
    if(!world)return;
    state.auto=$('.be-auto-input').checked;state.elapsed=0;state.player=createCar(route);
    // The front sleigh lines up alongside the player for the opening parcel.
    state.traffic=createRivals(route,winter?-6:0);state.enquiry=null;state.raceStarted=false;state.race=createAnswerRace();state.playerWins=0;state.rivalScores=[0,0];
    state.hiddenPickups.clear();state.pickupLocations=[];collectedTime=0;toastTime=0;
    clearInput();world.setPickups([]);world.resetCamera();
    state.enquiry=deal(Number($('input[name="brumley-level"]:checked').value));
    spawnEvidence(155);
    state.phase='driving';accumulator=0;showPhase();canvas.focus({preventScroll:true});
    toast('',0);
    if(soundEnabled){audio??=engineSound(winter);audio?.resume();}
  }
  function pause(){
    if(state.phase!=='driving')return;
    state.phase='paused';clearInput();showPhase();$('.be-resume').focus({preventScroll:true});
  }
  function resume(){
    if(state.phase!=='paused')return;
    state.phase='driving';last=0;accumulator=0;showPhase();canvas.focus({preventScroll:true});
  }
  function menu(){
    state.phase='intro';clearInput();state.player=createCar(route);state.traffic=[createCar(route,85,2.3),createCar(route,-85,-2.1)];
    state.pickupLocations=[];state.hiddenPickups.clear();world.setPickups([]);toast('',0);world.resetCamera();showPhase();$('.be-start').focus({preventScroll:true});
  }
  function recover(){
    const progress=state.player.progress,odometer=state.player.odometer;
    state.player=createCar(route,state.player.roadS,-2.2);state.player.progress=progress;state.player.odometer=odometer;
    clearInput();world.resetCamera();if(state.enquiry?.phase==='searching')spawnEvidence(140);
    if(state.phase==='paused')resume();toast('Back on the road.',2);
  }
  function complete(){
    state.phase='complete';clearInput();state.player.vx=state.player.vz=state.player.forward=0;
    const quiz=state.enquiry;world.setPickups([]);state.pickupLocations=[];
    $('.be-summary').textContent=`Six questions finished. You answered ${quiz.correctCount} of 6 correctly, ${quiz.firstTime} on the first attempt. Race points: you ${state.playerWins}, ${setting.rivals[0]} ${state.rivalScores[0]}, ${setting.rivals[1]} ${state.rivalScores[1]}.`;
    $('.be-review').replaceChildren(...quiz.evidence.map(item=>{const li=document.createElement('li');li.textContent=(item.correct?'':'Rival collected: ')+item.sentence.replace('{gap}',item.answer);return li;}));
    $('.be-review').hidden=true;$('.be-review-toggle').setAttribute('aria-expanded','false');$('.be-review-toggle').textContent='Read your '+setting.review;
    toast('',0);showPhase();$('.be-again').focus({preventScroll:true});
  }
  function updateEnquiry(dt,beforePlayer,beforeRivals){
    const quiz=state.enquiry;
    if(quiz.phase==='collected'){
      collectedTime-=dt;
      if(collectedTime<=0){
        nextClue(quiz);
        if(quiz.phase==='complete')complete();
        else{state.race=createAnswerRace();spawnEvidence(165);}
      }
      return;
    }
    const clue=currentClue(quiz);
    const contacts=pickupContacts(beforePlayer,state.player,beforeRivals,state.traffic,state.pickupLocations,state.hiddenPickups);
    for(const contact of contacts){
      const point=state.pickupLocations[contact.index];
      const claim=claimPickup(state.race,state.hiddenPickups,contact.index,contact.collector,point.word,clue.answer);
      if(!claim)continue;
      const isPlayer=claim.collector==='player';
      if(claim.correct){
        if(isPlayer){collectWord(quiz,point.word);state.playerWins++;}
        else{missClue(quiz);state.rivalScores[claim.collector]++;}
        state.hiddenPickups=new Set([0,1,2]);collectedTime=3.2;
        writeSentence(clue,true);$('.be-evidence').dataset.collected=isPlayer?'true':'false';
        $('.be-count').textContent=`${quiz.evidence.length} / 6 answered`;
        $('.be-distance').textContent=isPlayer?'First to the answer!':'Rival collected it';
        toast(isPlayer?'Correct — you got there first!':setting.rivals[claim.collector]+' took “'+clue.answer+'”. Next question…',3,'correct');
        audio?.chime(isPlayer);
        break;
      }else if(isPlayer){
        const outcome=collectWord(quiz,point.word);
        state.player.vx*=.72;state.player.vz*=.72;state.player.forward*=.72;state.player.collision=.65;
        toast('“'+outcome.choice+'” does not fit. Keep looking ahead.',3.2,'wrong');audio?.chime(false);
      }
    }
    if(quiz.phase!=='searching')return;
    if(state.player.progress>state.pickupS+16){spawnEvidence(145);toast('Another set of answers is ahead.',2.8);}
    else if(winter && state.traffic.every(car=>car.progress>state.pickupS+16)){
      state.traffic=regroupDistantRivals(route,state.player.progress,state.traffic);
    }
  }
  function input(){
    const brake=held('brake');
    return {steer:(held('right')?1:0)-(held('left')?1:0),throttle:((state.auto&&!brake)||held('throttle'))?1:0,
      brake:brake?1:0,handbrake:held('handbrake')};
  }
  function simulate(dt){
    const controls=input();state.handbrake=controls.handbrake;
    const beforePlayer={x:state.player.x,z:state.player.z};
    const beforeRivals=state.traffic.map(car=>({x:car.x,z:car.z}));
    stepCar(state.player,controls,dt,route);
    if(controls.throttle||Math.abs(state.player.forward)>1)state.raceStarted=true;
    if(state.raceStarted){
      const clue=currentClue(state.enquiry);
      const answers=state.enquiry.phase==='searching'?state.pickupLocations.filter((_,i)=>!state.hiddenPickups.has(i)):[];
      const pace=winter?[.78,.91,1.03][state.enquiry.level-1]:1;
      state.traffic.forEach((car,i)=>stepCar(car,rivalInput(car,state.player,route,answers,clue?.answer,i,pace),dt,route));
      state.traffic.forEach(car=>bumpCars(state.player,car));bumpCars(...state.traffic);
    }
    state.elapsed+=dt;updateEnquiry(dt,beforePlayer,beforeRivals);
  }
  function location(){
    const part=state.player.roadS/route.length;
    return setting.locations[[.12,.32,.5,.68,.86,1].findIndex(end=>part<end)];
  }
  function updateHud(){
    const mph=Math.round(Math.abs(state.player.forward)*2.23694);
    $('.be-speed strong').textContent=mph;$('.be-speed').style.setProperty('--needle',`${-120+Math.min(mph,60)*4}deg`);
    $('.be-speed').setAttribute('aria-label',`Speed: ${mph} miles per hour`);$('.be-race-speed').textContent=String(mph);
    const time=Math.floor(state.elapsed);$('.be-lap strong').textContent=`${String(Math.floor(time/60)).padStart(2,'0')}:${String(time%60).padStart(2,'0')}`;
    $('.be-lap small').textContent=(state.player.odometer/1609.344).toFixed(2)+' miles';
    $('.be-location').textContent=state.phase==='intro'?setting.welcome:location();
    if(state.enquiry?.phase==='searching'){
      const upcoming=state.pickupLocations.filter((point,i)=>!state.hiddenPickups.has(i)&&point.progress>=state.player.progress-3);
      const distance=upcoming.length?Math.max(0,Math.round((Math.min(...upcoming.map(point=>point.progress))-state.player.progress)/5)*5):0;
      $('.be-distance').textContent=`Next answer · ${distance} m`;
    }
    $('.be-player-score').textContent=state.playerWins;all('.be-rival-score').forEach((el,i)=>el.textContent=state.rivalScores[i]);
    touchButtons.forEach(button=>{const down=held(button.dataset.drive);button.classList.toggle('is-held',down);button.setAttribute('aria-pressed',String(down));});
    drawMap();
  }
  function drawMap(){
    const x=mapContext,w=map.width,h=map.height,scale=Math.min((w-28)/(extent.x1-extent.x0),(h-22)/(extent.z1-extent.z0));
    const point=p=>({x:(p.x-(extent.x0+extent.x1)/2)*scale+w/2,y:(p.z-(extent.z0+extent.z1)/2)*scale+h/2});
    x.clearRect(0,0,w,h);x.beginPath();route.points.forEach((p,i)=>{const q=point(p);i?x.lineTo(q.x,q.y):x.moveTo(q.x,q.y);});x.closePath();x.strokeStyle='#d0ca9c77';x.lineWidth=3;x.stroke();
    for(const car of state.traffic){const q=point(car);x.fillStyle='#d0ddc6';x.beginPath();x.arc(q.x,q.y,2,0,Math.PI*2);x.fill();}
    state.pickupLocations.forEach((pickup,i)=>{if(state.hiddenPickups.has(i))return;const p=point(pickup);x.fillStyle=pickup.colour;x.beginPath();x.arc(p.x,p.y,2.7,0,Math.PI*2);x.fill();});
    const p=point(state.player);x.save();x.translate(p.x,p.y);x.rotate(state.player.heading+Math.PI/2);x.fillStyle='#edcf85';x.beginPath();x.moveTo(0,-5);x.lineTo(3.8,4);x.lineTo(0,2);x.lineTo(-3.8,4);x.closePath();x.fill();x.restore();
  }
  function tick(time){
    if(!dialog.open||!world){frame=0;return;}
    const dt=last?Math.min((time-last)/1000,.066):0;last=time;
    if(state.phase==='driving'){
      accumulator+=dt;
      while(accumulator>=1/120&&state.phase==='driving'){simulate(1/120);accumulator-=1/120;}
    }else accumulator=0;
    if(toastTime>0){toastTime-=dt;if(toastTime<=0)toast('',0);}
    world.render(state,dt);audio?.update(state.player,input(),state.phase==='driving'&&soundEnabled);
    hudClock+=dt;if(hudClock>.08){hudClock=0;updateHud();}
    frame=requestAnimationFrame(tick);
  }

  $('.be-start').addEventListener('click',start);$('.be-pause').addEventListener('click',()=>state.phase==='paused'?resume():pause());
  $('.be-resume').addEventListener('click',resume);$('.be-menu').addEventListener('click',menu);$('.be-again').addEventListener('click',menu);
  $('.be-recover').addEventListener('click',recover);
  $('.be-review-toggle').addEventListener('click',()=>{const list=$('.be-review');list.hidden=!list.hidden;$('.be-review-toggle').setAttribute('aria-expanded',String(!list.hidden));$('.be-review-toggle').textContent=list.hidden?'Read your '+setting.review:'Hide your '+setting.review;});
  $('.be-hint-toggle').addEventListener('click',()=>{const hint=$('.be-hint');hint.hidden=!hint.hidden;$('.be-hint-toggle').setAttribute('aria-expanded',String(!hint.hidden));});
  all('input[name="brumley-paint"]').forEach(radio=>radio.addEventListener('change',()=>{if(radio.checked)world?.setPaint(radio.value);}));
  function sound(){soundEnabled=!soundEnabled;$('.be-sound').textContent=soundEnabled?'Sound on':'Sound off';$('.be-sound').setAttribute('aria-pressed',String(soundEnabled));if(soundEnabled&&state.phase==='driving'){audio??=engineSound(winter);audio?.resume();}}
  $('.be-sound').textContent='Sound on';$('.be-sound').setAttribute('aria-pressed','true');$('.be-sound').addEventListener('click',sound);
  $('.be-light').addEventListener('click',()=>{const bright=world?.toggleBrightness();$('.be-light').setAttribute('aria-label',bright?'Use evening brightness':'Increase brightness');});
  document.addEventListener('keydown',event=>{
    if(!dialog.open||event.altKey||event.ctrlKey||event.metaKey||/^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName))return;
    const key=event.key.toLowerCase();
    if(key==='p'&&!event.repeat){event.preventDefault();state.phase==='paused'?resume():pause();return;}
    if(key==='m'&&!event.repeat){event.preventDefault();sound();return;}
    if(key==='b'&&!event.repeat){event.preventDefault();$('.be-light').click();return;}
    if(key==='r'&&!event.repeat&&['driving','paused'].includes(state.phase)){event.preventDefault();recover();return;}
    const control=keyMap[event.key];
    if(state.phase==='driving'&&control&&!(event.key===' '&&event.target.closest('button'))){event.preventDefault();keys.add(control);}
  });
  document.addEventListener('keyup',event=>{if(keyMap[event.key])keys.delete(keyMap[event.key]);});
  touchButtons.forEach(button=>{
    button.addEventListener('pointerdown',event=>{if(state.phase!=='driving')return;event.preventDefault();pointers.set(event.pointerId,button.dataset.drive);button.setPointerCapture(event.pointerId);button.classList.add('is-held');});
    for(const name of['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,event=>{pointers.delete(event.pointerId);button.classList.remove('is-held');});
    button.addEventListener('click',event=>{if(event.detail||state.phase!=='driving')return;const key=button.dataset.drive;sticky.has(key)?sticky.delete(key):sticky.add(key);});
  });
  window.addEventListener('blur',()=>{clearInput();pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();pause();}});
  launch.addEventListener('click',()=>{
    if(!dialog.open)dialog.showModal();
    if(!world){
      try{world=createWorld(canvas,route,$('.be-answer-layer'),{winter,rivals:setting.rivals});world.setPaint($('input[name="brumley-paint"]:checked').value);disposed=false;}
      catch(error){$('.be-load-error').hidden=false;$('.be-load-error').textContent='The 3D view could not start. Close the game and try again.';$('.be-start').disabled=true;console.error(setting.title,error);return;}
    }
    world.resize();last=0;if(!frame)frame=requestAnimationFrame(tick);
  });
  new ResizeObserver(()=>world?.resize()).observe(canvas);
  new ResizeObserver(()=>world?.updateLayout()).observe($('.be-evidence'));
  dialog.addEventListener('close',()=>{clearInput();if(state.phase==='driving')state.phase='paused';cancelAnimationFrame(frame);frame=0;last=0;audio?.dispose();audio=null;if(!disposed){world?.dispose();world=null;disposed=true;}});
  // Auto acceleration is useful when the only input is a pair of thumbs.
  if(matchMedia('(pointer:coarse)').matches)$('.be-auto-input').checked=true;
  touchButtons.forEach(button=>button.setAttribute('aria-pressed','false'));
  showPhase();updateHud();
}

function engineSound(winter){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return null;
    const context=new Audio(),master=context.createGain(),filter=context.createBiquadFilter(),gain=context.createGain();
    master.gain.value=0;master.connect(context.destination);filter.type='lowpass';filter.frequency.value=450;
    gain.gain.value=winter?0:.065;gain.connect(filter);filter.connect(master);
    const low=context.createOscillator(),high=context.createOscillator();low.type='sawtooth';high.type='triangle';low.frequency.value=35;high.frequency.value=70;low.connect(gain);high.connect(gain);low.start();high.start();
    const pulse=context.createOscillator(),pulseGain=context.createGain();pulse.frequency.value=6;pulseGain.gain.value=.018;pulse.connect(pulseGain);pulseGain.connect(gain.gain);pulse.start();
    const noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate),data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    const wind=context.createBufferSource(),windFilter=context.createBiquadFilter(),windGain=context.createGain();wind.buffer=noise;wind.loop=true;windFilter.type='lowpass';windFilter.frequency.value=650;windGain.gain.value=0;wind.connect(windFilter);windFilter.connect(windGain);windGain.connect(master);wind.start();
    let nextBell=0;
    function sleighBell(now){
      const bell=context.createOscillator(),volume=context.createGain();
      bell.type='sine';bell.frequency.value=1260+Math.random()*220;
      volume.gain.setValueAtTime(.045,now);volume.gain.exponentialRampToValueAtTime(.001,now+.23);
      bell.connect(volume);volume.connect(master);bell.start(now);bell.stop(now+.24);
    }
    return {resume:()=>context.resume().catch(()=>{}),update:(car,input,enabled)=>{
      const t=context.currentTime,speed=Math.abs(car.forward);
      if(winter&&enabled&&speed>2&&t>=nextBell){sleighBell(t);nextBell=t+.25+2/speed;}
      master.gain.setTargetAtTime(enabled?.28:0,t,.08);low.frequency.setTargetAtTime(31+speed*3.4+input.throttle*7,t,.06);high.frequency.setTargetAtTime(61+speed*6.8,t,.06);
      pulse.frequency.setTargetAtTime(6+speed*.3,t,.06);filter.frequency.setTargetAtTime(350+speed*33+input.throttle*180,t,.08);
      windGain.gain.setTargetAtTime(speed*(winter?.002:.001)+Math.min(.025,Math.abs(car.slip)*.003),t,.1);
    },chime:correct=>{
      if(master.gain.value<.001)return;const o=context.createOscillator(),g=context.createGain(),now=context.currentTime;
      o.type='sine';o.frequency.setValueAtTime(correct?660:190,now);o.frequency.exponentialRampToValueAtTime(correct?990:130,now+.18);
      g.gain.setValueAtTime(.14,now);g.gain.exponentialRampToValueAtTime(.001,now+.35);o.connect(g);g.connect(master);o.start();o.stop(now+.36);
    },dispose:()=>context.close().catch(()=>{})};
  }catch{return null;}
}
