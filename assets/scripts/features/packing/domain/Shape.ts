export type Cell = readonly [number, number];

export interface RotatedShape {
    cells: Cell[];
    w: number;
    h: number;
}

export function normalizeTurns(turns: number): number {
    return ((turns % 4) + 4) % 4;
}

export function rotateShape(cells: readonly Cell[], turns: number): RotatedShape {
    let current: Cell[] = cells.map(([x, y]) => [x, y] as Cell);
    for (let i = 0; i < normalizeTurns(turns); i++) {
        current = current.map(([x, y]) => [-y, x] as Cell);
    }
    const minX = Math.min(...current.map((c) => c[0]));
    const minY = Math.min(...current.map((c) => c[1]));
    const moved = current.map(([x, y]) => [x - minX, y - minY] as Cell);
    return {
        cells: moved,
        w: Math.max(...moved.map((c) => c[0])) + 1,
        h: Math.max(...moved.map((c) => c[1])) + 1,
    };
}
