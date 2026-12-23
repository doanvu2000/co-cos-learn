import { native, sys } from 'cc';

export type HapticKind = 'tick' | 'snap' | 'error' | 'win';

const CLASS_NAME = 'com/cocos/game/Haptics';
const CODES: Record<HapticKind, number> = { tick: 0, snap: 1, error: 2, win: 3 };
const MIN_GAP_MS: Record<HapticKind, number> = { tick: 40, snap: 40, error: 800, win: 800 };

export class Haptics {
    private readonly available = sys.isNative && sys.os === sys.OS.ANDROID;
    private readonly last = new Map<HapticKind, number>();

    play(kind: HapticKind): void {
        if (!this.available) return;
        const now = Date.now();
        if (now - (this.last.get(kind) ?? 0) < MIN_GAP_MS[kind]) return;
        this.last.set(kind, now);
        native.reflection.callStaticMethod(CLASS_NAME, 'play', '(I)V', CODES[kind]);
    }
}
