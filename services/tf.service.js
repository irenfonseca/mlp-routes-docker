const express = require('express'); // requerido por el original (Express ya está en el proyecto)
const path = require('path');
const fs = require('fs');
const tf = require('@tensorflow/tfjs');
const wasmBackend = require('@tensorflow/tfjs-backend-wasm');
const { pathToFileURL } = require('url');

let model = null;   // GraphModel
let ready = false;
let inputName = null; // nombre del tensor de entrada
let outputName = null;

function wasmFileDirUrl() {
  // Resuelve la carpeta real del paquete en node_modules, sin asumir rutas relativas
  const pkgDir = path.dirname(require.resolve('@tensorflow/tfjs-backend-wasm/package.json'));
  const distFsPath = path.join(pkgDir, 'dist');
  return pathToFileURL(distFsPath + path.sep).href; // p.ej. 'file:///C:/.../node_modules/@tensorflow/tfjs-backend-wasm/dist/'
}

async function init(baseUrl) {
  const wasmPath = wasmFileDirUrl();
  wasmBackend.setWasmPaths(wasmPath);
  console.log('WASM file path prefix:', wasmPath);

  await tf.setBackend('wasm');
  await tf.ready();
  console.log(' Backend:', (typeof tf.getBackend === 'function') ? tf.getBackend() : undefined);

  const url = `${baseUrl}/model/model.json`;
  console.log('⬇  Cargando GraphModel desde:', url);
  model = await tf.loadGraphModel(url);

  inputName = (model.inputs && model.inputs[0] && model.inputs[0].name) ? model.inputs[0].name : null;
  outputName = (model.outputs && model.outputs[0] && model.outputs[0].name) ? model.outputs[0].name : null;
  console.log('inputName:', inputName, '| outputName:', outputName);

  // warm-up
  const X = tf.tensor2d([[0, 0]], [1, 2], 'float32');
  let feed = {}; feed[inputName] = X;
  const out = (typeof model.executeAsync === 'function')
    ? await model.executeAsync(feed)
    : model.execute(feed);

  if (out && typeof out.dispose === 'function') {
    out.dispose();
  } else if (Array.isArray(out)) {
    out.forEach(t => t && typeof t.dispose === 'function' && t.dispose());
  }
  X.dispose();

  ready = true;
  console.log('GraphModel cargado');
}

async function predict(points, threshold = 0.5) {
  if (!ready || !model) {
    const e = new Error('Modelo no cargado');
    e.code = 503;
    throw e;
  }

  if (typeof points === 'undefined') {
    const e = new Error('Falta "points"');
    e.code = 400;
    throw e;
  }

  const batch = Array.isArray(points[0]) ? points : [points];
  for (const p of batch) {
    if (!Array.isArray(p) || p.length !== 2 ||
        !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      const e = new Error('Cada punto debe ser [x,y] numérico');
      e.code = 400;
      throw e;
    }
  }

  const X = tf.tensor2d(batch, [batch.length, 2], 'float32');

  let out;
  {
    let feed = {}; feed[inputName] = X;
    if (typeof model.executeAsync === 'function') {
      out = await model.executeAsync(feed);
    } else {
      out = model.execute(feed);
    }
  }

  let probs2d;
  if (Array.isArray(out)) {
    probs2d = await out[0].array();
    out.forEach(t => t && typeof t.dispose === 'function' && t.dispose());
  } else {
    probs2d = await out.array();
    if (out && typeof out.dispose === 'function') out.dispose();
  }
  X.dispose();

  const probs = Array.isArray(probs2d[0]) ? probs2d.map(row => row[0]) : probs2d;
  const classes = probs.map(p => (p >= threshold ? 1 : 0));

  return {
    n: batch.length,
    probs,
    classes,
    threshold,
    backend: (typeof tf.getBackend === 'function') ? tf.getBackend() : undefined,
    inputName,
    outputName
  };
}

module.exports = {
  // estado expuesto tal cual para no añadir getters innecesarios
  tf,
  get model() { return model; },
  get ready() { return ready; },
  get inputName() { return inputName; },
  get outputName() { return outputName; },

  init,
  predict
};
