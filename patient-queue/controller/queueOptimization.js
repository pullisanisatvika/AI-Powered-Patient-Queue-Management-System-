const Patient = require('../models/Patients');
const Provider = require('../models/Provider');
const { rankPatients } = require('../services/queueEngine');

const PREDICTION_URL = process.env.PREDICTION_URL || 'http://127.0.0.1:1234/predict';

const mapPatient = (patient) => ({
    _id: String(patient._id),
    name: patient.name,
    phone: patient.phone,
    urgencyScore: patient.urgencyScore,
    visitType: patient.visitType,
    expectedConsultationDuration: patient.expectedConsultationDuration,
    queueLengthAtArrival: patient.queueLengthAtArrival,
    predictedWaitTime: patient.predictedWaitTime || 0,
    priorityScore: patient.priorityScore || 0,
    assignedProvider: patient.assignedProvider || '',
    recommendationReason: patient.recommendationReason || '',
    status: patient.status,
    checkInTime: patient.checkInTime,
});

const mapProvider = (provider) => ({
    _id: String(provider._id),
    name: provider.name,
    available: provider.available,
    currentLoad: provider.currentLoad,
    maxConcurrentCases: provider.maxConcurrentCases,
    specialty: provider.specialty,
});

const predictWaitTime = async (queueSize) => {
    try {
        const response = await fetch(PREDICTION_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                num_patients: queueSize,
            }),
        });
        const data = await response.json();

        return data.predicted_wait_time || 0;
    } catch (error) {
        return queueSize * 5;
    }
};

exports.getRecommendations = async (req, res) => {
    try {
        const patients = await Patient.find({ status: 'waiting' }).sort('checkInTime');
        const providers = await Provider.find().sort('name');

        if (!patients.length) {
            return res.status(200).json({
                generatedAt: new Date().toISOString(),
                queueSize: 0,
                recommendations: [],
            });
        }

        const queueSize = patients.length;
        const basePrediction = await predictWaitTime(queueSize);

        const preparedPatients = patients.map((patient, index) => ({
            ...mapPatient(patient),
            predictedWaitTime: basePrediction + index * 3,
        }));

        const rankedPatients = rankPatients(preparedPatients, providers.map(mapProvider));

        await Promise.all(
            rankedPatients.map((rankedPatient) =>
                Patient.findByIdAndUpdate(rankedPatient._id, {
                    predictedWaitTime: rankedPatient.predictedWaitTime,
                    priorityScore: rankedPatient.priorityScore,
                    assignedProvider: rankedPatient.assignedProvider,
                    recommendationReason: rankedPatient.recommendationReason,
                })
            )
        );

        if (req.io) {
            req.io.emit('queueRecommendationsUpdated', rankedPatients);
        }

        return res.status(200).json({
            generatedAt: new Date().toISOString(),
            queueSize,
            recommendations: rankedPatients,
        });
    } catch (error) {
        return res.status(500).json({ message: 'Queue Optimization Error', error: error.message });
    }
};

exports.getRankedQueue = async (req, res) => {
    try {
        const queue = await Patient.find({ status: 'waiting' }).sort({
            priorityScore: -1,
            checkInTime: 1,
        });
        res.status(200).json(queue);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
};

exports.seedProviders = async (req, res) => {
    try {
        const providers = req.body.providers || [
            { name: 'Provider 1', available: true, currentLoad: 0, maxConcurrentCases: 3 },
            { name: 'Provider 2', available: true, currentLoad: 1, maxConcurrentCases: 3 },
            { name: 'Provider 3', available: true, currentLoad: 0, maxConcurrentCases: 2 },
        ];

        await Promise.all(
            providers.map((provider) =>
                Provider.findOneAndUpdate({ name: provider.name }, provider, {
                    upsert: true,
                    new: true,
                    setDefaultsOnInsert: true,
                })
            )
        );

        const savedProviders = await Provider.find().sort('name');
        res.status(200).json({ message: 'Providers seeded', providers: savedProviders });
    } catch (error) {
        res.status(500).json({ message: 'Provider seed failed', error: error.message });
    }
};
