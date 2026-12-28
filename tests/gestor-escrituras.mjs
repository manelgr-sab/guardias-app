import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const app = fs.readFileSync(
  new URL('../app.js', import.meta.url), 'utf8'
);

const inicio = app.indexOf('  const CLAVE_OPERACION_Q03');
const fin = app.indexOf('  function solicitarApi(', inicio);

assert.ok(inicio >= 0 && fin > inicio);

let total = 0;

function entorno(modo = 'NORMAL', refresco = 'OK') {
  const pasos = [];

  const store = new Map();

  const ctx = vm.createContext({
    i18n:{t:k => k},
    crypto:{randomUUID:crypto.randomUUID},
    localStorage:{
      getItem:k => store.get(k) ?? null,
      setItem:(k,v) => store.set(k,v),
      removeItem:k => store.delete(k)
    },
    solicitarApi: async (action, datos) => {
      pasos.push('API:' + action);

      if (modo === 'RED') throw Error('Red');

      return {
        ok: modo !== 'HTTP',
        json: async () => {
          if (modo === 'JSON') throw Error('JSON');
          if (modo === 'PARCIAL') return {
            ok:false, guardado:true, sincronizado:false
          };
          if (modo === 'RECHAZO') return {
            ok:false, guardado:false
          };
          if (modo === 'INCIERTO') return {ok:false};
          return {
            ok:true, guardado:true, sincronizado:true
          };
        }
      };
    },
    invalidarCache: () => pasos.push('CACHE'),
    cargarMes: async () => {
      pasos.push('MES');
      if (refresco === 'ERROR') throw Error('Lectura');
      return refresco === 'OK';
    }
  });

  vm.runInContext(
    app.slice(inicio, fin) +
    '\nthis.gestionar = gestionarEscritura;', ctx
  );

  return {ctx, pasos, store};
}

const casos = [
  ['NORMAL', 'OK', 'CORRECTO', true],
  ['PARCIAL', 'OK', 'PENDIENTE', true],
  ['RECHAZO', 'OK', 'RECHAZADO', false],
  ['INCIERTO', 'OK', 'DESCONOCIDO', true],
  ['RED', 'OK', 'DESCONOCIDO', true],
  ['HTTP', 'OK', 'DESCONOCIDO', true],
  ['JSON', 'OK', 'DESCONOCIDO', true],
  ['NORMAL', 'ERROR', 'CORRECTO', false],
  ['NORMAL', 'FALSO', 'CORRECTO', false]
];

for (const [modo, refresco, estado, vista] of casos) {
  const {ctx, pasos} = entorno(modo, refresco);
  const r = await ctx.gestionar('guardar', {codigo:'N'});

  assert.equal(r.estado, estado);
  assert.equal(r.vistaActualizada, vista);

  assert.deepEqual(pasos, estado === 'RECHAZADO'
    ? ['API:guardar']
    : ['API:guardar', 'CACHE', 'MES']);

  // El bloqueo debe liberarse en todos los escenarios.
  const siguiente = await ctx.gestionar('deshacer');
  assert.notEqual(siguiente.estado, 'OCUPADO');

  total++;
  console.log('OK:', modo, refresco);
}

// Concurrencia durante la petición de escritura.
{
  const {ctx, pasos} = entorno();
  let resolver;

  ctx.solicitarApi = () => {
    pasos.push('API');
    return new Promise(r => resolver = r);
  };

  const primera = ctx.gestionar('guardar');
  const segunda = await ctx.gestionar('deshacer');

  assert.equal(segunda.estado, 'OCUPADO');
  assert.deepEqual(pasos, ['API']);

  resolver({ok:true, json:async () => ({ok:true})});
  assert.equal((await primera).estado, 'CORRECTO');

  total++;
  console.log('OK: bloqueo durante escritura');
}

// Concurrencia durante el refresco posterior.
{
  const {ctx, pasos} = entorno();
  let resolver, avisar;

  const iniciado = new Promise(r => avisar = r);

  ctx.cargarMes = () => {
    pasos.push('MES');
    avisar();
    return new Promise(r => resolver = r);
  };

  const primera = ctx.gestionar('rango');
  await iniciado;

  const segunda = await ctx.gestionar('guardar');

  assert.equal(segunda.estado, 'OCUPADO');
  assert.deepEqual(pasos, ['API:rango', 'CACHE', 'MES']);

  resolver(true);
  assert.equal((await primera).vistaActualizada, true);

  total++;
  console.log('OK: bloqueo durante refresco');
}

console.log(`${total}/${total} controles superados`);

let persistencia = 0;
const claveLocal = 'KUADRANT_OPERACION_V1';

for (const modo of ['NORMAL','PARCIAL','RECHAZO']) {
  const {ctx,store} = entorno(modo);
  await ctx.gestionar('guardar');
  assert.equal(store.has(claveLocal),false);
  persistencia++;
  console.log('OK: retirada confirmada',modo);
}

for (const modo of ['RED','HTTP','JSON','INCIERTO']) {
  const {ctx,store} = entorno(modo);
  await ctx.gestionar('guardar');
  assert.ok(store.has(claveLocal));
  persistencia++;
  console.log('OK: registro conservado',modo);
}

{
  const {ctx,store} = entorno('RED');
  let idEnviado;

  ctx.solicitarApi = async (action,datos) => {
    assert.equal(action,'guardar');
    idEnviado=datos.idOperacion;
    throw Error('Red');
  };

  await ctx.gestionar('guardar');

  const registro=JSON.parse(store.get(claveLocal));
  assert.equal(registro.idOperacion,idEnviado);

  let consultas=0;

  ctx.solicitarApi=async (action,datos)=>{
    consultas++;
    assert.equal(action,'estadoOperacion');
    assert.equal(datos.idOperacion,idEnviado);

    return {
      ok:true,
      json:async()=>({
        ok:true,
        estadoOperacion:'FINALIZADA',
        resultado:{
          ok:true,guardado:true,sincronizado:true
        }
      })
    };
  };

  const r=await ctx.gestionar('deshacer');

  assert.equal(r.estado,'ANTERIOR_RESUELTA');
  assert.equal(consultas,1);
  assert.equal(store.has(claveLocal),false);

  persistencia++;
  console.log('OK: respuesta perdida recuperada sin repetir');
}

{
  const {ctx,store} = entorno('RED');
  await ctx.gestionar('guardar');

  ctx.solicitarApi=async action=>{
    assert.equal(action,'estadoOperacion');
    return {
      ok:true,
      json:async()=>({
        ok:true,estadoOperacion:'INICIADA'
      })
    };
  };

  const r=await ctx.gestionar('deshacer');

  assert.equal(r.estado,'ANTERIOR_PENDIENTE');
  assert.ok(store.has(claveLocal));

  persistencia++;
  console.log('OK: operacion incierta bloquea nueva escritura');
}

{
  const {ctx,store,pasos} = entorno();
  store.set(claveLocal,'CORRUPTO');

  const r=await ctx.gestionar('guardar');

  assert.equal(r.estado,'REGISTRO_LOCAL');
  assert.equal(pasos.length,0);

  persistencia++;
  console.log('OK: registro corrupto impide escritura');
}

{
  const {ctx,store} = entorno('RED');
  await ctx.gestionar('guardar');

  ctx.solicitarApi=async action=>{
    assert.equal(action,'estadoOperacion');
    return {
      ok:true,
      json:async()=>({
        ok:false,estadoOperacion:'NO_CONFIRMADA'
      })
    };
  };

  const r=await ctx.gestionar('deshacer');

  assert.equal(r.estado,'ANTERIOR_PENDIENTE');
  assert.ok(store.has(claveLocal));

  persistencia++;
  console.log('OK: ausencia de registro no autoriza repetir');
}

console.log(
  `${persistencia}/${persistencia} controles de persistencia superados`
);

let cierre=0;

{
  const {ctx,pasos,store}=entorno();
  ctx.navigator={
    locks:{
      request:async (nombre,opciones,fn)=>{
        assert.equal(nombre,'KUADRANT_ESCRITURA_V1');
        assert.equal(opciones.ifAvailable,true);
        return fn(null);
      }
    }
  };

  assert.equal((await ctx.gestionar('guardar')).estado,'OCUPADO');
  assert.equal(pasos.length,0);
  assert.equal(store.size,0);

  cierre++;
  console.log('OK: otra pestana impide escritura');
}

{
  const {ctx,pasos}=entorno();
  ctx.navigator={
    locks:{
      request:async (nombre,opciones,fn)=>fn({})
    }
  };

  assert.equal((await ctx.gestionar('guardar')).estado,'CORRECTO');
  assert.equal(pasos.filter(p=>p==='API:guardar').length,1);

  cierre++;
  console.log('OK: escritura con bloqueo entre pestanas');
}

for(const caso of ['VIGENTE','CANCELADO','CONFIRMADO','OCUPADO']){
  const {ctx,store,pasos}=entorno();
  const t=Date.now()-(caso==='VIGENTE'?0:86401000);

  store.set(claveLocal,JSON.stringify({
    action:'deshacer',
    idOperacion:`${t}-${crypto.randomUUID()}`
  }));

  let confirmaciones=0;
  ctx.alert=()=>{};
  ctx.confirm=()=>{
    confirmaciones++;
    return caso==='CONFIRMADO';
  };

  if(caso==='OCUPADO'){
    ctx.navigator={
      locks:{
        request:async (nombre,opciones,fn)=>fn(null)
      }
    };
  }

  const resultado=await ctx.resolverManualQ03();

  assert.equal(resultado,caso==='CONFIRMADO');
  assert.equal(store.has(claveLocal),caso!=='CONFIRMADO');
  assert.equal(confirmaciones,
    ['CANCELADO','CONFIRMADO'].includes(caso)?1:0);
  assert.equal(pasos.length,0);

  cierre++;
  console.log('OK: resolucion manual',caso);
}

console.log(`${cierre}/${cierre} controles de cierre superados`);
