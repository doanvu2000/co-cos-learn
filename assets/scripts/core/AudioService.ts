import { AudioSource, game, Game, Node } from 'cc';
import type { AssetHub } from './AssetHub';

const MIN_GAP_MS: Record<string, number> = { nope: 800, tap: 60, tick: 90 };
const DEFAULT_GAP_MS = 40;

export class AudioService {
    private readonly sfx: AudioSource;
    private readonly music: AudioSource;
    private readonly assets: AssetHub;
    private readonly lastPlayed = new Map<string, number>();
    private track: string | null = null;
    private on: boolean;

    constructor(host: Node, assets: AssetHub, enabled: boolean) {
        this.assets = assets;
        this.on = enabled;
        this.sfx = host.addComponent(AudioSource);
        this.music = host.addComponent(AudioSource);
        this.sfx.playOnAwake = false;
        this.music.playOnAwake = false;
        this.music.loop = true;
        this.music.volume = 0.35;
        game.on(Game.EVENT_HIDE, this.onHide, this);
        game.on(Game.EVENT_SHOW, this.resumeMusic, this);
    }

    get enabled(): boolean {
        return this.on;
    }

    setEnabled(value: boolean): void {
        this.on = value;
        if (value) this.resumeMusic();
        else this.onHide();
    }

    play(name: string, volume = 0.8): boolean {
        const now = Date.now();
        if (now - (this.lastPlayed.get(name) ?? 0) < (MIN_GAP_MS[name] ?? DEFAULT_GAP_MS)) return false;
        this.lastPlayed.set(name, now);
        const clip = this.assets.clip(name);
        if (this.on && clip) this.sfx.playOneShot(clip, volume);
        return true;
    }

    meow(volume = 0.6): void {
        this.play(`mew${1 + Math.floor(Math.random() * 5)}`, volume);
    }

    playMusic(name: string): void {
        this.track = name;
        this.resumeMusic();
    }

    dispose(): void {
        game.off(Game.EVENT_HIDE, this.onHide, this);
        game.off(Game.EVENT_SHOW, this.resumeMusic, this);
        this.music.stop();
    }

    private onHide(): void {
        this.sfx.stop();
        this.music.pause();
    }

    private resumeMusic(): void {
        const clip = this.track && this.assets.clip(`music/${this.track}`);
        if (!this.on || !clip) return;
        if (this.music.clip !== clip) this.music.clip = clip;
        if (!this.music.playing) this.music.play();
    }
}
