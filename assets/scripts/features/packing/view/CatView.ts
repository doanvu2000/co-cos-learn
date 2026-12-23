import { Color, Node, Sprite, SpriteFrame, Tween, tween, Vec3 } from 'cc';
import { Palette } from '../../../core/Palette';
import { box, sprite } from '../../../core/Ui';
import { CATS } from '../domain/Cats';
import type { CatId } from '../domain/Cats';
import { rotateShape } from '../domain/Shape';
import { CatFace, PIXELS_PER_CELL } from './CatFace';

const FOLLOW_HALFLIFE = 0.035;
const HELD_SCALE = 1.05;
const BLUSH_SECONDS = 0.3;
const SHADOW = new Color(35, 16, 8, 105);

export class CatView {
    readonly node: Node;
    readonly target = new Vec3();
    held = false;
    waiting = false;
    private readonly art: Node;
    private readonly body: Node;
    private readonly skin: Sprite;
    private readonly shadow: Sprite;
    private readonly face: CatFace;
    private readonly cat: CatId;
    private readonly tint = new Color();
    private turns = 0;
    private angle = 0;
    private scale = 1;
    private targetScale = 1;
    private lift = 0;
    private blush = 0;
    private cheerFor = 0;

    constructor(parent: Node, cat: CatId, frame: SpriteFrame) {
        const spec = CATS[cat];
        const shape = rotateShape(spec.cells, 0);
        this.cat = cat;
        this.node = box(parent, `Cat ${cat}`);
        this.shadow = sprite(this.node, frame);
        this.shadow.color = SHADOW;
        this.art = box(this.node, 'Art');
        this.skin = sprite(this.art, frame);
        this.body = this.skin.node;
        const fx = (spec.head.x - shape.w / 2) * PIXELS_PER_CELL;
        const fy = (shape.h / 2 - spec.head.y) * PIXELS_PER_CELL;
        this.face = new CatFace(this.body, spec, fx, fy);
    }

    get rot(): number {
        return ((this.turns % 4) + 4) % 4;
    }

    get cellPixels(): number {
        return this.scale * PIXELS_PER_CELL;
    }

    setRot(rot: number): void {
        this.turns += (((rot - this.rot) % 4) + 4) % 4;
    }

    moveTo(x: number, y: number, cell: number, instant = false): void {
        this.target.set(x, y, 0);
        this.targetScale = cell / PIXELS_PER_CELL;
        if (!instant) return;
        this.node.setPosition(this.target);
        this.scale = this.targetScale;
        this.angle = this.turns * 90;
        this.applyPose();
    }

    hits(x: number, y: number, slack: number): boolean {
        const shape = rotateShape(CATS[this.cat].cells, this.rot);
        const cx = (x - this.node.position.x) / this.cellPixels + shape.w / 2;
        const cy = (this.node.position.y - y) / this.cellPixels + shape.h / 2;
        return shape.cells.some(([ux, uy]) => cx > ux - slack && cx < ux + 1 + slack && cy > uy - slack && cy < uy + 1 + slack);
    }

    setHappy(value: boolean): void {
        this.cheerFor = 0;
        this.face.setHappy(value);
    }

    cheer(seconds: number): void {
        this.setHappy(true);
        this.cheerFor = seconds;
    }

    lookAt(x: number, y: number): void {
        const angle = (this.angle * Math.PI) / 180;
        const dx = x - this.node.position.x;
        const dy = y - this.node.position.y;
        this.face.look(dx * Math.cos(angle) - dy * Math.sin(angle), dx * Math.sin(angle) + dy * Math.cos(angle));
    }

    squash(amount = 0.12): void {
        this.settle();
        tween(this.art)
            .to(0.07, { scale: new Vec3(1 + amount, 1 - amount, 1) })
            .to(0.32, { scale: Vec3.ONE }, { easing: 'elasticOut' })
            .start();
    }

    push(dx: number, dy: number): void {
        this.settle();
        const away = new Vec3(dx * PIXELS_PER_CELL, dy * PIXELS_PER_CELL, 0);
        tween(this.art)
            .to(0.07, { position: away, scale: new Vec3(1.04, 0.96, 1) }, { easing: 'quadOut' })
            .to(0.28, { position: Vec3.ZERO, scale: Vec3.ONE }, { easing: 'backOut' })
            .start();
    }

    hop(delay = 0): void {
        this.settle();
        tween(this.art).delay(delay)
            .to(0.16, { position: new Vec3(0, 34, 0) }, { easing: 'quadOut' })
            .to(0.16, { position: Vec3.ZERO }, { easing: 'quadIn' })
            .call(() => this.squash(0.1))
            .start();
    }

    refuse(): void {
        this.settle();
        this.blush = BLUSH_SECONDS;
        tween(this.art)
            .to(0.04, { position: new Vec3(12, 0, 0) })
            .to(0.08, { position: new Vec3(-12, 0, 0) })
            .to(0.08, { position: new Vec3(7, 0, 0) })
            .to(0.05, { position: Vec3.ZERO })
            .start();
    }

    tick(dt: number): void {
        this.face.tick(dt);
        this.tickMood(dt);
        if (this.waiting) return;
        const follow = 1 - Math.pow(0.5, dt / (this.held ? FOLLOW_HALFLIFE * 0.5 : FOLLOW_HALFLIFE * 1.4));
        const p = this.node.position;
        this.node.setPosition(p.x + (this.target.x - p.x) * follow, p.y + (this.target.y - p.y) * follow);
        this.scale += (this.targetScale - this.scale) * follow;
        this.angle += (this.turns * 90 - this.angle) * follow;
        this.lift += ((this.held ? 1 : 0) - this.lift) * follow;
        this.applyPose();
    }

    private tickMood(dt: number): void {
        if (this.blush > 0) {
            this.blush = Math.max(0, this.blush - dt);
            Color.lerp(this.tint, Color.WHITE, Palette.blush, this.blush / BLUSH_SECONDS);
            this.skin.color = this.tint;
        }
        if (this.cheerFor <= 0) return;
        this.cheerFor -= dt;
        if (this.cheerFor <= 0) this.setHappy(false);
    }

    private settle(): void {
        Tween.stopAllByTarget(this.art);
        this.art.setPosition(Vec3.ZERO);
        this.art.setScale(Vec3.ONE);
    }

    private applyPose(): void {
        const scale = this.scale * (1 + (HELD_SCALE - 1) * this.lift);
        this.node.setScale(scale, scale, 1);
        this.body.angle = -this.angle;
        this.shadow.node.angle = -this.angle;
        const drop = 11 + 23 * this.lift;
        this.shadow.node.setPosition(drop * 0.7, -drop);
    }
}
