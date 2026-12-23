import { Board } from '../domain/Board';
import type { Placement } from '../domain/Board';
import { CATS } from '../domain/Cats';
import type { CatId } from '../domain/Cats';
import type { LevelSpec } from '../domain/Levels';
import { normalizeTurns } from '../domain/Shape';

export interface PieceState {
    cat: CatId;
    rot: number;
    at: Placement | null;
}

export class PackingSession {
    readonly board: Board;
    readonly pieces: PieceState[];
    private readonly level: LevelSpec;
    private history: PieceState[][] = [];

    constructor(level: LevelSpec) {
        this.level = level;
        this.board = new Board(level.rows, level.pieces.map(([cat]) => CATS[cat].cells));
        this.pieces = level.pieces.map(([cat]) => ({ cat, rot: 0, at: null }));
    }

    get solved(): boolean {
        return this.board.solved;
    }

    get canUndo(): boolean {
        return this.history.length > 0;
    }

    lift(index: number): void {
        this.remember();
        this.board.lift(index);
        this.pieces[index].at = null;
    }

    drop(index: number, at: Placement | null): void {
        const piece = this.pieces[index];
        piece.at = at && this.board.place(index, at) ? { ...at } : null;
        if (piece.at) piece.rot = piece.at.rot;
        const before = this.history[this.history.length - 1];
        if (before && JSON.stringify(before) === JSON.stringify(this.pieces)) this.history.pop();
    }

    turn(index: number): void {
        this.remember();
        const piece = this.pieces[index];
        const rot = normalizeTurns(piece.rot + 1);
        const at = piece.at && { ...piece.at, rot };
        this.board.lift(index);
        piece.rot = rot;
        piece.at = at && this.board.place(index, at) ? at : null;
    }

    undo(): boolean {
        const last = this.history.pop();
        if (!last) return false;
        this.apply(last);
        return true;
    }

    reset(): void {
        this.remember();
        this.apply(this.pieces.map((p) => ({ ...p, rot: 0, at: null })));
    }

    hint(): number | null {
        const index = this.level.pieces.findIndex(([, x, y, rot], i) => {
            const at = this.pieces[i].at;
            return !at || at.x !== x || at.y !== y || at.rot !== rot;
        });
        if (index < 0) return null;
        this.remember();
        const [, x, y, rot] = this.level.pieces[index];
        for (const [cx, cy] of this.board.cellsAt(index, { x, y, rot })) {
            const who = this.board.ownerAt(cx, cy);
            if (who < 0 || who === index) continue;
            this.board.lift(who);
            this.pieces[who].at = null;
        }
        this.board.place(index, { x, y, rot });
        this.pieces[index].rot = rot;
        this.pieces[index].at = { x, y, rot };
        return index;
    }

    private remember(): void {
        this.history.push(this.pieces.map((p) => ({ ...p, at: p.at && { ...p.at } })));
        if (this.history.length > 100) this.history.shift();
    }

    private apply(state: PieceState[]): void {
        state.forEach((_, i) => this.board.lift(i));
        state.forEach((s, i) => {
            this.pieces[i].rot = s.rot;
            this.pieces[i].at = s.at && this.board.place(i, s.at) ? { ...s.at } : null;
        });
    }
}
