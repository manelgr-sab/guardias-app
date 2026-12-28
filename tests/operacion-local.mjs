import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const app=fs.readFileSync(
  new URL('../app.js',import.meta.url),'utf8'
);

const ini=app.indexOf('  const CLAVE_OPERACION_Q03');
const fin=app.indexOf('  let escrituraEnCurso',ini);
assert.ok(ini>=0 && fin>ini);

const codigo=app.slice(ini,fin);
const clave='KUADRANT_OPERACION_V1';

function entorno() {
  const store=new Map();
  const fallos={leer:false,guardar:false,retirar:false};

  function iniciar() {
    const ctx=vm.createContext({
      crypto:{randomUUID:crypto.randomUUID},
      localStorage:{
        getItem:k => {
          if(fallos.leer) throw Error('LECTURA');
          return store.get(k) ?? null;
        },
        setItem:(k,v) => {
          if(fallos.guardar) throw Error('ESCRITURA');
          store.set(k,v);
        },
        removeItem:k => {
          if(fallos.retirar) throw Error('RETIRADA');
          store.delete(k);
        }
      }
    });
    vm.runInContext(codigo,ctx);
    return ctx;
  }

  let ctx=iniciar();

  return {
    store,fallos,
    leer:()=>ctx.leerOperacionLocalQ03(),
    registrar:a=>ctx.registrarOperacionLocalQ03(a),
    retirar:id=>ctx.retirarOperacionLocalQ03(id),
    reiniciar:()=>{ctx=iniciar()}
  };
}

let total=0;

function probar(nombre,fn) {
  fn(entorno());
  total++;
  console.log('OK:',nombre);
}

probar('Identificador unico persistente',e=>{
  const id=e.registrar('guardar');
  assert.equal(e.leer().idOperacion,id);
  assert.match(id,/^\d{13}-[0-9a-f-]{36}$/);
});

probar('Bloqueo de segunda operacion',e=>{
  const id=e.registrar('deshacer');
  assert.equal(e.registrar('guardar'),null);
  assert.equal(e.leer().idOperacion,id);
});

probar('Persistencia tras recarga',e=>{
  const id=e.registrar('rango');
  e.reiniciar();
  assert.equal(e.leer().idOperacion,id);
  assert.equal(e.registrar('deshacer'),null);
});

probar('Retirada confirmada',e=>{
  const id=e.registrar('guardar');
  e.retirar(id);
  assert.equal(e.leer(),null);
  assert.notEqual(e.registrar('guardar'),id);
});

probar('Retirada incompatible rechazada',e=>{
  const id=e.registrar('guardar');
  assert.throws(()=>e.retirar('OTRO'));
  assert.equal(e.leer().idOperacion,id);
});

probar('Corrupcion bloquea nueva escritura',e=>{
  e.store.set(clave,'CORRUPTO');
  assert.throws(()=>e.registrar('guardar'));
  assert.equal(e.store.get(clave),'CORRUPTO');
});

probar('Fallo de lectura',e=>{
  e.fallos.leer=true;
  assert.throws(()=>e.registrar('guardar'));
  assert.equal(e.store.size,0);
});

probar('Fallo de persistencia',e=>{
  e.fallos.guardar=true;
  assert.throws(()=>e.registrar('guardar'));
  assert.equal(e.store.size,0);
});

probar('Fallo de retirada conserva registro',e=>{
  const id=e.registrar('deshacer');
  e.fallos.retirar=true;
  assert.throws(()=>e.retirar(id));
  assert.equal(e.leer().idOperacion,id);
});

probar('Accion desconocida rechazada',e=>{
  assert.throws(()=>e.registrar('mes'));
  assert.equal(e.store.size,0);
});

probar('Sin credenciales ni datos personales',e=>{
  e.registrar('guardar');
  assert.deepEqual(
    Object.keys(JSON.parse(e.store.get(clave))).sort(),
    ['action','idOperacion']
  );
});

console.log(`${total}/${total} controles superados`);
