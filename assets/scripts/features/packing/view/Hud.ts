import { Graphics, Node, Tween, tween, UIOpacity, Vec3 } from 'cc';
import { Palette } from '../../../core/Palette';
import type { RoundButton, UiKit } from '../../../core/UiKit';
import { box, panel, text } from '../../../core/Ui';
import { FishCounter } from './FishCounter';

export interface HudOptions {
    width: number;
    height: number;
    kit: UiKit;
    caption: string;
    progress: string;
    fish: number;
    sound: boolean;
    onBack: () => void;
    onUndo: () => void;
    onReset: () => void;
    onHint: () => void;
    onSound: () => boolean;
}

export const HUD_TOP = 210;
export const HUD_BOTTOM = 135;
const ROUND = 88;

export class Hud {
    readonly fish: FishCounter;
    readonly fishAt: { x: number; y: number };
    private readonly kit: UiKit;
    private readonly root: Node;
    private readonly fade: UIOpacity;
    private readonly undo: RoundButton;
    private readonly reset: RoundButton;
    private readonly notice: Node;

    constructor(parent: Node, o: HudOptions) {
        const { kit } = o;
        this.kit = kit;
        this.root = box(parent, 'Hud');
        this.fade = this.root.addComponent(UIOpacity);
        const left = -o.width / 2 + 64;
        const right = o.width / 2 - 64;
        const top = o.height / 2 - 72;
        const bottom = -o.height / 2 + 76;
        this.addCaption(o);
        kit.round(this.root, 'back', ROUND, left, top, o.onBack);
        const sound = kit.round(this.root, o.sound ? 'sound' : 'mute', ROUND, right, top, () => {
            sound.setIcon(o.onSound() ? 'sound' : 'mute');
        });
        this.undo = kit.round(this.root, 'undo', ROUND, left, bottom, o.onUndo);
        this.reset = kit.round(this.root, 'reset', ROUND, left + 108, bottom, o.onReset);
        this.fishAt = { x: right - 4, y: bottom + 4 };
        this.fish = new FishCounter(kit, this.root, this.fishAt.x, this.fishAt.y, o.fish, o.onHint);
        const plate = box(this.root, 'Progress', 250, 58, 52, bottom);
        panel(plate.addComponent(Graphics), 250, 58, 29, Palette.dim, 0);
        kit.label(plate, o.progress, 28, Palette.cream, 226);
        this.notice = this.addNotice();
        this.setHistory(false, false);
    }

    setHistory(canUndo: boolean, canReset: boolean): void {
        this.undo.setEnabled(canUndo);
        this.reset.setEnabled(canReset);
    }

    kickUndo(): void {
        const { icon } = this.undo;
        Tween.stopAllByTarget(icon);
        tween(icon).to(0.08, { angle: 25 }).to(0.14, { angle: 0 }, { easing: 'backOut' }).start();
    }

    noFish(): void {
        this.fish.shake();
        const { notice } = this;
        Tween.stopAllByTarget(notice);
        notice.active = true;
        notice.setScale(0.8, 0.8, 1);
        tween(notice).to(0.18, { scale: Vec3.ONE }, { easing: 'backOut' }).delay(1.2).call(() => { notice.active = false; }).start();
    }

    hide(seconds: number): void {
        tween(this.fade).to(seconds, { opacity: 0 }).start();
    }

    private addCaption(o: HudOptions): void {
        const w = o.width - 250;
        const card = box(this.root, 'Caption', w, 170, 0, o.height / 2 - 108);
        card.angle = 0.7;
        this.kit.paper(card, w, 170);
        text(card, o.caption, { size: 29, color: Palette.ink, font: this.kit.assets.font('hand'), w: o.width - 280, h: 200, lineHeight: 52 });
        card.setScale(0.9, 0.9, 1);
        tween(card).to(0.28, { scale: Vec3.ONE }, { easing: 'backOut' }).start();
    }

    private addNotice(): Node {
        const node = box(this.root, 'Notice', 170, 60, this.fishAt.x - 46, this.fishAt.y + 104);
        this.kit.paper(node, 170, 60);
        this.kit.label(node, 'Hết cá rồi', 26, Palette.red, 150);
        node.active = false;
        return node;
    }
}
