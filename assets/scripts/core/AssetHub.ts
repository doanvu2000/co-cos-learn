import { Asset, AudioClip, Font, JsonAsset, resources, SpriteFrame } from 'cc';
import type { FxSpec } from './fx/ParticleSim';

interface AtlasCut {
    x: number;
    y: number;
    w: number;
    h: number;
    inset?: [number, number, number, number];
}

type AssetType<T extends Asset> = new (...args: never[]) => T;

function loadDir<T extends Asset>(dir: string, type: AssetType<T>): Promise<Map<string, T>> {
    return new Promise((resolve, reject) => {
        resources.loadDir(dir, type as never, (error: Error | null, assets: Asset[]) => {
            if (error) reject(error);
            else resolve(new Map(assets.map((asset) => [asset.name, asset as T])));
        });
    });
}

export class AssetHub {
    private frames = new Map<string, SpriteFrame>();
    private fonts = new Map<string, Font>();
    private clips = new Map<string, AudioClip>();

    atlasMap: Record<string, AtlasCut> = {};
    fxSpec!: FxSpec;

    async loadVisuals(): Promise<void> {
        const dirs = ['cats', 'board', 'ui'];
        const [fonts, map, fx, ...groups] = await Promise.all([
            loadDir('fonts', Font),
            loadDir('ui', JsonAsset),
            loadDir('fx', JsonAsset),
            ...dirs.map((dir) => loadDir(dir, SpriteFrame)),
        ]);
        groups.forEach((group, i) => group.forEach((frame, name) => this.frames.set(`${dirs[i]}/${name}`, frame)));
        this.fonts = fonts;
        this.atlasMap = map.get('atlas_map')!.json as Record<string, AtlasCut>;
        this.fxSpec = fx.get('vfx_spec')!.json as unknown as FxSpec;
    }

    async loadSounds(): Promise<void> {
        this.clips = await loadDir('sfx', AudioClip);
        (await loadDir('music', AudioClip)).forEach((clip, name) => this.clips.set(`music/${name}`, clip));
    }

    frame(path: string): SpriteFrame {
        const frame = this.frames.get(path);
        if (!frame) throw new Error(`Thiếu ảnh ${path}`);
        return frame;
    }

    font(name: string): Font | null {
        return this.fonts.get(name) ?? null;
    }

    clip(name: string): AudioClip | null {
        return this.clips.get(name) ?? null;
    }
}
