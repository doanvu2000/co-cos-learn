import { Color, EventTouch, Label, Node, Rect, Size, Sprite, SpriteFrame, Tween, tween, UITransform, Vec3 } from 'cc';
import type { AssetHub } from './AssetHub';
import type { AudioService } from './AudioService';
import type { Haptics } from './Haptics';
import { Palette } from './Palette';
import { box, text } from './Ui';

export type ButtonKind = 'primary' | 'secondary';
export type IconName = 'back' | 'undo' | 'reset' | 'lock' | 'sound' | 'mute' | 'fish' | 'stamp';

const ART_SCALE = 2;
const FACE_H = 96;
const BASE_EXTRA = 32;
const BASE_DROP = 12;
const ROUND_ART = 100;
const LABEL_COLORS: Record<ButtonKind, Color> = { primary: Palette.buttonText, secondary: Palette.red };

interface PressOptions {
    sink: number;
    scale: number;
    enabled: () => boolean;
    action: () => void;
}

export interface TextButton {
    node: Node;
    setEnabled(value: boolean): void;
}

export interface RoundButton extends TextButton {
    face: Node;
    icon: Node;
    setIcon(name: IconName): void;
}

export class UiKit {
    readonly assets: AssetHub;
    readonly audio: AudioService;
    readonly haptics: Haptics;
    private readonly frames = new Map<string, SpriteFrame>();

    constructor(assets: AssetHub, audio: AudioService, haptics: Haptics) {
        this.assets = assets;
        this.audio = audio;
        this.haptics = haptics;
    }

    frame(name: string): SpriteFrame {
        const ready = this.frames.get(name);
        if (ready) return ready;
        const cut = this.assets.atlasMap[name];
        if (!cut) throw new Error(`Thiếu hình ${name} trong atlas`);
        const frame = new SpriteFrame(name);
        frame.packable = false;
        frame.texture = this.assets.frame('ui/atlas').texture;
        frame.originalSize = new Size(cut.w, cut.h);
        frame.rect = new Rect(cut.x, cut.y, cut.w, cut.h);
        if (cut.inset) [frame.insetLeft, frame.insetTop, frame.insetRight, frame.insetBottom] = cut.inset;
        this.frames.set(name, frame);
        return frame;
    }

    sprite(parent: Node, name: string, w: number, h: number, color = Color.WHITE): Sprite {
        const view = box(parent, name).addComponent(Sprite);
        view.sizeMode = Sprite.SizeMode.CUSTOM;
        view.trim = false;
        view.spriteFrame = this.frame(name);
        view.color = color;
        view.getComponent(UITransform)!.setContentSize(w, h);
        return view;
    }

    nine(parent: Node, name: string, w: number, h: number): Sprite {
        const view = this.sprite(parent, name, w * ART_SCALE, h * ART_SCALE);
        view.type = Sprite.Type.SLICED;
        view.node.setScale(1 / ART_SCALE, 1 / ART_SCALE, 1);
        return view;
    }

    paper(parent: Node, w: number, h: number, locked = false): Sprite {
        return this.nine(parent, locked ? 'tile_paper_lock' : 'tile_paper', w + 20, h + 20);
    }

    rect(parent: Node, w: number, h: number, color: Color): Sprite {
        return this.sprite(parent, 'white', w, h, color);
    }

    tap(): void {
        this.audio.play('tap', 0.8);
        this.haptics.play('tick');
    }

    refuse(): void {
        if (this.audio.play('nope', 0.6)) this.haptics.play('error');
    }

    button(parent: Node, kind: ButtonKind, value: string, w: number, x: number, y: number, action: () => void): TextButton {
        const node = box(parent, `Button ${value}`, w, FACE_H, x, y);
        const base = this.nine(node, `btn_${kind}_base`, w + BASE_EXTRA, FACE_H + BASE_EXTRA);
        base.node.setPosition(0, -BASE_DROP);
        const face = box(node, 'Face');
        const skin = this.nine(face, `btn_${kind}_face`, w, FACE_H);
        const label = text(face, value, { size: 38, color: LABEL_COLORS[kind], font: this.assets.font('ui'), w: w - 56, h: FACE_H - 20 });
        let enabled = true;
        this.press(node, face, { sink: 6, scale: 0.985, enabled: () => enabled, action });
        return {
            node,
            setEnabled: (value_) => {
                enabled = value_;
                const look = enabled ? kind : 'off';
                skin.spriteFrame = this.frame(`btn_${look}_face`);
                base.spriteFrame = this.frame(`btn_${look}_base`);
                label.color = enabled ? LABEL_COLORS[kind] : Palette.offText;
            },
        };
    }

    round(parent: Node, name: IconName, size: number, x: number, y: number, action: () => void): RoundButton {
        const node = box(parent, `Icon ${name}`, size, size, x, y);
        const k = size / ROUND_ART;
        this.sprite(node, 'btn_round_base', 132 * k, 132 * k).node.setPosition(0, -6 * k);
        const face = box(node, 'Face');
        const skin = this.sprite(face, 'btn_round_face', size, size);
        const icon = this.icon(face, name, size * (name === 'fish' ? 0.86 : 0.56));
        let enabled = true;
        this.press(node, face, { sink: 5, scale: 0.97, enabled: () => enabled, action });
        return {
            node,
            face,
            icon: icon.node,
            setIcon: (next) => { icon.spriteFrame = this.frame(`icon_${next}`); },
            setEnabled: (value) => {
                if (enabled === value) return;
                enabled = value;
                skin.spriteFrame = this.frame(value ? 'btn_round_face' : 'btn_round_face_off');
                icon.color = value ? Palette.ink : Palette.offIcon;
            },
        };
    }

    icon(parent: Node, name: IconName, size: number, color?: Color): Sprite {
        const painted = name === 'fish' || name === 'stamp';
        return this.sprite(parent, `icon_${name}`, size, size, color ?? (painted ? Color.WHITE : Palette.ink));
    }

    press(target: Node, face: Node, o: PressOptions): void {
        const down = new Vec3(0, -o.sink, 0);
        const small = new Vec3(o.scale, o.scale, 1);
        const bounds = target.getComponent(UITransform)!;
        let armed = false;
        const release = () => {
            armed = false;
            Tween.stopAllByTarget(face);
            tween(face).to(0.18, { position: Vec3.ZERO, scale: Vec3.ONE }, { easing: 'backOut' }).start();
        };
        target.on(Node.EventType.TOUCH_START, (event: EventTouch) => {
            event.propagationStopped = true;
            if (!o.enabled()) {
                this.refuse();
                return;
            }
            armed = true;
            this.tap();
            Tween.stopAllByTarget(face);
            tween(face).to(0.06, { position: down, scale: small }, { easing: 'quadOut' }).start();
        });
        target.on(Node.EventType.TOUCH_MOVE, (event: EventTouch) => {
            event.propagationStopped = true;
            if (armed && !bounds.getBoundingBoxToWorld().contains(event.getUILocation())) release();
        });
        target.on(Node.EventType.TOUCH_CANCEL, () => { if (armed) release(); });
        target.on(Node.EventType.TOUCH_END, (event: EventTouch) => {
            event.propagationStopped = true;
            if (!armed) return;
            release();
            o.action();
        });
    }

    label(parent: Node, value: string, size: number, color: Color, w: number, x = 0, y = 0, font = 'ui'): Label {
        const lineHeight = font === 'hand' ? Math.round(size * 1.9) : undefined;
        return text(parent, value, { size, color, font: this.assets.font(font), w, h: size * (lineHeight ? 2.1 : 1.5), x, y, lineHeight });
    }
}
