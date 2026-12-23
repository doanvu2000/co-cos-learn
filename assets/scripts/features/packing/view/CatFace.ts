import { Color, Graphics, Node, Vec3 } from 'cc';
import { Palette } from '../../../core/Palette';
import { box, draw } from '../../../core/Ui';
import type { CatSpec } from '../domain/Cats';

export const PIXELS_PER_CELL = 192;

const LINE = new Color(45, 27, 22, 255);
const hex = (value: string) => new Color().fromHEX(value);

export class CatFace {
    private readonly root: Node;
    private readonly eyes: Node[] = [];
    private readonly pupils: Node[] = [];
    private readonly openEyes: Node;
    private readonly closedEyes: Graphics;
    private readonly spec: CatSpec;
    private readonly unit: number;
    private blinkIn = 1 + Math.random() * 4;
    private happy = false;

    constructor(parent: Node, spec: CatSpec, x: number, y: number) {
        this.spec = spec;
        this.unit = PIXELS_PER_CELL * spec.head.scale;
        this.root = box(parent, 'Face', 0, 0, x, y);
        this.openEyes = box(this.root, 'Open');
        this.closedEyes = draw(this.root, 'Closed');
        for (const side of [-1, 1]) this.addEye(side);
        this.paintClosed();
        this.paintMuzzle();
        this.setHappy(false);
    }

    setHappy(value: boolean): void {
        this.happy = value || this.spec.sleepy === true;
        this.openEyes.active = !this.happy;
        this.closedEyes.node.active = this.happy;
    }

    look(dx: number, dy: number): void {
        const length = Math.max(1, Math.hypot(dx, dy));
        const reach = this.spec.eye.rx * this.unit * 0.2;
        for (const pupil of this.pupils) pupil.setPosition((dx / length) * reach, (dy / length) * reach);
    }

    tick(dt: number): void {
        if (this.happy) return;
        this.blinkIn -= dt;
        const open = this.blinkIn > 0 ? 1 : Math.abs(this.blinkIn + 0.08) / 0.08;
        if (this.blinkIn < -0.16) this.blinkIn = 2 + Math.random() * 4;
        const scale = Math.min(1, Math.max(0.08, open));
        for (const eye of this.eyes) eye.setScale(new Vec3(1, scale, 1));
    }

    private addEye(side: number): void {
        const { eye, iris } = this.spec;
        const rx = eye.rx * this.unit;
        const ry = eye.ry * this.unit;
        const node = box(this.openEyes, 'Eye', 0, 0, side * eye.x * this.unit, -eye.y * this.unit);
        const base = node.addComponent(Graphics);
        this.disc(base, LINE, rx * 1.12, ry * 1.12);
        this.disc(base, hex(iris[1]), rx, ry);
        this.disc(base, hex(iris[0]), rx * 0.86, ry * 0.8, 0, -ry * 0.12);
        const pupil = draw(node, 'Pupil');
        this.disc(pupil, LINE, rx * 0.56, ry * 0.64);
        this.disc(pupil, Palette.white, rx * 0.24, ry * 0.24, -rx * 0.28, ry * 0.34);
        this.disc(pupil, Palette.white, rx * 0.11, ry * 0.11, rx * 0.26, -ry * 0.3);
        this.eyes.push(node);
        this.pupils.push(pupil.node);
    }

    private disc(g: Graphics, color: Color, rx: number, ry: number, x = 0, y = 0): void {
        g.fillColor = color;
        g.ellipse(x, y, rx, ry);
        g.fill();
    }

    private paintClosed(): void {
        const g = this.closedEyes;
        const { eye } = this.spec;
        this.pen(g);
        for (const side of [-1, 1]) {
            const x = side * eye.x * this.unit;
            const y = -eye.y * this.unit;
            const r = eye.rx * this.unit;
            const lift = this.spec.sleepy ? -1 : 1;
            g.moveTo(x - r, y);
            g.quadraticCurveTo(x, y + lift * r * 1.3, x + r, y);
            g.stroke();
        }
    }

    private paintMuzzle(): void {
        const g = draw(this.root, 'Muzzle');
        const y = -(this.spec.eye.y + 0.083) * this.unit;
        const s = this.unit * 0.034;
        g.fillColor = hex(this.spec.nose);
        g.moveTo(-s, y + s * 0.6);
        g.lineTo(s, y + s * 0.6);
        g.lineTo(0, y - s * 0.7);
        g.close();
        g.fill();
        this.pen(g);
        const mouth = y - s * 1.1;
        g.moveTo(-s * 2, mouth);
        g.quadraticCurveTo(-s, mouth - s * 1.8, 0, mouth);
        g.quadraticCurveTo(s, mouth - s * 1.8, s * 2, mouth);
        g.stroke();
    }

    private pen(g: Graphics): void {
        g.strokeColor = LINE;
        g.lineWidth = this.unit * 0.02;
        g.lineCap = Graphics.LineCap.ROUND;
        g.lineJoin = Graphics.LineJoin.ROUND;
    }
}
