import { Color, Node, Sprite } from 'cc';
import type { UiKit } from '../UiKit';
import { ParticleSim } from './ParticleSim';
import type { EdgePoint, FxLayer, ParticlePose } from './ParticleSim';

const SLOW_FPS = 50;
const JUDGE_SECONDS = 1;

interface Slot {
    node: Node;
    view: Sprite;
    shown: boolean;
}

export class FxView {
    readonly sim: ParticleSim;
    private readonly kit: UiKit;
    private readonly roots: Record<FxLayer, Node>;
    private readonly slots: Record<FxLayer, Slot[]> = { low: [], high: [], ui: [] };
    private readonly pose: ParticlePose = { x: 0, y: 0, size: 0, angle: 0, squeeze: 1, alpha: 0 };
    private readonly tint = new Color();
    private readonly lowQuality: number;
    private readonly cell: number;
    private frames = 0;
    private seconds = 0;

    constructor(kit: UiKit, roots: Record<FxLayer, Node>, cell: number) {
        const spec = kit.assets.fxSpec;
        this.sim = new ParticleSim(spec);
        this.lowQuality = spec.limits.lowQualityScale;
        this.kit = kit;
        this.roots = roots;
        this.cell = cell;
    }

    fire(name: string, x: number, y: number, edges?: readonly EdgePoint[]): void {
        this.sim.fire(name, x, y, this.cell, edges);
    }

    clear(): void {
        this.sim.clear();
        this.draw();
    }

    tick(dt: number): void {
        this.judge(dt);
        this.sim.step(dt);
        this.draw();
    }

    private judge(dt: number): void {
        this.frames++;
        this.seconds += dt;
        if (this.seconds < JUDGE_SECONDS) return;
        if (this.frames / this.seconds < SLOW_FPS) this.sim.quality = this.lowQuality;
        this.frames = 0;
        this.seconds = 0;
    }

    private draw(): void {
        const used: Record<FxLayer, number> = { low: 0, high: 0, ui: 0 };
        for (const p of this.sim.particles) {
            const pose = this.sim.pose(p, this.pose);
            if (pose.alpha <= 0) continue;
            const { layer, tex } = p.spec;
            const slot = this.slot(layer, used[layer]++);
            const frame = this.kit.frame(`fx_${tex}`);
            if (slot.view.spriteFrame !== frame) slot.view.spriteFrame = frame;
            this.tint.fromHEX(p.color);
            this.tint.a = Math.round(pose.alpha * 255);
            slot.view.color = this.tint;
            const scale = pose.size / frame.originalSize.width;
            slot.node.setPosition(pose.x, pose.y);
            slot.node.setScale(scale * pose.squeeze, scale, 1);
            slot.node.angle = pose.angle;
            this.show(slot, true);
        }
        for (const layer of ['low', 'high', 'ui'] as const) {
            for (let i = used[layer]; i < this.slots[layer].length; i++) this.show(this.slots[layer][i], false);
        }
    }

    private show(slot: Slot, value: boolean): void {
        if (slot.shown === value) return;
        slot.shown = value;
        slot.node.active = value;
    }

    private slot(layer: FxLayer, index: number): Slot {
        const pool = this.slots[layer];
        if (!pool[index]) {
            const view = this.kit.sprite(this.roots[layer], 'fx_puff', 128, 128);
            pool[index] = { node: view.node, view, shown: true };
        }
        return pool[index];
    }
}
