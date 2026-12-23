import { Color, Graphics, Node, SpriteFrame, Tween, tween, UIOpacity } from 'cc';
import { Palette } from '../../../core/Palette';
import { box, draw, sprite } from '../../../core/Ui';
import type { Board } from '../domain/Board';
import type { Cell } from '../domain/Shape';

const MAT_MARGIN = 0.5;
const GLOW_ALPHA = 128;
const TINT = new Color(255, 238, 196, 90);

interface Lamp {
    paint: Graphics;
    fade: UIOpacity;
}

export class BoardView {
    readonly node: Node;
    private readonly board: Board;
    private readonly cell: number;
    private readonly glow: Lamp;
    private readonly spark: Lamp;

    constructor(parent: Node, board: Board, mat: SpriteFrame, cell: number, left: number, top: number) {
        this.board = board;
        this.cell = cell;
        this.node = box(parent, 'Board', 0, 0, left, top);
        this.paintMat(mat);
        this.paintCells();
        this.glow = this.lamp('Glow');
        this.spark = this.lamp('Spark');
    }

    get matSize(): { w: number; h: number } {
        return { w: (this.board.w + MAT_MARGIN * 2) * this.cell, h: (this.board.h + MAT_MARGIN * 2) * this.cell };
    }

    get center(): { x: number; y: number } {
        const { x, y } = this.node.position;
        return { x: x + (this.board.w * this.cell) / 2, y: y - (this.board.h * this.cell) / 2 };
    }

    highlight(cells: readonly Cell[] | null): void {
        const { paint, fade } = this.glow;
        Tween.stopAllByTarget(fade);
        if (!cells) {
            tween(fade).to(0.08, { opacity: 0 }).start();
            return;
        }
        this.fill(paint, cells, Palette.green);
        tween(fade).to(0.08, { opacity: GLOW_ALPHA }).call(() => this.breathe(fade)).start();
    }

    private breathe(fade: UIOpacity): void {
        tween(fade)
            .to(0.45, { opacity: GLOW_ALPHA * 0.72 }, { easing: 'sineInOut' })
            .to(0.45, { opacity: GLOW_ALPHA }, { easing: 'sineInOut' })
            .union()
            .repeatForever()
            .start();
    }

    flash(cells: readonly Cell[], color: Color, alpha: number, seconds: number): void {
        const { paint, fade } = this.spark;
        Tween.stopAllByTarget(fade);
        this.fill(paint, cells.filter(([x, y]) => this.board.isOpen(x, y)), color);
        fade.opacity = Math.round(alpha * 255);
        tween(fade).to(seconds, { opacity: 0 }).start();
    }

    private lamp(name: string): Lamp {
        const paint = draw(this.node, name);
        const fade = paint.node.addComponent(UIOpacity);
        fade.opacity = 0;
        return { paint, fade };
    }

    private fill(g: Graphics, cells: readonly Cell[], color: Color): void {
        g.clear();
        if (!cells.length) return;
        g.fillColor = color;
        for (const [x, y] of cells) this.cellRect(g, x, y, 0.04);
        g.fill();
    }

    private paintMat(mat: SpriteFrame): void {
        const { w, h } = this.matSize;
        const x = -MAT_MARGIN * this.cell;
        const y = MAT_MARGIN * this.cell - h;
        const shadow = draw(this.node, 'Shadow');
        shadow.fillColor = Palette.shadow;
        shadow.roundRect(x + 8, y - 12, w, h, 10);
        shadow.fill();
        sprite(this.node, mat, w, h).node.setPosition(x + w / 2, y + h / 2);
        const edge = this.cell * 0.2;
        const g = draw(this.node, 'Border');
        g.fillColor = TINT;
        g.rect(x, y, w, h);
        g.fill();
        g.strokeColor = Palette.red;
        g.lineWidth = edge;
        g.rect(x + edge / 2, y + edge / 2, w - edge, h - edge);
        g.stroke();
        g.strokeColor = Palette.green;
        g.lineWidth = this.cell * 0.045;
        g.rect(x + edge * 0.8, y + edge * 0.8, w - edge * 1.6, h - edge * 1.6);
        g.stroke();
    }

    private paintCells(): void {
        const g = draw(this.node, 'Cells');
        g.strokeColor = Palette.cellLine;
        g.lineWidth = Math.max(3, this.cell * 0.035);
        for (let y = 0; y < this.board.h; y++) {
            for (let x = 0; x < this.board.w; x++) {
                if (this.board.isOpen(x, y)) this.cellRect(g, x, y, 0.035);
            }
        }
        g.stroke();
    }

    private cellRect(g: Graphics, x: number, y: number, inset: number): void {
        const size = this.cell * (1 - inset * 2);
        g.roundRect((x + inset) * this.cell, -(y + 1 - inset) * this.cell, size, size, this.cell * 0.09);
    }
}
