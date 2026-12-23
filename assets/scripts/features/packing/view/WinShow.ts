import { Node, UIOpacity } from 'cc';
import { Palette } from '../../../core/Palette';
import { Ease, Timeline } from '../../../core/Timeline';
import type { UiKit } from '../../../core/UiKit';
import { blockTouches, box } from '../../../core/Ui';
import type { PackingSession } from '../application/PackingSession';
import { CATS } from '../domain/Cats';
import { CHAPTER_NAME } from '../domain/Levels';
import { rotateShape } from '../domain/Shape';
import { BoardView } from './BoardView';
import { CatView } from './CatView';
import { FishCounter, flyFish } from './FishCounter';
import type { GameFx } from './GameFx';
import type { Hud } from './Hud';

const PHOTO = { w: 520, h: 600, y: 110 };
const SHOT = { w: 480, h: 440, y: 58 };
const BUTTONS_Y = -330;
const MAX_HEARTS = 4;
const PREPARE_MS = 400;
const PREPARE_STEP_MS = 50;

export interface WinShowOptions {
    kit: UiKit;
    parent: Node;
    fxUi: Node;
    width: number;
    height: number;
    session: PackingSession;
    cell: number;
    board: BoardView;
    cats: readonly CatView[];
    fx: GameFx;
    hud: Hud;
    fish: number;
    gained: boolean;
    last: boolean;
    onNext: () => void;
    onAlbum: () => void;
}

export class WinShow {
    readonly timeline = new Timeline();
    private readonly o: WinShowOptions;
    private readonly root: Node;
    private readonly scrim: UIOpacity;
    private readonly front: Node;
    private skippable = false;

    constructor(o: WinShowOptions) {
        this.o = o;
        this.root = box(o.parent, 'WinShow', o.width, o.height);
        blockTouches(this.root);
        this.root.on(Node.EventType.TOUCH_START, () => {
            if (this.skippable && !this.timeline.idle) this.timeline.finish();
        });
        const dim = o.kit.rect(this.root, o.width, o.height, Palette.dim);
        this.scrim = dim.node.addComponent(UIOpacity);
        this.scrim.opacity = 0;
        o.fxUi.setSiblingIndex(o.parent.children.length - 1);
        this.front = box(o.parent, 'WinFront');
        this.schedule();
    }

    tick(dt: number): void {
        this.timeline.tick(dt);
    }

    private sound(name: string, volume = 0.8): void {
        if (!this.timeline.skipping) this.o.kit.audio.play(name, volume);
    }

    private schedule(): void {
        const { kit, cats, fx, hud, height } = this.o;
        const t = this.timeline;
        kit.haptics.play('win');
        hud.hide(0.3);
        t.at(160, () => {
            this.sound('win');
            this.sound('purr', 0.7);
        });
        cats.forEach((cat, i) => t.at(160 + i * 80, () => {
            cat.setHappy(true);
            cat.hop();
            if (i < MAX_HEARTS && !t.skipping) fx.fire('winWave', cat.target.x, cat.target.y);
        }));
        t.at(1200, () => this.aim());
        t.at(1650, () => this.shoot());
        t.at(1800, () => { this.skippable = true; });
        this.dropPhoto(1800);
        t.at(2000, () => { if (!t.skipping) fx.fire('winPetals', 0, height / 2 + 20); });
        if (this.o.gained) t.at(2700, () => this.payFish());
        this.showButtons(2900);
    }

    private aim(): void {
        const { kit, board } = this.o;
        const { w, h } = board.matSize;
        const finder = box(this.front, 'Finder');
        const { center } = board;
        for (const sx of [-1, 1]) {
            for (const sy of [-1, 1]) {
                const corner = box(finder, 'Corner', 0, 0, center.x + (sx * w) / 2, center.y + (sy * h) / 2);
                kit.rect(corner, 62, 8, Palette.white).node.setPosition(-sx * 27, 0);
                kit.rect(corner, 8, 62, Palette.white).node.setPosition(0, -sy * 27);
                const home = corner.position.clone();
                this.timeline.run(0, 400, (k) => corner.setPosition(home.x + sx * 70 * (1 - k), home.y + sy * 70 * (1 - k)), Ease.cubicOut);
            }
        }
        this.timeline.at(450, () => finder.destroy());
    }

    private shoot(): void {
        const { kit, fx, width, height } = this.o;
        fx.clear();
        this.sound('shutter');
        kit.haptics.play('snap');
        const flash = kit.rect(this.front, width, height, Palette.camera).node.addComponent(UIOpacity);
        this.timeline.run(0, 220, (k) => { flash.opacity = 178 * (1 - k); });
        this.timeline.at(230, () => flash.node.destroy());
        this.timeline.run(0, 300, (k) => { this.scrim.opacity = 255 * k; });
    }

    private dropPhoto(ms: number): void {
        const { kit, height, last } = this.o;
        const photo = box(this.front, 'Photo', PHOTO.w, PHOTO.h);
        photo.setPosition(0, PHOTO.y - height / 2 - PHOTO.h);
        kit.paper(photo, PHOTO.w, PHOTO.h);
        this.timeline.at(PREPARE_MS, () => this.develop(photo));
        this.timeline.at(PREPARE_MS - 150, () => {
            const title = last ? `Hết chương ${CHAPTER_NAME}` : 'Vừa khít!';
            kit.label(photo, title, last ? 42 : 60, Palette.ink, PHOTO.w - 40, 0, -PHOTO.h / 2 + 70, 'hand');
        });
        this.timeline.run(ms, 550, (k) => {
            photo.setPosition(0, PHOTO.y - (height / 2 + PHOTO.h) * (1 - k));
            photo.setScale(0.8 + 0.2 * k, 0.8 + 0.2 * k, 1);
            photo.angle = -9 + 11.2 * k;
        }, Ease.backOut);
        this.timeline.at(ms + 550, () => {
            const stamp = kit.icon(photo, 'stamp', 128).node;
            stamp.setPosition(PHOTO.w / 2 - 34, PHOTO.h / 2 - 30);
            this.timeline.run(0, 420, (k) => {
                stamp.setScale(2.4 - 1.4 * k, 2.4 - 1.4 * k, 1);
                stamp.angle = 24 - 33 * k;
            }, Ease.backOut);
            this.timeline.at(200, () => {
                this.sound('stamp');
                if (!this.timeline.skipping) kit.haptics.play('snap');
            });
        });
    }

    private develop(photo: Node): void {
        const { kit, session, cell } = this.o;
        const back = kit.rect(photo, SHOT.w, SHOT.h, Palette.donePhoto);
        back.node.setPosition(0, SHOT.y);
        const scene = box(photo, 'Scene');
        const board = new BoardView(scene, session.board, kit.assets.frame('board/mat'), cell, 0, 0);
        session.pieces.forEach((piece, i) => this.timeline.at((i + 1) * PREPARE_STEP_MS, () => {
            if (!piece.at) return;
            const shape = rotateShape(CATS[piece.cat].cells, piece.rot);
            const cat = new CatView(scene, piece.cat, kit.assets.frame(`cats/${piece.cat}`));
            cat.setRot(piece.rot);
            cat.moveTo((piece.at.x + shape.w / 2) * cell, -(piece.at.y + shape.h / 2) * cell, cell, true);
            cat.setHappy(true);
        }));
        const { w, h } = board.matSize;
        const scale = Math.min((SHOT.w - 24) / w, (SHOT.h - 24) / h);
        scene.setScale(scale, scale, 1);
        scene.setPosition(-board.center.x * scale, SHOT.y - board.center.y * scale);
    }

    private payFish(): void {
        const { kit, hud, fish, fx } = this.o;
        const { x, y } = hud.fishAt;
        const counter = new FishCounter(kit, this.front, x, y, fish - 1, () => undefined);
        const land = () => {
            counter.set(fish);
            counter.bump();
            this.sound('pickup');
            if (!this.timeline.skipping) kit.haptics.play('tick');
        };
        if (this.timeline.skipping) {
            land();
            return;
        }
        fx.fire('gainFish', x, y);
        flyFish(kit, this.timeline, this.front, { x: 0, y: PHOTO.y }, { x, y }, 480, land);
    }

    private showButtons(ms: number): void {
        const { kit, height, last, onNext, onAlbum } = this.o;
        const row = box(this.front, 'Buttons', 0, 0, 0, -height);
        const add = [
            () => (last ? kit.button(row, 'primary', 'Về album', 320, 0, 0, onAlbum) : kit.button(row, 'primary', 'Màn tiếp', 300, 114, 0, onNext)),
            () => (last ? null : kit.button(row, 'secondary', 'Album', 204, -162, 0, onAlbum)),
        ];
        add.forEach((make, i) => this.timeline.at(PREPARE_MS + 500 + i * 60, () => {
            const node = make()?.node;
            if (!node) return;
            const fade = node.addComponent(UIOpacity);
            this.timeline.run(ms - PREPARE_MS - 500 - i * 10, 280, (k) => {
                node.setScale(0.82 + 0.18 * k, 0.82 + 0.18 * k, 1);
                fade.opacity = Math.min(255, 255 * k);
            }, Ease.backOut);
        }));
        this.timeline.at(ms, () => row.setPosition(0, BUTTONS_Y));
    }
}
