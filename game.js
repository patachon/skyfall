const shapes = [
    '1111',    // I
    '11./.11', // Z
    '11/11',   // O
    '.1./111', // T
    '.11/11.', // S
    '1../111', // J
    '..1/111', // L
];
const W = 9,
    H = 16,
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
function beep(freq, ms = 75) {
    if (muted || !window.AudioContext) return;
    audio ??= new AudioContext();
    const o = audio.createOscillator(),
        v = audio.createGain();
    o.frequency.value = freq;
    o.type = 'triangle';
    v.gain.setValueAtTime(0.12, audio.currentTime);
    v.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000);
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + ms / 1000);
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
function lock() {
    const multi = level();
    piece.cells.forEach(
        ([x, y], i) =>
            (grid[piece.y + y][piece.x + x] =
                piece.id * (i === piece.star ? -1 : 1)),
    );
    const full = grid.filter((row) => row.every(Boolean));
    const n = full.length,
        stars = full.flat().filter((v) => v < 0).length;
    grid = grid.filter((row) => row.includes(0));
    while (grid.length < H) grid.unshift(empty());
    score += multi * (100 * n * n + 200 * stars);
    lines += n;
    beep(n ? (stars ? 1040 : 780) : 150, n ? 240 : 85);
    piece = next;
    next = drawPiece();
    elapsed = ground = 0;
    if (!fits(piece)) {
        state = 'over';
        beep(80, 400);
    }
}
function render() {
    ctx.fillStyle = '#1d1c39';
    ctx.fillRect(0, 0, 540, 960);
    grid.forEach((row, y) =>
        row.forEach((v, x) => {
            ctx.fillStyle = '#262544';
            ctx.fillRect(x * 60 + 1, y * 60 + 1, 58, 58);
            if (v) tile(ctx, x * 60, y * 60, Math.abs(v), v < 0);
        }),
    );
    if (state !== 'over') {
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
    held.clear();
    beep(520);
    render();
}
function move(key) {
    if (state !== 'playing') return;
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
                beep(380);
                break;
            }
        }
    } else if (key === 'Space') {
        const d = distance();
        piece.y += d;
        score += 2 * d;
        lock();
    } else if (key === 'ArrowDown') {
        if (fits(piece, 0, 1)) {
            piece.y++;
            score++;
            elapsed = 0;
        }
    } else {
        const dx = key === 'ArrowLeft' ? -1 : 1;
        if (fits(piece, dx)) piece.x += dx;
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
    if (state === 'playing') {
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
for (const b of document.querySelectorAll('[data-key]')) {
    b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        press(b.dataset.key);
    };
    b.onlostpointercapture = () => held.delete(b.dataset.key);
    b.onclick = (e) => {
        if (e.detail === 0) move(b.dataset.key);
    };
}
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
    beep(620);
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
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
grid = Array.from({ length: H }, empty);
grid.splice(
    -5,
    5,
    [4, 0, 0, 0, 0, 0, 2, 2, 0],
    [4, 4, 0, 0, 0, 0, 0, 2, 2],
    [4, 3, 3, 0, 0, 0, 5, 5, 6],
    [0, 3, -3, 0, 0, 5, 5, 0, 6],
    [1, 1, 1, 1, 0, 0, 0, 6, 6],
);
piece = make(4, false);
piece.y = 3;
piece.star = 2;
next = make(7, false);
score = lines = 0;
soundIcon();
render();
requestAnimationFrame(tick);


