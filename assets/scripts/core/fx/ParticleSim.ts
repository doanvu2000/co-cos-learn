export type Range = readonly [number, number];
export type FxLayer = 'low' | 'high' | 'ui';

export interface EdgePoint {
    x: number;
    y: number;
    nx: number;
    ny: number;
}

export interface EmitterSpec {
    tex: string;
    layer: FxLayer;
    delay: number;
    count: number;
    perEdge?: number;
    stagger?: number;
    shape: 'ring' | 'openEdges' | 'point' | 'topLine';
    radius: number;
    angle: 'outward' | Range;
    speed: Range;
    size: Range;
    grow: number;
    life: Range;
    alpha: number;
    drag: number;
    gravity: number;
    spin: Range;
    sway?: number;
    flip?: boolean;
    fadeOut: number;
    colors: string[];
}

export interface FxSpec {
    limits: { maxAlive: number; dtMax: number; lowQualityScale: number };
    palette: Record<string, string>;
    effects: Record<string, { space: 'board' | 'ui'; layers: EmitterSpec[] }>;
}

export interface Particle {
    spec: EmitterSpec;
    unit: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
    life: number;
    size: number;
    angle: number;
    spin: number;
    phase: number;
    color: string;
}

export interface ParticlePose {
    x: number;
    y: number;
    size: number;
    angle: number;
    squeeze: number;
    alpha: number;
}

const RAD = Math.PI / 180;
const FADE_IN_MS = 50;

export class ParticleSim {
    quality = 1;
    readonly particles: Particle[] = [];
    private readonly spec: FxSpec;
    private readonly random: () => number;

    constructor(spec: FxSpec, random: () => number = Math.random) {
        this.spec = spec;
        this.random = random;
    }

    fire(name: string, x: number, y: number, cell: number, edges: readonly EdgePoint[] = []): void {
        const effect = this.spec.effects[name];
        if (!effect) throw new Error(`Thiếu effect ${name}`);
        const unit = effect.space === 'board' ? cell : 1;
        for (const layer of effect.layers) {
            const full = layer.perEdge ? Math.min(layer.count, layer.perEdge * edges.length) : layer.count;
            const count = full > 1 ? Math.max(1, Math.round(full * this.quality)) : full;
            for (let i = 0; i < count; i++) this.particles.push(this.spawn(layer, i, count, x, y, unit, edges));
        }
        const extra = this.particles.length - this.spec.limits.maxAlive;
        if (extra > 0) this.particles.splice(0, extra);
    }

    step(seconds: number): void {
        const dt = Math.min(seconds, this.spec.limits.dtMax);
        let keep = 0;
        for (const p of this.particles) {
            p.age += dt * 1000;
            if (p.age >= p.life) continue;
            if (p.age >= 0) this.move(p, dt);
            this.particles[keep++] = p;
        }
        this.particles.length = keep;
    }

    clear(): void {
        this.particles.length = 0;
    }

    pose(p: Particle, out: ParticlePose): ParticlePose {
        const { spec } = p;
        const k = p.age / p.life;
        out.x = p.x + (spec.sway ? Math.sin(p.age / 380 + p.phase) * spec.sway : 0);
        out.y = p.y;
        out.size = Math.max(0, (p.size + spec.grow * k) * p.unit);
        out.angle = p.angle;
        out.squeeze = spec.flip ? 0.35 + 0.65 * Math.abs(Math.sin(p.age / 260 + p.phase)) : 1;
        out.alpha = p.age < 0 ? 0 : spec.alpha * Math.min(1, p.age / FADE_IN_MS) * Math.min(1, (1 - k) / spec.fadeOut);
        return out;
    }

    private move(p: Particle, dt: number): void {
        const slow = Math.exp(-p.spec.drag * dt);
        p.vx *= slow;
        p.vy = p.vy * slow + p.spec.gravity * p.unit * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
    }

    private pick([low, high]: Range): number {
        return low + (high - low) * this.random();
    }

    private spawn(spec: EmitterSpec, i: number, count: number, cx: number, cy: number, unit: number, edges: readonly EdgePoint[]): Particle {
        const spread = () => (this.random() - 0.5) * 0.8 * unit;
        let x = cx;
        let y = cy;
        let direction = spec.angle === 'outward' ? 0 : this.pick(spec.angle) * RAD;
        if (spec.shape === 'openEdges') {
            const edge = edges[i % edges.length];
            const out = (spec.radius - 0.5) * unit;
            x = edge.x + edge.nx * out + (edge.ny ? spread() : 0);
            y = edge.y + edge.ny * out + (edge.nx ? spread() : 0);
            direction = Math.atan2(edge.ny, edge.nx) + (this.random() - 0.5) * 0.6;
        } else if (spec.shape === 'topLine') {
            x += (this.random() * 2 - 1) * spec.radius * unit;
        } else {
            const around = (i / count) * Math.PI * 2 + this.random() * 0.5;
            const reach = spec.radius * unit * (spec.shape === 'point' ? this.random() : 1);
            x += Math.cos(around) * reach;
            y += Math.sin(around) * reach;
            if (spec.angle === 'outward') direction = around;
        }
        const speed = this.pick(spec.speed) * unit;
        const upright = spec.tex === 'heart' || spec.tex === 'glow';
        return {
            spec,
            unit,
            x,
            y,
            vx: Math.cos(direction) * speed,
            vy: Math.sin(direction) * speed,
            age: -(spec.delay + (spec.stagger ?? 0) * i),
            life: this.pick(spec.life),
            size: this.pick(spec.size),
            angle: upright ? (this.random() - 0.5) * 40 : this.random() * 360,
            spin: this.pick(spec.spin),
            phase: this.random() * Math.PI * 2,
            color: this.spec.palette[spec.colors[i % spec.colors.length]],
        };
    }
}
