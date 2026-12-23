import { Label, Node, Tween, tween, Vec3 } from 'cc';
import { Palette } from '../../../core/Palette';
import { Ease } from '../../../core/Timeline';
import type { Timeline } from '../../../core/Timeline';
import type { RoundButton, UiKit } from '../../../core/UiKit';
import { box, draw } from '../../../core/Ui';

export const FISH_BUTTON = 100;
const ARC = 120;
const FLYING = 70;

export class FishCounter {
    readonly button: RoundButton;
    private readonly badge: Node;
    private readonly label: Label;

    constructor(kit: UiKit, parent: Node, x: number, y: number, value: number, action: () => void) {
        this.button = kit.round(parent, 'fish', FISH_BUTTON, x, y, action);
        this.badge = box(this.button.face, 'Badge', 40, 40, 36, 36);
        const g = draw(this.badge, 'Dot');
        g.fillColor = Palette.buttonText;
        g.circle(0, 0, 21.5);
        g.fill();
        g.fillColor = Palette.red;
        g.circle(0, 0, 18.5);
        g.fill();
        this.label = kit.label(this.badge, `${value}`, 24, Palette.white, 34);
    }

    set(value: number): void {
        this.label.string = `${value}`;
    }

    bump(): void {
        Tween.stopAllByTarget(this.badge);
        tween(this.badge)
            .to(0.08, { scale: new Vec3(1.35, 1.35, 1) })
            .to(0.25, { scale: Vec3.ONE }, { easing: 'backOut' })
            .start();
    }

    shake(): void {
        Tween.stopAllByTarget(this.badge);
        this.badge.angle = 0;
        tween(this.badge).to(0.05, { angle: 18 }).to(0.1, { angle: -18 }).to(0.08, { angle: 10 }).to(0.06, { angle: 0 }).start();
    }
}

interface Point {
    x: number;
    y: number;
}

export function flyFish(kit: UiKit, timeline: Timeline, parent: Node, from: Point, to: Point, ms: number, arrive: () => void): void {
    const fish = kit.icon(parent, 'fish', FLYING * 1.4).node;
    fish.setPosition(from.x, from.y);
    timeline.run(0, ms, (k) => {
        const arc = Math.sin(k * Math.PI);
        fish.setPosition(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k + arc * ARC);
        fish.setScale(1 + 0.25 * arc, 1 + 0.25 * arc, 1);
        fish.angle = k * 28;
    }, Ease.quadInOut);
    timeline.at(ms, () => {
        fish.destroy();
        arrive();
    });
}
