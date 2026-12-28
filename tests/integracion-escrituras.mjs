import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const app = fs.readFileSync(
  new URL('../app.js', import.meta.url), 'utf8'
);

function extraer(nombre) {
  const re = new RegExp(
    '^  (?:async )?function ' + nombre +
    '\\([^\\n]*\\n[\\s\\S]*?^  \\}', 'm'
  );
  const m = app.match(re);
  assert.ok(m, nombre);
  return m[0];
}

const registroLocal = app.slice(
  app.indexOf('  const CLAVE_OPERACION_Q03'),
  app.indexOf('  let escrituraEnCurso = false;')
);

const funciones = [
  'clasificarEscritura',
  'gestionarEscritura',
  'gestionarEscrituraInternaQ03',
  'presentarEscritura',
  'errorEscrituraInesperado',
  'deshacerUltimoCambio',
  'aplicarRango',
  'ejecutarGuardadoTurno'
].map(extraer).join('\n');

function entorno(modo, refresco = true) {
  const pasos = [];
  const peticiones = [];
  const avisos = [];

  const store = new Map();

  const ctx = vm.createContext({
    crypto:{randomUUID:crypto.randomUUID},
    localStorage:{
      getItem:k => store.get(k) ?? null,
      setItem:(k,v) => store.set(k,v),
      removeItem:k => store.delete(k)
    },
    escrituraEnCurso:false,
    fechaSeleccionada:'2027-01-02',
    rangoIni:'2027-01-04',
    rangoFin:'2027-01-02',
    ultimaCambiada:null,
    horasP0Seleccionadas:2,
    CODIGOS_GUARDIA:new Set(['N','D']),
    normalizarCodigo:c => c,
    tituloLargo:c => c,
    i18n:{t:k => k},
    haptico:t => pasos.push('HAPTICO:'+t),
    mostrarEstado:m => pasos.push('ESTADO:'+m),
    ocultarEstado:() => pasos.push('OCULTAR'),
    cerrarSheet:() => pasos.push('CERRAR'),
    toggleModoRango:() => pasos.push('RANGO'),
    invalidarCache:() => pasos.push('CACHE'),
    cargarMes:async () => {
      pasos.push('MES');
      return refresco;
    },
    alert:m => avisos.push(m),
    solicitarApi:async (accion, datos) => {
      peticiones.push({accion, datos});
      if (modo === 'RED') throw Error('Red');
      const respuestas = {
        OK:{ok:true,guardado:true,sincronizado:true,
            cambiados:2},
        PARCIAL:{ok:false,guardado:true,sincronizado:false},
        RECHAZO:{ok:false,guardado:false},
        INCIERTO:{ok:false}
      };
      return {ok:true,json:async () => respuestas[modo]};
    }
  });

  vm.runInContext(registroLocal + funciones, ctx);
  return {ctx,pasos,peticiones,avisos,store};
}

const operaciones = {
  guardar:c => c.ejecutarGuardadoTurno('N','Prueba',2),
  rango:c => c.aplicarRango('V'),
  deshacer:c => c.deshacerUltimoCambio()
};

let total = 0;

for (const [accion, ejecutar] of Object.entries(operaciones)) {
  for (const modo of ['OK','PARCIAL','RECHAZO','INCIERTO','RED']) {
    const {ctx,pasos,peticiones,avisos} = entorno(modo);

    await ejecutar(ctx);

    assert.equal(peticiones.length,1);
    assert.equal(peticiones[0].accion,accion);
    assert.equal(ctx.escrituraEnCurso,false);
    assert.equal(pasos.includes('CACHE'),modo !== 'RECHAZO');
    assert.equal(pasos.includes('MES'),modo !== 'RECHAZO');
    assert.equal(pasos.includes('ESTADO:ok'),modo === 'OK');
    assert.equal(pasos.includes('HAPTICO:ok'),modo === 'OK');

    const esperado = {
      PARCIAL:'writePending',
      RECHAZO:'writeRejected',
      INCIERTO:'writeUnknown',
      RED:'writeUnknown'
    };

    if (modo === 'OK') assert.equal(avisos.length,0);
    else assert.deepEqual(avisos,[esperado[modo]]);

    if (accion === 'guardar') {
      assert.equal(peticiones[0].datos.p0Horas,2);
      assert.equal(peticiones[0].datos.fecha,'2027-01-02');
      assert.equal(ctx.ultimaCambiada,
        ['OK','PARCIAL'].includes(modo) ? '2027-01-02' : null);
    }

    if (accion === 'rango') {
      assert.equal(peticiones[0].datos.inicio,'2027-01-02');
      assert.equal(peticiones[0].datos.fin,'2027-01-04');
    }

    total++;
    console.log('OK:',accion,modo);
  }

  // Guardado confirmado, pero vista desactualizada.
  {
    const {ctx,pasos,avisos} = entorno('OK',false);
    await ejecutar(ctx);
    assert.deepEqual(avisos,['writeRefreshFail']);
    assert.ok(!pasos.includes('ESTADO:ok'));
    total++;
    console.log('OK:',accion,'fallo de refresco');
  }
}

// Una segunda operación no debe alterar la interfaz.
{
  const {ctx,pasos,peticiones} = entorno('OK');
  const primera = operaciones.guardar(ctx);
  const anteriores = [...pasos];

  await operaciones.rango(ctx);
  await operaciones.deshacer(ctx);

  assert.deepEqual(pasos,anteriores);
  assert.equal(peticiones.length,1);

  await primera;
  total++;
  console.log('OK: bloqueo cruzado sin efectos visuales');
}

console.log(`${total}/${total} controles superados`);
