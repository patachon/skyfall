$('version').textContent = skyfallVersion;
// Safari can allow pinch zoom despite the viewport settings.
if (navigator.maxTouchPoints > 0) {
    document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
}
const shapes = [
    '1111',    // I
    '11./.11', // Z
    '11/11',   // O
    '.1./111', // T
    '.11/11.', // S
    '1../111', // J
    '..1/111', // L
];
const W = 10,
    H = 20,
    empty = () => Array(W).fill(0);
const ctx = $('board').getContext('2d'),
    preview = $('next').getContext('2d');
let grid,
    piece,
    next,
    bag,
    score,
    lines,
    state = 'ready',
    best = 0,
    muted = false,
    audio,
    elapsed = 0,
    ground = 0;
try {
    best = Number(localStorage.skyBest) || 0;
    muted = localStorage.skyMute === 'true';
} catch {}
let volume, lastSlide = -Infinity;
const impacts = new Map();
// A short burst of surface noise excites several unevenly spaced resonances.
function impactBuffer(kind) {
    if (impacts.has(kind)) return impacts.get(kind);
    const [pitch, decay, grit] = {
        tap: [780, 0.009, 0.55],
        clack: [470, 0.016, 0.65],
        thud: [145, 0.035, 0.45],
        crack: [1050, 0.012, 1.4],
        chip: [1760, 0.022, 0.36],
        star: [1520, 0.075, 0.08],
    }[kind];
    const rate = audio.sampleRate;
    const buffer = audio.createBuffer(1, Math.ceil(rate * decay * 6), rate);
    const samples = buffer.getChannelData(0);
    let noise = 0;
    for (let i = 0; i < samples.length; i++) {
        const t = i / rate;
        const phase = 2 * Math.PI * pitch * t;
        const envelope = Math.exp(-t / decay);
        noise += (Math.random() * 2 - 1 - noise) * Math.min(1, pitch / 1700 + 0.22);
        const body = Math.sin(phase) + 0.52 * Math.sin(phase * 2.37)
            + 0.29 * Math.sin(phase * 4.11) * envelope;
        samples[i] = Math.min(1, t * 5000) * envelope *
            (0.46 * body + grit * noise * Math.exp(-t / 0.006));
    }
    impacts.set(kind, buffer);
    return buffer;
}
function setPlayback(enabled) {
    try {
        if (navigator.audioSession)
            navigator.audioSession.type = enabled ? 'playback' : 'auto';
    } catch {} // Some browsers expose a read-only session.
}
function enableAudio() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (muted || !Context) return;
    if (!audio) {
        setPlayback(true);
        audio = new Context();
        volume = audio.createGain();
        volume.connect(audio.destination);
    }
    if (audio.state === 'suspended' || audio.state === 'interrupted')
        audio.resume().catch(() => {});
    return true;
}
// Safari can require a completed touch even when pointerdown started play.
$('board').addEventListener('touchend', enableAudio, { passive: true });
function sound(event, distance = 0, rows = 0, stars = 0) {
    if (!enableAudio()) return;
    const now = audio.currentTime;
    function hit(kind, level, delay = 0, speed = 1) {
        const source = audio.createBufferSource();
        const gain = audio.createGain();
        source.buffer = impactBuffer(kind);
        source.playbackRate.value = speed * (0.95 + Math.random() * 0.1);
        gain.gain.value = level;
        source.connect(gain).connect(volume);
        source.start(now + delay);
    }
    if (event === 'slide') {
        if (now - lastSlide < 0.055) return;
        lastSlide = now;
        hit('tap', 0.055, 0, 0.8);
    } else if (event === 'rotate') {
        hit('clack', 0.16);
        hit('tap', 0.09, 0.032);
    } else if (event === 'land') {
        const force = Math.min(1, distance / 12);
        hit('thud', 0.26 + force * 0.19);
        hit('clack', 0.12 + force * 0.09, 0.008, 0.8);
        if (!rows) return;
        // The flash ends after 60 ms. Smaller fragments bounce and settle later.
        const start = reducedMotion.matches ? 0 : 0.06;
        hit('crack', 0.24, start, 0.6);
        for (let i = 0; i < 8 + rows * 3; i++) {
            const t = Math.random();
            hit(i % 3 ? 'crack' : 'chip', 0.14 - t * 0.1,
                start + t * t * 0.25, 0.7 + Math.random() * 0.75);
        }
        if (stars) hit('star', 0.12, start + 0.09);
        if (!reducedMotion.matches) hit('thud', 0.18, clearDuration / 1000, 0.85);
    } else if (event === 'over') {
        for (let i = 0; i < 4; i++)
            hit('thud', 0.28 - i * 0.04, 0.09 + i * 0.095, 0.95 - i * 0.13);
    } else {
        hit('tap', 0.13);
    }
}
function make(id, star = Math.random() < 0.28) {
    const cells = [];
    shapes[id - 1].split('/').forEach((row, y) =>
        [...row].forEach((v, x) => {
            if (v === '1') cells.push([x, y]);
        }),
    );
    return {
        cells,
        x: Math.floor((W - shapes[id - 1].split('/')[0].length) / 2),
        y: 0,
        id,
        star: star ? Math.floor(Math.random() * cells.length) : -1,
    };
}
function drawPiece() {
    if (!bag.length) bag = shapes.map((_, i) => i + 1);
    return make(bag.splice(Math.floor(Math.random() * bag.length), 1)[0]);
}
function fits(p, dx = 0, dy = 0) {
    return p.cells.every(([x, y]) => {
        x += p.x + dx;
        y += p.y + dy;
        return x >= 0 && x < W && y >= 0 && y < H && !grid[y][x];
    });
}
function distance() {
    let d = 0;
    while (fits(piece, 0, d + 1)) d++;
    return d;
}
function level() {
    return 1 + Math.floor(lines / 8);
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clearDuration = 360;
let clearing = null;
function breakRows(full) {
    const shards = [];
    const rows = [];
    let fall = 0;
    for (let y = H - 1; y >= 0; y--) {
        const row = grid[y];
        const broken = full.includes(row);
        rows.push({ row, y, broken, fall });
        if (!broken) continue;
        fall++;
        row.forEach((value, x) => {
            for (let i = 0; i < 9; i++) {
                const dx = i % 3 - 1, dy = Math.floor(i / 3) - 1;
                shards.push({
                    x: x * 60 + 30 + dx * 18,
                    y: y * 60 + 30 + dy * 18,
                    vx: dx * 58 + Math.random() * 90 - 45,
                    vy: dy * 40 - 65 - Math.random() * 120,
                    color: value < 0 && i === 4 ? '#fffce0' : '#' + palette[Math.abs(value)],
                });
            }
        });
    }
    clearing = { rows, shards, age: 0 };
}
function drawBreak() {
    const { rows, shards, age } = clearing;
    const t = Math.max(0, (age - 60) / (clearDuration - 60));
    const drop = Math.max(0, 2 * t - 1) ** 2;
    for (const { row, y, broken, fall } of rows) {
        if (broken && t > 0) continue;
        const top = Math.round((y + fall * drop) * 60);
        row.forEach((v, x) => {
            if (v) tile(ctx, x * 60, top, Math.abs(v), v < 0);
            if (broken) {
                ctx.fillStyle = '#fffce099';
                ctx.fillRect(x * 60 + 3, top + 3, 54, 54);
            }
        });
    }
    if (!t) return;
    const size = Math.round(17 * (1 - t * t));
    for (const s of shards) {
        const x = Math.round(s.x + s.vx * t - size / 2);
        const y = Math.round(s.y + s.vy * t + 170 * t * t - size / 2);
        ctx.fillStyle = s.color;
        ctx.fillRect(x, y, size, size);
        ctx.fillStyle = '#ffffff66';
        ctx.fillRect(x, y, size, Math.min(3, size));
    }
}
function lock(dropDistance = 0) {
    gesture = null;
    const multi = level();
    piece.cells.forEach(
        ([x, y], i) =>
            (grid[piece.y + y][piece.x + x] =
                piece.id * (i === piece.star ? -1 : 1)),
    );
    const full = grid.filter((row) => row.every(Boolean));
    const n = full.length,
        stars = full.flat().filter((v) => v < 0).length;
    if (n && !reducedMotion.matches) breakRows(full);
    grid = grid.filter((row) => row.includes(0));
    while (grid.length < H) grid.unshift(empty());
    score += multi * (100 * n * n + 200 * stars);
    lines += n;
    sound('land', dropDistance, n, stars);
    piece = next;
    next = drawPiece();
    elapsed = ground = 0;
    if (!fits(piece)) {
        clearing = null;
        state = 'over';
        sound('over');
    }
}
function render() {
    ctx.fillStyle = '#1d1c39';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    grid.forEach((row, y) =>
        row.forEach((v, x) => {
            ctx.fillStyle = '#262544';
            ctx.fillRect(x * 60 + 1, y * 60 + 1, 58, 58);
            if (v && !clearing) tile(ctx, x * 60, y * 60, Math.abs(v), v < 0);
        }),
    );
    if (clearing) drawBreak();
    else if (state !== 'over') {
        const d = distance();
        piece.cells.forEach(([x, y], i) => {
            if (d)
                tile(
                    ctx,
                    (piece.x + x) * 60,
                    (piece.y + y + d) * 60,
                    piece.id,
                    false,
                    true,
                );
            tile(
                ctx,
                (piece.x + x) * 60,
                (piece.y + y) * 60,
                piece.id,
                i === piece.star,
            );
        });
    }
    preview.clearRect(0, 0, 300, 192);
    const width = 1 + Math.max(...next.cells.map((c) => c[0])),
        height = 1 + Math.max(...next.cells.map((c) => c[1]));
    next.cells.forEach(([x, y], i) =>
        tile(
            preview,
            150 - width * 30 + x * 60,
            96 - height * 30 + y * 60,
            next.id,
            i === next.star,
        ),
    );
    if (score > best) {
        best = score;
        try {
            localStorage.skyBest = best;
        } catch {}
    }
    for (const [id, v] of Object.entries({
        score,
        best,
        lines,
        level: level(),
    })) {
        $(id).textContent = String(v).padStart(
            ['lines', 'level'].includes(id) ? 2 : 1,
            '0',
        );
        if (id === 'score')
            $(id).style.fontSize = Math.min(2.05, 11 / String(v).length) + 'em';
    }
    $('action').textContent = {
        ready: '▶ Play',
        playing: 'Ⅱ Pause',
        paused: '▶ Resume',
        over: '↻ Replay',
    }[state];
    $('overlay').hidden = state === 'playing' || state === 'ready';
    $('overlay').textContent = state === 'paused' ? 'Paused' : 'Game over';
}
function toggle() {
    if (state === 'ready' || state === 'over') {
        grid = Array.from({ length: H }, empty);
        bag = [];
        score = lines = elapsed = ground = 0;
        piece = drawPiece();
        next = drawPiece();
    }
    state = state === 'playing' ? 'paused' : 'playing';
    gesture = null;
    held.clear();
    sound('button');
    render();
}
function move(key) {
    if (state !== 'playing' || clearing) return;
    if (key === 'ArrowUp') {
        const max = Math.max(...piece.cells.map((c) => c[1]));
        const p = {
            ...piece,
            cells: piece.cells.map(([x, y]) => [max - y, x]),
        };
        for (const [dx, dy] of [
            [0, 0],
            [1, 0],
            [-1, 0],
            [2, 0],
            [-2, 0],
            ...(piece.x === W - 1 && max === 3 ? [[-3, 0]] : []),
            [0, -1],
            [0, -2],
            ...(piece.y === H - 1 ? [[0, -3]] : []),
        ]) {
            if (fits(p, dx, dy)) {
                piece = p;
                p.x += dx;
                p.y += dy;
                sound('rotate');
                break;
            }
        }
    } else if (key === 'Space') {
        const d = distance();
        piece.y += d;
        score += 2 * d;
        lock(d);
    } else if (key === 'ArrowDown') {
        if (fits(piece, 0, 1)) {
            piece.y++;
            score++;
            elapsed = 0;
        }
    } else {
        const dx = key === 'ArrowLeft' ? -1 : 1;
        if (fits(piece, dx)) {
            piece.x += dx;
            sound('slide');
        }
    }
    render();
}
const held = new Map();
function press(k) {
    if (state === 'ready') toggle();
    if (state !== 'playing') return;
    move(k);
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(k))
        held.set(k, performance.now() + 160);
}
let last = performance.now();
function tick(now) {
    const dt = Math.min(now - last, 100);
    last = now;
    if (state === 'playing' && clearing) {
        clearing.age += dt;
        if (clearing.age >= clearDuration) clearing = null;
        render();
    } else if (state === 'playing') {
        for (const [k, t] of held)
            if (now >= t) {
                move(k);
                held.set(k, now + (k === 'ArrowDown' ? 46 : 90));
            }
        elapsed += dt;
        if (!fits(piece, 0, 1)) {
            ground += dt;
            if (ground >= 420) {
                lock();
                render();
            }
        } else {
            ground = 0;
            if (elapsed >= Math.max(90, 850 * 0.84 ** (level() - 1))) {
                piece.y++;
                elapsed = 0;
                render();
            }
        }
    }
    requestAnimationFrame(tick);
}
addEventListener('keydown', (e) => {
    if ($('helpBox')?.open || e.ctrlKey || e.altKey || e.metaKey) return;
    if (
        e.code === 'Space' &&
        e.target.matches('button:focus-visible') &&
        e.target !== $('action')
    )
        return;
    if (['KeyP', 'Escape', 'Enter'].includes(e.code)) {
        if (e.code === 'Enter' && e.target.matches('button')) return;
        e.preventDefault();
        if (!e.repeat) toggle();
    } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
            e.code,
        )
    ) {
        e.preventDefault();
        if (!e.repeat) press(e.code);
    }
});
addEventListener('keyup', (e) => held.delete(e.code));
const board = $('board');
let gesture = null;
board.onpointerdown = (e) => {
    if (!e.isPrimary || e.pointerType === 'mouse') return;
    if (state === 'ready') toggle();
    if (state !== 'playing' || clearing) return;
    board.setPointerCapture(e.pointerId);
    gesture = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        step: board.getBoundingClientRect().width / W,
        dragged: false,
        softDropping: false,
    };
};
function drag(e) {
    const g = gesture;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 8) g.dragged = true;
    const threshold = g.step * 0.65;
    if (dy >= threshold) {
        g.dragged = true;
        g.softDropping = true;
        const rows = Math.round(dy / g.step);
        for (let i = 0; i < rows; i++) move('ArrowDown');
        g.y += rows * g.step;
    } else if (!g.softDropping && Math.abs(dx) >= threshold) {
        g.dragged = true;
        const columns = Math.round(Math.abs(dx) / g.step);
        for (let i = 0; i < columns; i++) move(dx < 0 ? 'ArrowLeft' : 'ArrowRight');
        g.x += Math.sign(dx) * columns * g.step;
    }
}
board.onpointermove = drag;
board.onpointerup = (e) => {
    drag(e);
    if (gesture?.id !== e.pointerId) return;
    if (!gesture.dragged) move('ArrowUp');
    gesture = null;
};
board.onpointercancel = board.onlostpointercapture = (e) => {
    if (gesture?.id === e.pointerId) gesture = null;
};
$('action').onclick = () => {
    toggle();
    $('action').blur();
};
function soundIcon() {
    $('waves').setAttribute(
        'd',
        muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8m3-11q7 7 0 14',
    );
    $('sound').ariaLabel = muted ? 'Enable sound' : 'Mute sound';
}
$('sound').onclick = () => {
    muted = !muted;
    try {
        localStorage.skyMute = muted;
    } catch {}
    soundIcon();
    if (volume) {
        volume.gain.value = muted ? 0 : 1;
        setPlayback(!muted);
    }
    sound('button');
    $('sound').blur();
};
function pause() {
    if (state === 'playing') toggle();
}
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
});
$('help').onclick = () => {
    pause();
    $('helpBox').showModal();
};
$('close').onclick = () => $('helpBox').close();
addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    $('install').hidden = false;
    $('install').onclick = () => {
        e.prompt();
        $('install').hidden = true;
    };
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
grid = Array.from({ length: H }, empty);
grid.splice(
    -5,
    5,
    [4, 0, 0, 0, 0, 0, 0, 2, 2, 0],
    [4, 4, 0, 0, 0, 0, 0, 0, 2, 2],
    [4, 3, 3, 0, 0, 0, 0, 5, 5, 6],
    [0, 3, -3, 0, 0, 0, 5, 5, 0, 6],
    [1, 1, 1, 1, 0, 0, 0, 0, 6, 6],
);
piece = make(4, false);
piece.y = 3;
piece.star = 2;
next = make(7, false);
score = lines = 0;
soundIcon();
render();
requestAnimationFrame(tick);


