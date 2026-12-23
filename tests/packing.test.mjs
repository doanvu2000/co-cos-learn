import assert from 'node:assert/strict';
import test from 'node:test';
import './register.mjs';

const root = '../assets/scripts/features/packing';
const { LEVELS } = await import(`${root}/domain/Levels.ts`);
const { CATS } = await import(`${root}/domain/Cats.ts`);
const { rotateShape } = await import(`${root}/domain/Shape.ts`);
const { clampHome, layoutTable } = await import(`${root}/domain/TrayLayout.ts`);
const { PackingSession } = await import(`${root}/application/PackingSession.ts`);

const solve = (level) => {
    const s = new PackingSession(level);
    level.pieces.forEach(([, x, y, rot], i) => {
        s.lift(i);
        s.drop(i, { x, y, rot });
        assert.ok(s.pieces[i].at, `mèo ${i} không đặt được`);
    });
    return s;
};

test('đủ 12 màn, lời giải lấp kín bàn và số ô khớp', () => {
    assert.equal(LEVELS.length, 12);
    LEVELS.forEach((level, i) => {
        const open = level.rows.join('').split('#').length - 1;
        const cells = level.pieces.reduce((n, [cat]) => n + CATS[cat].cells.length, 0);
        assert.equal(cells, open, `màn ${i + 1}`);
        assert.ok(solve(level).solved, `màn ${i + 1}`);
    });
});

test('xoay 4 lần về hình cũ', () => {
    for (const { cells } of Object.values(CATS)) {
        assert.deepEqual(rotateShape(cells, 4).cells, cells);
        assert.equal(rotateShape(cells, 1).w, rotateShape(cells, 0).h);
    }
});

test('gợi ý liên tục luôn giải xong dù đang đặt sai', () => {
    LEVELS.forEach((level, i) => {
        const s = new PackingSession(level);
        const wrong = s.board.nearest(0, 1, 0, 0, 9);
        s.lift(0);
        s.drop(0, wrong);
        for (let n = 0; n < level.pieces.length * 2 && !s.solved; n++) s.hint();
        assert.ok(s.solved, `màn ${i + 1}`);
    });
});

test('không đặt chồng, hoàn tác trả đúng trạng thái, chơi lại bỏ hết mèo', () => {
    const s = new PackingSession(LEVELS[1]);
    s.lift(0);
    s.drop(0, { x: 0, y: 0, rot: 0 });
    assert.equal(s.board.fits(1, { x: 0, y: 0, rot: 0 }), false);
    s.turn(1);
    assert.equal(s.pieces[1].rot, 1);
    s.undo();
    assert.equal(s.pieces[1].rot, 0);
    s.lift(0);
    s.drop(0, { x: 0, y: 0, rot: 0 });
    s.undo();
    assert.equal(s.pieces[0].at, null);
    assert.equal(s.canUndo, false);
    s.turn(1);
    s.reset();
    assert.ok(s.pieces.every((p) => p.at === null && p.rot === 0));
});

test('mèo xoay dưới khay không thò ra ngoài màn hình', () => {
    const area = { w: 690, h: 1095 };
    LEVELS.forEach((level, i) => {
        const boxes = level.pieces.map(([cat]) => rotateShape(CATS[cat].cells, 0));
        const t = layoutTable({ w: level.rows[0].length, h: level.rows.length }, boxes, area);
        const small = t.cell * t.trayScale;
        t.homes.forEach((home, k) => {
            const w = boxes[k].h * small;
            const at = clampHome(home, { w, h: boxes[k].w * small }, area);
            assert.ok(at.x >= w / 2 - 0.01 && at.x <= area.w - w / 2 + 0.01, `màn ${i + 1} mèo ${k}`);
        });
    });
});

test('bố cục nằm trọn trong vùng chơi ở nhiều tỉ lệ màn hình', () => {
    for (const area of [{ w: 720, h: 1080 }, { w: 720, h: 900 }, { w: 960, h: 900 }]) {
        LEVELS.forEach((level, i) => {
            const boxes = level.pieces.map(([cat]) => rotateShape(CATS[cat].cells, 0));
            const t = layoutTable({ w: level.rows[0].length, h: level.rows.length }, boxes, area);
            assert.ok(t.cell > 60, `màn ${i + 1} ô nhỏ ${t.cell}`);
            t.homes.forEach((home, k) => {
                const w = boxes[k].w * t.cell * t.trayScale / 2;
                const h = boxes[k].h * t.cell * t.trayScale / 2;
                assert.ok(home.x - w >= 0 && home.x + w <= area.w && home.y + h <= area.h + 1, `màn ${i + 1} mèo ${k}`);
            });
        });
    }
});
