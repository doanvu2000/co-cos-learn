import type { Board, Placement } from './Board';

export interface OpenEdge {
    x: number;
    y: number;
    nx: number;
    ny: number;
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function openEdges(board: Board, piece: number, at: Placement): OpenEdge[] {
    const out: OpenEdge[] = [];
    const cells = board.cellsAt(piece, at);
    for (const [x, y] of cells) {
        for (const [nx, ny] of SIDES) {
            const own = cells.some(([cx, cy]) => cx === x + nx && cy === y + ny);
            const other = board.ownerAt(x + nx, y + ny);
            if (own || (other >= 0 && other !== piece)) continue;
            out.push({ x: x + 0.5 + nx * 0.5, y: y + 0.5 + ny * 0.5, nx, ny });
        }
    }
    return out;
}

export function neighbours(board: Board, piece: number, at: Placement): number[] {
    const found = new Set<number>();
    for (const [x, y] of board.cellsAt(piece, at)) {
        for (const [nx, ny] of SIDES) {
            const who = board.ownerAt(x + nx, y + ny);
            if (who >= 0 && who !== piece) found.add(who);
        }
    }
    return [...found];
}
