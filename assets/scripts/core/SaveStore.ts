import { sys } from 'cc';

const KEY = 'vua-khit.save.v1';
const START_FISH = 5;
const MAX_FISH = 9;

interface SaveData {
    cleared: number[];
    fish: number;
    sound: boolean;
}

export class SaveStore {
    private readonly data: SaveData = { cleared: [], fish: START_FISH, sound: true };

    constructor() {
        try {
            const raw = JSON.parse(sys.localStorage.getItem(KEY) ?? '{}') as Partial<SaveData>;
            if (Array.isArray(raw.cleared)) this.data.cleared = raw.cleared.filter(Number.isInteger);
            if (typeof raw.fish === 'number') this.data.fish = Math.min(MAX_FISH, Math.max(0, raw.fish));
            if (typeof raw.sound === 'boolean') this.data.sound = raw.sound;
        } catch (error) {
            console.warn('Save hỏng, dùng mặc định', error);
        }
    }

    get fish(): number {
        return this.data.fish;
    }

    get sound(): boolean {
        return this.data.sound;
    }

    set sound(value: boolean) {
        this.data.sound = value;
        this.write();
    }

    isCleared(level: number): boolean {
        return this.data.cleared.indexOf(level) >= 0;
    }

    isUnlocked(level: number): boolean {
        return level === 0 || this.isCleared(level) || this.isCleared(level - 1);
    }

    spendFish(): boolean {
        if (this.data.fish <= 0) return false;
        this.data.fish--;
        this.write();
        return true;
    }

    clear(level: number): boolean {
        if (this.isCleared(level)) return false;
        const before = this.data.fish;
        this.data.cleared.push(level);
        this.data.fish = Math.min(MAX_FISH, before + 1);
        this.write();
        return this.data.fish > before;
    }

    private write(): void {
        sys.localStorage.setItem(KEY, JSON.stringify(this.data));
    }
}
