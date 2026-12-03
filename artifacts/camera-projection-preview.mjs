import fs from 'node:fs';
import ts from 'typescript';
const data = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const core = data(fs.readFileSync('node_modules/three/build/three.core.js','utf8'));
const three = data(fs.readFileSync('node_modules/three/build/three.module.js','utf8').replaceAll("'./three.core.js'", JSON.stringify(core)));
const transpile = path => ts.transpileModule(fs.readFileSync(path,'utf8'), {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const settings = data(transpile('lib/cinematics/cinematicSettings.ts'));
const projection = data(transpile('components/shared/ArchitecturalKeystoneProjection.ts').replace('"three"',JSON.stringify(three)).replace('"@/lib/cinematics/cinematicSettings"',JSON.stringify(settings)));
const html = `<!doctype html><meta charset="utf-8"><title>Shared projection visual verification</title><style>body{margin:0;background:#141819;color:#ddd;font:15px system-ui}header{height:70px;display:flex;align-items:center;justify-content:space-around}canvas{display:block}label{display:flex;gap:12px}#labels{position:absolute;top:80px;width:100%;display:flex;justify-content:space-around;pointer-events:none}</style><header><label>Pitch <input id="pitch" type="range" min="-89" max="89" value="-20"><output id="value">-20°</output></label><label>Yaw <input id="yaw" type="range" min="-35" max="35" value="12"></label></header><div id="labels"><span>Standard perspective</span><span>Shared architectural correction</span></div><script type="module">
import * as THREE from ${JSON.stringify(three)};
import {updateCameraWithKeystone} from ${JSON.stringify(projection)};
const scene=new THREE.Scene();scene.background=new THREE.Color('#303a40');
scene.add(new THREE.HemisphereLight('#cbd6df','#51412d',2));
const light=new THREE.DirectionalLight('#ffe9c5',3);light.position.set(-2,6,3);scene.add(light);
function box(x,y,z,w,h,d,color){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.7}));mesh.position.set(x,y,z);scene.add(mesh);const lines=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color:'#191e20'}));mesh.add(lines)}
box(0,-.1,-6,12,.2,24,'#60605a');
for(let i=0;i<5;i++){const z=-3-i*3;box(-3,1.5,z,.3,3,.3,'#9e9580');box(3,1.5,z,.3,3,.3,'#9e9580');box(0,3,z,6,.25,.3,'#ada28a');}
box(-1.6,1.15,-6,1.25,2.3,.15,'#705340');box(1.6,.45,-5,1.2,.9,.7,'#705340');box(1.6,1.15,-5,1.2,.05,.7,'#d3b67e');
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight-70);renderer.setScissorTest(true);document.body.append(renderer.domElement);
const ordinary=new THREE.PerspectiveCamera(55,(innerWidth/2)/(innerHeight-70),.05,100);ordinary.position.set(0,1.7,1);
const corrected=ordinary.clone();
function draw(){const pitch=THREE.MathUtils.degToRad(+document.querySelector('#pitch').value),yaw=THREE.MathUtils.degToRad(+document.querySelector('#yaw').value);document.querySelector('#value').value=Math.round(THREE.MathUtils.radToDeg(pitch))+'°';ordinary.rotation.set(pitch,yaw,0,'YXZ');ordinary.updateMatrixWorld();updateCameraWithKeystone(corrected,yaw,pitch);for(const [i,c]of[ordinary,corrected].entries()){renderer.setViewport(i*innerWidth/2,0,innerWidth/2,innerHeight-70);renderer.setScissor(i*innerWidth/2,0,innerWidth/2,innerHeight-70);renderer.render(scene,c)}window.__projectionPreview={pitch,yaw,corrected:corrected.projectionMatrix.elements};}
document.querySelectorAll('input').forEach(x=>x.addEventListener('input',draw));draw();
</script>`;
fs.writeFileSync('artifacts/camera-projection-preview.html',html);
