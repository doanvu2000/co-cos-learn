import { _decorator, Component, Node, ResolutionPolicy, screen, Sprite, UITransform, view } from 'cc';
import { AssetHub } from './core/AssetHub';
import { AudioService } from './core/AudioService';
import { Haptics } from './core/Haptics';
import { SaveStore } from './core/SaveStore';
import { UiKit } from './core/UiKit';
import { box, sprite } from './core/Ui';
import { PackingSession } from './features/packing/application/PackingSession';
import { LEVELS } from './features/packing/domain/Levels';
import { AlbumScreen } from './features/packing/view/AlbumScreen';
import { GameScreen } from './features/packing/view/GameScreen';

const { ccclass } = _decorator;
const DESIGN = { w: 720, h: 1280 };
const FLOOR_TILE = 620;

interface Screen {
    node: Node;
    tick(dt: number): void;
    dispose(): void;
}

@ccclass('AppRoot')
export class AppRoot extends Component {
    private readonly assets = new AssetHub();
    private readonly save = new SaveStore();
    private audio!: AudioService;
    private kit!: UiKit;
    private floor: Node | null = null;
    private stage!: Node;
    private current: Screen | null = null;
    private create: (() => Screen) | null = null;

    async start(): Promise<void> {
        this.fitScreen();
        this.stage = box(this.node, 'Stage');
        this.audio = new AudioService(this.node, this.assets, this.save.sound);
        this.kit = new UiKit(this.assets, this.audio, new Haptics());
        await this.assets.loadVisuals();
        if (!this.isValid) return;
        this.paintFloor();
        this.openAlbum();
        screen.on('window-resize', this.onResize, this);
        await this.assets.loadSounds();
        if (this.isValid) this.audio.playMusic('hien');
    }

    update(dt: number): void {
        this.current?.tick(Math.min(dt, 0.05));
    }

    onDestroy(): void {
        screen.off('window-resize', this.onResize, this);
        this.current?.dispose();
        this.audio?.dispose();
    }

    private openAlbum(): void {
        this.show(() => new AlbumScreen(this.stage, {
            ...this.size(),
            kit: this.kit,
            save: this.save,
            onOpen: (level) => this.openLevel(level),
        }));
    }

    private openLevel(level: number): void {
        const session = new PackingSession(LEVELS[level]);
        this.show(() => new GameScreen(this.stage, {
            ...this.size(),
            level,
            session,
            kit: this.kit,
            save: this.save,
            onExit: () => this.openAlbum(),
            onNext: () => (level + 1 < LEVELS.length ? this.openLevel(level + 1) : this.openAlbum()),
        }));
    }

    private show(create: () => Screen): void {
        this.create = create;
        this.current?.dispose();
        this.current = create();
    }

    private size(): { width: number; height: number } {
        const { width, height } = view.getVisibleSize();
        return { width, height };
    }

    private fitScreen(): void {
        const { width, height } = screen.windowSize;
        const tall = width / height < DESIGN.w / DESIGN.h;
        view.setDesignResolutionSize(DESIGN.w, DESIGN.h, tall ? ResolutionPolicy.FIXED_WIDTH : ResolutionPolicy.FIXED_HEIGHT);
    }

    private onResize(): void {
        this.unschedule(this.relayout);
        this.scheduleOnce(this.relayout, 0.1);
    }

    private relayout(): void {
        this.fitScreen();
        this.paintFloor();
        if (this.create) this.show(this.create);
    }

    private paintFloor(): void {
        this.floor?.destroy();
        const { width, height } = this.size();
        const tile = sprite(this.node, this.assets.frame('board/floor'));
        const scale = FLOOR_TILE / 1024;
        tile.type = Sprite.Type.TILED;
        tile.getComponent(UITransform)!.setContentSize(width / scale, height / scale);
        tile.node.setScale(scale, scale, 1);
        tile.node.setSiblingIndex(0);
        this.floor = tile.node;
    }
}
