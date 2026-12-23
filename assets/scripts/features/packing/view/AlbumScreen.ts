import { Node, Tween, tween, Vec3 } from 'cc';
import { Palette } from '../../../core/Palette';
import type { SaveStore } from '../../../core/SaveStore';
import type { UiKit } from '../../../core/UiKit';
import { box, sprite } from '../../../core/Ui';
import { CHAPTER_NAME, LEVELS } from '../domain/Levels';
import { CatView } from './CatView';

const COLUMNS = 4;
const TILE = { w: 150, h: 178, gapX: 20, gapY: 16 };
const SHOT = { w: 132, h: 131, y: 14.5 };
const TOP = 290;
const CAT_CELL = 74;
const CAT_ROWS = 3.4;

export interface AlbumScreenOptions {
    width: number;
    height: number;
    kit: UiKit;
    save: SaveStore;
    onOpen: (level: number) => void;
}

export class AlbumScreen {
    readonly node: Node;
    private readonly o: AlbumScreenOptions;
    private readonly cats: CatView[] = [];

    constructor(parent: Node, o: AlbumScreenOptions) {
        this.o = o;
        this.node = box(parent, 'AlbumScreen', o.width, o.height);
        this.addTitle();
        const next = LEVELS.findIndex((_, i) => o.save.isUnlocked(i) && !o.save.isCleared(i));
        LEVELS.forEach((_, i) => this.addTile(i, i === next));
        this.addCats();
    }

    tick(dt: number): void {
        this.cats.forEach((cat) => cat.tick(dt));
    }

    dispose(): void {
        this.node.destroy();
    }

    private addTitle(): void {
        const { kit, height } = this.o;
        const title = box(this.node, 'Title', 560, 190, 0, height / 2 - 150);
        title.angle = 1.2;
        kit.paper(title, 560, 190);
        kit.label(title, 'Vừa Khít', 78, Palette.ink, 520, 0, 18, 'hand');
        kit.label(title, `Chương 1: ${CHAPTER_NAME}`, 28, Palette.brown, 480, 0, -62);
    }

    private addCats(): void {
        const { kit, height } = this.o;
        const rows = Math.ceil(LEVELS.length / COLUMNS);
        const room = height - TOP - rows * (TILE.h + TILE.gapY);
        const cell = Math.min(CAT_CELL, room / CAT_ROWS);
        if (cell < 40) return;
        (['muop', 'ut', 'mo'] as const).forEach((id, i) => {
            const cat = new CatView(this.node, id, kit.assets.frame(`cats/${id}`));
            cat.moveTo((i - 1) * 200, -height / 2 + room / 2, cell, true);
            cat.hop(0.3 + i * 0.12);
            this.cats.push(cat);
        });
    }

    private addTile(level: number, next: boolean): void {
        const { kit, save, height, onOpen } = this.o;
        const x = ((level % COLUMNS) - (COLUMNS - 1) / 2) * (TILE.w + TILE.gapX);
        const y = height / 2 - TOP - TILE.h / 2 - Math.floor(level / COLUMNS) * (TILE.h + TILE.gapY);
        const cleared = save.isCleared(level);
        const open = save.isUnlocked(level);
        const tile = box(this.node, `Level ${level + 1}`, TILE.w, TILE.h, x, y);
        const breath = box(tile, 'Breath');
        const face = box(breath, 'Face');
        if (next) kit.sprite(face, 'fx_glow', TILE.w * 1.9, TILE.h * 1.8, Palette.warmGlow);
        kit.paper(face, TILE.w, TILE.h, !open);
        face.angle = -(((level * 7) % 5) - 2) * 1.1;
        this.addShot(face, level, cleared, open);
        kit.label(face, `${level + 1}`, 24, open ? Palette.ink : Palette.lockInk, 60, 0, -TILE.h / 2 + 22);
        tile.setScale(0.6, 0.6, 1);
        tween(tile).delay(level * 0.025).to(0.25, { scale: Vec3.ONE }, { easing: 'backOut' }).start();
        if (next) this.breathe(breath);
        kit.press(tile, breath, { sink: 3, scale: 0.97, enabled: () => open, action: () => onOpen(level) });
        if (!open) tile.on(Node.EventType.TOUCH_START, () => this.wobble(breath));
    }

    private addShot(face: Node, level: number, cleared: boolean, open: boolean): void {
        const { kit } = this.o;
        const color = cleared ? Palette.donePhoto : open ? Palette.nextPhoto : Palette.lockPhoto;
        const shot = box(face, 'Shot', SHOT.w, SHOT.h, 0, SHOT.y);
        kit.rect(shot, SHOT.w, SHOT.h, color);
        if (!open) {
            kit.icon(shot, 'lock', 64, Palette.lockInk);
            return;
        }
        if (!cleared) {
            kit.label(shot, '?', 60, Palette.white, 100, 0, 0, 'hand');
            return;
        }
        const frame = kit.assets.frame(`cats/${LEVELS[level].pieces[0][0]}`);
        const { width, height } = frame.originalSize;
        const scale = Math.min((SHOT.w - 14) / width, (SHOT.h - 14) / height);
        sprite(shot, frame, width * scale, height * scale);
        const stamp = kit.icon(face, 'stamp', 56).node;
        stamp.setPosition(TILE.w / 2 - 10, TILE.h / 2 - 10);
        stamp.angle = -9;
    }

    private breathe(node: Node): void {
        tween(node).repeatForever(
            tween<Node>()
                .to(0.75, { scale: new Vec3(1.04, 1.04, 1) }, { easing: 'sineInOut' })
                .to(0.75, { scale: Vec3.ONE }, { easing: 'sineInOut' }),
        ).start();
    }

    private wobble(node: Node): void {
        Tween.stopAllByTarget(node);
        node.angle = 0;
        tween(node).to(0.06, { angle: 3 }).to(0.1, { angle: -3 }).to(0.08, { angle: 2 }).to(0.06, { angle: 0 }).start();
    }
}
