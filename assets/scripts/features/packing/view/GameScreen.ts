import { EventTouch, Node, UITransform, Vec3 } from 'cc';
import type { SaveStore } from '../../../core/SaveStore';
import { Timeline } from '../../../core/Timeline';
import type { UiKit } from '../../../core/UiKit';
import { box } from '../../../core/Ui';
import type { PackingSession } from '../application/PackingSession';
import type { Placement } from '../domain/Board';
import { CATS } from '../domain/Cats';
import { CHAPTER_NAME, LEVELS } from '../domain/Levels';
import { rotateShape } from '../domain/Shape';
import type { Cell } from '../domain/Shape';
import { clampHome, layoutTable } from '../domain/TrayLayout';
import type { Box, TableLayout } from '../domain/TrayLayout';
import { BoardView } from './BoardView';
import { CatView } from './CatView';
import { flyFish } from './FishCounter';
import { GameFx } from './GameFx';
import { Hud, HUD_BOTTOM, HUD_TOP } from './Hud';
import { WinShow } from './WinShow';

const SNAP_RADIUS = 0.82;
const TAP_DISTANCE = 14;
const LIFT_CELLS = 0.3;
const FISH_FLIGHT_MS = 420;
const WIN_DELAY_MS = 260;

export interface GameScreenOptions {
    width: number;
    height: number;
    level: number;
    session: PackingSession;
    kit: UiKit;
    save: SaveStore;
    onExit: () => void;
    onNext: () => void;
}

interface Hold {
    touch: number;
    index: number;
    start: Vec3;
    grab: { x: number; y: number };
    dragging: boolean;
    candidate: Placement | null;
}

export class GameScreen {
    readonly node: Node;
    private readonly o: GameScreenOptions;
    private readonly session: PackingSession;
    private readonly layout: TableLayout;
    private readonly area: Box;
    private readonly origin: { x: number; y: number };
    private readonly board: BoardView;
    private readonly cats: CatView[] = [];
    private readonly catLayer: Node;
    private readonly fxUi: Node;
    private readonly fx: GameFx;
    private readonly hud: Hud;
    private readonly timeline = new Timeline();
    private winShow: WinShow | null = null;
    private hold: Hold | null = null;
    private finished = false;

    constructor(parent: Node, o: GameScreenOptions) {
        this.o = o;
        const level = LEVELS[o.level];
        const { assets } = o.kit;
        this.session = o.session;
        this.node = box(parent, 'GameScreen', o.width, o.height);
        const boxes = this.session.pieces.map((p) => rotateShape(CATS[p.cat].cells, 0));
        const area = { w: o.width - 30, h: o.height - HUD_TOP - HUD_BOTTOM };
        this.area = area;
        this.layout = layoutTable({ w: this.session.board.w, h: this.session.board.h }, boxes, area);
        this.origin = { x: -area.w / 2, y: o.height / 2 - HUD_TOP };
        const left = this.origin.x + this.layout.board.x;
        const top = this.origin.y - this.layout.board.y;
        this.board = new BoardView(this.node, this.session.board, assets.frame('board/mat'), this.layout.cell, left, top);
        const low = box(this.node, 'FxLow');
        this.catLayer = box(this.node, 'Cats');
        const high = box(this.node, 'FxHigh');
        this.session.pieces.forEach((p) => this.cats.push(new CatView(this.catLayer, p.cat, assets.frame(`cats/${p.cat}`))));
        this.sync(true);
        this.hud = new Hud(this.node, {
            width: o.width,
            height: o.height,
            kit: o.kit,
            caption: level.caption,
            progress: `${CHAPTER_NAME} ${o.level + 1}/${LEVELS.length}`,
            fish: o.save.fish,
            sound: o.save.sound,
            onBack: o.onExit,
            onUndo: () => this.command(() => this.session.undo()),
            onReset: () => this.command(() => { this.session.reset(); return true; }),
            onHint: () => this.useHint(),
            onSound: () => this.toggleSound(),
        });
        this.fxUi = box(this.node, 'FxUi');
        const table = { board: this.session.board, view: this.board, cats: this.cats, cell: this.layout.cell };
        this.fx = new GameFx(o.kit, this.timeline, { low, high, ui: this.fxUi }, table);
        this.refreshHistory();
        this.node.on(Node.EventType.TOUCH_START, this.onStart, this);
        this.node.on(Node.EventType.TOUCH_MOVE, this.onMove, this);
        this.node.on(Node.EventType.TOUCH_END, this.onEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onCancel, this);
        if (this.session.solved) {
            this.finished = true;
            this.showWin(false).timeline.finish();
        } else if (!this.session.canUndo) {
            this.fx.enter(-o.height / 2 - 260);
        }
    }

    dispose(): void {
        this.node.destroy();
    }

    tick(dt: number): void {
        this.timeline.tick(dt);
        const held = this.hold?.dragging ? this.cats[this.hold.index] : null;
        for (const cat of this.cats) {
            cat.tick(dt);
            if (held && cat !== held) cat.lookAt(held.node.position.x, held.node.position.y);
        }
        this.fx.tick(dt);
        this.winShow?.tick(dt);
    }

    private point(event: EventTouch): Vec3 {
        const ui = event.getUILocation();
        return this.node.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(ui.x, ui.y, 0));
    }

    private onStart(event: EventTouch): void {
        if (this.hold || this.finished) return;
        const p = this.point(event);
        const order = this.catLayer.children;
        let index = -1;
        for (const slack of [0, 0.25]) {
            for (let i = order.length - 1; i >= 0 && index < 0; i--) {
                const at = this.cats.findIndex((cat) => cat.node === order[i]);
                if (this.cats[at].hits(p.x, p.y, slack)) index = at;
            }
        }
        if (index < 0) return;
        const cat = this.cats[index];
        const grab = { x: (p.x - cat.node.position.x) / cat.cellPixels, y: (p.y - cat.node.position.y) / cat.cellPixels };
        this.hold = { touch: event.getID() ?? 0, index, start: p, grab, dragging: false, candidate: null };
        cat.node.setSiblingIndex(this.catLayer.children.length - 1);
        cat.squash(0.04);
    }

    private onMove(event: EventTouch): void {
        const hold = this.hold;
        if (!hold || (event.getID() ?? 0) !== hold.touch) return;
        const p = this.point(event);
        if (!hold.dragging) {
            if (Vec3.distance(p, hold.start) < TAP_DISTANCE) return;
            hold.dragging = true;
            this.session.lift(hold.index);
            const cat = this.cats[hold.index];
            cat.waiting = false;
            cat.held = true;
            this.fx.pick(cat);
        }
        this.drag(hold, p);
    }

    private drag(hold: Hold, p: Vec3): void {
        const { cell } = this.layout;
        const x = p.x - hold.grab.x * cell;
        const y = p.y - (hold.grab.y - LIFT_CELLS) * cell;
        this.cats[hold.index].moveTo(x, y, cell);
        const piece = this.session.pieces[hold.index];
        const spot = this.spotUnder(hold.index);
        const before = JSON.stringify(hold.candidate);
        hold.candidate = this.session.board.nearest(hold.index, piece.rot, spot.x, spot.y, SNAP_RADIUS);
        if (JSON.stringify(hold.candidate) === before) return;
        this.board.highlight(hold.candidate && this.session.board.cellsAt(hold.index, hold.candidate));
        if (hold.candidate) this.fx.snap();
    }

    private spotUnder(index: number): Placement {
        const { cell } = this.layout;
        const { cat, rot } = this.session.pieces[index];
        const shape = rotateShape(CATS[cat].cells, rot);
        const { target } = this.cats[index];
        const { x, y } = this.board.node.position;
        return { x: (target.x - x) / cell - shape.w / 2, y: (y - target.y) / cell - shape.h / 2, rot };
    }

    private onEnd(event: EventTouch): void {
        const hold = this.hold;
        if (!hold || (event.getID() ?? 0) !== hold.touch) return;
        this.hold = null;
        if (hold.dragging) this.release(hold);
        else this.turn(hold.index);
    }

    private onCancel(event: EventTouch): void {
        const hold = this.hold;
        if (!hold || (event.getID() ?? 0) !== hold.touch) return;
        this.hold = null;
        if (!hold.dragging) return;
        hold.candidate = null;
        this.release(hold);
    }

    private release(hold: Hold): void {
        const cat = this.cats[hold.index];
        const wrong = hold.candidate ? null : this.cellsUnder(hold.index);
        cat.held = false;
        this.board.highlight(null);
        this.session.drop(hold.index, hold.candidate);
        this.sync();
        if (hold.candidate) this.fx.place(hold.index, hold.candidate, this.session.pieces.filter((p) => p.at).length);
        else if (wrong?.length) this.fx.reject(cat, wrong);
        else this.fx.drop();
        this.checkWin();
    }

    private cellsUnder(index: number): Cell[] {
        const spot = this.spotUnder(index);
        const at = { x: Math.round(spot.x), y: Math.round(spot.y), rot: spot.rot };
        return this.session.board.cellsAt(index, at).filter(([x, y]) => this.session.board.isOpen(x, y));
    }

    private turn(index: number): void {
        const cat = this.cats[index];
        const old = this.session.pieces[index].at;
        this.session.turn(index);
        this.sync();
        if (old && !this.session.pieces[index].at) this.fx.reject(cat, this.session.board.cellsAt(index, old));
        else this.fx.turn(cat);
        this.checkWin();
    }

    private command(run: () => boolean): void {
        if (this.hold || this.finished) return;
        const before = this.cats.map((cat) => cat.target.clone());
        if (!run()) return;
        this.sync();
        this.fx.undo(before.filter((p, i) => Vec3.distance(p, this.cats[i].target) > 1));
        this.hud.kickUndo();
    }

    private useHint(): void {
        if (this.hold || this.finished || this.session.solved) return;
        const { kit, save } = this.o;
        if (save.fish <= 0) {
            kit.refuse();
            this.hud.noFish();
            return;
        }
        const index = this.session.hint();
        if (index === null) return;
        save.spendFish();
        this.hud.fish.set(save.fish);
        this.hud.fish.bump();
        kit.audio.play('hint', 0.9);
        this.sync();
        const cat = this.cats[index];
        this.fx.fire('hint', cat.target.x, cat.target.y);
        flyFish(kit, this.timeline, this.fxUi, this.hud.fishAt, cat.target, FISH_FLIGHT_MS, () => this.fx.hintLanded(cat));
        this.checkWin(FISH_FLIGHT_MS + WIN_DELAY_MS);
    }

    private toggleSound(): boolean {
        const value = !this.o.save.sound;
        this.o.save.sound = value;
        this.o.kit.audio.setEnabled(value);
        return value;
    }

    private refreshHistory(): void {
        const touched = this.session.pieces.some((p) => p.at !== null || p.rot !== 0);
        this.hud.setHistory(this.session.canUndo, touched);
    }

    private sync(instant = false): void {
        const { cell, trayScale, homes } = this.layout;
        this.session.pieces.forEach((piece, i) => {
            const cat = this.cats[i];
            cat.setRot(piece.rot);
            const shape = rotateShape(CATS[piece.cat].cells, piece.rot);
            if (piece.at) {
                const x = this.board.node.position.x + (piece.at.x + shape.w / 2) * cell;
                const y = this.board.node.position.y - (piece.at.y + shape.h / 2) * cell;
                cat.moveTo(x, y, cell, instant);
            } else {
                const small = cell * trayScale;
                const home = clampHome(homes[i], { w: shape.w * small, h: shape.h * small }, this.area);
                cat.moveTo(this.origin.x + home.x, this.origin.y - home.y, small, instant);
            }
        });
        if (!instant) this.refreshHistory();
    }

    private checkWin(delay = WIN_DELAY_MS): void {
        if (this.finished || !this.session.solved) return;
        this.finished = true;
        const gained = this.o.save.clear(this.o.level);
        this.timeline.at(delay, () => this.showWin(gained));
    }

    private showWin(gained: boolean): WinShow {
        const { kit, width, height, save, level, onNext, onExit } = this.o;
        this.winShow = new WinShow({
            kit,
            parent: this.node,
            fxUi: this.fxUi,
            width,
            height,
            session: this.session,
            cell: this.layout.cell,
            board: this.board,
            cats: this.cats,
            fx: this.fx,
            hud: this.hud,
            fish: save.fish,
            gained,
            last: level === LEVELS.length - 1,
            onNext,
            onAlbum: onExit,
        });
        return this.winShow;
    }
}
