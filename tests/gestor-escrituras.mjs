import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const app = fs.readFileSync(
  new URL('../app.js', import.meta.url), 'utf8'
);

const inicio = app.indexOf('  let escrituraEnCurso = false;');
const fin = app.indexOf('  function solicitarApi(', inicio);

assert.ok(inicio >= 0 && fin > inicio);

let total = 0;

function entorno(modo = 'NORMAL', refresco = 'OK') {
  const pasos = [];

  const ctx = vm.createContext({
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

  return {ctx, pasos};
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
