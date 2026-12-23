import type { Cell } from './Shape';
import { rotateShape } from './Shape';

export interface Placement {
    x: number;
    y: number;
    rot: number;
}

const EMPTY = -1;

export class Board {
    readonly w: number;
    readonly h: number;
    readonly open: boolean[] = [];
    private readonly owner: number[] = [];
    private readonly shapes: readonly (readonly Cell[])[];

    constructor(rows: readonly string[], shapes: readonly (readonly Cell[])[]) {
        this.h = rows.length;
        this.w = rows[0].length;
        this.shapes = shapes;
        for (const row of rows) {
            for (const ch of row) {
                this.open.push(ch === '#');
                this.owner.push(EMPTY);
            }
        }
    }

    isOpen(x: number, y: number): boolean {
        return x >= 0 && y >= 0 && x < this.w && y < this.h && this.open[y * this.w + x];
    }

    ownerAt(x: number, y: number): number {
        return this.isOpen(x, y) ? this.owner[y * this.w + x] : EMPTY;
    }

    cellsAt(piece: number, at: Placement): Cell[] {
        return rotateShape(this.shapes[piece], at.rot).cells.map(([x, y]) => [x + at.x, y + at.y] as Cell);
    }

    fits(piece: number, at: Placement): boolean {
        return this.cellsAt(piece, at).every(([x, y]) => {
            const who = this.ownerAt(x, y);
            return this.isOpen(x, y) && (who === EMPTY || who === piece);
        });
    }

    place(piece: number, at: Placement): boolean {
        if (!this.fits(piece, at)) return false;
        this.lift(piece);
        for (const [x, y] of this.cellsAt(piece, at)) this.owner[y * this.w + x] = piece;
        return true;
    }

    lift(piece: number): void {
        for (let i = 0; i < this.owner.length; i++) {
            if (this.owner[i] === piece) this.owner[i] = EMPTY;
        }
    }

    nearest(piece: number, rot: number, fx: number, fy: number, radius: number): Placement | null {
        let best: Placement | null = null;
        let bestDistance = radius;
        for (let y = Math.floor(fy) - 1; y <= Math.ceil(fy) + 1; y++) {
            for (let x = Math.floor(fx) - 1; x <= Math.ceil(fx) + 1; x++) {
                const distance = Math.hypot(x - fx, y - fy);
                if (distance >= bestDistance || !this.fits(piece, { x, y, rot })) continue;
                best = { x, y, rot };
                bestDistance = distance;
            }
        }
        return best;
    }

    get solved(): boolean {
        return this.open.every((isOpen, i) => !isOpen || this.owner[i] !== EMPTY);
    }
}
