import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const app = fs.readFileSync(
  new URL('../app.js', import.meta.url), 'utf8'
);

const inicio = app.indexOf('  function clasificarEscritura(');
const fin = app.indexOf('  function solicitarApi(', inicio);

assert.ok(inicio >= 0 && fin > inicio);

const clasificar = vm.runInNewContext(
  app.slice(inicio, fin) + '\nclasificarEscritura'
);

const casos = [
  ['Guardado completo',
    {ok:true, guardado:true, sincronizado:true}, 'CORRECTO'],
  ['Calendar pendiente',
    {ok:false, guardado:true, sincronizado:false}, 'PENDIENTE'],
  ['Retirada del registro pendiente',
    {ok:true, guardado:true, sincronizado:true,
     recuperacionPendiente:true}, 'PENDIENTE'],
  ['Rechazo confirmado',
    {ok:false, guardado:false}, 'RECHAZADO'],
  ['Compatibilidad Q02',
    {ok:true}, 'CORRECTO'],
  ['Error sin confirmacion de escritura',
    {ok:false}, 'DESCONOCIDO'],
  ['Guardado sin estado de Calendar',
    {ok:true, guardado:true}, 'DESCONOCIDO'],
  ['Estado contradictorio',
    {ok:true, guardado:false}, 'DESCONOCIDO'],
  ['Error con sincronizacion positiva',
    {ok:false, guardado:true, sincronizado:true}, 'DESCONOCIDO'],
  ['Sincronizacion negativa sin confirmacion',
    {ok:true, sincronizado:false}, 'DESCONOCIDO'],
  ['Pendiente sin confirmacion de guardado',
    {ok:true, recuperacionPendiente:true}, 'DESCONOCIDO'],
  ['Respuesta nula', null, 'DESCONOCIDO'],
  ['Respuesta ausente', undefined, 'DESCONOCIDO'],
  ['Respuesta textual', 'OK', 'DESCONOCIDO'],
  ['Respuesta array', [], 'DESCONOCIDO'],
  ['Objeto vacio', {}, 'DESCONOCIDO'],
  ['Booleano incorrecto', {ok:'true'}, 'DESCONOCIDO']
];

for (const [nombre, entrada, esperado] of casos) {
  assert.equal(clasificar(entrada), esperado, nombre);
  console.log('OK:', nombre);
}

console.log(`${casos.length}/${casos.length} controles superados`);
