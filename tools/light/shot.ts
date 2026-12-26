import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const R='/home/bytelight/workspace/bytelight/';
const rq=createRequire(R+'package.json');
const { buildSync } = rq('esbuild');
const { unzipSync } = rq('three/addons/libs/fflate.module.js');
const pins=rq(R+'packages/phone/src/lib/cottagePins');
const { chromium } = rq(process.env.ELSEWHERE_PLAYWRIGHT!);
const [,, packPath, prefix, shotsFile] = process.argv;
(async()=>{
 const web=unzipSync(readFileSync('/opt/bytelight/data/files/'+pins.packages[0][0]+'.zip'));
 const code=buildSync({entryPoints:['bridge.js'],write:false,bundle:true,nodePaths:[R+'node_modules']}).outputFiles[0].text;
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{
 const page=await b.newPage({viewport:{width:390,height:560},timezoneId:'America/Chicago'});
 page.on('pageerror',(e:any)=>console.error('PE',e.message));
 page.on('console',(m:any)=>{const t=m.text(); if(/ERROR|error|SHADER/.test(t))console.log('C',t.slice(0,400))});
 await page.addInitScript("const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,a){return g.call(this,t,Object.assign({},a,{preserveDrawingBuffer:true}))}");
 await page.route('**/*',(route:any)=>{const u=route.request().url(),o='https://cottage.invalid/';
  if(u===o)return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><canvas id="c" width="390" height="560"></canvas><script src="stick.js"></script><script src="godot.js"></script><script>new Engine({canvas:c,canvasResizePolicy:0,persistentPaths:[],executable:"game",onPrint:s=>{if(s.includes("Cottage ready"))window.ready=true}}).startGame()</script>'});
  if(u===o+'stick.js')return route.fulfill({contentType:'text/javascript',body:code});
  const m:any={'godot.js':[web['web/godot.js'],'text/javascript'],'game.wasm':[web['web/godot.wasm'],'application/wasm'],'game.pck':[readFileSync(packPath),'application/octet-stream']};
  const k=u.slice(o.length); if(m[k])return route.fulfill({contentType:m[k][1],body:Buffer.from(m[k][0])}); return route.abort();});
 await page.goto('https://cottage.invalid/');
 await page.waitForFunction('window.ready',null,{timeout:120000});
 for(const [name,...args] of JSON.parse(readFileSync(shotsFile,'utf8'))){
  const pos=await page.evaluate((a:any)=>(window as any).pose(...a),args);
  await page.evaluate('new Promise(r=>{let n=0;function f(){++n>=3?r(0):requestAnimationFrame(f)};requestAnimationFrame(f)})');
  const d=await page.evaluate("document.getElementById('c').toDataURL('image/jpeg',.9)") as string; writeFileSync(prefix+name+'.jpg',Buffer.from(d.split(',')[1],'base64'));
  console.log(name,JSON.stringify(pos));
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
