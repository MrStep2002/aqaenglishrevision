import * as THREE from './vendor/three/three.module.min.js';
import { routeAt, closestRoad, clamp, damp, wrapAngle, TAU } from './brumley-driving.mjs?v=4';

import {arrangeAnswerLabels} from './brumley-race.mjs?v=5';

const noise = n => {const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const v3 = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);

function texture(width,height,draw){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=8;return map;
}
function material(color,extras={}){return new THREE.MeshStandardMaterial({color,roughness:.75,...extras});}
function mesh(geometry,mat,x=0,y=0,z=0,parent){
  const object=new THREE.Mesh(geometry,mat);object.position.set(x,y,z);
  object.castShadow=true;object.receiveShadow=true;if(parent)parent.add(object);return object;
}
function cube(parent,mat,x,y,z,w,h,d){return mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);}
function roundedCube(parent,mat,x,y,z,w,h,d,r=.055){
  const a=w/2-r,b=h/2-r,c=Math.min(r,a/2,b/2),shape=new THREE.Shape();
  shape.moveTo(-a+c,-b);shape.lineTo(a-c,-b);shape.quadraticCurveTo(a,-b,a,-b+c);
  shape.lineTo(a,b-c);shape.quadraticCurveTo(a,b,a-c,b);shape.lineTo(-a+c,b);
  shape.quadraticCurveTo(-a,b,-a,b-c);shape.lineTo(-a,-b+c);shape.quadraticCurveTo(-a,-b,-a+c,-b);
  const geo=new THREE.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3,curveSegments:5,steps:1});
  geo.translate(0,0,-d/2+r);return mesh(geo,mat,x,y,z,parent);
}
function cylinder(parent,mat,x,y,z,radius,height,sides=12){return mesh(new THREE.CylinderGeometry(radius,radius,height,sides),mat,x,y,z,parent);}
function lineCylinder(parent,a,b,radius,mat){
  const delta=b.clone().sub(a),object=mesh(new THREE.CylinderGeometry(radius,radius,delta.length(),8),mat,0,0,0,parent);
  object.position.copy(a).add(b).multiplyScalar(.5);object.quaternion.setFromUnitVectors(v3(0,1,0),delta.normalize());return object;
}
function textMap(text,sub='',background='#203b3a',colour='#e7d5a6'){
  return texture(1024,256,(x,w,h)=>{
    x.fillStyle=background;x.fillRect(0,0,w,h);x.strokeStyle=colour;x.lineWidth=4;x.strokeRect(12,12,w-24,h-24);
    x.textAlign='center';x.textBaseline='middle';x.fillStyle=colour;
    let size=sub?88:104;x.font=`bold ${size}px Georgia,serif`;
    while(x.measureText(text).width>w-75){size-=2;x.font=`bold ${size}px Georgia,serif`;}
    x.fillText(text,w/2,sub?100:h/2);
    if(sub){x.font='30px Georgia,serif';x.fillText(sub,w/2,190);}
  });
}

export function makeMotorcar(colour='#5f1620',roof=false){
  const car=new THREE.Group(),body=new THREE.Group();car.add(body);
  const paint=new THREE.MeshPhysicalMaterial({color:colour,metalness:.25,roughness:.24,clearcoat:1,clearcoatRoughness:.2});
  const black=material('#11191b',{roughness:.32,metalness:.18}),rubber=material('#101415',{roughness:.95});
  const brass=material('#b28b40',{metalness:.85,roughness:.24}),steel=material('#899591',{metalness:.85,roughness:.24});
  const leather=material('#6a4230',{roughness:.8}),wood=material('#80603c',{roughness:.5});
  const glass=new THREE.MeshPhysicalMaterial({color:'#aacbd2',metalness:.08,roughness:.05,transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide});
  cube(body,black,0,.45,0,3.9,.18,1.6);
  roundedCube(body,paint,-.75,.88,0,2.35,.7,1.52);
  roundedCube(body,paint,.95,1.02,0,1.2,.65,1.25,.04);
  const hoodRoof=new THREE.CylinderGeometry(.635,.635,1.22,24,1,false,0,Math.PI);hoodRoof.rotateZ(Math.PI/2);hoodRoof.scale(1,.25,1);mesh(hoodRoof,paint,.95,1.34,0,body);
  cube(body,brass,1.59,1.05,0,.10,.73,1.25);
  const grille=texture(128,128,(x,w,h)=>{x.fillStyle='#152023';x.fillRect(0,0,w,h);x.fillStyle='#a38b5b';for(let i=4;i<w;i+=9)x.fillRect(i,0,2,h);});
  const grilleMesh=mesh(new THREE.PlaneGeometry(1.08,.61),material('#ffffff',{map:grille,roughness:.4,metalness:.6}),1.65,1.06,0,body);grilleMesh.rotation.y=Math.PI/2;
  cube(body,paint,-1.86,.98,0,.18,.72,1.5);
  cube(body,wood,-1.97,1.13,0,.07,.25,1.27);
  for(const side of[-1,1]){
    cube(body,black,-.3,.51,side*.96,2.6,.09,.36);
    cube(body,brass,-.3,.56,side*1.01,2.6,.025,.035);
    cube(body,paint,-.77,1.17,side*.79,2.25,.14,.07);
    cube(body,brass,-.76,1.26,side*.82,2.2,.035,.035);
    for(const x of[-1.28,1.16]){
      const guard=mesh(new THREE.TorusGeometry(.49,.07,7,24,Math.PI),black,x,.43,side*.93,body);guard.rotation.z=0;
      cube(body,black,x,.89,side*.94,.65,.07,.42);
    }
    for(let n=0;n<8;n++)cube(body,brass,.62+n*.09,1.14,side*.635,.025,.25,.012);
    const handle=cube(body,brass,-.2,1.08,side*.83,.18,.035,.04);
    handle.rotation.z=-.15;
  }
  // Individual leather seats, cushions and buttoned rear bench.
  for(const x of[-1.15,-.08]){
    roundedCube(body,leather,x,1.08,0,.6,.18,1.36,.04);
    const seat=roundedCube(body,leather,x-.28,1.35,0,.14,.55,1.38,.025);seat.rotation.z=-.10;
    for(const z of[-.45,-.15,.15,.45])cube(body,wood,x-.365,1.37,z,.014,.035,.035);
  }
  // A folded canvas hood and brass windscreen remain visible from the chase camera.
  const canvasMat=material('#544b38',{roughness:1});
  for(let i=0;i<4;i++)cube(body,canvasMat,-1.55-i*.07,1.58-i*.055,0,.14,.14,1.46);
  const screen=mesh(new THREE.PlaneGeometry(1.4,.65),glass,.32,1.73,0,body);screen.rotation.y=Math.PI/2;screen.rotation.z=-.09;
  for(const side of[-1,1])lineCylinder(body,v3(.35,1.39,side*.73),v3(.26,2.08,side*.73),.025,brass);
  lineCylinder(body,v3(.26,2.08,-.74),v3(.26,2.08,.74),.024,brass);
  lineCylinder(body,v3(.34,1.41,-.74),v3(.34,1.41,.74),.026,brass);
  lineCylinder(body,v3(.30,1.42,0),v3(.26,2.08,0),.013,brass);
  if(roof){
    cube(body,canvasMat,-.7,2.21,0,2.5,.11,1.7);
    for(const x of[-1.85,.38])for(const side of[-1,1])lineCylinder(body,v3(x,1.1,side*.77),v3(x,2.18,side*.77),.026,black);
  }
  // Driver: coat, flat cap and hands at a genuine steering wheel.
  const driver=new THREE.Group();body.add(driver);
  const coat=material('#25332d'),skin=material('#bd9b7c'),cap=material('#454537');
  mesh(new THREE.SphereGeometry(.18,12,10),coat,-.05,1.57,.37,driver).scale.set(.95,1.35,1);
  mesh(new THREE.SphereGeometry(.12,12,10),skin,-.02,1.89,.37,driver);
  mesh(new THREE.SphereGeometry(.13,12,8),cap,-.04,1.97,.37,driver).scale.set(1.05,.45,1.15);
  cube(driver,cap,.055,1.96,.37,.17,.025,.18);
  const wheel=mesh(new THREE.TorusGeometry(.19,.018,8,20),wood,.34,1.53,.37,body);wheel.rotation.y=Math.PI/2;wheel.rotation.z=-.35;
  for(const z of[.22,.52])lineCylinder(driver,v3(.02,1.68,z),v3(.29,1.55,z),.045,coat);
  // Wheel pivots turn continuously; the twelve spokes rotate with each tyre.
  const wheels=[],pivots=[];
  for(const x of[-1.25,1.18])for(const side of[-1,1]){
    const pivot=new THREE.Group();pivot.position.set(x,.43,side*.91);body.add(pivot);
    const rotating=new THREE.Group();pivot.add(rotating);
    const tyre=mesh(new THREE.TorusGeometry(.32,.105,10,24),rubber,0,0,0,rotating);
    mesh(new THREE.TorusGeometry(.30,.026,6,24),wood,0,0,side*.045,rotating);
    for(let i=0;i<12;i++){
      const a=i/12*TAU;
      lineCylinder(rotating,v3(0,0,side*.025),v3(Math.cos(a)*.3,Math.sin(a)*.3,side*.025),.013,wood);
    }
    mesh(new THREE.SphereGeometry(.065,10,8),brass,0,0,side*.06,rotating).scale.z=.6;
    wheels.push(rotating);if(x>0)pivots.push(pivot);
  }
  const lampMat=new THREE.MeshBasicMaterial({color:'#fff2bd'}),redMat=new THREE.MeshBasicMaterial({color:'#9c241b'});
  for(const side of[-1,1]){
    const housing=cylinder(body,brass,1.58,1.06,side*.80,.17,.23,16);housing.rotation.z=Math.PI/2;
    const face=mesh(new THREE.CircleGeometry(.13,18),lampMat,1.705,1.06,side*.80,body);face.rotation.y=Math.PI/2;
    cube(body,brass,-1.98,.9,side*.68,.08,.18,.15);
    const tail=cube(body,redMat,-2.025,.91,side*.68,.012,.10,.11);tail.userData.tail=true;
  }
  const plate=mesh(new THREE.PlaneGeometry(.66,.19),material('#ffffff',{map:textMap('BR 1912','','#ded6bd','#152b2b')}),-1.995,.65,0,body);plate.rotation.y=-Math.PI/2;
  lineCylinder(body,v3(1.72,.55,-.69),v3(1.72,.55,.69),.04,brass);
  lineCylinder(body,v3(-2.05,.5,-.72),v3(-2.05,.5,.72),.035,steel);
  const spare=mesh(new THREE.TorusGeometry(.32,.10,10,24),rubber,-1.25,1.13,-.89,body);
  mesh(new THREE.TorusGeometry(.29,.025,6,24),brass,-1.25,1.13,-.91,body);
  const beams=[];
  const beamMap=texture(128,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#fff0b02e');g.addColorStop(1,'#fff0b000');x.fillStyle=g;x.beginPath();x.moveTo(w*.42,0);x.lineTo(w*.58,0);x.lineTo(w,h);x.lineTo(0,h);x.fill();});
  for(const side of[-1,1]){
    const beam=mesh(new THREE.PlaneGeometry(3.4,13),new THREE.MeshBasicMaterial({map:beamMap,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),7.4,.04,side*.8,car);
    beam.rotation.x=-Math.PI/2;beam.rotation.z=-Math.PI/2;beam.castShadow=false;beams.push(beam);
  }
  car.userData={body,wheels,pivots,paint,beams};return car;
}

function makeSleigh(colour,spirit=false){
  const sled=new THREE.Group(),body=new THREE.Group();sled.add(body);
  const paint=material(colour,{metalness:.28,roughness:.32});
  const gold=material('#cd9d54',{metalness:.74,roughness:.22}),oak=material('#45312a');
  const seat=material('#843b40'),ribbon=material('#e4c577');
  roundedCube(body,paint,-.12,.72,0,3,.50,1.55,.08);
  roundedCube(body,seat,-.66,.98,0,.85,.20,1.32);
  const back=roundedCube(body,paint,-1.14,1.25,0,.19,.86,1.58);back.rotation.z=.14;
  for(const side of [-1,1]){
    const z=side*.76;
    const points=[[-1.86,.26],[-1.54,.15],[.94,.15],[1.48,.28],[1.72,.56],[1.71,.77],[1.58,.82]];
    const curve=new THREE.CatmullRomCurve3(points.map(([x,y])=>v3(x,y,z)));
    mesh(new THREE.TubeGeometry(curve,22,.073,7,false),gold,0,0,0,body);
    for(const x of [-1,.82])lineCylinder(body,v3(x,.18,z),v3(x-.15,.61,z),.07,oak);
    const rim=[[-1.48,1.34],[-.95,1.25],[-.25,.99],[.58,1.01],[1.26,1.31]];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim.map(([x,y])=>v3(x,y,z))),16,.057,8,false),gold,0,0,0,body);
    cube(body,paint,.38,.98,z,1.85,.3,.085);
    const lamp=mesh(new THREE.OctahedronGeometry(.16),new THREE.MeshBasicMaterial({color:'#ffda86'}),1.20,1.33,z,body);
    cylinder(body,gold,lamp.position.x,1.52,z,.125,.045);
  }
  // Two tied parcels remain visible from the chase camera.
  for(const [x,y,z,size,colour] of [[-1.42,.98,-.34,.46,'#b85041'],[-1.43,.96,.29,.40,'#426a56']]){
    cube(body,material(colour),x,y,z,size,.4,size);
    cube(body,ribbon,x,y,z,.06,.414,size+.01);cube(body,ribbon,x,y+.205,z,size,.012,.07);
  }
  const coat=material(spirit?'#aedbd5':'#334c49',spirit?{emissive:'#519f9b',emissiveIntensity:.55}:{});
  const face=material(spirit?'#c7efe4':'#caa282');
  const fabric=material(spirit?'#a2cec1':'#873e36');
  const oval=(x,y,z,rx,ry,rz,mat)=>{
    const shape=mesh(new THREE.SphereGeometry(1,14,10),mat,x,y,z,body);
    shape.scale.set(rx,ry,rz);return shape;
  };
  oval(-.64,1.37,0,.29,.36,.35,coat);
  oval(-.68,1.67,0,.23,.22,.34,coat);
  cylinder(body,fabric,-.62,1.83,0,.175,.12);
  oval(-.64,2.01,0,.175,.22,.158,face);
  oval(-.473,1.99,0,.044,.055,.045,face);
  for(const side of [-1,1]){
    oval(-.615,2.01,side*.157,.04,.06,.02,face);
    oval(-.499,2.045,side*.096,.014,.018,.015,oak);
    const shoulder=v3(-.64,1.68,side*.23),elbow=v3(-.47,1.40,side*.3),hand=v3(-.13,1.51,side*.26);
    lineCylinder(body,shoulder,elbow,.093,coat);lineCylinder(body,elbow,hand,.075,coat);
    oval(hand.x,hand.y,hand.z,.074,.068,.066,oak);
    const rein=new THREE.CatmullRomCurve3([hand,v3(.37,1.12,side*.43),v3(1.17,1.24,side*.61)]);
    mesh(new THREE.TubeGeometry(rein,12,.019,6,false),oak,0,0,0,body);
    lineCylinder(body,v3(-.6,1.12,side*.18),v3(-.10,1.16,side*.18),.11,coat);
    lineCylinder(body,v3(-.10,1.16,side*.18),v3(.06,.91,side*.18),.083,oak);
  }
  if(!spirit){
    cylinder(body,oak,-.66,2.16,0,.24,.043);
    cylinder(body,oak,-.66,2.28,0,.163,.23);
    cylinder(body,ribbon,-.66,2.19,0,.168,.035);
    const scarf=cube(body,fabric,-.865,1.59,.12,.045,.4,.12);scarf.rotation.z=.27;
  }else{
    oval(-.72,2.08,0,.186,.21,.185,coat);
  }
  sled.userData={body,paint,wheels:[],pivots:[]};return sled;
}

function makeSnow(scene){
  const count=240,span=65,high=20;
  const seeds=Array.from({length:count},(_,i)=>[noise(i+311)*span,noise(i+644)*high,noise(i+955)*span]);
  const positions=new THREE.Float32BufferAttribute(new Float32Array(count*3),3);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',positions);
  const snowflake=texture(24,24,(ctx,w,h)=>{
    const glow=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    glow.addColorStop(0,'white');glow.addColorStop(.38,'#fffffff0');glow.addColorStop(1,'#ffffff00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  });
  const snow=new THREE.Points(geometry,new THREE.PointsMaterial({map:snowflake,color:'#eef9ff',size:.115,transparent:true,opacity:.8,depthWrite:false}));
  snow.frustumCulled=false;scene.add(snow);
  const wrap=(n,length)=>n-length*Math.floor(n/length);
  return (player,time)=>{
    snow.position.set(player.x,0,player.z);
    seeds.forEach(([x,y,z],i)=>positions.setXYZ(i,
      wrap(x-player.x+time*.7,span)-span/2,wrap(y-time*(1.3+i%3*.25),high),wrap(z-player.z,span)-span/2));
    positions.needsUpdate=true;
  };
}

function facade(seed){
  let emitCanvas;
  const map=texture(512,512,(x,w,h)=>{
    emitCanvas=document.createElement('canvas');emitCanvas.width=w;emitCanvas.height=h;
    const e=emitCanvas.getContext('2d');e.fillStyle='#000';e.fillRect(0,0,w,h);
    const brick=['#735447','#8b7257','#64675b','#785a4c','#9a9075','#555d59'][seed%6];
    x.fillStyle=brick;x.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=12)for(let col=-1;col<18;col++){
      const px=col*32+(y/12%2?16:0);
      x.fillStyle=`rgba(20,24,18,${.07+noise(seed*50+col+y)*.12})`;x.fillRect(px,y,30,10);
      x.strokeStyle='#d2b9961c';x.strokeRect(px,y,30,10);
    }
    for(let floor=0;floor<3;floor++)for(let col=0;col<4;col++){
      const px=28+col*122,py=24+floor*150,lamp=noise(seed*37+floor*11+col*3)>.37;
      x.fillStyle='#c0b397';x.fillRect(px-6,py-5,80,111);
      x.fillStyle=lamp?'#ceb584':'#283d3b';x.fillRect(px,py,68,99);
      if(lamp){e.fillStyle='#b78f50';e.fillRect(px,py,68,99);}
      for(const c of[x,e]){
        c.strokeStyle=c===x?'#595c48':'#000';c.lineWidth=4;
        c.beginPath();c.moveTo(px+34,py);c.lineTo(px+34,py+99);c.moveTo(px,py+46);c.lineTo(px+68,py+46);c.stroke();
      }
      x.fillStyle='#4e4637';x.fillRect(px-9,py+106,86,7);
      x.fillStyle='#ddd3ae';x.fillRect(px-9,py+103,86,4);
    }
    x.fillStyle='#222f2a';x.fillRect(206,392,100,120);x.strokeStyle='#a99571';x.lineWidth=8;x.strokeRect(206,392,100,130);
    x.fillStyle='#bdab70';x.fillRect(218,407,76,42);x.fillStyle='#635c3e';x.fillRect(218,454,76,50);
    x.fillStyle='#c1a969';x.beginPath();x.arc(289,464,4,0,TAU);x.fill();
    x.fillStyle='#b7aa8b';x.fillRect(0,0,w,10);x.fillRect(0,492,w,8);
  });
  const emissiveMap=new THREE.CanvasTexture(emitCanvas);emissiveMap.colorSpace=THREE.SRGBColorSpace;
  return {map,emissiveMap};
}

function instanced(scene,geometry,mat,items){
  if(!items.length)return;
  const object=new THREE.InstancedMesh(geometry,mat,items.length),dummy=new THREE.Object3D();
  items.forEach((item,i)=>{
    dummy.position.set(item.x,item.y,item.z);dummy.rotation.set(item.rx||0,item.ry||0,item.rz||0);
    dummy.scale.set(item.sx||1,item.sy||1,item.sz||1);dummy.updateMatrix();object.setMatrixAt(i,dummy.matrix);
    if(item.colour)object.setColorAt(i,new THREE.Color(item.colour));
  });
  object.castShadow=true;object.receiveShadow=true;scene.add(object);return object;
}

function roofGeometry(){
  const p=[[-.5,0,-.5],[.5,0,-.5],[-.5,.5,0],[.5,.5,0],[-.5,0,.5],[.5,0,.5]],v=[];
  for(const face of[[0,2,1],[1,2,3],[2,4,3],[3,4,5],[0,4,2],[1,3,5]])for(const i of face)v.push(...p[i]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;
}

export function createWorld(canvas,route,answerLayer,{winter=false,rivals=['Green','Blue']}={}){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.45;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene();scene.fog=new THREE.Fog(winter?'#939fb5':'#9396a6',90,380);
  const camera=new THREE.PerspectiveCamera(62,1,.15,2400);
  const fill=new THREE.DirectionalLight('#b3cce5',1.45);scene.add(fill,fill.target);
  scene.add(new THREE.HemisphereLight('#a8bedf','#4a433c',1.45));
  const sun=new THREE.DirectionalLight('#f0c9b1',1.35);sun.position.set(80,130,-40);sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:260});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00025;sun.shadow.normalBias=.04;scene.add(sun,sun.target);
  const skyMaterial=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new THREE.Color(winter?'#192b49':'#142749')},horizon:{value:new THREE.Color(winter?'#a6b6ca':'#9e96a5')}},
    vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top,horizon;varying vec3 v;void main(){gl_FragColor=vec4(mix(horizon,top,pow(max(v.y,0.),.42)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
  const sky=mesh(new THREE.SphereGeometry(1800,32,16),skyMaterial);sky.castShadow=sky.receiveShadow=false;scene.add(sky);
  const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(new THREE.SphereGeometry(800,24,12),skyMaterial));
  const glowSun=mesh(new THREE.SphereGeometry(40,12,8),new THREE.MeshBasicMaterial({color:new THREE.Color(5,4,2.7)}),-350,500,-500,envScene);
  const pmrem=new THREE.PMREMGenerator(renderer),environment=pmrem.fromScene(envScene,.03);scene.environment=environment.texture;scene.environmentIntensity=.8;pmrem.dispose();
  const ground=mesh(new THREE.PlaneGeometry(4000,4000),material(winter?'#d2dee2':'#4a5948'),0,-.06,0,scene);ground.rotation.x=-Math.PI/2;
  const roadTexture=texture(512,512,(x,w,h)=>{
    x.fillStyle='#505854';x.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=27)for(let k=-1;k<12;k++){
      const px=k*48+(y/27%2?24:0),value=Math.floor((winter?103:65)+noise(k*17+y)*24);
      x.fillStyle=`rgb(${value},${value+5},${value+2})`;x.fillRect(px+1,y+1,45,24);
      x.fillStyle='#d4d4b518';x.fillRect(px+2,y+2,43,1);
    }
    for(let i=0;i<9000;i++){x.fillStyle=i%2?'#e5dcc60c':'#132c300f';x.fillRect(noise(i)*w,noise(i+30)*h,1,1);}
  });roadTexture.wrapS=roadTexture.wrapT=THREE.RepeatWrapping;
  function road(width,y,mat){
    const v=[],uv=[],indices=[],n=route.points.length;
    for(let i=0;i<=n;i++){
      const p=route.points[i%n],s=i===n?route.length:p.s;
      v.push(p.x+p.nx*width/2,y,p.z+p.nz*width/2,p.x-p.nx*width/2,y,p.z-p.nz*width/2);uv.push(0,s/5,1,s/5);
      if(i<n){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    return mesh(g,mat,0,0,0,scene);
  }
  road(20,.06,material(winter?'#d0dce0':'#868979',{roughness:.9}));
  road(14,.11,material('#ffffff',{map:roadTexture,bumpMap:roadTexture,bumpScale:.045,roughness:.44,metalness:.12}));
  const kerbs=[];
  for(let d=0;d<route.length;d+=2)for(const side of[-1,1]){
    const p=routeAt(route,d,side*7.15);kerbs.push({x:p.x,y:.16,z:p.z,ry:-p.heading,sx:1.9,sy:.24,sz:.25});
  }
  instanced(scene,new THREE.BoxGeometry(1,1,1),material('#b6b29b'),kerbs);
  buildTown();
  const vehicle=winter?makeSleigh:makeMotorcar;
  const player=vehicle('#5f1620'),traffic=[vehicle('#173f35',true),vehicle('#19364a',winter)];
  scene.add(player,...traffic);
  traffic.forEach((car,i)=>{
    const flag=new THREE.Sprite(new THREE.SpriteMaterial({map:textMap(rivals[i].toUpperCase(),'',i?'#254a65':'#275b48','#f2e5be')}));
    flag.position.set(-.6,2.9,0);flag.scale.set(1.45,.36,1);car.add(flag);
  });
  const glowMap=texture(128,128,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'#fff5c9');g.addColorStop(.08,'#ffe2a099');g.addColorStop(.35,'#ffd08a22');g.addColorStop(1,'#ffd08a00');x.fillStyle=g;x.fillRect(0,0,w,h);});
  const lampGlows=[],lampPositions=[];
  buildLamps();buildLandmarks();buildPark();
  const pointLights=Array.from({length:3},()=>{const l=new THREE.PointLight('#ffd59a',32,22,2);scene.add(l);return l;});
  const pickups=new THREE.Group();scene.add(pickups);let pickupObjects=[];
  const svgNS='http://www.w3.org/2000/svg',tethers=document.createElementNS(svgNS,'svg');
  tethers.classList.add('be-answer-tethers');tethers.setAttribute('aria-hidden','true');answerLayer.replaceChildren(tethers);
  let hudObstacles=[],questionTop=Infinity,frameShift=0;
  const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const snow=winter&&!reducedMotion?makeSnow(scene):null;
  const skidMarks=[];const skidMat=new THREE.MeshBasicMaterial({color:'#14282a',transparent:true,opacity:.25,depthWrite:false});
  const skidGeometry=new THREE.PlaneGeometry(.16,.75);let skidCursor=0,skidClock=0;
  for(let i=0;i<160;i++){const m=mesh(skidGeometry,skidMat,0,-1,0,scene);m.rotation.x=-Math.PI/2;m.castShadow=false;skidMarks.push(m);}
  let cameraAngle=0,cameraReady=false,width=1,height=1,look=v3(),time=0,brightness=1.45;

  function buildTown(){
    const walls=Array.from({length:6},()=>[]),fronts=Array.from({length:6},()=>[]),roofs=[],chimneys=[],trims=[],awnings=[];
    const cubeGeo=new THREE.BoxGeometry(1,1,1);
    let id=0;
    for(let d=10;d<route.length;d+=16){
      for(const side of[-1,1]){
        id++;const variant=Math.floor(noise(id*3)*6),w=12+noise(id)*3,h=6.8+noise(id+14)*6,depth=8+noise(id+21)*4;
        // Leave breathing room beside the park and the municipal buildings.
        if((d/route.length>.56&&d/route.length<.68&&side<0)||(d<38&&side>0))continue;
        const p=routeAt(route,d,side*(10.3+depth/2));
        if(Math.abs(closestRoad(route,p.x,p.z).offset)<10)continue;
        const ry=-p.heading,offset=side*(depth/2+.025),fx=p.x-p.nx*offset,fz=p.z-p.nz*offset;
        walls[variant].push({x:p.x,y:h/2,z:p.z,ry,sx:w,sy:h,sz:depth});
        fronts[variant].push({x:fx,y:h/2,z:fz,ry:ry+(side>0?Math.PI:0),sx:w,sy:h});
        roofs.push({x:p.x,y:h,z:p.z,ry,sx:w+.65,sy:2.5+noise(id)*1.2,sz:depth+.7,colour:winter?(id%3?'#ccd7df':'#b9c9d2'):(id%3?'#394744':'#595047')});
        trims.push({x:p.x,y:h-.12,z:p.z,ry,sx:w+.25,sy:.24,sz:depth+.2});
        const c=routeAt(route,d+w*.28,side*(11.8+depth/2));
        chimneys.push({x:c.x,y:h+1.1,z:c.z,ry,sx:.8,sy:2.6,sz:.75});
        if(id%7===0){
          const a=routeAt(route,d,side*9.75);awnings.push({x:a.x,y:2.7,z:a.z,ry,sx:w*.76,sy:.16,sz:1.6});
          const sign=mesh(new THREE.PlaneGeometry(w*.82,.9),material('#ffffff',{map:textMap((winter?['SCROOGE & MARLEY','POULTERER','OLD JOE','THE BAKER','FEZZIWIG & CO.']:['MILWARDS','COOPER & SONS','THE PALACE','BRUMLEY POST','HARRIS & CO.'])[id%5]),roughness:.7}),fx-p.nx*side*.06,3.45,fz-p.nz*side*.06,scene);
          sign.rotation.y=ry+(side>0?Math.PI:0);
        }
      }
    }
    walls.forEach((items,i)=>{
      instanced(scene,cubeGeo,material(['#665347','#8c795c','#626b61','#745448','#8b826c','#56625c'][i]),items);
      const maps=facade(i);instanced(scene,new THREE.PlaneGeometry(1,1),material('#ffffff',{...maps,emissive:'#ffffff',emissiveIntensity:1.7,roughness:.85}),fronts[i]);
    });
    instanced(scene,roofGeometry(),material('#ffffff',{roughness:.9}),roofs);
    instanced(scene,cubeGeo,material('#685649'),chimneys);
    instanced(scene,cubeGeo,material(winter?'#e5eef0':'#b5ab90'),trims);
    const stripe=texture(128,32,(x,w,h)=>{x.fillStyle='#a49b70';x.fillRect(0,0,w,h);x.fillStyle='#3e5b50';for(let k=0;k<w;k+=32)x.fillRect(k,0,16,h);});
    instanced(scene,cubeGeo,material('#ffffff',{map:stripe}),awnings);
    for(let i=0;i<30;i++){
      const a=i/30*TAU,r=1000+noise(i)*200,h=75+noise(i+11)*130;
      const hill=mesh(winter?new THREE.BoxGeometry(42,h*.65,40):new THREE.ConeGeometry(150+noise(i+8)*150,h,7),material('#65736a',{flatShading:true}),Math.cos(a)*r,h/2-25,Math.sin(a)*r,scene);hill.castShadow=false;
    }
  }

  function buildLamps(){
    const poles=[],arms=[],lanterns=[],caps=[];
    for(let d=8;d<route.length;d+=35)for(const side of[-1,1]){
      const p=routeAt(route,d,side*8.4),head=routeAt(route,d,side*7.7);
      poles.push({x:p.x,y:2.85,z:p.z,sy:5.7,sx:.09,sz:.09});
      arms.push({x:(p.x+head.x)/2,y:5.68,z:(p.z+head.z)/2,ry:-p.heading,sx:.12,sy:.12,sz:.86});
      lanterns.push({x:head.x,y:5.42,z:head.z,sx:.27,sy:.43,sz:.27});
      caps.push({x:head.x,y:5.66,z:head.z,ry:-p.heading,sx:.38,sy:.10,sz:.38});
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.75}));
      sprite.position.set(head.x,5.43,head.z);sprite.scale.set(2.8,2.8,1);scene.add(sprite);lampGlows.push(sprite);lampPositions.push(sprite.position);
      const pool=mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshBasicMaterial({map:glowMap,transparent:true,opacity:.13,depthWrite:false,blending:THREE.AdditiveBlending}),head.x,.13,head.z,scene);pool.rotation.x=-Math.PI/2;pool.castShadow=false;
    }
    const geo=new THREE.BoxGeometry(1,1,1),iron=material('#263d37',{metalness:.4});
    instanced(scene,geo,iron,poles);instanced(scene,geo,iron,arms);instanced(scene,geo,new THREE.MeshBasicMaterial({color:'#f8dfac'}),lanterns);instanced(scene,geo,iron,caps);
  }

  function buildLandmarks(){
    const stone=material('#a59b80'),dark=material('#394d46'),brick=material('#755443'),trim=material('#c5b99b');
    // Town-hall clock, four real clock faces and a copper roof.
    const p=routeAt(route,23,21),tower=new THREE.Group();tower.position.set(p.x,0,p.z);tower.rotation.y=-p.heading;scene.add(tower);
    cube(tower,stone,0,6,0,4.3,12,4.3);cube(tower,trim,0,12,0,4.8,.45,4.8);
    cube(tower,stone,0,14.2,0,3.7,4.0,3.7);
    const clock=texture(256,256,(x,w,h)=>{
      x.fillStyle='#eee2ba';x.beginPath();x.arc(w/2,h/2,120,0,TAU);x.fill();x.strokeStyle='#2d453c';x.lineWidth=9;x.stroke();
      x.fillStyle='#2d453c';x.font='bold 25px Georgia';x.textAlign='center';x.textBaseline='middle';
      for(let k=1;k<=12;k++){const a=k/12*TAU-Math.PI/2;x.fillText(['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][k-1],128+Math.cos(a)*91,128+Math.sin(a)*91);}
      x.lineWidth=8;x.beginPath();x.moveTo(128,128);x.lineTo(128,63);x.moveTo(128,128);x.lineTo(172,151);x.stroke();
    });
    for(let i=0;i<4;i++){
      const a=i/4*TAU,face=mesh(new THREE.CircleGeometry(1.35,32),material('#ffffff',{map:clock,emissiveMap:clock,emissive:'#fff4d7',emissiveIntensity:.25}),Math.sin(a)*1.87,14.35,Math.cos(a)*1.87,tower);face.rotation.y=a;
    }
    mesh(new THREE.ConeGeometry(3.4,4,4),material('#47675d',{metalness:.3}),0,18.1,0,tower).rotation.y=Math.PI/4;
    cylinder(tower,dark,0,20.8,0,.06,2.2);
    // Warehouses and tall chimneys occupy the factory quarter.
    const f=routeAt(route,route.length*.23,32),factory=new THREE.Group();factory.position.set(f.x,0,f.z);factory.rotation.y=-f.heading;scene.add(factory);
    for(let i=0;i<3;i++){
      cube(factory,brick,i*15-15,6,0,14,12,22);cube(factory,dark,i*15-15,12,0,14.8,.6,23);
      const chimney=cylinder(factory,brick,i*15-14,17+i*3,-5,1.25,34+i*6,12);cylinder(factory,trim,i*15-14,34+i*6,-5,1.5,.8,12);
    }
    const company=mesh(new THREE.PlaneGeometry(27,3),material('#ffffff',{map:(winter?textMap('FEZZIWIG & CO.','WAREHOUSE'):textMap('BIRLING & CO.','MANUFACTURERS · EST. 1875'))}),0,9,-11.04,factory);company.rotation.y=Math.PI;
    // A larger theatre frontage with a warm marquee and stone columns.
    const t=routeAt(route,route.length*.44,-25),theatre=new THREE.Group();theatre.position.set(t.x,0,t.z);theatre.rotation.y=-t.heading;scene.add(theatre);
    cube(theatre,stone,0,7,0,26,14,15);cube(theatre,trim,0,14,0,27,.7,16);
    for(let x=-10;x<=10;x+=4){cylinder(theatre,trim,x,5.2,8.1,.38,10.4);cube(theatre,dark,x,2.5,7.6,2.6,5,.2);}
    const title=mesh(new THREE.PlaneGeometry(23,2),material('#ffffff',{map:textMap(winter?'ROYAL EXCHANGE':'PALACE THEATRE'),emissive:'#c7a562',emissiveIntensity:.14}),0,11.6,7.6,theatre);
    cube(theatre,dark,0,4,9.1,25,.45,3.5);cube(theatre,trim,0,3.8,10.9,25,.18,.2);
    // A quiet canal outside the western terraces.
    const water=mesh(new THREE.PlaneGeometry(24,260),material('#3f6b70',{metalness:.55,roughness:.23}),-370,-.12,-80,scene);water.rotation.x=-Math.PI/2;
    cube(scene,stone,-355,.18,-80,2,.4,260);
    const rails=[];
    for(let z=-205;z<50;z+=2.8)rails.push({x:-354,y:.8,z,sx:.055,sy:1.4,sz:.055});
    instanced(scene,new THREE.BoxGeometry(1,1,1),dark,rails);cube(scene,dark,-354,1.25,-80,.055,.06,260);
  }

  function buildPark(){
    const trunks=[],leaves=[];
    for(let i=0;i<160;i++){
      const d=noise(i*5)*route.length,side=i%2?1:-1,p=routeAt(route,d,side*(22+noise(i+8)*28));
      if(Math.abs(closestRoad(route,p.x,p.z).offset)<19)continue;
      const h=3+noise(i+13)*3;
      trunks.push({x:p.x,y:h/2,z:p.z,sx:.25,sy:h,sz:.25});
      for(let k=0;k<3;k++)leaves.push({x:p.x+(noise(i+k*29)-.5)*2,y:h+.8+k*.5,z:p.z+(noise(i+k*31+7)-.5)*2,
        sx:2+noise(i+k)*1.4,sy:2.0+noise(i+k+16)*1.6,sz:2+noise(i+k+51)*1.4,colour:(winter?['#a9c3c9','#718e89','#aec3ba']:['#324f3b','#445d40','#536448'])[i%3]});
    }
    instanced(scene,new THREE.CylinderGeometry(.5,.65,1,7),material('#5a4a37'),trunks);
    instanced(scene,new THREE.IcosahedronGeometry(1,1),material('#ffffff',{roughness:1,flatShading:true}),leaves);
  }

  function setPickups(items){
    for(const object of pickupObjects){
      pickups.remove(object);
      object.traverse(child=>{child.geometry?.dispose();if(child.material){child.material.map?.dispose();child.material.dispose();}});
    }
    answerLayer.replaceChildren(tethers);tethers.replaceChildren();
    pickupObjects=items.map((item,index)=>{
      const group=new THREE.Group();group.position.set(item.x,0,item.z);
      const gem=material(item.colour,{metalness:.55,roughness:.23,emissive:item.colour,emissiveIntensity:.30});
      const ring=mesh(new THREE.TorusGeometry(1.15,.065,7,40),gem,0,.18,0,group);ring.rotation.x=Math.PI/2;
      const envelope=new THREE.Group();group.add(envelope);envelope.position.y=1.35;
      if(winter){
        cube(envelope,gem,0,0,0,.91,.77,.91);
        const ribbon=material('#f5dc9b',{metalness:.44});
        cube(envelope,ribbon,0,0,0,.15,.80,.93);cube(envelope,ribbon,0,0,0,.93,.80,.14);
      }else{
        cube(envelope,material('#f0e3b9'),0,0,0,1.08,.72,.16);
        const flap=mesh(new THREE.ConeGeometry(.57,.37,3),gem,0,.2,.11,envelope);flap.rotation.z=Math.PI;flap.scale.z=.15;
      }
      const beam=mesh(new THREE.CylinderGeometry(.035,.12,4,8),new THREE.MeshBasicMaterial({color:item.colour,transparent:true,opacity:.20,depthWrite:false}),0,2.2,0,group);beam.castShadow=false;
      const label=document.createElement('span');label.className='be-sky-answer';label.setAttribute('role','listitem');
      const word=document.createElement('strong'),range=document.createElement('small');word.textContent=item.word;range.className='be-sky-distance';range.textContent='Ahead';label.append(word,range);label.style.setProperty('--answer-colour',item.colour);answerLayer.append(label);
      const line=document.createElementNS(svgNS,'line');line.setAttribute('stroke',item.colour);tethers.append(line);
      group.userData={point:item,index,envelope,ring,label,range,line,labelWidth:0,labelHeight:0};pickups.add(group);return group;
    });
    updateLayout();
  }
  function updateLayout(){
    const base=canvas.getBoundingClientRect(),stage=canvas.parentElement;
    hudObstacles=[...stage.parentElement.querySelectorAll('.be-header,.be-map,.be-speed,.be-lap,.be-race,.be-evidence,.be-paused')]
      .map(element=>element.getBoundingClientRect()).filter(rect=>rect.width&&rect.height)
      .map(rect=>({left:rect.left-base.left,right:rect.right-base.left,top:rect.top-base.top,bottom:rect.bottom-base.top}));
    const evidence=stage.querySelector('.be-evidence');
    questionTop=evidence&&!evidence.hidden?evidence.getBoundingClientRect().top-base.top:Infinity;
    if(Number.isFinite(questionTop))stage.style.setProperty('--be-question-depth',`${base.height-questionTop}px`);
    for(const object of pickupObjects){object.userData.labelWidth=0;object.userData.labelHeight=0;}
  }
  function drawAnswerLabels(state){
    const active=state.phase==='driving'||state.phase==='paused';answerLayer.hidden=!active;
    if(!active)return;
    const direction=camera.getWorldDirection(v3()),candidates=[];
    for(const group of pickupObjects){
      const data=group.userData,point=data.point;
      const ahead=(point.x-camera.position.x)*direction.x+(point.z-camera.position.z)*direction.z;
      const visible=!state.hiddenPickups.has(data.index)&&point.progress>=state.player.progress-10&&ahead>1;
      group.visible=visible;data.label.hidden=!visible;data.line.style.display=visible?'':'none';
      if(!visible)continue;
      data.range.textContent=`${Math.max(0,Math.round((point.progress-state.player.progress)/5)*5)} m`;
      const distance=Math.hypot(point.x-camera.position.x,point.z-camera.position.z);
      const altitude=clamp(9+distance*.18,8,48);
      const skyPoint=v3(point.x,altitude,point.z).project(camera),groundPoint=v3(point.x,.3,point.z).project(camera);
      if(!data.labelWidth){const rect=data.label.getBoundingClientRect();data.labelWidth=rect.width;data.labelHeight=rect.height;}
      candidates.push({index:data.index,x:(skyPoint.x*.5+.5)*width,y:(-.5*skyPoint.y+.5)*height,
        width:data.labelWidth,height:data.labelHeight+5,distance,
        groundX:(groundPoint.x*.5+.5)*width,groundY:(-.5*groundPoint.y+.5)*height});
    }
    for(const item of arrangeAnswerLabels(candidates,width,height,hudObstacles)){
      const data=pickupObjects[item.index].userData;
      data.label.style.transform=`translate3d(${item.x-item.width/2}px,${item.y-item.height/2}px,0)`;
      data.line.setAttribute('x1',item.x);data.line.setAttribute('y1',item.y+item.height/2);
      data.line.setAttribute('x2',clamp(item.groundX,-100,width+100));data.line.setAttribute('y2',clamp(item.groundY,0,height+100));
    }
  }

  function setPaint(colour){player.userData.paint.color.set(colour);}
  function resize(){
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
    width=rect.width;height=rect.height;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.setSize(width,height,false);
    camera.aspect=width/height;camera.updateProjectionMatrix();updateLayout();
  }
  function syncCar(object,state,dt){
    object.position.set(state.x,0,state.z);object.rotation.y=-state.heading;
    object.userData.wheels.forEach(w=>w.rotation.z=-state.wheelRotation);
    object.userData.pivots.forEach(w=>w.rotation.y=-state.steering*.4);
    const body=object.userData.body;
    body.rotation.x=damp(body.rotation.x,-state.yawRate*Math.abs(state.forward)*.002,7,dt);
    body.rotation.z=damp(body.rotation.z,-state.brake*.015+Math.sin(state.odometer*8)*Math.min(.004,Math.abs(state.forward)*.0003),9,dt);
  }
  function render(state,dt){
    time+=dt;const p=state.player;
    syncCar(player,p,dt);state.traffic.forEach((car,i)=>syncCar(traffic[i],car,dt));
    const intro=state.phase==='intro';
    if(intro){
      const a=p.heading-2.2+Math.sin(time*.13)*.35;
      const heroDistance=6.5*Math.max(1,.88/camera.aspect);
      camera.position.set(p.x+Math.cos(a)*heroDistance,2.7+(heroDistance-6.5)*.14,p.z+Math.sin(a)*heroDistance);camera.lookAt(p.x,.95,p.z);camera.fov=43;
      camera.setViewOffset(width,height,width<640?0:-width*.18,width<640?height*.19:0,width,height);cameraReady=false;
    }else{
      camera.clearViewOffset();const speed=Math.abs(p.forward);
      if(!cameraReady){cameraAngle=p.heading;look.set(p.x+Math.cos(p.heading)*4,.9,p.z+Math.sin(p.heading)*4);
        camera.position.set(p.x-Math.cos(p.heading)*8,3.2,p.z-Math.sin(p.heading)*8);cameraReady=true;}
      cameraAngle+=wrapAngle(p.heading-cameraAngle)*(1-Math.exp(-dt*4.8));
      const mobileBack=clamp((.85-camera.aspect)*10,0,6);
      const distance=7.2+speed*.13+mobileBack,target=v3(p.x-Math.cos(cameraAngle)*distance,3.0+speed*.035+mobileBack*.12,p.z-Math.sin(cameraAngle)*distance);
      const safe=closestRoad(route,target.x,target.z,p.roadIndex);
      if(Math.abs(safe.offset)>8.5){const correction=(Math.abs(safe.offset)-8.5)*Math.sign(safe.offset);target.x-=safe.nx*correction;target.z-=safe.nz*correction;}
      camera.position.lerp(target,1-Math.exp(-dt*7));
      look.lerp(v3(p.x+Math.cos(cameraAngle)*(4+speed*.11),.9,p.z+Math.sin(cameraAngle)*(4+speed*.11)),1-Math.exp(-dt*9));
      const currentSafe=closestRoad(route,camera.position.x,camera.position.z,p.roadIndex);
      if(Math.abs(currentSafe.offset)>8.5){const correction=(Math.abs(currentSafe.offset)-8.5)*Math.sign(currentSafe.offset);camera.position.x-=currentSafe.nx*correction;camera.position.z-=currentSafe.nz*correction;}
      camera.lookAt(look);camera.fov=damp(camera.fov,60+speed*.48,3,dt);
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(!intro){
      const tail=v3(p.x-Math.cos(p.heading)*2,0,p.z-Math.sin(p.heading)*2).project(camera);
      const shift=Number.isFinite(questionTop)?clamp((-.5*tail.y+.5)*height-questionTop+52,0,height*.28):0;
      frameShift=damp(frameShift,shift,7,dt);
      if(frameShift>1){camera.setViewOffset(width,height,0,frameShift,width,height);camera.updateProjectionMatrix();}
      if(!reducedMotion&&p.collision>.05)camera.rotateZ(Math.sin(time*38)*p.collision*.014);
      camera.updateMatrixWorld();
    }
    snow?.(p,time);
    sky.position.copy(camera.position);
    sun.position.set(p.x+80,130,p.z-40);sun.target.position.set(p.x,0,p.z);sun.target.updateMatrixWorld();
    const nearby=lampPositions.map(pos=>({pos,d:pos.distanceToSquared(player.position)})).sort((a,b)=>a.d-b.d);
    pointLights.forEach((light,i)=>light.position.copy(nearby[i].pos));
    pickupObjects.forEach((group,i)=>{group.visible=!state.hiddenPickups?.has(i);group.userData.envelope.rotation.y=time*.8;group.userData.envelope.position.y=1.2+Math.sin(time*2+i)*.12;group.userData.ring.rotation.z=time*.3;});
    skidClock+=dt;
    if(state.phase==='driving'&&Math.abs(p.forward)>6&&(Math.abs(p.slip)>1.4||state.handbrake)&&skidClock>.045){
      skidClock=0;
      for(const side of[-1,1]){
        const mark=skidMarks[skidCursor++%skidMarks.length];
        mark.position.set(p.x-Math.cos(p.heading)*1.25-Math.sin(p.heading)*side*.88,.125,p.z-Math.sin(p.heading)*1.25+Math.cos(p.heading)*side*.88);
        mark.rotation.z=-p.heading+Math.PI/2;
      }
    }
    fill.position.copy(camera.position).add(v3(0,3,0));fill.target.position.set(p.x,1,p.z);fill.target.updateMatrixWorld();
    renderer.render(scene,camera);drawAnswerLabels(state);
  }
  function resetCamera(){cameraReady=false;frameShift=0;}
  function toggleBrightness(){brightness=brightness<1.7?1.95:1.45;renderer.toneMappingExposure=brightness;return brightness>1.7;}
  function dispose(){
    scene.traverse(object=>{object.geometry?.dispose();if(object.material){for(const m of Array.isArray(object.material)?object.material:[object.material]){m.map?.dispose();m.emissiveMap?.dispose();m.dispose();}}});
    answerLayer.replaceChildren();environment.dispose();renderer.dispose();
  }
  return {render,resize,updateLayout,setPickups,setPaint,resetCamera,toggleBrightness,dispose};
}
