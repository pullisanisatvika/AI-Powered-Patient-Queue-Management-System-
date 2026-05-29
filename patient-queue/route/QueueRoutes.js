const express = require('express');
const router = express.Router();
const {
    getRankedQueue,
    getRecommendations,
    seedProviders,
} = require('../controller/queueOptimization');

router.get('/queue', getRankedQueue);
router.get('/recommendations', getRecommendations);
router.post('/providers/seed', seedProviders);

module.exports = router;
