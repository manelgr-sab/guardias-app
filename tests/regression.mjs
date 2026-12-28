import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const app=fs.readFileSync(new URL('../app.js', import.meta.url),'utf8');
const charts=fs.readFileSync(new URL('../charts.js', import.meta.url),'utf8');
const pending=[], nodes=new Map(), rendered={donut:0,spark:0,heatmap:0};
function node() {
 const set=new Set();
 return {style:{}, dataset:{}, innerHTML:'',textContent:'', classList:{add:(...args)=>args.forEach(a=>set.add(a)),remove:(...args)=>args.forEach(a=>set.delete(a)),contains:a=>set.has(a),toggle(){}}, appendChild(){},querySelectorAll(){return []},setAttribute(){},addEventListener(){},insertAdjacentHTML(){},contains(){return true}};
}
const document={getElementById(id){if(!nodes.has(id)) nodes.set(id,node());return nodes.get(id)},createElement:node,querySelectorAll:()=>[],body:node()};
const Telegram={WebApp:{initData:"fake-signed-telegram-data",ready(){},expand(){}}};
const window={Telegram,I18N:{t:key=> key==='months'?Array.from({length:12},(_,i)=>'Mes '+i):key},MascotUI:{renderizarMascota(){},renderizarEscena(){}},ChartsUI:{renderizarDonut(){rendered.donut++},renderizarSparklineAnual(){rendered.spark++},renderizarHeatmapAnual(){rendered.heatmap++}}};
const alerts=[];
const ctx=vm.createContext({window,Telegram,document,URLSearchParams,console,alert:msg=>alerts.push(msg),fetch:(url,opts)=>new Promise((resolve,reject)=>pending.push({url, opts, resolve,reject})),setInterval:()=>1,clearInterval(){},setTimeout:()=>1,clearTimeout(){}});
const hook=`window.testHooks = { solicitarMes, invalidarCache, cargarMes, asegurarDatosAnio,
  renderizarCambios, resolverColor, NO_VACACIONES,
  setView: (a,m,t=0)=>{vistaAnio=a;vistaMes=m;tabActualIdx=t},
  setChanges: c=>{ultimosCambiosGlobal=c},
  setConfig: c=>{configTurnos=c}, getDias:()=>diasActuales, cacheMeses };`;
vm.runInContext(app.slice(0,app.lastIndexOf('  aplicarTextosEstaticos();'))+hook+'\n})();',ctx);
const h=window.testHooks;
const drain=()=>new Promise(resolve=>setImmediate(resolve));
const reply=(p,body,ok=true)=>p.resolve({ok,status:ok?200:500,json:async()=>body});
function take(m){const i=pending.findIndex(p=>JSON.parse(p.opts.body).mes===m); assert(i>=0,'request '+m); return pending.splice(i,1)[0]}
let count=0;function pass(label){count++;console.log('OK '+label)}
h.setView(2027,1);const jan=h.cargarMes({silencioso:true});
h.setView(2027,2);const feb=h.cargarMes({silencioso:true});
assert(pending.every(p=>p.opts.method==='POST' && JSON.parse(p.opts.body).initData===Telegram.WebApp.initData && !p.url.includes('initData')));pass('Autenticación enviada solo en cuerpo POST');
reply(take(2),{dias:{'2027-02-01':{turno:'D'}}});await feb;
reply(take(1),{dias:{'2027-01-01':{turno:'N'}}});await jan;
assert(h.getDias()['2027-02-01']); assert(h.cacheMeses['2027-1']['2027-01-01']); assert(h.cacheMeses['2027-2']['2027-02-01']);pass('Respuesta tardía no sobrescribe la vista ni la clave de caché');
assert.equal(rendered.donut,0); assert.equal(rendered.heatmap,0);pass('No se dibujan gráficos con Cuadrante activo');
const p1=h.solicitarMes(2027,3),p2=h.solicitarMes(2027,3);assert.equal(p1,p2);assert.equal(pending.length,1);reply(take(3),{dias:{}});await p1;pass('Petición simultánea deduplicada');
const old=h.solicitarMes(2027,4);h.invalidarCache();const fresh=h.solicitarMes(2027,4);const a=take(4),b=take(4);reply(b,{dias:{fresh:true}});await fresh;reply(a,{dias:{stale:true}});await old;assert.equal(h.cacheMeses['2027-4'].fresh,true);assert.equal(h.cacheMeses['2027-4'].stale,undefined);pass('Datos previos a una escritura no repueblan la caché');
const err=h.solicitarMes(2027,5);reply(take(5),{ok:false,mensaje:'error'});await assert.rejects(err);assert.equal(h.cacheMeses['2027-5'],undefined);pass('Error API no se interpreta como mes vacío');
assert(h.NO_VACACIONES.has('HS'));pass('HS protegido en vista de rango');
h.setConfig({HS:{color:'#F6BF26'},Z:{color:'#abc" onload="bad'}});assert.equal(h.resolverColor('HS').fg,'#1e293b');assert.equal(h.resolverColor('Z').bg,'#f4511e');pass('Color válido normalizado y color malformado descartado');
h.setChanges([{fecha:'<img src=x>',observaciones:'<svg onload=alert(1)>',antes:'D',despues:'N',estado:'ACTIVO'}]);h.renderizarCambios();const html=document.getElementById('cambiosList').innerHTML;assert(!html.includes('<img src=x>'));assert(html.includes('&lt;svg'));pass('Texto de historial escapado');
h.setView(2028,1,1);
h.cacheMeses['2028-1']={full:true};
const annual={ok:true,anio:2028,meses:Array.from({length:12},()=>({}))};
annual.meses[1]['2028-02-29']={turno:'D'};
const pre=h.asegurarDatosAnio(2028);await h.asegurarDatosAnio(2028);
assert.equal(pending.length,1);assert.equal(JSON.parse(pending[0].opts.body).action,'resumenAnual');
reply(pending.shift(),annual);await pre;
assert(h.cacheMeses['2028-1'].full);assert.equal(h.cacheMeses['2028-2']['2028-02-29'].turno,'D');
await h.asegurarDatosAnio(2028);assert.equal(pending.length,0);pass('Resumen 1 solicitud fría, 0 caliente, sin pisar mes completo');
h.invalidarCache();const stale=h.asegurarDatosAnio(2028);h.invalidarCache();reply(pending.shift(),annual);await stale;
assert(!h.cacheMeses['2028-2']);pass('Descarta año obsoleto');
const bad=h.asegurarDatosAnio(2028);reply(pending.shift(),{...annual,meses:[{}]});await bad;assert(!h.cacheMeses['2028-1']);pass('Respuesta incompleta sin cachear');
vm.runInContext(charts.replace('  return {\n    renderizarDonut,','  return {\n    dibujarRectRedondeado,\n    renderizarDonut,'),ctx);
const calls=[];const canvas={beginPath:()=>calls.push('begin'),moveTo:()=>calls.push('move'),arcTo:()=>calls.push('arc'),closePath:()=>calls.push('close')};window.ChartsUI.dibujarRectRedondeado(canvas,0,0,10,10,2);assert.equal(calls.filter(x=>x==='arc').length,4);pass('Exportación PNG: fallback roundRect sin invocación accidental');
console.log(count+' controles superados; red simulada, sin acceso a producción.');
