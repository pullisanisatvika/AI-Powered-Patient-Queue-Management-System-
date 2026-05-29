const Patient = require('../models/Patients');

const emitQueueUpdate = (req) => {
    if (req.io) {
        req.io.emit('queueUpdated');
    }
};

exports.checkInPatient = async (req, res) => {
    try {
        const {
            name,
            phone,
            urgencyScore,
            visitType,
            expectedConsultationDuration,
        } = req.body;

        if (!name) return res.status(400).json({ message: "Name is required" });
        const queueLengthAtArrival = await Patient.countDocuments({ status: 'waiting' });

        const newPatient = new Patient({
            name,
            phone,
            urgencyScore,
            visitType,
            expectedConsultationDuration,
            queueLengthAtArrival,
        });
        await newPatient.save();

        emitQueueUpdate(req);
        res.status(201).json({ message: 'Check-in successful', patient: newPatient });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error });
    }
};

exports.getQueue = async (req, res) => {
    try {
        const queue = await Patient.find({ status: 'waiting' }).sort({
            priorityScore: -1,
            checkInTime: 1,
        });
        res.status(200).json(queue);
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error });
    }
};

exports.updatePatientStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const { id } = req.params;

        const patient = await Patient.findByIdAndUpdate(id, { status }, { new: true });
        if (!patient) return res.status(404).json({ message: "Patient not found" });

        emitQueueUpdate(req);
        res.status(200).json({ message: 'Status updated', patient });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error });
    }
};

exports.removePatient = async (req, res) => {
    try {
        const { id } = req.params;

        const patient = await Patient.findByIdAndDelete(id);
        if (!patient) return res.status(404).json({ message: "Patient not found" });

        emitQueueUpdate(req);
        res.status(200).json({ message: 'Patient removed' });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error });
    }
};
