import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

const $ = s => document.querySelector(s);
const status = $('#status');
await RAPIER.init();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc4d0);
scene.fog = new THREE.Fog(0x9bc4d0, 45, 145);
const camera = new THREE.PerspectiveCamera(72, innerWidth/innerHeight, .06, 180);
camera.position.set(0,1.65,5);
const renderer = new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
renderer.setSize(innerWidth,innerHeight);
renderer.xr.enabled = true;
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdaf3ff,0x58664c,1.8));
const sun = new THREE.DirectionalLight(0xffe5bd,1.9);
sun.position.set(-18,30,12); scene.add(sun);

const world = new RAPIER.World({x:0,y:-9.81,z:0});
world.timestep = 1/72;
const v3 = (x,y,z)=>new THREE.Vector3(x,y,z);
const material = (color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness});
const mats = {
  grass:material(0x547b4e), earth:material(0x9c906c), rock:material(0x69757a),
  wood:material(0x77543b), blue:material(0x327e9a), orange:material(0xe4a04b),
  body:material(0x638b9a), limb:material(0x91abb4), dark:material(0x334b55)
};
const bodies = [], ragdolls = [], interactables = [];
const tempQ = new THREE.Quaternion();

function addFixedBox(x,y,z,sx,sy,sz,mat=mats.rock){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);mesh.position.set(x,y,z);scene.add(mesh);
 const rb=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x,y,z));
 world.createCollider(RAPIER.ColliderDesc.cuboid(sx/2,sy/2,sz/2),rb);
 return mesh;
}
function addDynamic(kind,x,y,z,size=.28,color=0xd99b4b){
 const geo=kind==='ball'?new THREE.SphereGeometry(size,12,8):new THREE.BoxGeometry(size*1.7,size*1.7,size*1.7);
 const mesh=new THREE.Mesh(geo,material(color,.6));mesh.position.set(x,y,z);scene.add(mesh);
 const rb=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,y,z).setCcdEnabled(true).setLinearDamping(.12).setAngularDamping(.18));
 const col=kind==='ball'?RAPIER.ColliderDesc.ball(size):RAPIER.ColliderDesc.cuboid(size*.85,size*.85,size*.85);
 col.setDensity(1.1).setRestitution(.22).setFriction(.8);
 world.createCollider(col,rb);
 const item={mesh,rb,heldBy:null,kind};bodies.push(item);interactables.push(mesh);return item;
}

// Ground and playable island platform
addFixedBox(0,-.3,0,100,.6,100,mats.grass);
const island = new THREE.Mesh(new THREE.CylinderGeometry(43,48,3,48),mats.earth);
island.position.y=-1.8;scene.add(island);
addFixedBox(0,.05,-10,15,.2,12,mats.rock);
addFixedBox(-7,1.2,-10,.45,2.4,12,mats.wood);
addFixedBox(7,1.2,-10,.45,2.4,12,mats.wood);
addFixedBox(0,2.4,-16,14,.35,.45,mats.blue);
addFixedBox(-15,.8,-2,5,1.6,5,mats.wood);
addFixedBox(15,.8,-2,5,1.6,5,mats.wood);

// Low-cost procedural forest ring
for(let i=0;i<34;i++){
 const a=i*Math.PI*2/34,r=27+(i%4)*2.4,x=Math.cos(a)*r,z=Math.sin(a)*r;
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.27,2.2,6),mats.wood);trunk.position.set(x,1.1,z);scene.add(trunk);
 const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.35,1),material(i%2?0x386b45:0x477b4c));crown.position.set(x,2.7,z);scene.add(crown);
}
for(let i=0;i<18;i++)addDynamic(i%2?'box':'ball',-4+(i%6)*1.5,1.2+Math.floor(i/6)*.8,-8,.25,i%2?0xe1a04c:0x55aabd);

// Labels on signs
function makeSign(text,x,y,z){
 const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d);
 ctx.fillStyle='#122e38';ctx.fillRect(0,0,512,128);ctx.fillStyle='#edf7f4';ctx.font='bold 38px system-ui';ctx.textAlign='center';ctx.fillText(text,256,78);
 const tex=new THREE.CanvasTexture(c),m=new THREE.Mesh(new THREE.PlaneGeometry(5,1.25),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
 m.position.set(x,y,z);scene.add(m);
}
makeSign('PHYSICS LAB',0,3.5,-17);makeSign('TRAINING ZONE',0,3.5,-25);makeSign('ISLAND SANDBOX',0,3.5,9);

// Articulated ragdoll: rigid capsules and spherical joints, connected with Rapier impulse joints.
// These are physical training dummies, not detailed human anatomy.
function createRagdoll(x,z){
 const parts=[];
 const makePart=(name,px,py,pz,r,len,mass=1)=>{
  const mesh=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,3,7),name==='torso'?mats.body:mats.limb);scene.add(mesh);
  const rb=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x+px,py,pz+z).setCanSleep(false).setLinearDamping(.16).setAngularDamping(.3));
  world.createCollider(RAPIER.ColliderDesc.capsule(len/2,r).setDensity(mass).setFriction(.8),rb);
  const part={name,mesh,rb};parts.push(part);return part;
 };
 const torso=makePart('torso',0,1.22,0,.27,.48,2.8);
 const headMesh=new THREE.Mesh(new THREE.SphereGeometry(.19,12,10),mats.orange);scene.add(headMesh);
 const headRB=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,1.92,z).setCanSleep(false).setAngularDamping(.35));
 world.createCollider(RAPIER.ColliderDesc.ball(.19).setDensity(.8).setFriction(.7),headRB);
 const head={name:'head',mesh:headMesh,rb:headRB};parts.push(head);
 const leftArm=makePart('leftArm',-.42,1.25,0,.105,.38,.7);
 const rightArm=makePart('rightArm',.42,1.25,0,.105,.38,.7);
 const leftFore=makePart('leftForearm',-.56,.82,0,.09,.34,.55);
 const rightFore=makePart('rightForearm',.56,.82,0,.09,.34,.55);
 const leftLeg=makePart('leftLeg',-.17,.42,0,.13,.43,1.3);
 const rightLeg=makePart('rightLeg',.17,.42,0,.13,.43,1.3);
 const leftShin=makePart('leftShin',-.17,.03,0,.105,.36,1);
 const rightShin=makePart('rightShin',.17,.03,0,.105,.36,1);
 const links=[
  [torso,head,0,.56,0],[torso,leftArm,-.34,.22,0],[torso,rightArm,.34,.22,0],
  [leftArm,leftFore,-.12,-.4,0],[rightArm,rightFore,.12,-.4,0],
  [torso,leftLeg,-.16,-.48,0],[torso,rightLeg,.16,-.48,0],
  [leftLeg,leftShin,0,-.42,0],[rightLeg,rightShin,0,-.42,0]
 ];
 const joints=[];
 for(const [a,b,ax,ay,az] of links){
  const anchorA={x:ax,y:ay,z:az},anchorB={x:0,y:ay===.56?-.25:ay===.22?-.24:ay===-.4?.22:ay===-.48?.22:-.22,z:0};
  const joint=world.createImpulseJoint(RAPIER.JointData.spherical(anchorA,anchorB),a.rb,b.rb,true);joints.push(joint);
 }
 // Head joint anchor correction uses generic spherical constraints; joint damping from rigid body angular damping.
 ragdolls.push({parts,joints,root:torso,home:v3(x,0,z),balance:0});
 return ragdolls[ragdolls.length-1];
}
for(let i=0;i<5;i++)createRagdoll(-5+i*2.5,-24);

// VR controllers and interaction ray lines
const controllers=[renderer.xr.getController(0),renderer.xr.getController(1)];
const held=new Map();
for(const c of controllers){
 scene.add(c);
 const ray=new THREE.Line(new THREE.BufferGeometry().setFromPoints([v3(0,0,0),v3(0,0,-5)]),new THREE.LineBasicMaterial({color:0xd9fff5}));
 c.add(ray);
 c.addEventListener('squeezestart',()=>grab(c));
 c.addEventListener('squeezeend',()=>release(c));
 c.addEventListener('selectstart',()=>poke(c));
}
const raycaster=new THREE.Raycaster();
function getRay(c){
 const origin=new THREE.Vector3();c.getWorldPosition(origin);
 const dir=v3(0,0,-1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion()));
 return {origin,dir};
}
function grab(c){
 const {origin,dir}=getRay(c);raycaster.set(origin,dir);
 const hits=raycaster.intersectObjects(bodies.map(b=>b.mesh),false);
 if(!hits.length)return;
 const item=bodies.find(b=>b.mesh===hits[0].object);if(!item)return;
 item.heldBy=c;held.set(c,item);
}
function release(c){
 const item=held.get(c);if(!item)return;
 const {dir}=getRay(c);item.rb.setLinvel({x:dir.x*4.5,y:dir.y*4.5,z:dir.z*4.5},true);
 item.heldBy=null;held.delete(c);
}
function poke(c){
 const {origin,dir}=getRay(c);raycaster.set(origin,dir);
 const targetMeshes=ragdolls.flatMap(d=>d.parts.map(p=>p.mesh));
 const hit=raycaster.intersectObjects(targetMeshes,false)[0];if(!hit)return;
 const d=ragdolls.find(v=>v.parts.some(p=>p.mesh===hit.object));if(!d)return;
 const part=d.parts.find(p=>p.mesh===hit.object);
 part.rb.applyImpulse({x:dir.x*2.4,y:dir.y*2.4,z:dir.z*2.4},true);
}

// Optional WebXR hand-joint visualisation. Actual pinch-grab is best-effort; controller grab remains supported.
const handMarkers=[];
for(let h=0;h<2;h++){
 const group=new THREE.Group();scene.add(group);
 for(let j=0;j<25;j++){const dot=new THREE.Mesh(new THREE.SphereGeometry(.014,5,4),new THREE.MeshBasicMaterial({color:0xf4fff8}));group.add(dot);}
 handMarkers.push(group);
}
function updateHands(){
 const frame=renderer.xr.getFrame(),session=renderer.xr.getSession();if(!frame||!session)return;
 let index=0;
 for(const input of session.inputSources){
  if(!input.hand)continue;
  const group=handMarkers[index++];let j=0;
  for(const [jointName,jointSpace] of input.hand){
   const pose=frame.getJointPose(jointSpace,renderer.xr.getReferenceSpace());
   if(pose&&j<group.children.length){group.children[j].position.set(pose.transform.position.x,pose.transform.position.y,pose.transform.position.z);j++;}
  }
  group.visible=true;
 }
 while(index<handMarkers.length)handMarkers[index++].visible=false;
}

// Avatar body proxy: headset position drives a simple visible torso proxy in desktop preview only.
const avatar=new THREE.Group();scene.add(avatar);
const avatarBody=new THREE.Mesh(new THREE.CapsuleGeometry(.23,.65,4,8),mats.blue);avatarBody.position.y=-.45;avatar.add(avatarBody);
const avatarHead=new THREE.Mesh(new THREE.SphereGeometry(.15,10,8),mats.orange);avatarHead.position.y=.05;avatar.add(avatarHead);

let accumulator=0,last=performance.now(),desktopYaw=0;
function syncBody(item){
 const p=item.rb.translation(),q=item.rb.rotation();
 item.mesh.position.set(p.x,p.y,p.z);item.mesh.quaternion.set(q.x,q.y,q.z,q.w);
}
function syncRagdolls(){
 for(const d of ragdolls)for(const p of d.parts)syncBody(p);
}
function updateHeld(){
 for(const [c,item] of held){
  const pos=new THREE.Vector3(0,0,-.7).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())).add(c.getWorldPosition(new THREE.Vector3()));
  item.rb.setTranslation({x:pos.x,y:pos.y,z:pos.z},true);item.rb.setLinvel({x:0,y:0,z:0},true);
  item.rb.setAngvel({x:0,y:0,z:0},true);
 }
}
function locomotion(){
 const session=renderer.xr.getSession();if(!session)return;
 for(const source of session.inputSources){
  const gp=source.gamepad;if(!gp)continue;
  const axes=gp.axes;if(axes.length<4)continue;
  const x=axes[2]||0,y=axes[3]||0;
  if(source.handedness==='left'&&Math.abs(x)+Math.abs(y)>.16){
   const yaw=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ').y;
   const move=v3(x,0,y).applyAxisAngle(v3(0,1,0),yaw);
   camera.position.addScaledVector(move,1.8/72);
  }
  if(source.handedness==='right'&&Math.abs(x)>.8)camera.rotation.y-=Math.sign(x)*.025;
 }
}
function animate(now){
 const dt=Math.min((now-last)/1000,.04);last=now;accumulator+=dt;
 updateHeld();locomotion();
 while(accumulator>=1/72){world.step();accumulator-=1/72;}
 for(const b of bodies)if(!b.heldBy)syncBody(b);
 syncRagdolls();updateHands();
 if(!renderer.xr.isPresenting){
  avatar.position.copy(camera.position);avatar.rotation.y=desktopYaw;
  avatar.visible=true;
 }else avatar.visible=false;
 renderer.render(scene,camera);
}
renderer.setAnimationLoop(animate);

$('#enter').onclick=async()=>{
 if(!navigator.xr){status.textContent='WebXR unavailable. Use Meta Quest Browser and HTTPS.';return;}
 try{
  if(!await navigator.xr.isSessionSupported('immersive-vr'))throw new Error('Immersive VR not supported.');
  const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','hand-tracking']});
  await renderer.xr.setSession(session);status.textContent='VR session active.';
 }catch(e){status.textContent=e.message;}
};
$('#spawn').onclick=()=>addDynamic(Math.random()>.5?'box':'ball',camera.position.x,camera.position.y+1,camera.position.z-2,.28,Math.random()>.5?0xe0a04a:0x5db4c4);
$('#reset').onclick=()=>{
 for(const b of bodies){world.removeRigidBody(b.rb);scene.remove(b.mesh);}
 bodies.length=0;interactables.length=0;
 for(let i=0;i<18;i++)addDynamic(i%2?'box':'ball',-4+(i%6)*1.5,1.2+Math.floor(i/6)*.8,-8,.25,i%2?0xe1a04c:0x55aabd);
};
status.textContent='Rapier WASM physics loaded. Enter VR to begin.';
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
