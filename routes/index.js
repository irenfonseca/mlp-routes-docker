const { Router } = require('express');
const { health, predict } = require('../controllers/model.controller');

const router = Router();

router.get('/health', health);
router.post('/predict', predict);

module.exports = router;
