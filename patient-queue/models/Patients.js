const mongoose = require('mongoose');

const PatientSchema = new mongoose.Schema({
    name: { type: String, required: true },
    phone: { type: String, default: '' },
    urgencyScore: { type: Number, min: 1, max: 5, default: 3 },
    visitType: { type: String, default: 'general' },
    expectedConsultationDuration: { type: Number, min: 1, default: 15 },
    queueLengthAtArrival: { type: Number, min: 0, default: 0 },
    predictedWaitTime: { type: Number, min: 0, default: 0 },
    priorityScore: { type: Number, default: 0 },
    assignedProvider: { type: String, default: '' },
    recommendationReason: { type: String, default: '' },
    status: {
        type: String,
        enum: ['waiting', 'in-progress', 'completed'],
        default: 'waiting'
    },
    checkInTime: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Patient', PatientSchema);
