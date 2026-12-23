export interface Box {
    w: number;
    h: number;
}

export interface TableLayout {
    cell: number;
    trayScale: number;
    board: { x: number; y: number };
    homes: { x: number; y: number }[];
}

interface Shelf {
    w: number;
    h: number;
    items: { index: number; w: number }[];
}

const MAT_PADDING = 1;
const GAP_X = 0.26;
const GAP_Y = 0.3;

function pack(boxes: readonly Box[], scale: number, maxWidth: number): Shelf[] | null {
    const items = boxes
        .map((box, index) => ({ index, w: box.w * scale + GAP_X, h: box.h * scale + GAP_Y }))
        .sort((a, b) => b.h - a.h || b.w - a.w);
    const shelves: Shelf[] = [];
    for (const item of items) {
        if (item.w > maxWidth) return null;
        let shelf = shelves.find((s) => s.w + item.w <= maxWidth);
        if (!shelf) {
            shelf = { w: 0, h: item.h, items: [] };
            shelves.push(shelf);
        }
        shelf.w += item.w;
        shelf.items.push({ index: item.index, w: item.w });
    }
    return shelves;
}

function totalHeight(shelves: Shelf[]): number {
    return shelves.reduce((sum, s) => sum + s.h, 0);
}

export function layoutTable(board: Box, boxes: readonly Box[], area: Box): TableLayout {
    const maxCell = Math.min(area.w, area.h) * 0.235;
    let best = { score: -1, cell: 1, scale: 0.56, shelves: [] as Shelf[] };
    for (const scale of [0.8, 0.74, 0.68, 0.62, 0.56, 0.5]) {
        let low = 1;
        let high = maxCell;
        for (let i = 0; i < 18; i++) {
            const cell = (low + high) / 2;
            const shelves = pack(boxes, scale, area.w / cell - 0.2);
            const ok = shelves !== null
                && (board.w + MAT_PADDING) * cell <= area.w
                && (board.h + MAT_PADDING + totalHeight(shelves)) * cell <= area.h;
            if (!ok) {
                high = cell;
                continue;
            }
            low = cell;
            const score = cell * (0.62 + (0.38 * scale) / 0.8);
            if (score > best.score) best = { score, cell, scale, shelves };
        }
    }
    const { cell, scale, shelves } = best;
    const free = area.h / cell - board.h - MAT_PADDING - totalHeight(shelves);
    const gap = free / (shelves.length + 2);
    const homes = boxes.map(() => ({ x: 0, y: 0 }));
    let y = gap + board.h + MAT_PADDING + gap;
    for (const shelf of shelves) {
        const space = (area.w / cell - shelf.w) / (shelf.items.length + 1);
        let x = space;
        for (const item of shelf.items) {
            homes[item.index] = { x: (x + item.w / 2) * cell, y: (y + shelf.h / 2) * cell };
            x += item.w + space;
        }
        y += shelf.h + gap;
    }
    return {
        cell,
        trayScale: scale,
        board: { x: (area.w - board.w * cell) / 2, y: (gap + MAT_PADDING / 2) * cell },
        homes,
    };
}

export function clampHome(home: { x: number; y: number }, size: Box, area: Box): { x: number; y: number } {
    const halfW = Math.min(size.w, area.w) / 2;
    const halfH = Math.min(size.h, area.h) / 2;
    return {
        x: Math.min(area.w - halfW, Math.max(halfW, home.x)),
        y: Math.min(area.h - halfH, Math.max(halfH, home.y)),
    };
}
