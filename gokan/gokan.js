// 五感 専用ページの3D：章ごとに模型の見え方を変える
import * as THREE from 'three';
import {GLTFLoader} from './3d/lib/addons/loaders/GLTFLoader.js';
import {toCreasedNormals,mergeGeometries} from './3d/lib/addons/utils/BufferGeometryUtils.js';
import {MeshBVH,acceleratedRaycast} from './3d/lib/three-mesh-bvh.module.js';
import {Sky} from './3d/lib/addons/objects/Sky.js';
import {EffectComposer} from './3d/lib/addons/postprocessing/EffectComposer.js';
import {OutputPass} from './3d/lib/addons/postprocessing/OutputPass.js';
import {ShaderPass} from './3d/lib/addons/postprocessing/ShaderPass.js';
import {N8AOPass} from './3d/lib/N8AO.js';

THREE.Mesh.prototype.raycast=acceleratedRaycast;
const $=id=>document.getElementById(id),body=document.body;
const isTouch=matchMedia('(pointer:coarse)').matches;if(isTouch)body.classList.add('touch');
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const V=(x,y,z)=>new THREE.Vector3(x,y,z),D2R=Math.PI/180,EYE=1.55;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},ease=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};

// ===== 歩く道のり（0〜2は本人が調整した地点。3以降は仮） =====
const SENSE=[['見る','#f6e7c6','#8a6512'],['聞く','#e6def2','#5b4687'],['嗅ぐ','#f3e1d6','#8a4b2a'],['触れる','#dcebd9','#2f6a2c'],['味わう','#f4d9dc','#97303d']];
const STOPS=[
 {t:'駅から、2階の畳まで',p:'スクロールで歩く。奥へ進むほど街の刺激が減り、自分の体でひらく感覚が増えていく。',s:['','','','',''],pos:[52.59,25,48.762],yaw:43.34,r:0.05,mm:35,sun:[-35,32],snd:[.35,0,.1,0,0,0]},
 {t:'駅から東の広場',p:'電車と人の声。まだ街の刺激の中にいる。',s:['駅前の雑踏','電車・人の声','','アスファルト',''],n:0,pos:[42.237,1.47,2.799],yaw:84.61,r:0.66,mm:33,sun:[-55,28],snd:[1,1,.1,0,0,0]},
 {t:'入口の芝の段々',p:'芝の斜面が立ち上がり、足が自然と止まる。',s:['芝の斜面が立ち上がる','広場のざわめき','刈った草','芝の段に座る',''],n:3,pos:[12.178,1.47,1.569],yaw:92.84,r:0.6,mm:24,sun:[-60,26],snd:[.55,.2,.3,.25,0,0]},
 {t:'受付・土間キッチン',p:'かまどの火とパンの匂い。だれかと同じものを食べる。',s:['かまどの火','調理の音・話し声','パンを焼く匂い','洗い出しの土間','一緒に食べる'],n:4,at:{x:17.2,z:7.6,h:0},look:[0.75,0.66],r:0.46,mm:32,sun:[-25,30],snd:[.2,0,.1,.2,.9,0]},
 {t:'中庭',p:'ケヤキの木もれ日。砂利を踏む音で、歩く速さが落ちる。',s:['ケヤキの木もれ日','落ち葉・砂利を踏む音','土の匂い','土の地面',''],n:4,at:{x:7,z:1.2,h:0},look:[-1,-0.03],r:0.66,mm:35,sun:[-72,24],snd:[.1,0,.35,1,0,0]},
 {t:'段々を下りて、半地下の工房',p:'上から落ちる光の下で手を動かす。木くずと粘土の匂い。',s:['作る手元・上から落ちる光','工具の音・ろくろの回転','木くず・粘土','木・粘土・布',''],n:4,at:{x:3,z:-7.2,h:-1.8},look:[-0.8,-0.6],r:0.66,mm:30,sun:[-15,58],snd:[.04,0,0,.1,0,1]},
 {t:'芝のリボンを歩く',p:'素足で芝の上へ。空が広がり、風の音だけになる。',s:['空が広がる','風の音','草と土','素足で芝',''],n:4,at:{x:15,z:-11.6,h:4},look:[-1,-0.03],r:0.62,mm:35,sun:[-78,20],snd:[.15,0,1,.5,0,0]},
 {t:'楕円開口のガラスの上',p:'足元に、工房で手を動かす人の気配。',s:['足元に工房の気配','工房の音がかすかに','','ガラスの硬さ',''],n:3,at:{x:2.2,z:-12.6,h:5},look:[-1,0.02],r:0.3,mm:35,sun:[-35,48],snd:[.1,0,.6,.2,0,.35]},
 {t:'段々の塔の屋上',p:'キャンパスと街の遠景。電車はもう遠く小さい。',s:['キャンパスと街の遠景','電車が遠く小さく','風の匂い','手すりの木',''],n:4,at:{x:-34.6,z:2.7,h:7.7},look:[1,-0.55],r:0.56,mm:35,sun:[-5,34],snd:[.25,.35,.9,0,0,0]},
 {t:'2階の余白の畳',p:'障子越しの光の中で、何もしない。',s:['障子越しの光','静けさ','畳・杉','畳に寝転ぶ','お茶'],n:5,at:{x:-29.2,z:-4,h:3.3},look:[1,0.63],r:0.5,mm:30,sun:[-30,30],snd:[0,0,.12,.15,0,0]}];
const VIAS=[[{x:54,y:9,z:9}],[],[{x:12,z:3.6,h:0},{x:11.8,z:6.4,h:0},{x:14.6,z:6.6,h:0}],[{x:14.6,z:6.6,h:0},{x:11.6,z:6.2,h:0},{x:10.2,z:3,h:0}],
 [{x:4,z:-0.8,h:0},{x:2.9,z:-3.4,h:-1},{x:2.9,z:-5.3,h:-1.8}],[{x:2.9,z:-5.3,h:-1.8},{x:2.9,z:-3.4,h:-1},{x:4.5,y:6.2,z:-5.5},{x:9,z:-10,h:4}],[],
 [{x:4,z:-15.6,h:4.8},{x:-2,z:-16.2,h:5.4},{x:-8,z:-15.8,h:6},{x:-14,z:-13,h:6.5},{x:-20,z:-11,h:7.1},{x:-26,z:-8,h:7.7},{x:-32,z:-4,h:8.3},{x:-35,z:-1,h:8.6},{x:-35.2,z:1.8,h:8}],
 [{x:-40.5,y:9.3,z:2.4},{x:-41,y:4.9,z:-2.5},{x:-35.5,z:-3.6,h:3.3}]];
// 人と時間（7時〜23時、春分の日）
const DAY=[
 {h:7,who:'地域の人',t:'コワーキングが開く',p:'出勤前に、縁側の席でメールを片付ける。7時から23時まで、登録すれば誰でも使える。',view:{at:{x:-1,z:-0.5,h:0},look:[1,-0.18],r:0.56,mm:28},snd:[.3,.2,.2,.5,0,0]},
 {h:10,who:'学生',t:'授業の空き時間',p:'芝のリボンで寝転ぶ。足元の楕円のガラス越しに、工房の大テーブルを囲む人が見える。',stop:7,snd:[.1,0,.8,.4,0,.2]},
 {h:13,who:'企業の人',t:'打ち合わせのあとで',p:'2階の会議室で打ち合わせ。そのまま工房へ下りて、学生と試作品を囲む。',stop:5,snd:[.04,0,0,.1,0,1]},
 {h:15,who:'地域の人',t:'かまどを囲む',p:'土間キッチンで、地域の人がかまどを囲んで料理する。通り土間を抜ける学生が、匂いにつられて立ち寄る。',stop:3,snd:[.2,0,.1,.2,.9,0]},
 {h:17,who:'教員',t:'夕方の相談',p:'段々の塔（図書館の分館）の閲覧席で、学生の相談にのる。つくるための本と素材の見本が手の届くところにある。',view:{at:{x:-21,z:-4.4,h:0},look:[-1,0.12],r:0.55,mm:28},snd:[.05,0,.1,.1,0,0]},
 {h:20,who:'みんな',t:'夜の中庭',p:'中庭で小さな上映会。23時まで、コワーキングの灯りが中庭を照らす。',view:{pos:[28,22,-34],target:[-6,0,0],mm:30},snd:[.15,.1,.2,0,0,0]}];
// 用途の色（課題の必要な部屋に合わせる）
const PROG=[
 {k:'受付',n:'受付・事務',cats:['受付'],c:'#7f97b5',a:'30㎡',req:'30'},
 {k:'LC',n:'図書館の分館（ラーニングコモンズ）',cats:['LC','余白'],c:'#4f86c9',a:'366㎡',req:'300'},
 {k:'産学',n:'産学連携',cats:['産学'],c:'#2f9c98'},
 {k:'地域',n:'地域連携（土間キッチン・通り土間）',cats:['地域','外部:通り土間'],c:'#d0844e'},
 {k:'共創',n:'共創（工房・共創ひろば）',cats:['工房','共創'],c:'#5f9f52'},
 {k:'PO',n:'プロジェクトオフィス',cats:['PO'],c:'#9174bf',a:'302㎡',req:'300'},
 {k:'CW',n:'コワーキング',cats:['CW'],c:'#d9ad38',a:'58㎡',req:'60'},
 {k:'共用',n:'共用（WC・階段・倉庫・外廊下）',cats:['WC','コア','倉庫','外部'],c:'#bdbdb6',a:'244㎡'}];
const progOf=r=>{for(const g of PROG){for(const c of g.cats){if(c.includes(':')){const [cc,nm]=c.split(':');if(r.cat===cc&&r.name.includes(nm))return g}else if(r.cat===c)return g}}return PROG[PROG.length-1]};

// ===== レンダラ・空・光 =====
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
const PRMAX=Math.min(devicePixelRatio,isTouch?1.25:1.5);let PR=PRMAX;renderer.setPixelRatio(PR);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=0.88;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.localClippingEnabled=true;
const scene=new THREE.Scene();const FOGD=new THREE.Color('#dfe5e8'),FOGN=new THREE.Color('#1b2230');scene.fog=new THREE.Fog(FOGD.clone(),150,700);
const camera=new THREE.PerspectiveCamera(40,1,0.1,3000);
const SUN=new THREE.Vector3();
const sky=new Sky();sky.scale.setScalar(2500);const su=sky.material.uniforms;su.turbidity.value=3.2;su.rayleigh.value=0.9;su.mieCoefficient.value=0.004;su.mieDirectionalG.value=0.8;scene.add(sky);
const pm=new THREE.PMREMGenerator(renderer);
const hemi=new THREE.HemisphereLight('#eaf0f6','#b6a58a',0.55);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff0d8',3.0);sun.castShadow=true;
const sz=isTouch?1024:2048;sun.shadow.mapSize.set(sz,sz);Object.assign(sun.shadow.camera,{left:-80,right:80,top:70,bottom:-70,near:20,far:320});sun.shadow.bias=-0.0003;sun.shadow.normalBias=0.04;
scene.add(sun,sun.target);
let BOOST=false;const SUNC=new THREE.Color('#fff0d8'),MOONC=new THREE.Color('#9fb2e8'),MOON=new THREE.Vector3().setFromSphericalCoords(1,35*D2R,150*D2R);
function setSun(az,elv){SUN.setFromSphericalCoords(1,(90-Math.max(elv,-12))*D2R,az*D2R);sun.position.copy(SUN).multiplyScalar(120);su.sunPosition.value.copy(SUN);sun.intensity=3.0*sstep(1,14,elv)*(BOOST?1.4:1);sun.color.copy(SUNC);
 const n=cur.night;if(n>0.02){if(elv<3)sun.position.copy(MOON).multiplyScalar(120);sun.color.lerp(MOONC,n);sun.intensity=Math.max(sun.intensity,0.55*n)}}
const cur={r:0.05,mm:35,sun:[-35,32],near:0.1,night:0};
setSun(-35,32);
{const envScene=new THREE.Scene();envScene.add(sky.clone());scene.environment=pm.fromScene(envScene,0.04).texture;scene.environmentIntensity=0.55}
const composer=new EffectComposer(renderer);
const ao=new N8AOPass(scene,camera,innerWidth,innerHeight);Object.assign(ao.configuration,{aoRadius:1.6,distanceFalloff:0.8,intensity:2.4,color:new THREE.Color('#1c160e'),halfRes:true,depthAwareUpsampling:true,gammaCorrection:false});ao.setQualityMode(isTouch?'Performance':'Low');
composer.addPass(ao);composer.addPass(new OutputPass());
// ギザギザを消す（FXAA）
const fxaa=new ShaderPass({uniforms:{tDiffuse:{value:null},resolution:{value:new THREE.Vector2(1/1280,1/800)}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 resolution;varying vec2 vUv;
 void main(){vec3 nw=texture2D(tDiffuse,vUv+vec2(-1.,-1.)*resolution).rgb,ne=texture2D(tDiffuse,vUv+vec2(1.,-1.)*resolution).rgb,sw=texture2D(tDiffuse,vUv+vec2(-1.,1.)*resolution).rgb,se=texture2D(tDiffuse,vUv+vec2(1.,1.)*resolution).rgb;vec4 mC=texture2D(tDiffuse,vUv);vec3 m=mC.rgb;
 vec3 L=vec3(.299,.587,.114);float lnw=dot(nw,L),lne=dot(ne,L),lsw=dot(sw,L),lse=dot(se,L),lm=dot(m,L);
 float mn=min(lm,min(min(lnw,lne),min(lsw,lse))),mx=max(lm,max(max(lnw,lne),max(lsw,lse)));
 vec2 dir=vec2(-((lnw+lne)-(lsw+lse)),((lnw+lsw)-(lne+lse)));float red=max((lnw+lne+lsw+lse)*(0.25/8.),1./128.);float rc=1./(min(abs(dir.x),abs(dir.y))+red);
 dir=min(vec2(8.),max(vec2(-8.),dir*rc))*resolution;
 vec3 a=.5*(texture2D(tDiffuse,vUv+dir*(1./3.-.5)).rgb+texture2D(tDiffuse,vUv+dir*(2./3.-.5)).rgb);
 vec3 b=a*.5+.25*(texture2D(tDiffuse,vUv+dir*-.5).rgb+texture2D(tDiffuse,vUv+dir*.5).rgb);float lb=dot(b,L);
 gl_FragColor=vec4((lb<mn||lb>mx)?a:b,1.0);}`});
composer.addPass(fxaa);
let free=false;
function lens(r,mm){const w=innerWidth,h=innerHeight;const hf=2*Math.atan(18/mm);let vf=2*Math.atan(Math.tan(hf/2)/(w/h));vf=Math.min(vf,(w<h?78:70)*D2R);
 if(free){camera.clearViewOffset();camera.aspect=w/h;camera.fov=Math.max(vf,50*D2R)/D2R;camera.updateProjectionMatrix();return}
 const fullH=r>=0.5?2*r*h:2*(1-r)*h,offY=r>=0.5?0:fullH-h;
 camera.fov=2*Math.atan(Math.tan(vf/2)*fullH/h)/D2R;camera.aspect=w/fullH;camera.setViewOffset(w,fullH,0,offY,w,h);camera.updateProjectionMatrix()}
let dirty=8;
function resize(){renderer.setSize(innerWidth,innerHeight,false);composer.setSize(innerWidth,innerHeight);fxaa.uniforms.resolution.value.set(1/(innerWidth*PR),1/(innerHeight*PR));lens(cur.r,cur.mm);dirty=8}
addEventListener('resize',resize);

// ===== 素材・切る面・切り口 =====
const CLIP=new THREE.Plane(V(0,-1,0),1e4);const U={poche:{value:0}};const clipS={type:'none',c:1e4};
const TL=new THREE.TextureLoader();const TEX={};let texDone=0;const TEXN=['leafy_grass','japanese_cedar_planks','rc_concrete','pebble_embedded_concrete','gravelly_sand','gravel','oak_wood_planks','oak_veneer_01','white_plaster_rough_01','black_painted_planks','concrete_floor_02','asphalt_02','plywood','concrete_pavement'];
for(const n of TEXN){const t=TL.load(`3d/tex/${n}.jpg`,()=>{texDone++;dirty=8});t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;TEX[n]=t}
const MAT={'24':['leafy_grass',2.0,'#d6e6c4'],'24b':['leafy_grass',2.0,'#d6e6c4'],'27':['leafy_grass',2.0,'#d6e6c4'],'26':['leafy_grass',2.0,'#e2ebd2'],'29h':['leafy_grass',2.0,'#d6e6c4'],
 '53':['japanese_cedar_planks',1.13,'#fff'],'53c':['japanese_cedar_planks',1.13,'#fff'],'53d':['japanese_cedar_planks',1.13,'#f3e4d6'],'89':['japanese_cedar_planks',1.13,'#fff'],
 '69':['rc_concrete',1.8,'#f4f3f0'],'30':['rc_concrete',1.8,'#f4f3f0'],'31':['rc_concrete',1.8,'#f4f3f0'],'33':['rc_concrete',1.8,'#f4f3f0'],
 '74':['pebble_embedded_concrete',2.6,'#f2efe9'],'29':['gravelly_sand',2.48,'#f4eee4'],'29b':['gravel',2.0,'#fff'],
 '75':['oak_wood_planks',1.2,'#fff'],'63':['oak_wood_planks',1.2,'#e8d8c6'],'52':['oak_veneer_01',1.83,'#fff'],
 '77':['white_plaster_rough_01',1.0,'#f3efe7'],'87':['white_plaster_rough_01',1.0,'#efebe3'],'86':['black_painted_planks',1.6,'#9a948c'],
 '62':['concrete_floor_02',2.0,'#e8e3da'],'43':['asphalt_02',3.0,'#d9d9d6'],'44':['concrete_pavement',1.8,'#e7e8e4'],'54':['plywood',0.5,'#fff']};
function patch(m,tex,scale,solid,clip=true){
 m.onBeforeCompile=sh=>{sh.uniforms.uPoche=U.poche;
  let fs=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uPoche;');
  if(tex){sh.uniforms.triMap={value:tex};sh.uniforms.triScale={value:1/scale};
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTriW;').replace('#include <project_vertex>','#include <project_vertex>\nvTriW=(modelMatrix*vec4(transformed,1.0)).xyz;');
   fs=fs.replace('#include <common>','#include <common>\nvarying vec3 vTriW;uniform sampler2D triMap;uniform float triScale;').replace('#include <map_fragment>',`#include <map_fragment>
   {vec3 tn=normalize(cross(dFdx(vTriW),dFdy(vTriW)));vec3 tw=pow(abs(tn),vec3(4.0));tw/=(tw.x+tw.y+tw.z);vec3 tp=vTriW*triScale;
    vec3 tc=texture2D(triMap,tp.zy).rgb*tw.x+texture2D(triMap,tp.xz).rgb*tw.y+texture2D(triMap,tp.xy).rgb*tw.z;
    float big=dot(texture2D(triMap,vTriW.xz*triScale*0.11+0.37).rgb,vec3(0.333));
    diffuseColor.rgb*=tc*mix(0.9,1.1,big)*1.15;}`)}
  if(solid)fs=fs.replace('#include <dithering_fragment>','#include <dithering_fragment>\nif(!gl_FrontFacing&&uPoche>0.5)gl_FragColor=vec4('+(solid===2?'0.62,0.64,0.66':'0.05,0.045,0.04')+',1.0);');
  sh.fragmentShader=fs};
 m.customProgramCacheKey=()=>'gk'+(tex?scale:0)+(solid?solid:0)+(clip?1:0);
 if(clip){m.clippingPlanes=[CLIP];m.clipShadows=true}}
const WARM=new THREE.Color('#dcd8cf');const GLASSM=[],LAMPM=[];
function tune(m,name){
 const k=name.split('_')[0];m.side=THREE.DoubleSide;m.roughness=0.85;m.metalness=0;let tex=null,sc=1;
 const t=MAT[k];if(t){tex=TEX[t[0]];sc=t[1];m.color.set(t[2]);if(k==='24'||k==='24b'||k==='29h'||k==='26'||k==='27')m.roughness=0.95}
 const glass=/ガラス/.test(name)&&k!=='66b';
 if(glass){m.transparent=true;m.opacity=k==='22'?0.3:0.2;m.color.set(k==='22'?'#a5c5cc':'#c6dde3');m.roughness=0.04;m.metalness=0;m.depthWrite=false;m.envMapIntensity=1.4;m.emissive=new THREE.Color('#ffc477');m.emissiveIntensity=0;m.userData.op=m.opacity;GLASSM.push(m)}
 else if(k==='66b'){m.transparent=true;m.opacity=0.72;m.roughness=0.35;m.emissive=new THREE.Color('#ffd08a');m.emissiveIntensity=0;m.userData.op=0.72;GLASSM.push(m)}
 else if(/^(60|51b|78|23|73)$/.test(k)){m.color.copy(WARM)}
 else if(/^(51|88|88b|88c|88d)$/.test(k)){m.metalness=0.4;m.roughness=0.5}
 else if(k==='64'){m.metalness=0.8;m.roughness=0.3}
 else if(k==='61'){m.emissive=new THREE.Color('#ffe9c4');m.emissiveIntensity=0.8;LAMPM.push(m)}
 else if(k==='70'){m.color.set('#b9b8b2');m.roughness=0.9}
 else if(/^(40|41|42)$/.test(k)){m.roughness=1;m.color.lerp(new THREE.Color('#d8dfe4'),0.55)}
 patch(m,tex,sc,glass||k==='66b'||/^(26|44|43|27|29|29b|29c|29d)$/.test(k)?0:/^(40|41|42)$/.test(k)?2:1)}
const SMOOTH=/^(24|24b|29h|88b|88c|53c|53d|71|72|72b)_/;
const NOCOLL=/^(70|72|72b|61|67|56|57|58)_/;
const SITEK=new Set(['26','40','41','42','43','44']);
const STRUCTK=new Set(['23','24','30','31','33','51b','69','73','26','40','41','42','43','44']);

// ===== 見せ方：台座ごと浮かせる／建物だけ浮かせる =====
let vmode='plinth';
const PAPERBG=new THREE.Color().setRGB(1.0,0.985,0.95);
const plinth=new THREE.Group();plinth.visible=false;scene.add(plinth);
const ghost=new THREE.Group();ghost.visible=false;scene.add(ghost);
const catcher=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.ShadowMaterial({opacity:0.16}));catcher.rotation.x=-Math.PI/2;catcher.receiveShadow=true;catcher.visible=false;scene.add(catcher);
let SITELOOP=null;const PL_BOT=-5;const T5=new THREE.Vector3(-55,0,5);
function buildPlinth(){
 const kp=v=>Math.round(v.x*50)+','+Math.round(v.z*50);const P=new Map(),E=new Map();const v=new THREE.Vector3();
 for(const {o,k} of MESH){if(k!=='26')continue;o.updateMatrixWorld();const g=o.geometry,pa=g.attributes.position,ix=g.index;const n=ix?ix.count:pa.count;
  for(let t=0;t<n;t+=3){const ks=[];for(let j=0;j<3;j++){const vi=ix?ix.getX(t+j):t+j;v.fromBufferAttribute(pa,vi).applyMatrix4(o.matrixWorld);const key=kp(v);if(!P.has(key))P.set(key,v.clone());ks.push(key)}
   for(let j=0;j<3;j++){const a=ks[j],b=ks[(j+1)%3];if(a===b)continue;const ek=a<b?a+'|'+b:b+'|'+a;E.set(ek,(E.get(ek)||0)+1)}}}
 const adj=new Map();for(const [ek,c] of E){if(c!==1)continue;const [a,b]=ek.split('|');(adj.get(a)||adj.set(a,[]).get(a)).push(b);(adj.get(b)||adj.set(b,[]).get(b)).push(a)}
 const seen=new Set();let best=null,bestA=0;
 for(const st of adj.keys()){if(seen.has(st))continue;const loop=[st];seen.add(st);let prev=null,cur=st;
  for(let g=0;g<200000;g++){const nb=(adj.get(cur)||[]).find(x=>x!==prev&&!seen.has(x));if(!nb)break;loop.push(nb);seen.add(nb);prev=cur;cur=nb}
  const pts=loop.map(k=>P.get(k));let A=0;for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];A+=p.x*q.z-q.x*p.z}A=Math.abs(A)/2;if(A>bestA){bestA=A;best=pts}}
 if(!best)return;SITELOOP=best;
 const pos=[],col=[];const cT=new THREE.Color('#a08a70'),cB=new THREE.Color('#5f4f40');
 for(let i=0;i<best.length;i++){const p=best[i],q=best[(i+1)%best.length];const pt=p.y-0.02,qt=q.y-0.02;
  pos.push(p.x,pt,p.z,q.x,qt,q.z,q.x,PL_BOT,q.z, p.x,pt,p.z,q.x,PL_BOT,q.z,p.x,PL_BOT,p.z);
  for(const c of [cT,cT,cB,cT,cB,cB])col.push(c.r,c.g,c.b)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide,flatShading:true});m.clippingPlanes=[CLIP];
 const walls=new THREE.Mesh(g,m);walls.castShadow=true;walls.receiveShadow=true;plinth.add(walls);
 const sh=new THREE.Shape(best.map(p=>new THREE.Vector2(p.x,-p.z)));const bg=new THREE.ShapeGeometry(sh);bg.rotateX(-Math.PI/2);
 const bm=new THREE.Mesh(bg,new THREE.MeshStandardMaterial({color:'#5f4f40',roughness:1,side:THREE.DoubleSide}));bm.material.clippingPlanes=[CLIP];bm.position.y=PL_BOT;bm.castShadow=true;plinth.add(bm);
 // 周りの棟の薄い輪郭（5号館・線路が必要な章だけ）
 const gm=new THREE.MeshBasicMaterial({color:'#bdb6aa',transparent:true,opacity:0.3,depthWrite:false,side:THREE.DoubleSide});
 gm.onBeforeCompile=sh=>{sh.uniforms.gC=GHOSTC;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vGW;').replace('#include <project_vertex>','#include <project_vertex>\nvGW=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vGW;uniform vec4 gC;').replace('#include <dithering_fragment>','#include <dithering_fragment>\nfloat gd=length(vGW.xz-gC.xy);if(gd>gC.z)discard;gl_FragColor.a*=1.0-smoothstep(gC.z*0.6,gC.z,gd);')};
 for(const {o,k} of MESH){if(k!=='40'&&k!=='42')continue;const gg=new THREE.Mesh(o.geometry,gm);o.updateMatrixWorld();gg.applyMatrix4(o.matrixWorld);gg.userData.k=k;ghost.add(gg)}}
const GHOSTC={value:new THREE.Vector4(-55,5,40,0)};
const roadG=new THREE.Group();roadG.visible=false;scene.add(roadG);
function buildRoads(){const rm=new THREE.MeshBasicMaterial({color:'#e4e1da',transparent:true,depthWrite:true,side:THREE.DoubleSide,fog:false});
 rm.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRW;').replace('#include <project_vertex>','#include <project_vertex>\nvRW=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRW;').replace('#include <dithering_fragment>','#include <dithering_fragment>\nfloat rd=length((vRW.xz-vec2(-3.0,-4.0))*vec2(1.0,1.25));if(rd>92.0)discard;gl_FragColor.a*=1.0-smoothstep(58.0,92.0,rd);')};
 rm.clippingPlanes=[CLIP];for(const {o,k} of MESH){if(k!=='43')continue;const g=new THREE.Mesh(o.geometry,rm);o.updateMatrixWorld();g.applyMatrix4(o.matrixWorld);g.position.y-=0.02;g.receiveShadow=false;roadG.add(g)}}
function inSite(x,z){const L=SITELOOP;if(!L)return true;let c=false;for(let i=0,j=L.length-1;i<L.length;j=i++){const a=L[i],b=L[j];if(((a.z>z)!==(b.z>z))&&(x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x))c=!c}return c}
const vmEl=document.getElementById('vmode');
function setVmode(m){vmode=m;try{localStorage.setItem('gokan-show',m)}catch(e){}if(vmEl)vmEl.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vm===m)));stageKey='';visMode='';earthX=null;dirty=8}
if(vmEl){vmEl.querySelectorAll('button').forEach(b=>{b.onclick=()=>setVmode(b.dataset.vm);b.setAttribute('aria-pressed',String(b.dataset.vm===vmode))})}
let stage='',stageKey='';
const CTXK=new Set(['40','41','42','43','44','27']);
const DRAWBG=new THREE.Color().setRGB(2.4,2.4,2.4);   // 白い紙に見えるように（トーンマップで灰色にならない明るさ）
const DRAWHIDE=new Set(['40','41','42','43','44','27','26','29h']);
function stageVis(k){if(stage==='draw')return !DRAWHIDE.has(k);if(stage==='dio'){if(CTXK.has(k))return false;if(k==='26'||k==='29h')return vmode==='plinth'}return true}
function setStage(st,sc){const key=st+vmode+sc;if(key===stageKey)return;stageKey=key;stage=st;
 const draw=st==='draw';const dio=st==='dio';plinth.visible=dio&&vmode==='plinth';catcher.visible=dio||draw;catcher.position.y=draw?-1.86:(vmode==='plinth'?PL_BOT-0.3:-2.45);roadG.visible=draw;earthMat.color.set(draw?'#d9d0c1':'#7a6a58');
 ghost.visible=dio&&(sc==='reading'||sc==='cut');ghost.children.forEach(g=>g.visible=sc==='reading'?g.userData.k==='40':g.userData.k==='42');GHOSTC.value.set(...(sc==='reading'?[T5.x,T5.z,38]:[0,-47,90]),0);sky.visible=!(dio||draw);scene.background=draw?DRAWBG:(dio?PAPERBG:null);
 body.classList.toggle('dio',dio||draw);body.classList.toggle('draw',draw);visMode='';earthX=null;dirty=8}

// ===== 読み込み =====
let collider=null,ready=false;const glassRanges=[];const MESH=[];const L40=[];let rooms=[];
const roomsP=fetch('3d/rooms.json').then(r=>r.json()).then(j=>rooms=j).catch(()=>{rooms=[]});
new GLTFLoader().load('3d/gokan.glb',async g=>{
 const geos=[];let tri=0;
 g.scene.traverse(o=>{if(!o.isMesh)return;const name=o.name||o.material.name;const k=name.split('_')[0];
  const base=o.geometry;o.updateMatrixWorld();
  if(!NOCOLL.test(name)){const cg=base.clone();for(const a of Object.keys(cg.attributes))if(a!=='position')cg.deleteAttribute(a);cg.applyMatrix4(o.matrixWorld);const n=cg.index.count/3;if(/ガラス/.test(name))glassRanges.push([tri,tri+n]);tri+=n;geos.push(cg);if(k==='40')L40.push(cg)}
  if(SMOOTH.test(name)){o.geometry=toCreasedNormals(base,Math.PI/5);o.material.flatShading=false}else{o.material.flatShading=true}
  tune(o.material,name);o.material.needsUpdate=true;
  const glass=/ガラス/.test(name);o.castShadow=!glass&&!/^(4[0-4]|70|61|82|68)_/.test(name);o.receiveShadow=true;MESH.push({o,k})});
 scene.add(g.scene);
 const merged=mergeGeometries(geos,false);merged.boundsTree=new MeshBVH(merged,{indirect:true});
 collider=new THREE.Mesh(merged,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));collider.visible=false;scene.add(collider);
 await roomsP;
 buildRoute();buildPlinth();buildCloud();buildRoads();splitRibbon();buildCuts();findOval();buildHill();buildMassing();buildOverlay();buildSiteLabels();buildLabels();resize();body.classList.add('ready');ready=true;dirty=10;
},e=>{if(e.total)$('lbar').style.width=(e.loaded/e.total*100).toFixed(0)+'%'},err=>{console.error(err);$('lbar').style.background='#b44'});

// ===== 当たり判定 =====
const ray=new THREE.Raycaster();ray.firstHitOnly=true;
function hit(o,d,far,obj){const t=obj||collider;if(!t)return null;ray.set(o,d);ray.far=far;const h=ray.intersectObject(t);return h[0]||null}
const isGlass=fi=>glassRanges.some(([a,b])=>fi>=a&&fi<b);
function hitSolid(o,d,far){let p=o.clone(),left=far;for(let k=0;k<4;k++){const h=hit(p,d,left);if(!h)return null;if(!isGlass(h.faceIndex))return h;const st=h.distance+0.02;p.addScaledVector(d,st);left-=st;if(left<=0)return null}return null}
const DOWN=V(0,-1,0),UP=V(0,1,0);
function groundAt(x,z,from){const h=hit(V(x,from,z),DOWN,from+30);return h?h.point.y:null}
function absPt(p){if(p.y!=null)return[p.x,p.y,p.z];const g=groundAt(p.x,p.z,p.h+1.3);return[p.x,(g??p.h)+EYE,p.z]}

// ===== 道のり =====
const dirOf=yaw=>V(-Math.sin(yaw*D2R),0,-Math.cos(yaw*D2R));
const N=STOPS.length,STOP_P=STOPS.map((_,i)=>i/(N-1)),HOLD=0.2/(N-1);const segs=[];
function fixView(s){if(s.at){s.pos=absPt(s.at);s.yaw=+(Math.atan2(-s.look[0],-s.look[1])/D2R).toFixed(2)}}
let KPOS=null;
function buildRoute(){
 for(const s of STOPS)fixView(s);
 for(const d of DAY){if(d.view&&d.view.at)fixView(d.view)}
 KPOS=absPt({x:-3,z:-9.2,h:-1.8});
 for(let i=0;i<N-1;i++){const a=STOPS[i],b=STOPS[i+1];const pts=[V(...a.pos),...VIAS[i].map(p=>V(...absPt(p))),V(...b.pos)];
  const pc=new THREE.CatmullRomCurve3(pts,false,'centripetal');const cross=[];const K=120;let prev=pc.getPoint(0);
  for(let k=1;k<=K;k++){const p=pc.getPoint(k/K);const d=p.clone().sub(prev);const L=d.length();if(k>2&&k<K-2&&L>1e-4&&hitSolid(prev,d.normalize(),L))cross.push((k-0.5)/K);prev=p}
  segs.push({pc,cross})}}
function stopView(i){const s=STOPS[i];return{pos:V(...s.pos),dir:dirOf(s.yaw),stop:i,fade:0,r:s.r,mm:s.mm,sun:s.sun,f:i}}
function segView(i,t){const s=segs[i],A=STOPS[i],B=STOPS[i+1];
 const pos=s.pc.getPoint(t);const tan=s.pc.getTangent(clamp(t,0.001,0.999));tan.y=0;if(tan.lengthSq()<1e-6)tan.copy(dirOf(A.yaw));tan.normalize();
 const wa=1-sstep(0,0.28,t),wb=sstep(0.72,1,t),wt=Math.max(0,1-wa-wb);
 const dir=dirOf(A.yaw).multiplyScalar(wa).addScaledVector(tan,wt).addScaledVector(dirOf(B.yaw),wb);dir.y=0;if(dir.lengthSq()<1e-6)dir.copy(tan);dir.normalize();
 let fade=0;for(const c of s.cross)fade=Math.max(fade,1-Math.abs(t-c)/0.06);fade=Math.min(1,fade*1.6);
 return{pos,dir,stop:-1,fade,r:mix(A.r,B.r,t),mm:mix(A.mm,B.mm,t),sun:[mix(A.sun[0],B.sun[0],t),mix(A.sun[1],B.sun[1],t)],f:i+t}}
function walkAt(p){
 for(let i=0;i<N;i++){if(Math.abs(p-STOP_P[i])<=HOLD||(i===0&&p<STOP_P[0])||(i===N-1&&p>STOP_P[i]))return stopView(i)}
 for(let i=0;i<segs.length;i++){const a=STOP_P[i]+HOLD,b=STOP_P[i+1]-HOLD;if(p>a&&p<b)return segView(i,ease((p-a)/(b-a)))}
 return stopView(0)}
const wcards=$('wcards'),wdots=$('wdots');const CARDS=[],DOTS=[];
const nOf=s=>s.n??s.s.filter(Boolean).length;
function senseRows(s,box){const r=el('div','rows');SENSE.forEach(([n,bg,fg],k)=>{const t=s.s[k];const b=el('b',t?null:'off',n);if(t){b.style.background=bg;b.style.color=fg}r.append(b,el('span',t?null:'off',t||'―'))});box.append(r);
 const k=nOf(s);const ct=el('div','count');ct.append(el('span',null,'自分の体でひらく感覚　'));for(let j=0;j<5;j++)ct.append(el('i',j<k?'on':null));ct.append(el('span',null,` ${k} / 5`));box.append(ct)}
STOPS.forEach((s,i)=>{const c=el('section','note');if(i>0)c.append(el('div','no',`${String(i).padStart(2,'0')} / ${String(N-1).padStart(2,'0')}`));else c.append(el('span','label','Sequence'));
 c.append(el('h3',null,s.t));c.append(el('p',null,s.p));if(s.s.some(Boolean))senseRows(s,c);
 wcards.append(c);CARDS.push(c);const b=el('button');b.type='button';b.setAttribute('aria-label',s.t);b.onclick=()=>scrollToLocal('walk',STOP_P[i]);wdots.append(b);DOTS.push(b)});
const meterEls=[...$('meter').children];
function scrollToLocal(id,p){const w=$(id);const H=w.offsetHeight-innerHeight;scrollTo({top:w.offsetTop+p*H,behavior:RM?'auto':'smooth'})}
const dcards=$('dcards'),cbar=$('cbar');const DCARDS=[],CDOTS=[];
DAY.forEach((d,i)=>{const c=el('section','note');c.append(el('span','who',d.who));c.append(el('h3',null,`${d.h}:00　${d.t}`));c.append(el('p',null,d.p));dcards.append(c);DCARDS.push(c);
 const b=el('button');b.type='button';b.setAttribute('aria-label',`${d.h}時 ${d.t}`);b.style.left=((d.h-7)/16*100)+'%';b.onclick=()=>scrollToLocal('day',(i+0.5)/DAY.length);cbar.append(b);CDOTS.push(b)});
[7,12,17,23].forEach(h=>{const s=el('span',null,h+':00');s.style.left=((h-7)/16*100)+'%';cbar.append(s)});

// ===== 「今」の丘 =====
let hill=null;
function buildHill(){const cx=-5,cz=2,rx=41,rz=24,H=1.5,R=22,S=96;const pos=[],idx=[];pos.push(cx,0.03+H,cz);
 for(let i=1;i<=R;i++){const rho=i/R;for(let j=0;j<S;j++){const a=j/S*Math.PI*2;pos.push(cx+Math.cos(a)*rx*rho,0.03+H*Math.pow(1-rho*rho,2),cz+Math.sin(a)*rz*rho)}}
 for(let j=0;j<S;j++)idx.push(0,1+(j+1)%S,1+j);
 for(let i=1;i<R;i++){const a0=1+(i-1)*S,a1=1+i*S;for(let j=0;j<S;j++){const j1=(j+1)%S;idx.push(a0+j,a0+j1,a1+j,a0+j1,a1+j1,a1+j)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.MeshStandardMaterial({color:'#d6e6c4',roughness:0.95,side:THREE.DoubleSide,transparent:true});patch(m,TEX.leafy_grass,2.0,0,false);
 hill=new THREE.Mesh(g,m);hill.receiveShadow=true;hill.visible=false;scene.add(hill)}

// ===== 白い模型（形の成り立ち） =====
const MG=new THREE.Group();MG.visible=false;scene.add(MG);const MB=[];const gateArrows=[];
const massMat=new THREE.MeshStandardMaterial({color:'#f2f1ec',roughness:0.9,flatShading:true});
const kouMat=new THREE.MeshStandardMaterial({color:'#e2a35c',roughness:0.85,flatShading:true});
function extrude(poly,y0,y1,mat){const sh=new THREE.Shape(poly.map(([x,z])=>new THREE.Vector2(x,-z)));const g=new THREE.ExtrudeGeometry(sh,{depth:y1-y0,bevelEnabled:false});g.rotateX(-Math.PI/2);
 const m=new THREE.Mesh(g,mat);m.position.y=y0;m.castShadow=m.receiveShadow=true;return m}
function buildMassing(){
 const cen=p=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];
 for(const r of rooms){const [cx,cz]=cen(r.p);let h=4,gate=0;
  if(r.fl==='B1'){const m=extrude(r.p,-1.8,2.2,kouMat);MG.add(m);MB.push({m,kind:'k'});continue}
  if(r.fl==='2F'){if(r.cat!=='産学')continue;const m=extrude(r.p,2.85,7.4,massMat);MG.add(m);MB.push({m,kind:'b',h:7.4,y0:2.85});const gb=extrude(r.p,0,2.85,massMat);MG.add(gb);MB.push({m:gb,kind:'gate'});continue}
  if(r.cat==='外部'&&!r.name.includes('通り土間'))continue;
  if(cx>11&&cz>-1){h=4.5;if(r.name.includes('通り土間'))gate=3.7}
  else if(r.cat==='CW'||(cx>11&&cz<=-1))h=3.6;
  else if(r.cat==='共創'){h=4.0;gate=3.5}
  else if(cx<-19){h=cx>-28?5.95:cx>-33?6.73:7.55}
  else if(r.cat==='PO'||cz>8)h=cx<-6?7.2:6.6;
  if(gate){const roof=extrude(r.p,gate,h,massMat);MG.add(roof);MB.push({m:roof,kind:'b',h,y0:gate});const gb=extrude(r.p,0,gate,massMat);MG.add(gb);MB.push({m:gb,kind:'gate'})}
  else{const m=extrude(r.p,0,h,massMat);MG.add(m);MB.push({m,kind:'b',h,y0:0})}}
 const am=new THREE.MeshStandardMaterial({color:'#e2a93b',roughness:0.6});
 for(const [x,z,dx,dz] of [[11,16,0,-1],[28,1.7,-1,0],[-32,16,0.8,-0.6]]){const g=new THREE.Group();const cone=new THREE.Mesh(new THREE.ConeGeometry(1.1,2.2,20),am);cone.rotation.x=Math.PI/2;cone.position.z=1.1;const sh=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.35,3,12),am);sh.rotation.x=Math.PI/2;sh.position.z=-1.4;g.add(cone,sh);
  g.position.set(x,1.6,z);g.lookAt(x+dx,1.6,z+dz);g.visible=false;MG.add(g);gateArrows.push(g)}}
const fm={blk:0,uni:1,rib:0,kou:0,gate:1,arr:0};
function stepMass(t,a){let ch=0;for(const k in fm){if(t[k]==null)continue;const d=(t[k]-fm[k])*a;fm[k]+=d;ch+=Math.abs(d)}
 for(const b of MB){if(b.kind==='k'){b.m.visible=fm.kou>0.02;b.m.position.y=mix(0,-1.8,fm.kou)}
  else if(b.kind==='gate'){const s=fm.blk*fm.gate;b.m.visible=s>0.02;b.m.scale.y=Math.max(0.001,s)}
  else{const hh=mix(b.h,Math.min(4,b.h),fm.uni);const s=fm.blk*hh/b.h;b.m.visible=fm.blk>0.02;b.m.scale.y=Math.max(0.001,s);b.m.position.y=b.y0*s}}
 for(const g of gateArrows){g.visible=fm.arr>0.05;g.scale.setScalar(Math.max(0.001,fm.arr));g.position.y=1.6+Math.sin(tnow*3)*0.25*fm.arr}
 for(const x of MESH){if(x.k==='24'||x.k==='24b'||x.k==='73'){x.o.visible=fm.rib>0.02;x.o.scale.y=Math.max(0.001,fm.rib)}}
 return ch>1e-4||fm.arr>0.05}

// ===== 用途の色（構成） =====
const OV={B1:new THREE.Group(),'1F':new THREE.Group(),'2F':new THREE.Group()};for(const k in OV){OV[k].visible=false;scene.add(OV[k])}
const OVM=[];
const comp={lv:'1F',sel:null,az:30,el:54,R:60,c:V(-6,0,1),drag:false,idle:0};
function buildOverlay(){const base={B1:-1.8,'1F':0,'2F':3.3};
 for(const r of rooms){if(!OV[r.fl])continue;const g=progOf(r);const cx=r.p.reduce((s,q)=>s+q[0],0)/r.p.length,cz=r.p.reduce((s,q)=>s+q[1],0)/r.p.length;
  const gy=groundAt(cx,cz,base[r.fl]+0.55);const y=(gy!=null&&Math.abs(gy-base[r.fl])<0.8?gy:base[r.fl])+0.05;
  const sh=new THREE.Shape(r.p.map(([x,z])=>new THREE.Vector2(x,-z)));const geo=new THREE.ShapeGeometry(sh);geo.rotateX(-Math.PI/2);
  const m=new THREE.MeshBasicMaterial({color:g.c,transparent:true,opacity:0.66,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const mesh=new THREE.Mesh(geo,m);mesh.position.y=y;mesh.renderOrder=2;OV[r.fl].add(mesh);OVM.push({mesh,g,r,c:V(cx,y+0.3,cz)})}
 const lg=$('legend');for(const g of PROG){const li=el('li');const b=el('button');b.type='button';b.setAttribute('aria-pressed','false');const i=el('i');i.style.background=g.c;
  b.append(i,el('span',null,g.n));const sm=el('small');if(g.a)sm.innerHTML=`${g.a}${g.req?` <em>／条件${g.req}</em>`:''}`;b.append(sm);
  b.onclick=()=>{comp.sel=comp.sel===g.k?null:g.k;[...lg.querySelectorAll('button')].forEach(x=>x.setAttribute('aria-pressed',String(x===b&&comp.sel===g.k)));
   if(comp.sel){const lvs=['1F','B1','2F'];if(!OVM.some(x=>x.r.fl===comp.lv&&x.g.k===comp.sel)){const l=lvs.find(l=>OVM.some(x=>x.r.fl===l&&x.g.k===comp.sel));if(l)setLv(l)}}dirty=4};li.append(b);lg.append(li)}
 const tri=el('li');tri.innerHTML='<small style="display:block;padding:4px 8px;font-size:12px;color:var(--sub)">産学連携・地域連携・共創　計601㎡／条件600〜1,200㎡</small>';lg.append(tri)}
function setLv(l){comp.lv=l;document.querySelectorAll('[data-lv]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.lv===l)));dirty=4}
document.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>setLv(b.dataset.lv));

// ===== ラベル =====
const LBL=[];const lblBox=$('lbls');
function addLbl(cls,html,pos,show){const e=el('div','lb '+cls);e.innerHTML=html;lblBox.append(e);const L={e,pos,show,on:false,mk:cls.includes('mk')};LBL.push(L);return L}
function buildSiteLabels(){
 const S=a=>a.sc==='site';
 const verts=k=>{const out=[];const v=new THREE.Vector3();for(const {o,k:kk} of MESH){if(kk!==k)continue;o.updateMatrixWorld();const pa=o.geometry.attributes.position;for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);out.push(v.clone())}}return out};
 const nearest=(arr,x,z,f=()=>true)=>{let b=null,bd=1e18;for(const q of arr){if(!f(q))continue;const d=(q.x-x)**2+(q.z-z)**2;if(d<bd){bd=d;b=q}}return b};
 const v40=verts('40'),v42=verts('42');
 const t1=nearest(v40,-5,0,q=>q.y>60);                     // 1号館：敷地にいちばん近い高い棟
 const t5=nearest(v40,-40,2,q=>q.y>3&&q.y<40);if(t5)T5.copy(t5);  // 5号館：段々の塔にいちばん近い棟
 const rr=nearest(v42,-5,0);                                 // 線路：敷地にいちばん近い所
 const st=nearest(v42,70,-50);                              // 駅：東の線路ぞい
 addLbl('tag big','<i></i><b>千葉工業大学 津田沼キャンパス</b>',V(0,12,40),a=>S(a)&&a.step===0);
 addLbl('tag','<i style="background:#3f7a3a"></i><b>芝生広場<small>敷地</small></b>',V(-5,3,2),a=>S(a)&&a.step>=1);
 if(rr)addLbl('tag','<i></i><b>総武線<small>電車の音と振動</small></b>',V(rr.x,7,rr.z),a=>S(a)&&a.step>=1);
 if(st)addLbl('tag','<i></i><b>津田沼駅<small>歩道橋で徒歩1分</small></b>',V(st.x,10,st.z),a=>S(a));
 if(t1)addLbl('tag','<i></i><b>1号館<small>キャンパスの中心</small></b>',V(t1.x,Math.min(t1.y,34),t1.z),a=>S(a)&&a.step>=1);
 if(t5)addLbl('tag','<i></i><b>5号館<small>大学の図書館</small></b>',V(t5.x,t5.y+6,t5.z),a=>S(a)&&a.step>=1)}
function buildLabels(){
 const R=a=>a.sc==='reading';
 addLbl('mk','<i></i>',V(-30,3,-1),a=>R(a)&&a.step===0);
 addLbl('tag','<i></i><b>段々の塔<small>図書館の分館</small></b>',V(-30,10,-1),a=>R(a)&&a.step===0);
 addLbl('mk','<i></i>',V(21.4,2,1.7),a=>R(a)&&a.step===1);
 addLbl('tag','<i></i><b>通り土間・土間キッチン</b>',V(19,6.5,6),a=>R(a)&&a.step===1);
 addLbl('tag','<i></i><b>芝の大階段</b>',V(30,3,-5),a=>R(a)&&a.step===1);
 addLbl('mk','<i></i>',V(-8,7,-14),a=>R(a)&&a.step===2);
 addLbl('tag','<i></i><b>芝のリボン<small>入口 → 2階の畳</small></b>',V(-16,11,-13),a=>R(a)&&a.step===2);
 for(const [x,z,n] of [[16.6,-3.7,'コワーキング'],[-6,-10,'工房'],[17,8.9,'土間キッチン'],[10,10,'産学連携'],[-28,4,'図書館の分館'],[-12,13,'プロジェクトオフィス']])addLbl('tag','<i style="background:#e2a93b"></i><b>'+n+'</b>',V(x,7,z),a=>R(a)&&a.step===3);
 const F=a=>a.sc==='form'&&a.step===4;
 addLbl('tag','<i style="background:#e2a93b"></i><b>南の門<small>ピロティ</small></b>',V(11,5.5,16),F);
 addLbl('tag','<i style="background:#e2a93b"></i><b>東の門<small>通り土間</small></b>',V(28,5.5,1.7),F);
 addLbl('tag','<i style="background:#e2a93b"></i><b>西の門<small>共創ひろば</small></b>',V(-32,5.5,16),F);
 const CX=(lo,hi)=>a=>a.sc==='cut'&&clipS.type==='sec'&&clipS.c>lo&&clipS.c<hi;
 for(const [y,z,n,lo,hi] of [[8.6,-16,'芝のリボン<small>屋上の道</small>',-30,14],[5.8,-12.8,'楕円の開口<small>上を歩けるガラス</small>',-8.2,3.6],[0.2,-9,'半地下の工房<small>床 −1.8m</small>',-18,14],[-3,-19,'線路側<small>擁壁と土で音を受ける</small>',-18,14],[1.6,1,'中庭<small>ケヤキ</small>',-20,10]]){
  const L=addLbl('tag cut-lb','<i></i><b>'+n+'</b>',V(0,y,z),CX(lo,hi));L.cut=true}
 const T=a=>a.sc==='struct'&&a.step===1;
 addLbl('tag','<i></i><b>芝のリボン<small>RCの床300＋土400</small></b>',V(-8,22,-13),T);
 addLbl('tag','<i></i><b>中庭側のRCの柱<small>φ500・約8mおき</small></b>',V(0,2.5,-4),T);
 addLbl('tag','<i></i><b>線路側のRCの擁壁</b>',V(-4,1,-18),T);
 addLbl('tag','<i></i><b>外周の棟<small>白い鉄骨 □150</small></b>',V(-12,8,12),T)}
const tmpV=new THREE.Vector3();
function placeLbls(a){for(const L of LBL){if(L.cut)L.pos.x=clipS.c-0.2;const on=!!L.show(a);if(!on){if(L.on){L.e.classList.remove('on');L.on=false}continue}
  tmpV.copy(L.pos).project(camera);const vis=tmpV.z<1&&Math.abs(tmpV.x)<1.05&&Math.abs(tmpV.y)<1.05;
  if(vis!==L.on){L.e.classList.toggle('on',vis);L.on=vis}
  if(vis)L.e.style.transform=`translate(${((tmpV.x+1)/2*innerWidth).toFixed(1)}px,${((1-tmpV.y)/2*innerHeight).toFixed(1)}px)`+(L.mk?' translate(-50%,-50%)':' translate(-8px,-50%)')}}
const roomLbl=[];
function roomLabels(a){if(a.sc!=='comp'||!comp.sel){if(roomLbl.length){roomLbl.forEach(e=>e.remove());roomLbl.length=0;roomLbl.key=''}return}
 const key=comp.lv+comp.sel;
 if(roomLbl.key!==key){roomLbl.forEach(e=>e.remove());roomLbl.length=0;for(const x of OVM.filter(x=>x.r.fl===comp.lv&&x.g.k===comp.sel&&x.r.area>9)){const e=el('div','lb room on');e.innerHTML=`<b>${x.r.name.replace(/（.*?）/g,'')}　${Math.round(x.r.area)}㎡</b>`;lblBox.append(e);e._p=x.c;roomLbl.push(e)}roomLbl.key=key}
 for(const e of roomLbl){tmpV.copy(e._p).project(camera);e.style.display=tmpV.z<1?'':'none';e.style.transform=`translate(${((tmpV.x+1)/2*innerWidth).toFixed(1)}px,${((1-tmpV.y)/2*innerHeight).toFixed(1)}px)`}}

// ===== 断面の土 =====
const earthMat=new THREE.MeshBasicMaterial({color:'#7a6a58',side:THREE.DoubleSide,fog:false});
const earth=new THREE.Mesh(new THREE.BufferGeometry(),earthMat);earth.visible=false;earth.frustumCulled=false;scene.add(earth);
const earthFloor=new THREE.Mesh(new THREE.PlaneGeometry(1,1),earthMat);earthFloor.rotation.x=-Math.PI/2;earthFloor.visible=false;scene.add(earthFloor);
let earthX=null;
function buildEarth(x,t='sec'){earthX=x;const pos=[];const Z0=-90,Z1=90,DZ=0.5,dio=stage==='dio'||stage==='draw',BOT=dio?PL_BOT:-14;let prev=null;
 const zc=t==='secz',sg=t==='secw'?1:-1,xx=x+sg*0.03,xs=x+sg*0.05;   // 残す側へ少し入れた所で土の高さを取る
 for(let z=Z0;z<=Z1;z+=DZ){const q=zc?[z,x+sg*0.05]:[xs,z];const h=hit(V(q[0],-14,q[1]),UP,40);let top=h?Math.min(h.point.y,3):-0.2;if(dio&&!inSite(q[0],q[1]))top=BOT;
  if(prev){if(zc)pos.push(prev[0],BOT,xx, prev[0],prev[1],xx, z,BOT,xx, prev[0],prev[1],xx, z,top,xx, z,BOT,xx);else pos.push(xx,BOT,prev[0], xx,prev[1],prev[0], xx,BOT,z, xx,prev[1],prev[0], xx,top,z, xx,BOT,z)}prev=[z,top]}
 earth.geometry.dispose();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));earth.geometry=g;
 earthFloor.position.set(x+60,BOT,0);earthFloor.scale.set(120,400,1)}
function earthStep(){const t=clipS.type;const on=(t==='sec'||t==='secw'||t==='secz')&&!free&&!(stage==='dio'&&vmode==='float');earth.visible=on;earthFloor.visible=on&&stage!=='dio'&&stage!=='draw';if(on&&collider&&(earthX===null||Math.abs(clipS.c-earthX)>0.25))buildEarth(clipS.c,t)}
function stepClip(tc,a){const [type,val]=tc;
 if(type!==clipS.type){clipS.type=type;earthX=null;if(type==='plan'){CLIP.normal.set(0,-1,0);clipS.c=40}else if(type==='sec'){CLIP.normal.set(-1,0,0);clipS.c=val+60}else if(type==='secw'){CLIP.normal.set(1,0,0);clipS.c=val-60}else if(type==='secz'){CLIP.normal.set(0,0,-1);clipS.c=val+60}else{CLIP.normal.set(0,-1,0);clipS.c=1e4}}
 const prev=clipS.c;clipS.c=type==='none'?1e4:clipS.c+(val-clipS.c)*a;CLIP.constant=type==='secw'?-clipS.c:clipS.c;U.poche.value=type==='none'?0:1;return Math.abs(prev-clipS.c)>0.01}

// ===== 楕円の開口からの光の束 =====
const beamMat=new THREE.MeshBasicMaterial({color:'#ffe2a6',transparent:true,opacity:0.2,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false});beamMat.clippingPlanes=[CLIP];
const beam=new THREE.Mesh(new THREE.BufferGeometry(),beamMat);beam.visible=false;beam.frustumCulled=false;scene.add(beam);
let OVAL=null,beamKey='';
function findOval(){const b=new THREE.Box3();let n=0;
 for(let x=-14;x<=22;x+=0.5)for(let z=-22;z<=-9.5;z+=0.5){const h=hit(V(x,12,z),DOWN,10);if(h&&h.point.y>3.5&&isGlass(h.faceIndex)){b.expandByPoint(h.point);n++}}
 if(n>8){const c=b.getCenter(new THREE.Vector3()),sz=b.getSize(new THREE.Vector3());OVAL={c,rx:sz.x/2*0.95,rz:sz.z/2*0.95,top:b.max.y}}}
function beamStep(on){if(!OVAL){beam.visible=false;return}const s=SUN;const okSun=s.y>0.08;beam.visible=on&&okSun;if(!beam.visible)return;
 const key=s.x.toFixed(3)+s.y.toFixed(3)+s.z.toFixed(3);if(key===beamKey)return;beamKey=key;
 const top=OVAL.top-0.05,bot=-1.8,dy=top-bot,ox=-s.x/s.y*dy,oz=-s.z/s.y*dy;const S=40,pos=[];
 for(let i=0;i<S;i++){const a0=i/S*Math.PI*2,a1=(i+1)/S*Math.PI*2;const p0=[OVAL.c.x+Math.cos(a0)*OVAL.rx,OVAL.c.z+Math.sin(a0)*OVAL.rz],p1=[OVAL.c.x+Math.cos(a1)*OVAL.rx,OVAL.c.z+Math.sin(a1)*OVAL.rz];
  pos.push(p0[0],top,p0[1],p1[0],top,p1[1],p1[0]+ox,bot,p1[1]+oz, p0[0],top,p0[1],p1[0]+ox,bot,p1[1]+oz,p0[0]+ox,bot,p0[1]+oz);
  pos.push(OVAL.c.x+ox,bot+0.03,OVAL.c.z+oz,p0[0]+ox,bot+0.03,p0[1]+oz,p1[0]+ox,bot+0.03,p1[1]+oz)}
 beam.geometry.dispose();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));beam.geometry=g}

// ===== 見え方：全部・敷地だけ・白い模型・骨組み =====
let visMode='';
function setVis(mode){if(mode===visMode)return;visMode=mode;
 for(const {o,k} of MESH){let v=true;if(mode==='empty')v=SITEK.has(k);else if(mode==='mass')v=SITEK.has(k)||((k==='24'||k==='24b'||k==='73')&&fm.rib>0.02);else if(mode==='struct')v=STRUCTK.has(k);else if(mode==='drawcut')v=!(k==='71'||k==='72'||k==='72b');o.visible=v&&stageVis(k);
  if(k==='24'||k==='24b'||k==='73'){if(mode!=='mass')o.scale.y=1;o.position.y=0}}
 MG.visible=mode==='mass';dirty=6}
let liftCur=0;function stepLift(t,a){liftCur+=(t-liftCur)*a;for(const {o,k} of MESH){if(k==='24'||k==='24b'||k==='73')o.position.y=visMode==='struct'?liftCur*14:0;else if(o.userData.lift)o.position.y=o.userData.baseY+(visMode==='struct'?liftCur*14:0)}}
let explCur=0;const EXPL=26;const EXPLK=new Set(['24','24b','73','22','33']);function stepExpl(t,a){explCur+=(t-explCur)*a;if(Math.abs(explCur-t)<0.002)explCur=t;for(const {o,k} of MESH){if(EXPLK.has(k))o.position.y=explCur*EXPL;else if(o.userData.lift)o.position.y=o.userData.baseY+explCur*EXPL}}
let hillCur=0;function stepHill(t,a){hillCur+=(t-hillCur)*a;if(Math.abs(hillCur-t)<0.003)hillCur=t;if(!hill)return;hill.visible=hillCur>0.01;hill.material.opacity=hillCur;hill.material.depthWrite=hillCur>0.98}
function stepNight(n,a){const p=cur.night;cur.night+=(n-cur.night)*a;if(Math.abs(cur.night-n)<0.002)cur.night=n;const v=cur.night;if(p===v)return false;
 hemi.intensity=mix(0.55,0.2,v);scene.environmentIntensity=mix(0.55,0.14,v);renderer.toneMappingExposure=mix(0.88,1.35,v);scene.fog.color.copy(FOGD).lerp(FOGN,v);
 for(const m of GLASSM){m.emissiveIntensity=v*2.4;m.opacity=mix(m.userData.op,0.7,v)}for(const m of LAMPM)m.emissiveIntensity=mix(0.8,6,v);setSun(cur.sun[0],cur.sun[1]);return true}

// ===== 章ごとの見え方 =====
const SECS=[...document.querySelectorAll('main>section,footer')];
const C0=V(-5,0,-3);
function orbit(c,az,elv,R,mm=35,shift=0){const a=az*D2R,e=elv*D2R;const pos=V(c.x+Math.sin(a)*Math.cos(e)*R,c.y+Math.sin(e)*R,c.z+Math.cos(a)*Math.cos(e)*R);
 let dir=c.clone().sub(pos).normalize();
 if(shift){const port=innerWidth<innerHeight;const right=dir.clone().cross(V(0,1,0)).normalize();const up=right.clone().cross(dir).normalize();
  const t=c.clone();if(port)t.addScaledVector(up,-R*0.16);else t.addScaledVector(right,-R*shift);dir=t.sub(pos).normalize()}
 return{pos,dir,r:0.5,mm,near:Math.max(0.5,R*0.12)}}
// ===== 画角：見せたい物の点群を、画面の端で切れない最大の大きさに収める =====
// 点群を投影して、左右・上下の制約から距離と中心を閉じた式で求める（カードとの重なりは気にしない）
let CLOUD=[];
function buildCloud(){const cell=new Map();const v=new THREE.Vector3();
 for(const {o,k} of MESH){if(CTXK.has(k)||k==='26'||k==='29h')continue;o.updateMatrixWorld();const pa=o.geometry.attributes.position;const lift=(k==='24'||k==='24b'||k==='73');
  for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);if(v.y<-8||v.y>40)continue;const key=Math.round(v.x/1.2)+','+Math.round(v.y/1.2)+','+Math.round(v.z/1.2)+(lift?'L':'');if(!cell.has(key))cell.set(key,[v.x,v.y,v.z,lift?1:0])}}
 if(SITELOOP){const st=Math.max(1,Math.floor(SITELOOP.length/160));for(let i=0;i<SITELOOP.length;i+=st){const p=SITELOOP[i];cell.set('t'+i,[p.x,p.y,p.z,0]);cell.set('b'+i,[p.x,PL_BOT,p.z,0])}}
 CLOUD=[...cell.values()]}

// 分解用：リボンの下の板（RC・ガラス・笠木など、ほかの棟と同じレイヤに入っている物）を、リボンの高さで切り分ける（2026-12-09）
function splitRibbon(){const top=new Map();const v=new THREE.Vector3();const key=(x,z)=>Math.floor(x)+','+Math.floor(z);
 for(const {o,k} of MESH){if(k!=='24'&&k!=='24b')continue;o.updateMatrixWorld();const pa=o.geometry.attributes.position;
  for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);const kk=key(v.x,v.z);if(!top.has(kk)||top.get(kk)<v.y)top.set(kk,v.y)}}
 const T=new Map();for(const [kk,y] of top){const [cx,cz]=kk.split(',').map(Number);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const k2=(cx+dx)+','+(cz+dz);if(!T.has(k2)||T.get(k2)<y)T.set(k2,y)}}
 const SKIPK=new Set(['24','24b','73','22','33','26','27','29h','40','41','42','43','44','70','71','72','72b','67','61','56','57','58','68']);const add=[];
 for(const ent of MESH){const {o,k}=ent;if(SKIPK.has(k))continue;o.updateMatrixWorld();let g=o.geometry;if(g.index)g=g.toNonIndexed();const pa=g.attributes.position;const n=pa.count/3;const mv=new Uint8Array(n);let cnt=0;
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  for(let t=0;t<n;t++){a.fromBufferAttribute(pa,3*t).applyMatrix4(o.matrixWorld);b.fromBufferAttribute(pa,3*t+1).applyMatrix4(o.matrixWorld);c.fromBufferAttribute(pa,3*t+2).applyMatrix4(o.matrixWorld);
   const cx=(a.x+b.x+c.x)/3,cy=(a.y+b.y+c.y)/3,cz=(a.z+b.z+c.z)/3;const ty=T.get(key(cx,cz));if(ty!=null&&ty>1.2&&cy>Math.max(ty-2.4,0.8)&&cy<ty+1.6){mv[t]=1;cnt++}}
  if(!cnt)continue;
  const part=(keep)=>{const ng=new THREE.BufferGeometry();for(const nm of Object.keys(g.attributes)){const at=g.attributes[nm],sz=at.itemSize;const arr=new at.array.constructor(((keep?n-cnt:cnt))*3*sz);let w=0;
    for(let t=0;t<n;t++){if((!!mv[t])===keep)continue;for(let j=0;j<3*sz;j++)arr[w++]=at.array[3*t*sz+j]}ng.setAttribute(nm,new THREE.BufferAttribute(arr,sz,at.normalized))}return ng};
  const lift=new THREE.Mesh(part(false),o.material);lift.matrixAutoUpdate=o.matrixAutoUpdate;lift.position.copy(o.position);lift.quaternion.copy(o.quaternion);lift.scale.copy(o.scale);
  lift.castShadow=o.castShadow;lift.receiveShadow=o.receiveShadow;lift.userData.lift=true;lift.userData.baseY=o.position.y;o.parent.add(lift);
  o.geometry=part(true);add.push({o:lift,k})}
 for(const x of add)MESH.push(x);return add.length}
let CLOUDB=[],CLOUDX=[],CLOUDZ=[];function buildCuts(){const cell=new Map();const v=new THREE.Vector3();   // 図面の章：建物だけの点群（敷地の縁・台座の底は入れない）
 for(const {o,k} of MESH){if(DRAWHIDE.has(k)||k==='70'||k==='71'||k==='72'||k==='72b')continue;o.updateMatrixWorld();const pa=o.geometry.attributes.position;const lift=EXPLK.has(k)||!!o.userData.lift;
  for(let i=0;i<pa.count;i+=2){v.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);if(v.y<-2.2||v.y>30)continue;const key=Math.round(v.x)+','+Math.round(v.y)+','+Math.round(v.z)+(lift?'L':'');if(!cell.has(key))cell.set(key,[v.x,v.y,v.z,lift?1:0])}}
 CLOUDB=[...cell.values()];CLOUDX=CLOUDB.filter(p=>p[0]>=DRWX-0.5);CLOUDZ=CLOUDB.filter(p=>p[2]<=DRWZ+0.5)}
const boxPts=(c,h)=>{const r=[];for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])r.push([c.x+sx*h.x,c.y+sy*h.y,c.z+sz*h.z,0]);return r};
// 使える画面の範囲（中心x,中心y,幅,高さ：画面比）。縦画面だけは下のカードが画面を覆うので上側に寄せる
const REG=()=>innerWidth<innerHeight?[.5,.34,.94,.6]:[.5,.5,.93,.88];
function fitb(pts,az,elv,o={}){if(!pts.length)return orbit(C0,az,elv,80);const w=innerWidth,h=innerHeight,mm=o.mm||35;
 let hf=2*Math.atan(18/mm);let vf=2*Math.atan(Math.tan(hf/2)/(w/h));const vmax=(w<h?78:70)*D2R;if(vf>vmax){vf=vmax;hf=2*Math.atan(Math.tan(vf/2)*w/h)}
 const [cx,cy,aw,ah]=o.reg||REG();const th=Math.tan(hf/2),tv=Math.tan(vf/2);
 const L=th*(2*(cx-aw/2)-1),R=th*(2*(cx+aw/2)-1),B=tv*(1-2*(cy+ah/2)),T=tv*(1-2*(cy-ah/2));
 const a=az*D2R,e=elv*D2R;const f=V(-Math.sin(a)*Math.cos(e),-Math.sin(e),-Math.cos(a)*Math.cos(e));const rt=f.clone().cross(V(0,1,0)).normalize();const up=rt.clone().cross(f).normalize();
 const lift=o.lift||0,ymax=o.ymax??1e9;let Ax=-1e9,Bx=1e9,Ay=-1e9,By=1e9,zmin=1e9;
 for(const p of pts){const py=p[1]+(p[3]?lift:0);if(py>ymax)continue;const x=p[0]*rt.x+py*rt.y+p[2]*rt.z,y=p[0]*up.x+py*up.y+p[2]*up.z,z=p[0]*f.x+py*f.y+p[2]*f.z;
  Ax=Math.max(Ax,x-R*z);Bx=Math.min(Bx,x-L*z);Ay=Math.max(Ay,y-T*z);By=Math.min(By,y-B*z);zmin=Math.min(zmin,z)}
 const s=Math.max((Ax-Bx)/(R-L),(Ay-By)/(T-B))*(o.k||1);const tx=(Ax-R*s+Bx-L*s)/2,ty=(Ay-T*s+By-B*s)/2;
 const pos=rt.clone().multiplyScalar(tx).addScaledVector(up,ty).addScaledVector(f,-s);
 return{pos,dir:f,r:0.5,mm,near:Math.max(0.5,(zmin+s)*0.7)}}
function look(pos,target,mm=35){const p=V(...pos),t=V(...target);return{pos:p,dir:t.sub(p).normalize(),r:0.5,mm,near:0.1}}
function eye(v){return{pos:V(...v.pos),dir:dirOf(v.yaw),r:v.r,mm:v.mm,near:0.1}}
const LAT=35.7*D2R;
function solar(h,decl){const H=(h-12)*15*D2R,d=decl*D2R;const sinEl=Math.sin(LAT)*Math.sin(d)+Math.cos(LAT)*Math.cos(d)*Math.cos(H);const e=Math.asin(sinEl);
 const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(LAT)-Math.tan(d)*Math.cos(LAT));return[-az/D2R,e/D2R]}
const nightOf=e=>1-sstep(-6,4,e);
const CSTEP=[{az:40,el:26,cut:['none']},{pts:boxPts(V(-8,4,-11),V(23,4.5,7)),az:152,el:28,cut:['none']},{pts:boxPts(V(-2.5,-1,-10),V(17.5,1.5,7.5)),az:15,el:56,cut:['plan',1.2]},{pts:boxPts(V(-6,1,0),V(14,1.5,9)),az:-30,el:52,cut:['plan',4.6]}];
const RSTEP=[{pts:boxPts(V(-42,4,0),V(14,6,12)),az:-122,el:22},{pts:boxPts(V(22,2.5,1),V(10,4,11)),az:96,el:22},{pts:boxPts(V(-8,4,-11),V(23,4.5,7)),az:158,el:30},{az:32,el:36}];
const SSTEP=[{c:V(0,0,10),az:158,el:46,R:240},{c:V(-2,0,2),az:166,el:40,R:150},{c:V(-5,0,2),az:140,el:30,R:92}];
const FSTEP=[{blk:0,uni:1,rib:0,kou:0,gate:1,arr:0,hill:1},{blk:1,uni:1,rib:0,kou:0,gate:1,arr:0,hill:1},{blk:1,uni:0,rib:1,kou:0,gate:1,arr:0,hill:1},{blk:1,uni:0,rib:1,kou:1,gate:1,arr:0,hill:0},{blk:1,uni:0,rib:1,kou:1,gate:0,arr:1,hill:0},{blk:1,uni:0,rib:1,kou:1,gate:0,arr:0,hill:0}];
const DRWX=-2,DRWZ=-3;   // 断面A（南北）は工房の楕円の開口を通る u=-2、断面B（東西）は v=3（three の z=-3）
const DRW=[{az:-38,el:30,mm:90,ex:0,k:1.16},{az:-38,el:30,mm:90,ex:1,k:1.1},{az:-38,el:30,mm:90,ex:0,turn:1,k:1.16},
 {az:0,el:1.5,mm:220,turn:1,k:1.02},{az:90,el:1.5,mm:220,turn:1,k:1.02},{az:180,el:1.5,mm:220,turn:1,k:1.02},{az:270,el:1.5,mm:220,k:1.02},
 {az:270,el:1.5,mm:220,cut:['secw',DRWX],sun:[-20,62],k:1.04},{az:360,el:1.5,mm:220,cut:['secz',DRWZ],sun:[-20,58],k:1.04}];
const cutU={x:null,t:null,season:1,touched:{x:false,t:false}};const DECL=[23.44,0,-23.44];
const kou={yaw:0,drag:false,idle:0,t:11};
let SC='hero',tnow=0;
function active(){const mid=innerHeight*0.5;for(const s of SECS){const r=s.getBoundingClientRect();if(r.top<=mid&&r.bottom>mid){const H=s.offsetHeight-innerHeight;return{el:s,sc:s.dataset.scene||'none',p:H>0?clamp(-r.top/H):0,id:s.id}}}return{el:null,sc:'none',p:0,id:''}}
const stepOf=(p,n)=>Math.min(n-1,Math.floor(p*n));const localT=(p,n)=>clamp(p*n-stepOf(p,n));
function want(a){
 const p=a.p;let w=null;
 switch(a.sc){
  case 'hero':{const s=STOPS[0];w={...fitb(CLOUD,47-p*10+Math.sin(tnow*0.12)*2,24-p*3),sun:s.sun};break}
  case 'site':{const i=stepOf(p,3);a.step=i;const s=SSTEP[i];w={...orbit(s.c,s.az+Math.sin(tnow*0.08)*2,s.el,s.R),sun:[-30,40],vis:'empty',hill:1};w.near=s.R*0.42;break}
  case 'reading':{const i=stepOf(p,4);a.step=i;const t=localT(p,4);const s=RSTEP[i];w={...fitb(s.pts||CLOUD,s.az+t*14,s.el),sun:[-30,38]};break}
  case 'question':{w={...orbit(C0,48+p*20,24+p*6,88+(1-p)*6),sun:STOPS[0].sun};break}
  case 'concept':{const i=stepOf(p,4);a.step=i;const t=localT(p,4);const st=CSTEP[i];w={...fitb(st.pts||CLOUD,st.az+t*12,st.el,{ymax:st.cut[0]==='plan'?st.cut[1]+0.3:1e9}),sun:[-35,40],cut:st.cut};break}
  case 'form':{const i=stepOf(p,6);a.step=i;const f=FSTEP[i];w={...fitb(CLOUD,30+p*40,36),sun:[-40,42],vis:i<5?'mass':'full',hill:f.hill,mass:f};break}
  case 'draw':{const n=DRW.length,i=stepOf(p,n),t=localT(p,n);a.step=i;const d=DRW[i];const nx=DRW[Math.min(n-1,i+1)];
   const e=d.turn?sstep(0.72,1,t):0;const az=d.az+(nx.az-d.az)*e;const el=d.el+(nx.el-d.el)*e;const ex=d.ex??0;
   w={...fitb(d.cut?(d.cut[0]==='secz'?CLOUDZ:CLOUDX):CLOUDB,az,el,{mm:d.mm,lift:ex*EXPL,k:d.k||1}),sun:d.sun||[-35,42],cut:d.cut||['none'],expl:ex,vis:d.cut?'drawcut':'full'};break}
  case 'comp':{const lvc={B1:['plan',0.6],'1F':['plan',1.2],'2F':['plan',4.7]}[comp.lv];w={...fitb(CLOUD,comp.az,comp.el,{ymax:lvc[1]+0.3}),sun:[-30,50],cut:lvc,ov:comp.lv};break}
  case 'walk':{const v=walkAt(p);w={pos:v.pos,dir:v.dir,r:v.r,mm:v.mm,sun:v.sun,fade:v.fade,f:v.f,near:0.1};break}
  case 'day':{const i=stepOf(p,DAY.length);a.step=i;const d=DAY[i];const v=d.stop!=null?eye(STOPS[d.stop]):(d.view.target?look(d.view.pos,d.view.target,d.view.mm):eye(d.view));
   const ss=solar(d.h,0);w={...v,sun:ss,night:nightOf(ss[1])};break}
  case 'koubou':{w={...eye({pos:KPOS||[-3,-0.25,-9.2],yaw:-90+kou.yaw,r:0.55,mm:20}),sun:solar(kou.t,0)};break}
  case 'cut':{const x=cutU.touched.x?cutU.x:mix(40,-2.3,sstep(0,0.45,p));const h=cutU.touched.t?cutU.t:mix(9,15.5,sstep(0.5,1,p));
   if(!cutU.touched.x)sX.value=x;if(!cutU.touched.t)sT.value=h;showCut(x,h);const port=innerWidth<innerHeight;
   w={pos:V(x+(port?62:52),port?7:3,port?-1:3.5),dir:V(-1,port?-0.08:-0.02,0).normalize(),r:port?0.36:0.38,mm:port?15:40,sun:solar(h,DECL[cutU.season]),cut:['sec',x],near:30};break}
  case 'struct':{const i=stepOf(p,2);a.step=i;w={...fitb(CLOUD,35+p*35,30,{lift:i*14}),sun:[-35,45],vis:'struct',lift:i};break}
  case 'free':{w={...fitb(CLOUD,48+tnow*2.2,28),sun:[-35,32]};break}
 }
 if(w){w.stage=({site:'site',walk:'eye',day:'eye',koubou:'eye',draw:'draw'})[a.sc]||'dio';w.expl=w.expl||0;w.vis=w.vis||'full';w.cut=w.cut||['none'];w.hill=w.hill||0;w.night=w.night||0;w.lift=w.lift||0}
 return w}
const sX=$('sX'),sT=$('sT');
const hm=h=>{let hh=Math.floor(h),mm=Math.round((h-hh)*60/5)*5;if(mm===60){hh++;mm=0}return `${hh}:${String(mm).padStart(2,'0')}`};
function showCut(x,h){$('oX').textContent=(x>=0?'東 ':'西 ')+Math.abs(x).toFixed(0)+' m';const el=Math.max(0,solar(h,DECL[cutU.season])[1]);$('oT').textContent=hm(h)+'　太陽の高さ '+el.toFixed(0)+'°'}
sX.oninput=()=>{cutU.touched.x=true;cutU.x=+sX.value;dirty=4};sT.oninput=()=>{cutU.touched.t=true;cutU.t=+sT.value;dirty=4};
document.querySelectorAll('[data-ss]').forEach(b=>b.onclick=()=>{cutU.season=+b.dataset.ss;document.querySelectorAll('[data-ss]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));dirty=4});
const sKT=$('sKT');const showKT=()=>$('oKT').textContent=hm(kou.t);showKT();sKT.oninput=()=>{kou.t=+sKT.value;showKT();dirty=4};

// ===== 操作 =====
let drag=null;const DRAGSC=['comp','koubou'];
canvas.addEventListener('pointerdown',e=>{if(!(free||DRAGSC.includes(SC)))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};if(free||!isTouch)canvas.setPointerCapture(e.pointerId);comp.drag=kou.drag=true});
canvas.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
 if(free){const k=isTouch?0.006:0.004;yaw-=dx*k;pitch=clamp(pitch-dy*k,-1.2,1.2)}else if(SC==='comp'){comp.az-=dx*0.3;if(!isTouch)comp.el=clamp(comp.el+dy*0.2,20,85)}else if(SC==='koubou'){kou.yaw+=dx*0.25}dirty=2});
const endDrag=e=>{if(drag&&e.pointerId===drag.id){drag=null;comp.drag=kou.drag=false;comp.idle=kou.idle=0}};canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
const UPV=new THREE.Vector3(0,1,0);const feet=new THREE.Vector3();let yaw=0,pitch=0,vy=0;const keys={};let backY=0;
const RAD=0.32,STEP=0.35,WALK=2.6,RUN=5.0,SLIT=0.36;   // STEP：0.35mまでの段は上がる（畳の小上がり0.30m・階段0.2mは上がれる、ベンチ0.42mは上がれない）
let freeStart=1;
addEventListener('keydown',e=>{if(!free)return;keys[e.code]=true;if(e.code==='Escape')stopFree();if(/Arrow|Space/.test(e.code))e.preventDefault()});addEventListener('keyup',e=>{keys[e.code]=false});
function startFree(i=1){if(!collider)return;freeStart=i;backY=scrollY;const s=STOPS[i];const g=groundAt(s.pos[0],s.pos[2],s.pos[1]+0.5);feet.set(s.pos[0],g??s.pos[1]-EYE,s.pos[2]);yaw=s.yaw*D2R;pitch=0;vy=0;
 free=true;camera.near=0.1;cur.near=0.1;body.classList.add('walking');setStage('eye','free');setVis('full');scene.fog.near=45;scene.fog.far=330;stepHill(0,1);stepNight(0,1);stepLift(0,1);clipS.type='none';CLIP.normal.set(0,-1,0);CLIP.constant=1e4;U.poche.value=0;for(const k in OV)OV[k].visible=false;earth.visible=earthFloor.visible=false;$('fade').style.opacity=0;setSun(-35,36);lens(0.5,35);$('wplace').textContent=STOPS[i].t;dirty=8}
function stopFree(){free=false;body.classList.remove('walking');for(const k in keys)keys[k]=false;requestAnimationFrame(()=>scrollTo(0,backY));lens(cur.r,cur.mm);dirty=8}
$('wexit').onclick=stopFree;$('wreset').onclick=()=>{const s=STOPS[freeStart];const g=groundAt(s.pos[0],s.pos[2],s.pos[1]+0.5);feet.set(s.pos[0],g??s.pos[1]-EYE,s.pos[2]);yaw=s.yaw*D2R;pitch=0;vy=0;dirty=8};$('freebtn').onclick=()=>startFree(1);
const joy=$('joy'),knob=joy.firstElementChild;let jv={x:0,y:0},jid=null;
joy.addEventListener('pointerdown',e=>{jid=e.pointerId;joy.setPointerCapture(jid);jmove(e)});
function jmove(e){if(e.pointerId!==jid)return;const r=joy.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}jv={x,y};knob.style.transform=`translate(${x*36}px,${y*36}px)`}
joy.addEventListener('pointermove',jmove);
const jend=e=>{if(e.pointerId!==jid)return;jid=null;jv={x:0,y:0};knob.style.transform=''};joy.addEventListener('pointerup',jend);joy.addEventListener('pointercancel',jend);
function walkStep(dt){
 let f=0,s=0;if(keys.KeyW||keys.ArrowUp)f+=1;if(keys.KeyS||keys.ArrowDown)f-=1;if(keys.KeyD||keys.ArrowRight)s+=1;if(keys.KeyA||keys.ArrowLeft)s-=1;
 f-=jv.y;s+=jv.x;const l=Math.hypot(f,s);if(l>1){f/=l;s/=l}
 const sp=(keys.ShiftLeft||keys.ShiftRight)?RUN:WALK;
 const fw=V(-Math.sin(yaw),0,-Math.cos(yaw)),rt=V(Math.cos(yaw),0,-Math.sin(yaw));
 let mv=fw.multiplyScalar(f*sp*dt).add(rt.multiplyScalar(s*sp*dt));
 for(let k=0;k<2&&mv.lengthSq()>1e-8;k++){const dir=mv.clone().normalize();let blocked=null;
  // 体の幅：左右45°の線が両方とも近くで当たる＝0.5mより狭いすき間。そこへは進まない（半開きの扉のすき間に入りこまない）
  const dl=dir.clone().applyAxisAngle(UPV,Math.PI/4),dr=dir.clone().applyAxisAngle(UPV,-Math.PI/4);let slit=false;
  for(const h of [0.45,1.2]){const o=V(feet.x,feet.y+h,feet.z);if(hit(o,dl,SLIT)&&hit(o,dr,SLIT)){slit=true;break}
   const r=hit(o,dir,mv.length()+RAD);if(r){blocked=r;break}}
  if(slit){mv.set(0,0,0);break}
  if(!blocked)break;const n=blocked.face?blocked.face.normal.clone():dir.clone().negate();n.y=0;
  if(n.lengthSq()<1e-6){mv.set(0,0,0);break}n.normalize();mv.sub(n.multiplyScalar(mv.dot(n)))}
 const nx=feet.clone().add(mv);const g=groundAt(nx.x,nx.z,feet.y+STEP);
 if(g===null||g>feet.y+STEP)return;feet.x=nx.x;feet.z=nx.z;
 if(feet.y-g>0.05){vy-=9.8*dt;feet.y=Math.max(g,feet.y+vy*dt)}else{feet.y=g;vy=0}}

// ===== 音（押したときだけ、その場で合成する環境音） =====
const snd={on:false,ac:null,g:null,mix:[0,0,0,0,0,0]};
function noiseBuf(ac,brown){const L=ac.sampleRate*4,b=ac.createBuffer(1,L,ac.sampleRate),d=b.getChannelData(0);let last=0;for(let i=0;i<L;i++){const w=Math.random()*2-1;if(brown){last=(last+0.02*w)/1.02;d[i]=last*3.5}else d[i]=w}return b}
function audioInit(){const ac=new (window.AudioContext||window.webkitAudioContext)();const master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
 const W=noiseBuf(ac,false),B=noiseBuf(ac,true);const src=(buf)=>{const s=ac.createBufferSource();s.buffer=buf;s.loop=true;s.start(0,Math.random()*3);return s};
 const G=[0,1,2,3,4,5].map(()=>{const g=ac.createGain();g.gain.value=0;g.connect(master);return g});
 {const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=650;src(B).connect(f).connect(G[0])}
 const trainEnv=ac.createGain();trainEnv.gain.value=0;{const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=220;src(B).connect(f).connect(trainEnv).connect(G[1])}
 {const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=420;f.Q.value=0.6;const wg=ac.createGain();wg.gain.value=0.5;const lfo=ac.createOscillator();lfo.frequency.value=0.09;const lg=ac.createGain();lg.gain.value=0.4;lfo.connect(lg).connect(wg.gain);lfo.start();src(W).connect(f).connect(wg).connect(G[2])}
 snd.ac=ac;snd.g=G;snd.master=master;snd.W=W;
 setInterval(()=>{if(!snd.on)return;const t=ac.currentTime,m=snd.mix;
  if(m[1]>0.05&&Math.random()<0.02){const e=trainEnv.gain;e.cancelScheduledValues(t);e.setValueAtTime(e.value,t);e.linearRampToValueAtTime(1.4,t+3);e.linearRampToValueAtTime(1.2,t+6);e.linearRampToValueAtTime(0,t+10)}
  if(m[3]>0.05&&Math.random()<0.09)chirp(t);if(m[4]>0.05&&Math.random()<0.5)crack(t);if(m[5]>0.05&&Math.random()<0.12)tap(t)},100)}
function chirp(t){const ac=snd.ac;const n=2+Math.floor(Math.random()*3),f0=2600+Math.random()*1600;for(let i=0;i<n;i++){const o=ac.createOscillator(),g=ac.createGain();const s=t+i*0.13;o.frequency.setValueAtTime(f0,s);o.frequency.exponentialRampToValueAtTime(f0*1.35,s+0.07);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(0.09,s+0.015);g.gain.exponentialRampToValueAtTime(0.0001,s+0.1);o.connect(g).connect(snd.g[3]);o.start(s);o.stop(s+0.12)}}
function burst(t,dur,freq,q,vol,dest){const ac=snd.ac;const s=ac.createBufferSource();s.buffer=snd.W;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;f.Q.value=q;const g=ac.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);s.connect(f).connect(g).connect(dest);s.start(t,Math.random()*3,dur+0.02)}
function crack(t){burst(t+Math.random()*0.1,0.02+Math.random()*0.03,2500+Math.random()*2500,1.5,0.25*Math.random()+0.01,snd.g[4])}
function tap(t){const ac=snd.ac;const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=520+Math.random()*380;g.gain.setValueAtTime(0.18,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.12);o.connect(g).connect(snd.g[5]);o.start(t);o.stop(t+0.14);burst(t,0.04,1800,2,0.2,snd.g[5]);if(Math.random()<0.5)tap(t+0.25+Math.random()*0.2)}
const LEV=[0.9,0.6,0.8,1,1.2,1];
function setMix(m){snd.mix=m;if(!snd.on||!snd.ac)return;const t=snd.ac.currentTime;m.forEach((v,i)=>snd.g[i].gain.setTargetAtTime(v*LEV[i],t,0.6))}
$('snd').onclick=()=>{if(!snd.ac)audioInit();snd.on=!snd.on;snd.ac.resume();const t=snd.ac.currentTime;snd.master.gain.setTargetAtTime(snd.on?0.7:0,t,0.4);$('snd').classList.toggle('on',snd.on);$('snd').setAttribute('aria-pressed',String(snd.on));$('snd').lastElementChild.textContent=snd.on?'音を閉じる':'音をひらく';setMix(snd.mix)};
function mixFor(a,w){if(free)return[.15,.05,.5,.5,0,0];if(a.sc==='walk'&&w&&w.f!=null){const i=Math.floor(w.f),t=w.f-i;const A=STOPS[i].snd,B=STOPS[Math.min(N-1,i+1)].snd;return A.map((v,k)=>mix(v,B[k],t))}
 if(a.sc==='day')return DAY[a.step||0].snd;if(a.sc==='koubou')return[.04,0,0,.1,0,1];
 return{hero:[.35,.15,.15,.1,0,0],site:[.6,.4,.1,0,0,0],reading:[.3,.1,.2,.2,0,0],question:[.6,.3,0,0,0,0],concept:[.15,0,.4,.4,0,.1],form:[.1,0,.3,.2,0,0],comp:[.1,0,.3,.3,0,.1],cut:[.1,.1,.3,.2,0,.3],struct:[.1,0,.3,.1,0,0],free:[.2,0,.4,.4,0,0]}[a.sc]||[0,0,0,0,0,0]}

// ===== 毎フレーム =====
const camPos=V(...STOPS[0].pos),camDir=dirOf(STOPS[0].yaw);
const fadeEl=$('fade'),shade=$('shade'),phone=$('phone'),qLines=[...document.querySelectorAll('[data-q]')],qEnd=$('qEnd');
const NOTES={site:[...document.querySelectorAll('[data-site]')],reading:[...document.querySelectorAll('[data-rd]')],concept:[...document.querySelectorAll('[data-step]')],form:[...document.querySelectorAll('[data-fm]')],struct:[...document.querySelectorAll('[data-st]')],draw:[...document.querySelectorAll('[data-dr]')],day:DCARDS};
let last=performance.now(),acc=0,cnt=0,prevSc='',prevId='',mixKey='';const prevStep={};
function adapt(ms){acc+=ms;cnt++;if(cnt<40)return;const a=acc/cnt;acc=0;cnt=0;
 const PRMIN=isTouch?0.75:1;if(a>34&&PR>PRMIN){PR=Math.max(PRMIN,PR-0.25)}else if(a<15&&PR<PRMAX){PR=Math.min(PRMAX,PR+0.25)}else return;renderer.setPixelRatio(PR);composer.setPixelRatio(PR);resize()}
function frame(now){
 const dt=Math.min(0.05,(now-last)/1000),ms=now-last;last=now;tnow+=dt;let move=false;
 const a=free?{el:null,sc:'free',p:0,id:'free'}:active();SC=a.sc;
 if(a.id!==prevId){prevId=a.id;const tid=a.id==='secd'?'cut':a.id;document.querySelectorAll('#toc a').forEach(x=>x.classList.toggle('on',x.dataset.c===tid));body.classList.toggle('darkch',a.id==='q')}
 if(SC!==prevSc){body.classList.toggle('no3d',SC==='none'&&!free);['walk','day'].forEach(k=>body.classList.toggle('sc-'+k,SC===k));prevSc=SC;dirty=6}
 {let so=0,po=0,ps=1;if(SC==='question'){const p=a.p;so=sstep(0.02,0.16,p)*(1-sstep(0.8,0.97,p))*0.93;po=sstep(0.06,0.2,p)*(1-sstep(0.66,0.8,p));ps=1+sstep(0.66,0.8,p)*0.6;
   qLines.forEach(e=>e.classList.toggle('on',p>+e.dataset.q&&p<0.68));qEnd.classList.toggle('on',p>0.8&&p<0.99);$('qA').style.opacity=1-sstep(0.66,0.74,p)}
  shade.style.opacity=so.toFixed(3);phone.style.opacity=(po*0.95).toFixed(3);phone.style.transform=`translate(-50%,-50%) scale(${ps.toFixed(3)})`;phone.style.filter=`blur(${((ps-1)*20).toFixed(1)}px)`}
 let w=null;
 if(free){if(collider){const o=feet.clone();walkStep(dt);move=o.distanceToSquared(feet)>1e-8||jid!==null}camera.position.set(feet.x,feet.y+EYE,feet.z);camera.rotation.set(pitch,yaw,0,'YXZ');move=move||drag!==null}
 else if(ready&&SC!=='none'){
  if(SC==='comp'&&!comp.drag&&!RM){comp.idle+=dt;if(comp.idle>1.5)comp.az+=dt*3}
  if(SC==='koubou'&&!kou.drag&&!RM){kou.idle+=dt;if(kou.idle>1.5)kou.yaw+=dt*5}
  w=want(a);
  for(const k in NOTES){const i=(k===SC)?(a.step??0):-1;if(prevStep[k]!==i){prevStep[k]=i;NOTES[k].forEach((n,j)=>n.classList.toggle('on',j===i))}}
  if(w){const k=1-Math.pow(0.003,dt),ka=1-Math.pow(0.02,dt);
   const d=camPos.distanceTo(w.pos)+camDir.distanceTo(w.dir)*5+Math.abs(cur.r-w.r)+Math.abs(cur.mm-w.mm)*0.02+Math.abs(cur.sun[0]-w.sun[0])*0.01+Math.abs(cur.sun[1]-w.sun[1])*0.01;move=d>0.003;
   camPos.lerp(w.pos,k);camDir.lerp(w.dir,k).normalize();cur.r+=(w.r-cur.r)*k;cur.mm+=(w.mm-cur.mm)*k;cur.sun[0]+=(w.sun[0]-cur.sun[0])*k;cur.sun[1]+=(w.sun[1]-cur.sun[1])*k;
   const nr=w.near??0.1;if(Math.abs(cur.near-nr)>0.01){cur.near+=(nr-cur.near)*k;camera.near=Math.max(0.1,cur.near);move=true}
   setStage(w.stage,a.sc);setVis(w.vis);
   if(hillCur!==w.hill){stepHill(w.hill,ka);move=true}
   if(visMode==='mass'&&w.mass){if(stepMass(w.mass,ka))move=true}
   if(Math.abs(liftCur-w.lift)>0.002){stepLift(w.lift,ka);move=true}
   if(stage==='draw'||explCur>0){if(Math.abs(explCur-w.expl)>0.001||(stage!=='draw'&&explCur>0)){stepExpl(stage==='draw'?w.expl:0,stage==='draw'?ka:1);move=true}}
   if(stepNight(w.night,ka))move=true;
   {const bo=SC==='cut'||SC==='koubou';if(bo!==BOOST){BOOST=bo;dirty=4}hemi.intensity=mix(0.55,0.2,cur.night)*(BOOST?0.5:1);beamMat.opacity=SC==='koubou'?0.09:0.2;beamStep(BOOST)}
   if(stepClip(w.cut,ka))move=true;earthStep();
   for(const k2 in OV){const on=w.ov===k2;if(OV[k2].visible!==on){OV[k2].visible=on;move=true}}
   if(w.ov){for(const x of OVM){if(x.r.fl!==w.ov)continue;const op=!comp.sel?0.66:(x.g.k===comp.sel?0.88:0.1);if(Math.abs(x.mesh.material.opacity-op)>0.01){x.mesh.material.opacity+=(op-x.mesh.material.opacity)*ka;move=true}}}
   if(stage==='dio'||stage==='draw'){scene.fog.near=1e5;scene.fog.far=2e5}else if(stage==='eye'){scene.fog.near=45;scene.fog.far=330}else{const alt=Math.max(0,camPos.y);scene.fog.near=Math.max(150,alt*1.1);scene.fog.far=Math.max(700,alt*3.2)}
   camera.position.copy(camPos);camera.lookAt(camPos.clone().add(camDir));if(move||dirty>0){lens(cur.r,cur.mm);setSun(cur.sun[0],cur.sun[1])}
   fadeEl.style.opacity=(SC==='walk'?w.fade:0).toFixed(3);
   if(SC==='walk'){for(let i=0;i<N;i++){const on=Math.abs(a.p-STOP_P[i])<HOLD+0.012||(i===0&&a.p<0.012)||(i===N-1&&a.p>STOP_P[i]-HOLD);CARDS[i].classList.toggle('on',on);DOTS[i].classList.toggle('on',on)}
    const st=STOPS[Math.round(w.f)];meterEls.forEach((m,k3)=>{const o=!!st.s[k3];const c=SENSE[k3];m.style.background=o?c[1]:'';m.style.color=o?c[2]:''})}
   else CARDS.forEach(c=>c.classList.remove('on'));
   if(SC==='day'){const dd=DAY[a.step];$('ctime').textContent=`${dd.h}:00`;$('cwho').textContent=dd.who;CDOTS.forEach((b,j)=>b.classList.toggle('on',j===a.step))}
  }}
 if(!free){placeLbls(a);roomLabels(a)}
 const m=mixFor(a,w);const key=m.map(v=>v.toFixed(2)).join();if(key!==mixKey){mixKey=key;setMix(m)}
 if((move||dirty>0)&&(SC!=='none'||free)){if(dirty>0)dirty--;composer.render(dt);adapt(ms)}
 requestAnimationFrame(frame)}
const SNAPN={site:3,reading:4,concept:4,form:6,day:6,struct:2,draw:9};
function buildSnaps(){document.querySelectorAll('.snap').forEach(e=>e.remove());
 for(const sec of SECS){const add=y=>{const e=document.createElement('i');e.className='snap';e.style.top=Math.round(y)+'px';e.setAttribute('aria-hidden','true');sec.append(e)};add(0);
  const H=sec.offsetHeight-innerHeight;if(H<=0)continue;const sc=sec.dataset.scene;
  if(sc==='walk')STOP_P.forEach(q=>q>0&&add(q*H));else if(SNAPN[sc]){const n=SNAPN[sc];for(let i=0;i<n;i++)add((i+0.5)/n*H)}else if(sc&&sc!=='none')add(H)}}
buildSnaps();let snapT=0;
// 矢印キーで次の場面へ（↓→・PageDown・スペースで次、↑←・PageUpで前）
let keyT=0,keyTarget=null;
addEventListener('keydown',e=>{if(free||e.altKey||e.ctrlKey||e.metaKey)return;if(document.getElementById('lb')?.classList.contains('open'))return;
 const t=e.target;if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable||(t.closest&&t.closest('.cmp,[role=slider]'))))return;
 const fwd=['ArrowDown','ArrowRight','PageDown'].includes(e.key)||(e.key===' '&&!e.shiftKey),back=['ArrowUp','ArrowLeft','PageUp'].includes(e.key)||(e.key===' '&&e.shiftKey);if(!fwd&&!back)return;
 e.preventDefault();const now=performance.now();const base=(keyTarget!=null&&now-keyT<700)?keyTarget:scrollY;
 const ys=[...new Set([...document.querySelectorAll('.snap')].map(x=>Math.round(x.getBoundingClientRect().top+scrollY)))].sort((a,b)=>a-b);
 let y=fwd?ys.find(v=>v>base+4):[...ys].reverse().find(v=>v<base-4);
 const step=innerHeight*0.85;if(y==null)y=fwd?document.documentElement.scrollHeight:0;
 if(Math.abs(y-base)>innerHeight*1.25){const a=active();if(!a.el||a.sc==='none')y=base+(fwd?step:-step)}  // 長い紙の章は1画面ずつ
 keyTarget=Math.max(0,y);keyT=now;const de=document.documentElement;de.style.scrollSnapType='none';scrollTo({top:keyTarget,behavior:RM?'auto':'smooth'});
 clearTimeout(snapBack);snapBack=setTimeout(()=>{de.style.scrollSnapType=''},1100)});
let snapBack=0;addEventListener('resize',()=>{clearTimeout(snapT);snapT=setTimeout(buildSnaps,200)});
requestAnimationFrame(frame);
window.__gk={get ready(){return ready},get texDone(){return texDone},STOPS,segs,get SC(){return SC},startFree,stopFree,comp,cutU,kou,setLv,get PR(){return PR},LBL,
 setVmode,snap(){const a=active();const w=want(a);if(!w)return;setStage(w.stage,a.sc);camPos.copy(w.pos);camDir.copy(w.dir);cur.r=w.r;cur.mm=w.mm;cur.sun=[...w.sun];cur.near=w.near??0.1;camera.near=Math.max(0.1,cur.near);setVis(w.vis);stepHill(w.hill,1);if(w.mass)stepMass(w.mass,1);stepLift(w.lift,1);cur.night=-1;stepNight(w.night,1);clipS.type='x';stepClip(w.cut,1);
  if(w.ov)for(const x of OVM)x.mesh.material.opacity=!comp.sel?0.66:(x.g.k===comp.sel?0.88:0.1);lens(cur.r,cur.mm);setSun(...cur.sun);dirty=8}};
