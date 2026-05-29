const fs = require('fs');
const path = require('path');
const { simulateStrategy } = require('../services/queueEngine');

const strategies = ['fcfs', 'urgency', 'prototype'];
const resultsDir = path.join(__dirname, '..', 'results');

const patientTemplates = [
    { name: 'P01', urgencyScore: 2, expectedConsultationDuration: 15, predictedWaitTime: 10, visitType: 'general', arrivalMinute: 0 },
    { name: 'P02', urgencyScore: 5, expectedConsultationDuration: 20, predictedWaitTime: 18, visitType: 'acute', arrivalMinute: 3 },
    { name: 'P03', urgencyScore: 3, expectedConsultationDuration: 12, predictedWaitTime: 16, visitType: 'follow-up', arrivalMinute: 5 },
    { name: 'P04', urgencyScore: 4, expectedConsultationDuration: 25, predictedWaitTime: 22, visitType: 'acute', arrivalMinute: 8 },
    { name: 'P05', urgencyScore: 1, expectedConsultationDuration: 10, predictedWaitTime: 20, visitType: 'general', arrivalMinute: 11 },
    { name: 'P06', urgencyScore: 5, expectedConsultationDuration: 18, predictedWaitTime: 26, visitType: 'acute', arrivalMinute: 15 },
    { name: 'P07', urgencyScore: 2, expectedConsultationDuration: 14, predictedWaitTime: 24, visitType: 'general', arrivalMinute: 18 },
    { name: 'P08', urgencyScore: 4, expectedConsultationDuration: 16, predictedWaitTime: 28, visitType: 'follow-up', arrivalMinute: 20 },
    { name: 'P09', urgencyScore: 3, expectedConsultationDuration: 22, predictedWaitTime: 31, visitType: 'general', arrivalMinute: 24 },
    { name: 'P10', urgencyScore: 5, expectedConsultationDuration: 12, predictedWaitTime: 35, visitType: 'acute', arrivalMinute: 27 },
    { name: 'P11', urgencyScore: 1, expectedConsultationDuration: 9, predictedWaitTime: 33, visitType: 'general', arrivalMinute: 29 },
    { name: 'P12', urgencyScore: 4, expectedConsultationDuration: 19, predictedWaitTime: 38, visitType: 'acute', arrivalMinute: 32 },
];

const loadScenarios = {
    low: 4,
    moderate: 8,
    high: 12,
};

const providerScenarios = [1, 2, 3];

const getPatients = (count) =>
    patientTemplates.slice(0, count).map((patient, index) => ({
        ...patient,
        checkInTime: new Date(Date.UTC(2026, 4, 1, 9, patient.arrivalMinute)),
        queueLengthAtArrival: index,
    }));

const getProviders = (count) =>
    Array.from({ length: count }, (_, index) => ({
        name: `Provider ${index + 1}`,
        available: true,
        currentLoad: 0,
        maxConcurrentCases: 20,
        specialty: 'general',
    }));

const roundResult = (result) => ({
    strategy: result.strategy,
    averageWaitTime: Number(result.averageWaitTime.toFixed(2)),
    highPriorityWaitTime: Number(result.highPriorityWaitTime.toFixed(2)),
    throughput: result.throughput,
    providerUtilization: Number(result.providerUtilization.toFixed(2)),
});

const runScenario = (patients, providers) =>
    strategies.map((strategy) => {
        const result = simulateStrategy(strategy, patients, providers);
        return {
            ...roundResult(result),
            rankedPatients: result.rankedPatients,
        };
    });

const toCsv = (rows, header) =>
    [header.join(','), ...rows.map((row) => header.map((key) => row[key]).join(','))].join('\n') + '\n';

const baselinePatients = getPatients(loadScenarios.moderate);
const baselineProviders = getProviders(2);
const baselineResults = runScenario(baselinePatients, baselineProviders);

const loadComparisonRows = Object.entries(loadScenarios).flatMap(([loadLabel, patientCount]) => {
    const results = runScenario(getPatients(patientCount), getProviders(2));

    return results.map((result) => ({
        loadLevel: loadLabel,
        patientCount,
        strategy: result.strategy,
        averageWaitTime: result.averageWaitTime,
        highPriorityWaitTime: result.highPriorityWaitTime,
        throughput: result.throughput,
        providerUtilization: result.providerUtilization,
    }));
});

const providerComparisonRows = providerScenarios.flatMap((providerCount) => {
    const results = runScenario(getPatients(loadScenarios.moderate), getProviders(providerCount));

    return results.map((result) => ({
        providerCount,
        strategy: result.strategy,
        averageWaitTime: result.averageWaitTime,
        highPriorityWaitTime: result.highPriorityWaitTime,
        throughput: result.throughput,
        providerUtilization: result.providerUtilization,
    }));
});

fs.mkdirSync(resultsDir, { recursive: true });

const baselineRows = baselineResults.map((result) => ({
    strategy: result.strategy,
    averageWaitTime: result.averageWaitTime,
    highPriorityWaitTime: result.highPriorityWaitTime,
    throughput: result.throughput,
    providerUtilization: result.providerUtilization,
}));

fs.writeFileSync(
    path.join(resultsDir, 'experiment_summary.csv'),
    toCsv(baselineRows, [
        'strategy',
        'averageWaitTime',
        'highPriorityWaitTime',
        'throughput',
        'providerUtilization',
    ])
);

fs.writeFileSync(
    path.join(resultsDir, 'load_comparison_summary.csv'),
    toCsv(loadComparisonRows, [
        'loadLevel',
        'patientCount',
        'strategy',
        'averageWaitTime',
        'highPriorityWaitTime',
        'throughput',
        'providerUtilization',
    ])
);

fs.writeFileSync(
    path.join(resultsDir, 'provider_comparison_summary.csv'),
    toCsv(providerComparisonRows, [
        'providerCount',
        'strategy',
        'averageWaitTime',
        'highPriorityWaitTime',
        'throughput',
        'providerUtilization',
    ])
);

fs.writeFileSync(
    path.join(resultsDir, 'experiment_results.json'),
    JSON.stringify(
        {
            generatedAt: new Date().toISOString(),
            baseline: {
                patientCount: loadScenarios.moderate,
                providerCount: 2,
                metrics: baselineRows,
                rankedOrders: baselineResults.map((result) => ({
                    strategy: result.strategy,
                    rankedPatients: result.rankedPatients,
                })),
            },
            loadComparison: loadComparisonRows,
            providerComparison: providerComparisonRows,
        },
        null,
        2
    )
);

console.log('\nBaseline comparison (moderate load, 2 providers)');
console.table(baselineRows);

console.log('\nLoad-based comparison');
console.table(loadComparisonRows);

console.log('\nProvider-availability comparison');
console.table(providerComparisonRows);

baselineResults.forEach((result) => {
    console.log(`\n${result.strategy.toUpperCase()} ranked order (baseline scenario):`);
    result.rankedPatients.forEach((patient, index) => {
        console.log(
            `${index + 1}. ${patient.name} | urgency=${patient.urgencyScore} | duration=${patient.expectedConsultationDuration} | provider=${patient.assignedProvider || 'n/a'}`
        );
    });
});
