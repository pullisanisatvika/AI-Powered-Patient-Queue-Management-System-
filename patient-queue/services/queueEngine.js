const sortByCheckIn = (patients) =>
    [...patients].sort((a, b) => new Date(a.checkInTime) - new Date(b.checkInTime));

const cloneProviders = (providers) =>
    providers.map((provider) => ({
        ...provider,
        availableAt: 0,
    }));

const getAvailableProviders = (providers) =>
    providers.filter(
        (provider) => provider.available !== false && provider.currentLoad < provider.maxConcurrentCases
    );

const buildExplanation = (patient, provider, queuePressure) => {
    const reasons = [
        `urgency score ${patient.urgencyScore}`,
        `predicted wait ${patient.predictedWaitTime.toFixed(1)} minutes`,
    ];

    if (queuePressure > 0) {
        reasons.push(`queue pressure ${queuePressure}`);
    }

    if (provider) {
        reasons.push(`${provider.name} has load ${provider.currentLoad}`);
    }

    return reasons.join(', ');
};

const computePriorityScore = (patient, queuePressure, providers) => {
    const availableProviders = getAvailableProviders(providers);
    const leastLoad = availableProviders.length
        ? Math.min(...availableProviders.map((provider) => provider.currentLoad))
        : 0;
    const waitSignal = patient.predictedWaitTime / 10;
    const durationPenalty = patient.expectedConsultationDuration / 3;

    return (
        patient.urgencyScore * 3 +
        waitSignal +
        queuePressure * 0.8 -
        durationPenalty -
        leastLoad * 0.5
    );
};

const selectProvider = (providers) => {
    const availableProviders = getAvailableProviders(providers);

    if (!availableProviders.length) {
        return null;
    }

    availableProviders.sort((a, b) => {
        const aAvailableAt = a.availableAt ?? 0;
        const bAvailableAt = b.availableAt ?? 0;

        if (aAvailableAt === bAvailableAt) {
            if (a.currentLoad === b.currentLoad) {
                return a.name.localeCompare(b.name);
            }

            return a.currentLoad - b.currentLoad;
        }

        return aAvailableAt - bAvailableAt;
    });

    return availableProviders[0];
};

const assignProviders = (rankedPatients, providers) => {
    const providerPool = providers.map((provider) => ({ ...provider }));

    return rankedPatients.map((patient) => {
        const provider = selectProvider(providerPool);

        if (!provider) {
            return patient;
        }

        provider.currentLoad += 1;

        return {
            ...patient,
            assignedProvider: provider.name,
            recommendationReason: buildExplanation(patient, provider, rankedPatients.length),
        };
    });
};

const rankPatients = (patients, providers) => {
    const queuePressure = patients.length;
    const providerPool = providers.map((provider) => ({ ...provider }));

    const scoredPatients = patients.map((patient) => ({
        ...patient,
        priorityScore: computePriorityScore(patient, queuePressure, providerPool),
    }));

    const rankedPatients = scoredPatients.sort((a, b) => {
        if (b.priorityScore === a.priorityScore) {
            return new Date(a.checkInTime) - new Date(b.checkInTime);
        }

        return b.priorityScore - a.priorityScore;
    });

    return assignProviders(rankedPatients, providerPool);
};

const orderPatients = (strategy, patients, providers) => {
    if (strategy === 'fcfs') {
        return sortByCheckIn(patients).map((patient) => ({
            ...patient,
            assignedProvider: '',
            priorityScore: 0,
        }));
    }

    if (strategy === 'urgency') {
        return [...patients]
            .sort((a, b) => {
                if (b.urgencyScore === a.urgencyScore) {
                    return new Date(a.checkInTime) - new Date(b.checkInTime);
                }

                return b.urgencyScore - a.urgencyScore;
            })
            .map((patient) => ({
                ...patient,
                assignedProvider: '',
                priorityScore: patient.urgencyScore,
            }));
    }

    return rankPatients(patients, providers);
};

const simulateStrategy = (strategy, patients, providers) => {
    const orderedPatients = orderPatients(strategy, patients, providers);
    const providerPool = cloneProviders(providers);
    let totalWait = 0;
    let highPriorityWait = 0;
    let highPriorityCount = 0;

    orderedPatients.forEach((patient) => {
        const provider = selectProvider(providerPool) || providerPool[0];
        const arrivalMinute = patient.arrivalMinute ?? 0;
        const startTime = Math.max(arrivalMinute, provider.availableAt);
        const waitTime = startTime - arrivalMinute;

        provider.availableAt = startTime + patient.expectedConsultationDuration;
        provider.currentLoad = Math.max(0, provider.currentLoad) + 1;

        totalWait += waitTime;

        if (patient.urgencyScore >= 4) {
            highPriorityWait += waitTime;
            highPriorityCount += 1;
        }
    });

    const totalProviderTime = providerPool.reduce((sum, provider) => sum + provider.availableAt, 0);
    const activeProviderTime = orderedPatients.reduce(
        (sum, patient) => sum + patient.expectedConsultationDuration,
        0
    );

    return {
        strategy,
        averageWaitTime: orderedPatients.length ? totalWait / orderedPatients.length : 0,
        highPriorityWaitTime: highPriorityCount ? highPriorityWait / highPriorityCount : 0,
        throughput: orderedPatients.length,
        providerUtilization: totalProviderTime
            ? (activeProviderTime / totalProviderTime) * 100
            : 0,
        rankedPatients: orderedPatients,
    };
};

module.exports = {
    orderPatients,
    rankPatients,
    simulateStrategy,
};
