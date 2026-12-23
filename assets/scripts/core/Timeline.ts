export type Ease = (k: number) => number;

export const Ease = {
    linear: (k: number) => k,
    quadInOut: (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(2 - 2 * k, 2) / 2),
    cubicOut: (k: number) => 1 - Math.pow(1 - k, 3),
    backOut: (k: number) => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2),
};

interface Entry {
    start: number;
    length: number;
    apply: (k: number) => void;
}

export class Timeline {
    private now = 0;
    private entries: Entry[] = [];
    private rushing = false;

    get skipping(): boolean {
        return this.rushing;
    }

    get idle(): boolean {
        return this.entries.length === 0;
    }

    at(ms: number, run: () => void): this {
        this.entries.push({ start: this.now + ms, length: 0, apply: run });
        return this;
    }

    run(ms: number, length: number, apply: (k: number) => void, ease: Ease = Ease.linear): this {
        this.entries.push({ start: this.now + ms, length, apply: (k) => apply(ease(k)) });
        return this;
    }

    tick(dt: number): void {
        this.now += dt * 1000;
        this.advance();
    }

    finish(): void {
        this.rushing = true;
        while (this.entries.length) {
            this.now = Math.max(...this.entries.map((e) => e.start + e.length));
            this.advance();
        }
        this.rushing = false;
    }

    private advance(): void {
        const due = this.entries.filter((e) => e.start <= this.now).sort((a, b) => a.start - b.start);
        if (!due.length) return;
        this.entries = this.entries.filter((e) => e.start + e.length > this.now);
        for (const e of due) e.apply(e.length > 0 ? Math.min(1, (this.now - e.start) / e.length) : 1);
    }
}
