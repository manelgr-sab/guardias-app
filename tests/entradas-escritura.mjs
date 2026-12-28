import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const app = fs.readFileSync(
  new URL('../app.js', import.meta.url), 'utf8'
);

const nombres = [
  'renderizarChipsP0',
  'prepararGuardadoTurno',
  'confirmarObservacionTurno',
  'tocarDia'
];

const funciones = nombres.map(nombre => {
  const m = app.match(new RegExp(
    '^  function '+nombre+
    '\\([^\\n]*\\n[\\s\\S]*?^  \\}', 'm'
  ));
  assert.ok(m,nombre);
  return m[0];
}).join('\n');

function entorno(ocupado = false) {
  const pasos = [];
  const escrituras = [];
  const botones = ['custom','2','4'].map(p0 => ({
    dataset:{p0}
  }));

  const nodos = {
    p0QuickRow:{
      innerHTML:'',
      querySelectorAll:() => botones
    },
    obsPanel:{
      classList:{
        add:() => pasos.push('ABRIR_OBS'),
        remove:() => pasos.push('CERRAR_OBS')
      }
    },
    obsInput:{
      value:'Observacion',
      focus:() => pasos.push('FOCO')
    },
    obsCodigoLbl:{}
  };

  const ctx = vm.createContext({
    escrituraEnCurso:ocupado,
    HORAS_P0_RAPIDAS:[2,4,6,12],
    horasP0Seleccionadas:2,
    turnoSeleccionado:'N',
    fechaSeleccionada:'2027-01-02',
    codigoPendienteObs:'CG',
    CODIGOS_GUARDIA:new Set(['N','D']),
    CODIGOS_CON_OBS:new Set(['CG','DC','NC']),
    diasActuales:{
      '2027-01-02':{observaciones:'Anterior'}
    },
    modoRango:false,
    normalizarCodigo:c => c,
    document:{getElementById:id => nodos[id]},
    haptico:() => pasos.push('HAPTICO'),
    prompt:() => {
      pasos.push('PROMPT');
      return '1,5';
    },
    alert:() => pasos.push('ALERTA'),
    abrirSheet:() => pasos.push('ABRIR_DIA'),
    ejecutarGuardadoTurno:(...args) => escrituras.push(args)
  });

  vm.runInContext(funciones,ctx);
  ctx.renderizarChipsP0();

  return {ctx,pasos,escrituras,botones};
}

let total = 0;

function probar(nombre, fn) {
  fn();
  total++;
  console.log('OK:',nombre);
}

probar('P0 fijo bloqueado',() => {
  const {ctx,pasos,escrituras,botones} = entorno(true);
  botones[2].onclick();
  assert.equal(ctx.horasP0Seleccionadas,2);
  assert.deepEqual(pasos,[]);
  assert.deepEqual(escrituras,[]);
});

probar('P0 personalizado sin dialogo durante escritura',() => {
  const {pasos,escrituras,botones} = entorno(true);
  botones[0].onclick();
  assert.deepEqual(pasos,[]);
  assert.deepEqual(escrituras,[]);
});

probar('P0 fijo permitido',() => {
  const {ctx,escrituras,botones} = entorno();
  botones[2].onclick();
  assert.equal(ctx.horasP0Seleccionadas,4);
  assert.deepEqual(escrituras,[['N','Anterior',4]]);
});

probar('P0 personalizado permitido',() => {
  const {escrituras,botones} = entorno();
  botones[0].onclick();
  assert.deepEqual(escrituras,[['N','Anterior',1.5]]);
});

probar('P0 identico sin escritura',() => {
  const {escrituras,botones} = entorno();
  botones[1].onclick();
  assert.deepEqual(escrituras,[]);
});

probar('Preparacion de observacion bloqueada',() => {
  const {ctx,pasos,escrituras} = entorno(true);
  ctx.prepararGuardadoTurno('DC');
  assert.equal(ctx.codigoPendienteObs,'CG');
  assert.deepEqual(pasos,[]);
  assert.deepEqual(escrituras,[]);
});

probar('Confirmacion de observacion bloqueada',() => {
  const {ctx,pasos,escrituras} = entorno(true);
  ctx.confirmarObservacionTurno();
  assert.equal(ctx.codigoPendienteObs,'CG');
  assert.deepEqual(pasos,[]);
  assert.deepEqual(escrituras,[]);
});

probar('Confirmacion de observacion permitida',() => {
  const {ctx,escrituras} = entorno();
  ctx.confirmarObservacionTurno();
  assert.equal(ctx.codigoPendienteObs,null);
  assert.deepEqual(escrituras,[['CG','Observacion',2]]);
});

probar('Preparacion de turno normal permitida',() => {
  const {ctx,escrituras} = entorno();
  ctx.prepararGuardadoTurno('N');
  assert.deepEqual(escrituras,[['N','',2]]);
});

probar('Seleccion de dia bloqueada',() => {
  const {ctx,pasos} = entorno(true);
  ctx.tocarDia('2027-01-03',3,'D');
  assert.deepEqual(pasos,[]);
});

probar('Seleccion de dia permitida',() => {
  const {ctx,pasos} = entorno();
  ctx.tocarDia('2027-01-03',3,'D');
  assert.deepEqual(pasos,['HAPTICO','ABRIR_DIA']);
});

console.log(`${total}/${total} controles superados`);
