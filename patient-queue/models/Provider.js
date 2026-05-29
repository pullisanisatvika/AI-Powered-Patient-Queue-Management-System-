const mongoose = require('mongoose');

const ProviderSchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true },
    available: { type: Boolean, default: true },
    currentLoad: { type: Number, min: 0, default: 0 },
    maxConcurrentCases: { type: Number, min: 1, default: 3 },
    specialty: { type: String, default: 'general' },
});

module.exports = mongoose.model('Provider', ProviderSchema);
