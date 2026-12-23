import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import './register.mjs';

const { ParticleSim } = await import('../assets/scripts/core/fx/ParticleSim.ts');
const { Timeline } = await import('../assets/scripts/core/Timeline.ts');
const { openEdges, neighbours } = await import('../assets/scripts/features/packing/domain/Edges.ts');
const { PackingSession } = await import('../assets/scripts/features/packing/application/PackingSession.ts');
const { LEVELS } = await import('../assets/scripts/features/packing/domain/Levels.ts');

const spec = JSON.parse(fs.readFileSync('assets/resources/fx/vfx_spec.json', 'utf8'));
const atlas = JSON.parse(fs.readFileSync('assets/resources/ui/atlas_map.json', 'utf8'));
const edge = { x: 0, y: 0, nx: 1, ny: 0 };

test('mọi effect đều có hình trong atlas, màu trong bảng, và tự hết hạt', () => {
    for (const [name, effect] of Object.entries(spec.effects)) {
        for (const l of effect.layers) {
            assert.ok(atlas[`fx_${l.tex}`], `${name}: thiếu fx_${l.tex}`);
            for (const c of l.colors) assert.ok(spec.palette[c], `${name}: thiếu màu ${c}`);
        }
        const sim = new ParticleSim(spec);
        sim.fire(name, 0, 0, 100, [edge]);
        assert.ok(sim.particles.length > 0, name);
        for (let i = 0; i < 300; i++) sim.step(1 / 60);
        assert.equal(sim.particles.length, 0, name);
    }
});

test('spam vẫn không quá max hạt', () => {
    const sim = new ParticleSim(spec);
    for (let i = 0; i < 40; i++) sim.fire('place', 0, 0, 100, Array(10).fill(edge));
    assert.equal(sim.particles.length, spec.limits.maxAlive);
});

test('bụi bay ra phía cạnh hở, sợi lông rơi xuống', () => {
    const sim = new ParticleSim(spec, () => 0.5);
    sim.fire('place', 0, 0, 100, [edge]);
    assert.ok(sim.particles.filter((p) => p.spec.tex === 'puff').every((p) => p.vx > 0 && Math.abs(p.vy) < 1));
    const thread = sim.particles.find((p) => p.spec.tex === 'thread');
    const start = thread.vy;
    thread.age = 1;
    sim.step(0.03);
    assert.ok(thread.vy < start * Math.exp(-thread.spec.drag * 0.03) + 1e-9);
});

test('cạnh hở: mèo đặt một mình hở cả chu vi, đủ mèo thì cạnh chung không hở', () => {
    for (const level of LEVELS) {
        const s = new PackingSession(level);
        level.pieces.forEach(([, x, y, rot], i) => { s.lift(i); s.drop(i, { x, y, rot }); });
        s.pieces.forEach((p, i) => {
            for (const e of openEdges(s.board, i, p.at)) {
                const who = s.board.ownerAt(Math.floor(e.x + e.nx * 0.5), Math.floor(e.y + e.ny * 0.5));
                assert.ok(who < 0);
            }
            for (const n of neighbours(s.board, i, p.at)) assert.ok(neighbours(s.board, n, s.pieces[n].at).includes(i));
        });
    }
});

test('timeline chạy đúng mốc, finish chạy hết cả việc sinh thêm', () => {
    const log = [];
    const t = new Timeline();
    t.at(100, () => { log.push('a'); t.at(50, () => log.push('b')); });
    t.run(0, 200, (k) => { if (k === 1) log.push('xong'); });
    t.tick(0.05);
    assert.deepEqual(log, []);
    t.tick(0.06);
    assert.deepEqual(log, ['a']);
    t.finish();
    assert.deepEqual(log, ['a', 'xong', 'b']);
    assert.ok(t.idle);
});
