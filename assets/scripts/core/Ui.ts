import { Color, EventTouch, Font, Graphics, HorizontalTextAlignment, Label, Layers, Node, Overflow, Sprite, SpriteFrame, UITransform, VerticalTextAlignment } from 'cc';
import { Palette } from './Palette';

export function box(parent: Node, name: string, w = 0, h = 0, x = 0, y = 0): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.UI_2D;
    node.addComponent(UITransform).setContentSize(w, h);
    parent.addChild(node);
    node.setPosition(x, y);
    return node;
}

export function draw(parent: Node, name: string, x = 0, y = 0): Graphics {
    return box(parent, name, 0, 0, x, y).addComponent(Graphics);
}

export function sprite(parent: Node, frame: SpriteFrame, w?: number, h?: number): Sprite {
    const node = box(parent, frame.name);
    const view = node.addComponent(Sprite);
    view.sizeMode = Sprite.SizeMode.CUSTOM;
    view.trim = false;
    view.spriteFrame = frame;
    node.getComponent(UITransform)!.setContentSize(w ?? frame.originalSize.width, h ?? frame.originalSize.height);
    return view;
}

export interface TextOptions {
    size: number;
    color: Color;
    font: Font | null;
    w: number;
    h: number;
    x?: number;
    y?: number;
    lineHeight?: number;
}

export function text(parent: Node, value: string, o: TextOptions): Label {
    const label = box(parent, 'Text', o.w, o.h, o.x, o.y).addComponent(Label);
    label.overflow = Overflow.SHRINK;
    label.enableWrapText = true;
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
    label.verticalAlign = VerticalTextAlignment.CENTER;
    label.fontSize = o.size;
    label.lineHeight = o.lineHeight ?? Math.round(o.size * 1.3);
    label.color = o.color;
    if (o.font) {
        label.useSystemFont = false;
        label.font = o.font;
    }
    label.getComponent(UITransform)!.setContentSize(o.w, o.h);
    label.string = value;
    return label;
}

export function panel(g: Graphics, w: number, h: number, radius: number, fill: Color, shadow = 8): void {
    if (shadow > 0) {
        g.fillColor = Palette.shadow;
        g.roundRect(-w / 2, -h / 2 - shadow, w, h, radius);
        g.fill();
    }
    g.fillColor = fill;
    g.roundRect(-w / 2, -h / 2, w, h, radius);
    g.fill();
}

export function blockTouches(node: Node): void {
    for (const type of [Node.EventType.TOUCH_START, Node.EventType.TOUCH_MOVE, Node.EventType.TOUCH_END]) {
        node.on(type, (event: EventTouch) => { event.propagationStopped = true; });
    }
}
