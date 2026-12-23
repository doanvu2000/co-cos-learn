import { Color } from 'cc';
import { FxView } from '../../../core/fx/FxView';
import type { Node } from 'cc';
import { Palette } from '../../../core/Palette';
import type { Timeline } from '../../../core/Timeline';
import type { UiKit } from '../../../core/UiKit';
import type { Board, Placement } from '../domain/Board';
import { neighbours, openEdges } from '../domain/Edges';
import type { Cell } from '../domain/Shape';
import type { BoardView } from './BoardView';
import type { CatView } from './CatView';

const CONTACT_MS = 80;
const ENTER_STEP_MS = 75;
const ENTER_LAND_MS = 260;
const LAST_NOTE = 6;
const MAX_UNDO_PUFFS = 4;

interface Table {
    board: Board;
    view: BoardView;
    cats: readonly CatView[];
    cell: number;
}

export class GameFx {
    private readonly kit: UiKit;
    private readonly fx: FxView;
    private readonly timeline: Timeline;
    private readonly table: Table;

    constructor(kit: UiKit, timeline: Timeline, layers: { low: Node; high: Node; ui: Node }, table: Table) {
        this.kit = kit;
        this.timeline = timeline;
        this.table = table;
        this.fx = new FxView(kit, layers, table.cell);
    }

    tick(dt: number): void {
        this.fx.tick(dt);
    }

    clear(): void {
        this.fx.clear();
    }

    fire(name: string, x: number, y: number): void {
        this.fx.fire(name, x, y);
    }

    enter(depth: number): void {
        this.table.cats.forEach((cat, i) => {
            cat.waiting = true;
            cat.node.setPosition(cat.target.x, depth);
            this.timeline.at(i * ENTER_STEP_MS, () => { cat.waiting = false; });
            this.timeline.at(i * ENTER_STEP_MS + ENTER_LAND_MS, () => {
                cat.squash(0.1);
                this.fire('openLevel', cat.target.x, cat.target.y);
                this.kit.audio.play('drop', 0.32);
            });
        });
    }

    pick(cat: CatView): void {
        cat.squash(0.06);
        this.kit.audio.play('pick', 0.8);
        this.kit.audio.meow(0.4);
        this.kit.haptics.play('tick');
        this.fire('pick', cat.node.position.x, cat.node.position.y);
    }

    turn(cat: CatView): void {
        cat.squash(0.08);
        this.kit.audio.play('turn', 0.9);
        this.kit.haptics.play('tick');
        this.fire('turn', cat.target.x, cat.target.y);
    }

    snap(): void {
        if (this.kit.audio.play('tick', 0.35)) this.kit.haptics.play('tick');
    }

    place(index: number, at: Placement, placed: number): void {
        const { board, view, cats, cell } = this.table;
        const cat = cats[index];
        const origin = view.node.position;
        const edges = openEdges(board, index, at).map((e) => ({ x: origin.x + e.x * cell, y: origin.y - e.y * cell, nx: e.nx, ny: -e.ny }));
        this.fx.fire('place', cat.target.x, cat.target.y, edges);
        this.kit.audio.play('plop', 1);
        this.timeline.at(45, () => this.kit.audio.play(`note_${Math.min(LAST_NOTE, Math.max(0, placed - 1))}`, 0.7));
        this.timeline.at(CONTACT_MS, () => {
            this.kit.haptics.play('snap');
            cat.squash();
            view.flash(board.cellsAt(index, at), Palette.flash, 0.6, 0.25);
            for (const who of neighbours(board, index, at)) this.nudge(cat, cats[who]);
        });
        cat.cheer(1.1);
    }

    reject(cat: CatView, cells: readonly Cell[]): void {
        cat.refuse();
        this.flashCells(cells, Palette.red);
        this.fire('reject', cat.node.position.x, cat.node.position.y);
        if (!this.kit.audio.play('nope', 0.8)) return;
        this.kit.audio.play('grump1', 0.5);
        this.kit.haptics.play('error');
    }

    drop(): void {
        this.kit.audio.play('drop', 0.5);
    }

    undo(from: readonly { x: number; y: number }[]): void {
        this.kit.audio.play('undo', 0.8);
        from.slice(0, MAX_UNDO_PUFFS).forEach((p) => this.fire('undo', p.x, p.y));
    }

    hintLanded(cat: CatView): void {
        this.kit.haptics.play('snap');
        this.kit.audio.play('plop', 0.8);
        cat.squash(0.16);
        cat.cheer(1.1);
    }

    private flashCells(cells: readonly Cell[], color: Color): void {
        this.table.view.flash(cells, color, 0.45, 0.3);
    }

    private nudge(from: CatView, other: CatView): void {
        const dx = other.target.x - from.target.x;
        const dy = other.target.y - from.target.y;
        const length = Math.hypot(dx, dy) || 1;
        other.push((dx / length) * 0.03, (dy / length) * 0.03);
    }
}
