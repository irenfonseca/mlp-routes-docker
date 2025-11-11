const tfService = require('../services/tf.service');

exports.health = (_req, res) => {
  res.json({
    ok: tfService.ready,
    backend: (typeof tfService.tf.getBackend === 'function') ? tfService.tf.getBackend() : undefined,
    modelLoaded: !!tfService.model,
    inputName: tfService.inputName,
    outputName: tfService.outputName
  });
};

exports.predict = async (req, res) => {
  try {
    const { points, threshold = 0.5 } = req.body;
    const result = await tfService.predict(points, threshold);
    res.json(result);
  } catch (err) {
    const code = (err && Number.isInteger(err.code)) ? err.code : 500;
    console.error(err);
    res.status(code).json({ error: (err && err.message) ? err.message : 'Error interno' });
  }
};
