const express = require('express');
const path = require('path');

const routes = require('./routes');
const tfService = require('./services/tf.service');

const app = express();
app.use(express.json());

const modelDir = path.resolve(__dirname, 'model');
app.use('/model', express.static(modelDir));

const PORT = process.env.PORT || 3000;

app.use('/', routes);

app.listen(PORT, async () => {
  console.log(` API (graph) en http://localhost:${PORT}`);
  try {
    const baseUrl = `http://localhost:${PORT}`;
    await tfService.init(baseUrl);
  } catch (err) {
    console.error(' Error al iniciar:', (err && err.message) ? err.message : err);
    process.exit(1);
  }
});
