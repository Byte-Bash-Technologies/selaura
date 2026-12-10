import type { AptitudeFormula } from '../types';

export type FormulaSandbox = {
    labelA: string;
    labelB: string;
    defaultA: number;
    defaultB: number;
    stepA: number;
    stepB: number;
    unitA: string;
    unitB: string;
    question: (a: number, b: number) => string;
    calculate: (a: number, b: number) => { result: string; method: string };
};

/**
 * Build a small, topic-aware sandbox for a formula card. The formulas in the
 * library are free text, so the sandbox keys off the topic name and falls back
 * to a generic two-input calculator.
 */
export const getFormulaSandbox = (formula: AptitudeFormula): FormulaSandbox => {
    const topic = String(formula.topic).toLowerCase();

    if (topic.includes('time') || topic.includes('work')) {
        return {
            labelA: 'Worker A time',
            labelB: 'Worker B time',
            defaultA: 12,
            defaultB: 8,
            stepA: 1,
            stepB: 1,
            unitA: 'days',
            unitB: 'days',
            question: (a, b) =>
                `A takes ${a} days and B takes ${b} days. How long together?`,
            calculate: (a, b) => {
                const together = (a * b) / (a + b);
                return {
                    result: `${together.toFixed(1)} days`,
                    method: `(${a} × ${b}) ÷ (${a} + ${b}) = ${together.toFixed(1)} days`,
                };
            },
        };
    }
    if (topic.includes('percentage') || topic.includes('percent')) {
        return {
            labelA: 'Original value',
            labelB: 'New value',
            defaultA: 80,
            defaultB: 100,
            stepA: 5,
            stepB: 5,
            unitA: '',
            unitB: '',
            question: (a, b) =>
                `A value changes from ${a} to ${b}. What is the percentage change?`,
            calculate: (a, b) => {
                const pct = ((b - a) / a) * 100;
                return {
                    result: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`,
                    method: `(${b} − ${a}) ÷ ${a} × 100 = ${pct.toFixed(1)}%`,
                };
            },
        };
    }
    if (topic.includes('probability')) {
        return {
            labelA: 'Favourable outcomes',
            labelB: 'Total outcomes',
            defaultA: 3,
            defaultB: 12,
            stepA: 1,
            stepB: 1,
            unitA: '',
            unitB: '',
            question: (a, b) =>
                `There are ${a} favourable outcomes out of ${b}. What is the probability?`,
            calculate: (a, b) => {
                const favourable = Math.min(a, b);
                const pct = (favourable / b) * 100;
                return {
                    result: `${pct.toFixed(1)}%`,
                    method: `${favourable} ÷ ${b} × 100 = ${pct.toFixed(1)}%`,
                };
            },
        };
    }
    if (topic.includes('speed') || topic.includes('distance')) {
        return {
            labelA: 'Distance',
            labelB: 'Speed',
            defaultA: 180,
            defaultB: 60,
            stepA: 10,
            stepB: 10,
            unitA: 'km',
            unitB: 'km/h',
            question: (a, b) =>
                `A trip covers ${a} km at ${b} km/h. How long does it take?`,
            calculate: (a, b) => ({
                result: `${(a / b).toFixed(2)} hours`,
                method: `${a} km ÷ ${b} km/h = ${(a / b).toFixed(2)} hours`,
            }),
        };
    }
    if (topic.includes('profit') || topic.includes('loss')) {
        return {
            labelA: 'Cost price',
            labelB: 'Selling price',
            defaultA: 80,
            defaultB: 100,
            stepA: 5,
            stepB: 5,
            unitA: '',
            unitB: '',
            question: (a, b) =>
                `An item costs ${a} and sells for ${b}. What is the profit or loss percent?`,
            calculate: (a, b) => {
                const pct = ((b - a) / a) * 100;
                return {
                    result: `${Math.abs(pct).toFixed(1)}% ${pct >= 0 ? 'profit' : 'loss'}`,
                    method: `(${b} − ${a}) ÷ ${a} × 100 = ${pct.toFixed(1)}%`,
                };
            },
        };
    }

    return {
        labelA: 'First value',
        labelB: 'Second value',
        defaultA: 10,
        defaultB: 20,
        stepA: 1,
        stepB: 1,
        unitA: '',
        unitB: '',
        question: (a, b) =>
            `Use the formula with ${a} and ${b}. Which value is the result?`,
        calculate: (a, b) => ({
            result: `${a + b}`,
            method: `Use the formula shown above: ${a} and ${b} are the inputs.`,
        }),
    };
};
