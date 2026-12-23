import type { Cell } from './Shape';

export type CatId = 'ut' | 'muop' | 'mo' | 'dua' | 'hoa' | 'mun' | 'nho' | 'cu';

export interface CatSpec {
    cells: Cell[];
    head: { x: number; y: number; scale: number };
    eye: { x: number; y: number; rx: number; ry: number };
    iris: [string, string];
    nose: string;
    sleepy?: boolean;
}

const EYE = { x: 0.195, y: 0.02, rx: 0.118, ry: 0.126 };

export const CATS: Record<CatId, CatSpec> = {
    ut: { cells: [[0, 0]], head: { x: 0.5, y: 0.44, scale: 0.93 }, eye: { x: 0.2, y: 0.02, rx: 0.134, ry: 0.142 }, iris: ['#7fd0f0', '#2b6fb8'], nose: '#e88a80' },
    muop: { cells: [[0, 0], [0, 1], [0, 2], [1, 2]], head: { x: 0.5, y: 0.49, scale: 1 }, eye: EYE, iris: ['#f4c542', '#9a5f1c'], nose: '#d98080' },
    mo: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], head: { x: 1, y: 0.56, scale: 1.26 }, eye: { x: 0.195, y: 0.01, rx: 0.108, ry: 0.112 }, iris: ['#b5dc62', '#4a7a22'], nose: '#ee9188' },
    dua: { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], head: { x: 0.5, y: 0.49, scale: 1 }, eye: EYE, iris: ['#8fd3f8', '#2c7396'], nose: '#e88c7e' },
    hoa: { cells: [[0, 0], [1, 0], [2, 0], [1, 1]], head: { x: 1.5, y: 0.49, scale: 1.02 }, eye: { x: 0.195, y: 0.02, rx: 0.12, ry: 0.124 }, iris: ['#f2b84a', '#a2601e'], nose: '#f09c98' },
    mun: { cells: [[0, 0], [0, 1], [1, 1]], head: { x: 0.5, y: 0.49, scale: 1 }, eye: { x: 0.195, y: 0.02, rx: 0.124, ry: 0.132 }, iris: ['#7fe6cc', '#1e839a'], nose: '#7a5550' },
    nho: { cells: [[0, 0], [0, 1], [1, 1], [1, 2]], head: { x: 0.5, y: 0.49, scale: 1 }, eye: EYE, iris: ['#a9d85a', '#4c7e2c'], nose: '#e48c88' },
    cu: { cells: [[0, 0], [1, 0]], head: { x: 0.53, y: 0.47, scale: 0.99 }, eye: EYE, iris: ['#e8b860', '#8a5a20'], nose: '#d98a80', sleepy: true },
};
