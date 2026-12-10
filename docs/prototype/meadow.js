/* Touch Grass prototype sketch. Throwaway JavaScript that shows the feel; the product is Rust. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), DBG = window.TGDBG || (window.TGDBG = {});
  const cv = $('field'), elA = $('c-back'), elM = $('c-mid'), AS = 2048, FULL = {};
  let ctx = cv.getContext('2d');
  const cT = ctx, cA = elA.getContext('2d'), cM = elM.getContext('2d');
  /* Grass and flowers are textured quads drawn by WebGL in one call per layer; Canvas 2D is the fallback. */
  function initGL(el) {
    const L = { el, gl: null, n: 0, arr: null };
    try {
      const gl = DBG.noGL ? null : el.getContext('webgl', { premultipliedAlpha: true, antialias: false }); if (!gl || !gl.createShader) return L;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram(); if (!p) return L;
      gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec4 p; uniform vec2 res, tex; varying vec2 uv; void main() { gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.); uv = p.zw / tex; }'));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float; uniform sampler2D s; varying vec2 uv; uniform float px; void main() { vec4 c = texture2D(s, uv); if (px > .5) { if (c.a < .4) discard; c = vec4(floor(c.rgb / c.a * 6. + .5) / 6., 1.); } gl_FragColor = c; }'));
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return L; gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); const loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      L.res = gl.getUniformLocation(p, 'res'); L.px = gl.getUniformLocation(p, 'px'); gl.uniform2f(gl.getUniformLocation(p, 'tex'), AS, AS); L.arr = new Float32Array(20000 * 24); L.gl = gl;
    } catch (_) { L.gl = null; }
    return L;
  }
  const LB = initGL($('g-back')), LF = initGL($('g-front'));
  for (const L of [LB, LF]) if (L.el.addEventListener) {
    L.el.addEventListener('webglcontextlost', e => { e.preventDefault(); LB.gl = LF.gl = null; });
    L.el.addEventListener('webglcontextrestored', () => { Object.assign(LB, initGL(LB.el)); Object.assign(LF, initGL(LF.el)); if (!LB.gl || !LF.gl) LB.gl = LF.gl = null; if (rowY.length) palette(); });
  }
  if (!LB.gl || !LF.gl) LB.gl = LF.gl = null;
  function q(L, rx, ry, rw, rh, lx, ly, lw, lh, a, b, c, d, e, f) {
    if (!L.gl) { const k = cv.width / W; ctx.setTransform(k * a, k * b, k * c, k * d, k * e, k * f); ctx.drawImage(AT, rx, ry, rw, rh, lx, ly, lw, lh); return; }
    const A = L.arr; let n = L.n; if (n + 24 > A.length) return;
    const x1 = lx + lw, y1 = ly + lh, u1 = rx + rw, v1 = ry + rh, p0x = a * lx + c * ly + e, p0y = b * lx + d * ly + f, p2x = a * x1 + c * y1 + e, p2y = b * x1 + d * y1 + f;
    A[n++] = p0x; A[n++] = p0y; A[n++] = rx; A[n++] = ry; A[n++] = a * x1 + c * ly + e; A[n++] = b * x1 + d * ly + f; A[n++] = u1; A[n++] = ry; A[n++] = p2x; A[n++] = p2y; A[n++] = u1; A[n++] = v1;
    A[n++] = p0x; A[n++] = p0y; A[n++] = rx; A[n++] = ry; A[n++] = p2x; A[n++] = p2y; A[n++] = u1; A[n++] = v1; A[n++] = a * lx + c * y1 + e; A[n++] = b * lx + d * y1 + f; A[n++] = rx; A[n++] = v1; L.n = n;
  }
  function flush(L) { const gl = L.gl; DBG[L === LB ? 'nB' : 'nF'] = L.n; if (DBG.trace) { const e = gl.getError(); if (e) (DBG.errs = DBG.errs || []).push(e + '@' + L.n); } gl.viewport(0, 0, L.el.width, L.el.height); gl.uniform2f(L.res, W, H); gl.uniform1f(L.px, S.style === 'pixel' ? 1 : 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferData(gl.ARRAY_BUFFER, L.arr.subarray(0, L.n), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, L.n / 4); L.n = 0; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2, PI = Math.PI, NR = 10, PR = 6;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  const D = (c, c2, n, r, o) => Object.assign({ k: 'daisy', c, c2, n, r }, o);
  const K = (k, c, o) => Object.assign({ k, c }, o);
  const REG = {
    highveld: { label: 'Highveld, South Africa', cont: 'Africa', coord: '26°S 28°E · 1,700 m', hz: .44, g: ['#dcc766', '#a9a047', '#6d7f34'], soil: '#8a5530', bare: .35,
      tall: 1.15, dens: .85, stiff: .85, seed: .3, seedCol: '#a4502c',
      flowers: [D('#e77fb3', '#f6d743', 8, 6), D('#fbfbf4', '#f6d743', 8, 6), D('#d94f8f', '#f6d743', 8, 5.5), K('spike', '#e8632c'), K('plume', '#ead9a6'), K('thistle', '#c58ad6')],
      props: [['rosette', 3, { c: '#6f9a7a', c2: '#e2552c' }], ['rock', 2, {}]],
      pet: 'meerkat', fur: '#c9a274', body: 'upright', startle: 'burrow', bird: ['#5d6672', '#3f6fb0'], birdName: 'guinea fowl', bfly: '#f39a2b',
      vis: { name: 'scrub hare', c: '#a8906c', ear: 3, tail: 'puff', speed: 360, line: 'A scrub hare breaks cover and jinks away through the veld.' },
      herd: { shape: 'deer', name: 'springbok', c: '#c79a5e', horn: 1, belly: 1, xs: [.4, .46, .6], line: 'The springbok pronks: straight up, back arched, all four legs stiff.' }, hopper: 'grasshopper',
      blurb: 'Gold veld, rust-red seed heads, cosmos and aloes under a very big sky. Summer storms build fast.',
      tries: ['Rush the meerkat: it snaps upright, dives, and pops out of another burrow', 'Switch to Rain, then click the sky to call lightning', 'Click a springbok on the horizon to make it pronk'],
      stamp: 'Storm caller' },
    cape: { label: 'Cape Peninsula, South Africa', cont: 'Africa', coord: '34.1°S 18.4°E', hz: .47, g: ['#a8b86a', '#7d9454', '#566f44'], soil: '#b9a888', bare: .5,
      tall: .85, dens: .7, stiff: 1.2, seed: .28, seedCol: '#8a6a44',
      flowers: [D('#e88aa6', '#f7e9e0', 12, 8.5, { cup: true, pl: 1.15 }), D('#f0b6c4', '#f7e9e0', 12, 7.5, { cup: true, pl: 1.15 }), K('spike', '#f2a23a'), D('#f6d32d', '#c98a00', 10, 4.5), D('#f28a2a', '#3a2a1a', 12, 5), K('spike', '#d94f8f'), K('plume', '#c9b88a')],
      props: [['rosette', 3, { c: '#6f9a7a', c2: '#e2552c' }], ['rock', 3, { lichen: true }]],
      pet: 'dassie', fur: '#8a7660', body: 'quad', startle: 'burrow', startleLine: 'The dassie shrieks once and vanishes into a crack in the rocks.', bird: ['#1f6f4a', '#d9322a'], birdName: 'sunbird', bfly: '#f7e36a', sky: '#f4f4f4',
      vis: { name: 'mongoose', c: '#7d7468', ear: 1, tail: 'long', speed: 320, line: 'A Cape grey mongoose slips off low through the restios.' },
      herd: { shape: 'deer', name: 'bontebok', c: '#6a3f2a', horn: 1, belly: 1, xs: [.3, .36], line: 'The bontebok flicks its tail and trots a few steps off.' }, hopper: 'grasshopper',
      blurb: 'Fynbos on sandy soil: king proteas, ericas, pincushions and wiry restios, with Table Mountain behind and the sea beside.',
      tries: ['Click Table Mountain to pour the tablecloth cloud over it', 'Rush the dassie and it bolts for the rocks', 'Brush the proteas: sunbirds work the flower heads'],
      stamp: 'Tablecloth layer' },
    mara: { label: 'Maasai Mara, Kenya', cont: 'Africa', coord: '1.5°S 35.1°E', hz: .47, g: ['#d9c264', '#a89a44', '#6f7a30'], soil: '#8a5a34', bare: .3,
      tall: 1.3, dens: .85, stiff: .8, seed: .38, seedCol: '#b5673a',
      flowers: [D('#f2f2ea', '#f2c52e', 6, 4.5), K('spike', '#e8a23a'), K('plume', '#ead9a6'), K('plume', '#d9b97a'), K('thistle', '#d98ad0'), D('#f6c21c', '#7a4a1a', 8, 5)],
      props: [['rosette', 2, { c: '#6f9a7a', c2: '#e2552c' }], ['rock', 2, {}]],
      pet: 'serval', fur: '#dcae58', body: 'quad', startle: 'pounce', pointy: true, spots: true, bird: ['#3b6fd0', '#c98ad8'], birdName: 'roller', bfly: '#f7f2e0', sky: '#2a2420',
      vis: { name: 'dik-dik', c: '#a3835e', ear: 1, tail: 'none', speed: 340, line: 'A dik-dik zigzags away, whistling its own name.' },
      herd: { shape: 'bulk', name: 'wildebeest', c: '#4a443e', xs: [.18, .25, .31, .48, .54], line: 'The wildebeest grunts, bucks, and sets the whole line shuffling.' }, hopper: 'grasshopper', extra: ['giraffe'],
      blurb: 'Red oat grass to the horizon, flat-topped acacias, and a line of wildebeest that never quite stops moving.',
      tries: ['Click the giraffe and it swings its neck down for a look', 'Move fast near the serval: it pounces', 'Click a wildebeest to start the line shuffling'],
      stamp: 'Tall friend' },
    cotswolds: { label: 'Cotswolds, England', cont: 'Europe', coord: '51.8°N 1.8°W', hz: .42, g: ['#7cc455', '#4c9a3f', '#2c6e33'], soil: '#4a3a28', bare: .05,
      tall: .85, dens: 1.25, stiff: 1.1, seed: .05, seedCol: '#b9b36a',
      flowers: [D('#f6d32d', '#e0a800', 5, 4.5, { pl: .8 }), D('#ffffff', '#f2c52e', 11, 4.5), K('puff'), K('puff'), K('poppy', '#e03a2a'), K('umbel', '#fbfbf2'), K('bell', '#5a6fd6'), K('spike', '#b565c9')],
      props: [['shroom', 4, { c: '#a8693c' }], ['rosette', 2, { c: '#3f8a3f', fern: true }]],
      pet: 'hedgehog', fur: '#8a6a4a', body: 'quad', startle: 'curl', spiky: true, bird: ['#7a6248', '#e0562d'], birdName: 'robin', bfly: '#ffffff',
      vis: { name: 'rabbit', c: '#a8937a', ear: 2, tail: 'puff', speed: 320, line: 'A rabbit bolts for the wall, white tail flashing.' },
      herd: { shape: 'sheep', name: 'sheep', xs: [.34, .52, .7], line: 'Baa. The sheep jumps and goes back to eating.' }, hopper: 'grasshopper',
      blurb: 'Dense, soft pasture behind a dry-stone wall: buttercups, poppies, cow parsley, bluebells and dandelion clocks.',
      tries: ['Brush a dandelion clock to blow its seeds downwind', 'Rush the hedgehog so it curls up, then nudge the ball', 'Switch to Rain and watch mushrooms come up, then poke one'],
      stamp: 'Clock blower' },
    scotland: { label: 'Scottish Highlands', cont: 'Europe', coord: '57.1°N 4.7°W', hz: .45, g: ['#9cb85a', '#6f8f4a', '#4a6a3c'], soil: '#3a3028', bare: .1,
      tall: .8, dens: 1.15, stiff: 1.1, seed: .12, seedCol: '#b9a56a',
      flowers: [K('spike', '#b35fb8'), K('spike', '#a04fae'), K('spike', '#d48fd0'), K('thistle', '#8f4fc0'), K('tuft', '#ffffff'), K('bell', '#6f7fe0'), D('#f6d32d', '#c98a00', 5, 4)],
      props: [['rock', 3, { lichen: true }], ['rosette', 3, { c: '#4a8a48', fern: true }], ['shroom', 3, { c: '#a8693c' }]],
      pet: 'red squirrel', fur: '#c0582a', body: 'quad', startle: 'bound', pointy: true, tail: true, bird: ['#6a5a48', '#c9b89a'], birdName: 'grouse', bfly: '#e9a23a',
      vis: { name: 'stoat', c: '#a6714a', ear: 0, tail: 'long', low: true, speed: 400, line: 'A stoat ripples away between the heather.' },
      herd: { shape: 'bulk', name: 'highland cow', c: '#b8682e', horn: 1, xs: [.72, .8], line: 'The highland cow shakes its fringe out of its eyes and stares at you.' }, hopper: 'grasshopper', extra: ['something in the loch'],
      blurb: 'Heather moor in purple bloom, thistles, bog cotton and bracken above a long grey loch.',
      tries: ['Click the loch and see what surfaces', 'Rush the red squirrel: it bounds away, then creeps back', 'Brush the heather and bog cotton'],
      stamp: 'Monster spotter' },
    iceland: { label: 'South Iceland', cont: 'Europe', coord: '63.7°N 19.5°W', hz: .46, g: ['#a9c65a', '#7fa34c', '#4f7a48'], soil: '#2e2c2e', bare: .45,
      tall: .6, dens: .9, stiff: 1.3, seed: .05, seedCol: '#c9c078',
      flowers: [K('spike', '#6f5fd0'), K('spike', '#9a86e6'), K('spike', '#5a4fc0'), K('tuft', '#ffffff'), D('#f2f2ea', '#f2c52e', 8, 4), D('#e86a9a', '#f6e36a', 5, 3.5, { low: true })],
      props: [['rock', 4, { dark: true }], ['rosette', 2, { c: '#8fb84a', low: true }]],
      pet: 'arctic fox', fur: '#e6e4e0', body: 'quad', startle: 'bound', pointy: true, tail: true, bird: ['#1e2026', '#f4f4f0'], birdName: 'puffin', bfly: '#ffffff', sky: '#f4f4f4',
      vis: null, herd: { shape: 'deer', name: 'Icelandic horse', c: '#8a5a34', xs: [.46, .52, .58], line: 'The horse tosses its mane and breaks into a smooth running walk.' }, hopper: 'cricket',
      blurb: 'Bright moss and lupins on black volcanic sand, a glacier on the skyline, and a geyser that is thinking about it.',
      tries: ['Click the geyser to set it off', 'Switch to Night for the aurora', 'Rush the arctic fox: it streaks off and circles back'],
      stamp: 'Geyser waker' },
    alps: { label: 'Swiss Alps', cont: 'Europe', coord: '46.6°N 8.0°E · 2,000 m', hz: .46, g: ['#84c862', '#4a9c52', '#28704a'], soil: '#4b4436', bare: .08,
      tall: .6, dens: 1.35, stiff: 1.4, seed: .03, seedCol: '#c9c078',
      flowers: [D('#3558d6', '#f1f1ff', 5, 4.5, { pl: .9 }), D('#f7f5e8', '#d9c860', 7, 5, { pl: 1.2 }), K('spike', '#d8477a'), K('thistle', '#9a5fd0'), K('bell', '#7d8be8'), K('tuft', '#ffffff'), D('#f2d03a', '#c98a00', 8, 4)],
      props: [['rock', 4, { lichen: true }], ['shroom', 3, { c: '#d23a2e', spots: true }]],
      pet: 'marmot', fur: '#9c7b55', body: 'quad', startle: 'burrow', startleLine: 'The marmot whistles a warning and dives underground.', bird: ['#23252b', '#f2c230'], birdName: 'chough', bfly: '#7fb4ff',
      vis: { name: 'mountain hare', c: '#d9d4c8', ear: 2, tail: 'puff', speed: 340, line: 'A mountain hare kicks off uphill in huge bounds.' },
      herd: null, hopper: 'grasshopper', extra: ['cow'],
      blurb: 'Short, springy turf among lichen-spotted rocks: gentians, edelweiss, harebells and cotton grass. Snow settles here first.',
      tries: ['Click the cow to ring its bell', 'Rush the marmot: it whistles and dives', 'Switch to Snow, wait, then brush the snow off the grass'],
      stamp: 'Bell ringer' },
    hokkaido: { label: 'Hokkaido, Japan', cont: 'Asia', coord: '43.3°N 142.4°E', hz: .43, g: ['#93cf5c', '#58a84e', '#2f7c4c'], soil: '#3d3326', bare: .05,
      tall: 1, dens: 1.05, stiff: 1, seed: .06, seedCol: '#c9c078',
      flowers: [K('spike', '#9a78d8'), K('spike', '#8463cf'), K('spike', '#e889b8'), K('plume', '#f1ecdc'), K('plume', '#e6dfc8'), D('#ffffff', '#f2c52e', 9, 4), K('bell', '#d8e2ff'), D('#f2a03a', '#7a3b1e', 6, 6, { pl: 1.1 })],
      props: [['shroom', 4, { c: '#d23a2e', spots: true }], ['rosette', 3, { c: '#3d8a4c', fern: true }], ['rock', 1, {}]],
      pet: 'fox', fur: '#d9722e', body: 'quad', startle: 'pounce', pointy: true, tail: true, bird: ['#6f7f8a', '#f2efe6'], birdName: 'wagtail', bfly: '#f3d34a',
      vis: { name: 'squirrel', c: '#6a5648', ear: 1, tail: 'bushy', speed: 300, line: 'An Ezo squirrel bounds away, tail up like a question mark.' },
      herd: { shape: 'crane', name: 'crane', xs: [.3, .36], line: 'The cranes bow, leap and flap. They dance like this all winter.' }, hopper: 'cricket',
      blurb: 'Lavender, lupins and silver pampas grass under a steaming volcano, and a cherry tree that never stops shedding.',
      tries: ['Click the cherry tree to shake the blossom loose', 'Click the cranes on the far field to make them dance', 'Cut grass near the fox and it attacks the clippings'],
      stamp: 'Blossom shaker' },
    mongolia: { label: 'Orkhon Valley, Mongolia', cont: 'Asia', coord: '47.3°N 102.8°E', hz: .5, g: ['#b9c86a', '#8aa052', '#5f7a44'], soil: '#6a5a40', bare: .2,
      tall: .75, dens: 1, stiff: .95, seed: .24, seedCol: '#d9cf9a',
      flowers: [K('plume', '#f1ecd4'), K('plume', '#e9e2c2'), D('#f2f2ea', '#f2c52e', 7, 4), K('spike', '#5f6fd8'), K('thistle', '#9a6fd0'), D('#f6d32d', '#c98a00', 5, 4), K('bell', '#7f8fe8')],
      props: [['rock', 2, {}]],
      pet: 'pika', fur: '#b89a72', body: 'quad', startle: 'burrow', startleLine: 'The pika squeaks, drops its mouthful of flowers and dives for its hole.', bird: ['#8a7a5a', '#e9dfc2'], birdName: 'lark', bfly: '#f2f2ea', sky: '#2a2420',
      vis: { name: 'jerboa', c: '#d2b88a', ear: 2, tail: 'long', speed: 400, line: 'A jerboa pings away on its back legs like a dropped spring.' },
      herd: { shape: 'deer', name: 'horse', c: '#7a4a2e', xs: [.16, .23, .3, .4], line: 'The horse snorts and the whole herd wheels around together.' }, hopper: 'grasshopper',
      blurb: 'Open steppe of feather grass with no fences anywhere, a herd of horses, and one white ger with smoke coming out.',
      tries: ['Click the ger and listen', 'Click a horse to turn the herd', 'Switch to Windy and watch the feather grass run'],
      stamp: 'Guest of the ger' },
    plains: { label: 'Great Plains, USA', cont: 'Americas', coord: '38.5°N 98.8°W', hz: .5, g: ['#e2cf74', '#b3a652', '#7d8a3c'], soil: '#6b5a36', bare: .2,
      tall: 1.4, dens: .95, stiff: .7, seed: .42, seedCol: '#d9b560',
      flowers: [D('#f6b91c', '#5a3a1a', 14, 9, { pl: .9, tall: 1.3, face: true }), D('#b46bc9', '#7a3b1e', 9, 5.5, { droop: true }), K('plume', '#e8c22e'), K('plume', '#e8c22e'), K('umbel', '#e3a3c2'), K('thistle', '#c77bd6'), D('#f4f1e4', '#f2c52e', 10, 4)],
      props: [['rosette', 2, { c: '#8aa070', c2: '#f4efe0' }]],
      pet: 'prairie dog', fur: '#c8a56e', body: 'upright', startle: 'burrow', yip: true, bird: ['#8a7650', '#f2d03a'], birdName: 'meadowlark', bfly: '#f08a2c', sky: '#3a3026',
      vis: { name: 'jackrabbit', c: '#b09a78', ear: 3, tail: 'puff', speed: 380, line: 'A jackrabbit explodes out of the grass, ears flat, and is gone.' },
      herd: { shape: 'bulk', name: 'bison', c: '#3d2c22', xs: [.18, .27, .44], line: 'The bison snorts and paws up a cloud of dust.' }, hopper: 'grasshopper',
      blurb: 'Tall, loose prairie that rolls like water in the wind: sunflowers, coneflowers, goldenrod and milkweed.',
      tries: ['Click the windmill to spin it up', 'Switch to Windy and flick a tumbleweed', 'Click a bison on the horizon'],
      stamp: 'Mill spinner' },
    patagonia: { label: 'Patagonia, Argentina', cont: 'Americas', coord: '49.3°S 72.9°W', hz: .48, g: ['#d6c878', '#a8a05a', '#767a44'], soil: '#6a5a44', bare: .3,
      tall: .9, dens: .8, stiff: .75, seed: .3, seedCol: '#e3d49a', gusty: true,
      flowers: [K('plume', '#efe3b8'), K('plume', '#e6d8a6'), D('#f6c21c', '#c98a00', 6, 4), K('tuft', '#f2ead2'), D('#e84a3a', '#f6e36a', 6, 4.5), K('thistle', '#b98ad6')],
      props: [['rock', 3, {}], ['rosette', 3, { c: '#8a9a5a', c2: '#f2d03a', low: true }]],
      pet: 'armadillo', fur: '#b59a7a', body: 'quad', startle: 'curl', armor: true, bird: ['#8a8f96', '#1e1e22'], birdName: 'lapwing', bfly: '#f2e9c9',
      vis: { name: 'mara', c: '#9a8468', ear: 2, tail: 'puff', speed: 360, line: 'A mara bounces away stiff-legged, like a rabbit pretending to be a deer.' },
      herd: { shape: 'deer', name: 'guanaco', c: '#c98f58', belly: 1, long: 1, xs: [.12, .18, .26], line: 'The guanaco flattens its ears and gives a shrill warning neigh.' }, hopper: 'grasshopper', extra: ['condor'],
      blurb: 'Pale tussock steppe that is never still, under granite spires and a glacier lake. The wind here does not stop.',
      tries: ['Click the condor as it circles', 'Rush the armadillo so it balls up, then roll it', 'Even on Clear the grass keeps moving'],
      stamp: 'Condor spotter' },
    rottnest: { label: 'Rottnest Island, Australia', cont: 'Oceania', coord: '32.0°S 115.5°E', hz: .5, g: ['#b8c47a', '#8aa060', '#5d7a4c'], soil: '#dcc99a', bare: .85,
      tall: .7, dens: .55, stiff: 1.2, seed: .15, seedCol: '#cdbb7a',
      flowers: [D('#e0409a', '#f7e36a', 16, 6.5, { low: true }), D('#f6d32d', '#c98a00', 9, 4.5, { low: true }), D('#ffffff', '#f2c52e', 8, 4, { low: true }), K('tuft', '#f0e6c8'), K('spike', '#f2c23a'), K('plume', '#e9dfb8')],
      props: [['rosette', 4, { c: '#7d9a6a', c2: '#c8443a', low: true }], ['shell', 5, {}], ['rock', 2, {}]],
      pet: 'quokka', fur: '#a07c58', body: 'quad', startle: 'friendly', smile: true, bird: ['#f2f2f2', '#9aa3ad'], birdName: 'gull', bfly: '#ffffff', sky: '#f4f4f4',
      vis: { name: 'skink', c: '#6f7a5a', ear: 0, tail: 'long', low: true, speed: 420, line: 'A king’s skink whips under the nearest tussock.' },
      herd: null, hopper: 'cricket', extra: ['dolphin'],
      blurb: 'Tussocks in pale sand with pigface, shells and samphire, and the sea just past the dune.',
      tries: ['Just stand there: the quokka comes to you', 'Click the sea to call a dolphin', 'Click the lighthouse, or switch to Night and watch the beam sweep'],
      stamp: 'Lamp lighter' }
  };
  DBG.REG = REG;
  const SKY = {
    dawn: { top: '#f2a27e', bot: '#fbe2c6', tint: [1, .86, .78], sun: [.16, .84] },
    day: { top: '#5fb0ec', bot: '#d3ecf8', tint: [1, 1, 1], sun: [.7, .24] },
    dusk: { top: '#3b3a78', bot: '#f08a5d', tint: [.8, .62, .72], sun: [.86, .86] },
    night: { top: '#060a1c', bot: '#1a2547', tint: [.27, .34, .58] }
  };
  const RANKS = ['Seedling', 'Sprout', 'Grazer', 'Groundskeeper', 'Meadow Sage', 'Old Growth'];
  const TRUST = ['Stranger', 'Curious', 'Friend', 'Companion'];
  const S = { region: 'highveld', time: 'day', weather: 'clear', tool: 'hand', pov: 'stand', style: 'vector' };
  const SW = () => S.style === 'pixel' ? 1.7 : S.style === 'paint' ? 1.35 : 1;
  /* Points of view: horizon, blade height by depth, blade width, animal size, flower size, backdrop squash, zoom. */
  const one = () => 1, POV = {
    stand: { hz: 1, h: one, w: 1, pet: 1.15, hd: 1, bs: 1, zoom: 1, line: 'Standing: the whole meadow at eye level.' },
    low: { hz: .86, h: f => 1 + 1.25 * f * f, w: 1.5, pet: 1.6, hd: 1.45, bs: 1, zoom: 1, line: 'Lying down: the grass closes over you and everything that lives in it is suddenly your size.' },
    high: { hzAbs: .2, h: () => .55, w: .8, pet: .8, hd: .7, bs: .45, zoom: 1, jit: 8, dn: 1.5, line: 'Hilltop: the field laid out below you, and the wind crossing it in waves.' },
    top: { hzAbs: -.03, top: true, flat: .55, h: () => .5, w: 1.25, pet: 1, hd: 1.15, bs: 1, zoom: 1, jit: 20, dn: 3, fl: 2, line: 'Top down: straight above the field. The grass shows as tufts, and every path you press into it stays visible.' },
    pet: { hz: 1, h: one, w: 1, pet: 1.15, hd: 1, bs: 1, zoom: 1.8, line: 'Following the resident: the view stays with it wherever it goes.' }
  };
  let pv = POV.stand, cam = 0;
  const dep = r => pv.flat || r / (NR - 1.0);
  let P = { stat: { brush: 0, cut: 0, pet: 0, xp: 0, grown: 0, breaths: 0 }, trust: {}, stamps: {}, met: {}, rs: {}, qd: {}, mastered: {}, visited: {}, streak: 1, lastDay: '', badges: {} };
  try { const s = JSON.parse(localStorage.getItem('tg-proto-v1')); if (s && s.stat) P = Object.assign(P, s); } catch (_) {}
  const day = d => new Date(d).toLocaleDateString('en-CA'), today = day(Date.now());
  if (P.lastDay !== today) { P.streak = P.lastDay === day(Date.now() - 864e5) ? P.streak + 1 : 1; P.lastDay = today; }
  const stat = P.stat, trust = P.trust, stamps = P.stamps;
  const ptr = { x: -999, y: -999, on: false, down: false, held: false, sp: 0, still: 0, vxs: 0 };
  const pet = { x: 200, tx: 300, dir: 1, vx: 0, z: 0, vz: 0, rot: 0, sink: 0, st: 'idle', until: 0, t0: 0, awake: 0, pause: 0, cool: 0, em: '', emT: 0, spin: -9, sniffT: 0, hold: false, holdT: 0, nextHeart: 0 };
  let R = REG.highveld, W = 0, H = 0, hz = 0, blades = [], rows = [], rowY = [], pal = [], palD = [], fx = [], hearts = [], blooms = [], props = [];
  let rain = [], flies = [], stars = [], fliers = [], birds = [], burrows = [], snail = {}, sc = {}, vis = {}, hoppers = [], bugs = [];
  let t = 0, last = 0, visible = true, raf = 0, snowLvl = 0, wind = { amp: .07, bias: 0, sp: 1.2 }, lastCut = { x: 0, t: -9 }, fade = 0, cardT = -9, hudAt = 0, saveAt = 0;
  let calmM = 0, waterAcc = 0, rainbow = -99, star = { t0: -9, x: 0, y: 0, next: 6 }, qHtml = '', fHtml = '';
  const quiet = {};
  let fpsCap = P.fps === undefined ? 60 : P.fps, fpsAvg = 60, rafDt = 16.7, rafMin = 16.7, lastRaf = 0, then = 0, frameN = 0, lodCut = 1, resScale = 1, slowT = 0, fastT = 0, atl = [], heads = [], seedS = [], leafS = [], dotS = [], WD = null, AT = null, ag = null, ax = 0, ay = 0, arow = 0, agD = 0, SK = 1, bok = null, bctx = null;

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
  const css = (c, a) => 'rgba(' + c.map(v => Math.round(clamp(v, 0, 255))).join(',') + ',' + (a === undefined ? 1 : a) + ')';
  function lit(c) {
    const tint = SKY[S.time].tint, w = S.weather;
    let o = c.map((v, i) => v * tint[i]);
    if (w === 'rain') o = o.map(v => v * .8);
    if (w === 'fog') o = mix(o, [200, 205, 205].map((v, i) => v * tint[i]), .3);
    if (w === 'snow') o = mix(o, [235, 240, 248].map((v, i) => v * tint[i]), .2);
    return o;
  }
  const LC = new Map();
  const L = (hex, a) => { const k = a === undefined ? hex : hex + a; let v = LC.get(k); if (!v) { v = css(lit(rgb(hex)), a); LC.set(k, v); } return v; };
  const ell = (x, y, rx, ry, rot) => { ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); };
  const dot = (x, y, r) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); };
  const line = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
  const fillE = (col, x, y, rx, ry, rot) => { ctx.fillStyle = col; ctx.beginPath(); ell(x, y, rx, ry, rot || 0); ctx.fill(); };
  function poly(pts, col) { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0] * W, hz + p[1] * H) : ctx.moveTo(p[0] * W, hz + p[1] * H)); ctx.fill(); }
  function say(s) { $('narr').textContent = s; }
  function sayOnce(key, gap, s) { if (t > (quiet[key] || 0)) { quiet[key] = t + gap; say(s); } }
  const rs = () => P.rs[S.region] || (P.rs[S.region] = { brush: 0, grown: 0 });
  const metHere = () => P.met[S.region] || (P.met[S.region] = {});
  function meet(name) { const m = metHere(); if (!m[name]) { m[name] = 1; stat.xp += 4; if (speciesCount() >= 20) badge('b-nat'); } }
  const speciesCount = () => Object.keys(P.met).reduce((n, k) => n + Object.keys(P.met[k]).length, 0);
  function badge(id) { P.badges[id] = 1; $(id).classList.add('on'); }
  function stamp() { if (stamps[S.region]) return; stamps[S.region] = 1; stat.xp += 15; $('st-' + S.region).classList.add('on'); }
  const trustLvl = () => { const n = trust[S.region] || 0; return n >= 12 ? 3 : n >= 7 ? 2 : n >= 3 ? 1 : 0; };
  const level = () => Math.min(RANKS.length, Math.floor(Math.sqrt(stat.xp / 12)) + 1);
  const roster = () => [R.pet, R.vis && R.vis.name, R.birdName, R.herd && R.herd.name, R.hopper, 'frog', 'snail', 'butterfly', 'bee', 'dragonfly', 'ladybird', 'beetle', 'firefly'].concat(R.extra || []).filter(Boolean);
  function spawn(n, x, y, o) {
    for (let i = 0; i < n && fx.length < 700; i++) fx.push({ x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: (o.vx || 0) + rnd(-1, 1) * (o.sp || 40), vy: (o.vy || 0) + rnd(-1, 1) * (o.sp || 40),
      g: o.g === undefined ? 300 : o.g, fl: o.fl || 0, max: o.life || 1.2, life: 0, c: o.c, k: o.k || 'dot', s: (o.s || 2) * rnd(.7, 1.3), rot: rnd(0, TAU), vr: rnd(-6, 6), ch: o.ch });
  }

  function palette() {
    R = REG[S.region];
    const g = R.g.map(rgb), haze = rgb(SKY[S.time].bot);
    const sh = [g[2], mix(g[2], g[1], .6), g[1], mix(g[1], g[0], .6), mix(g[0], [255, 255, 225], .3)];
    pal = []; palD = [];
    for (let r = 0; r < NR; r++) { const f = dep(r), hz2 = pv.top ? 0 : (1 - f) * .42;
      pal.push(sh.map(c => css(mix(lit(c.map(v => v * (1 - .1 * f))), haze, hz2))));
      palD.push(mix(lit(g[2].map(v => v * .5)), haze, hz2)); }
    LC.clear();
    if (rowY.length) bake(haze);
  }
  function sizeCanvas() { const s = S.style === 'pixel' ? 1 / 3 : Math.min(window.devicePixelRatio || 1, 2) * resScale * (pv.zoom > 1 ? 1.5 : 1), w = Math.round(W * s), hh = Math.round(H * s); for (const c of [cv, elA, elM, LB.el, LF.el]) { c.width = w; c.height = hh; } for (const g of [cT, cA, cM]) g.setTransform(w / W, 0, 0, hh / H, 0, 0); }
  const fin = reg => { ag.restore(); agD--; return reg; };
  function mkCv(w, h) { const W2 = Math.ceil(w * SK) + 2, H2 = Math.ceil(h * SK) + 2; if (ax + W2 > AS) { ax = 0; ay += arow; arow = 0; } if (ay + H2 > AS) throw FULL;
    const reg = { x: ax + 1, y: ay + 1, w: W2 - 2, h: H2 - 2 }; ax += W2; arow = Math.max(arow, H2);
    ag.save(); agD++; ag.setTransform(SK, 0, 0, SK, reg.x, reg.y); ag.beginPath(); ag.rect(0, 0, reg.w / SK, reg.h / SK); ag.clip(); return [reg, ag]; }
  function bake(haze) {
    if (!AT) { AT = document.createElement('canvas'); AT.width = AT.height = AS; ag = AT.getContext('2d', { willReadFrequently: true }); }
    SK = S.style === 'pixel' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    for (let i = 0; i < 6; i++) { try { bakeAll(haze); break; } catch (e) { if (e !== FULL) throw e; SK *= .75; } }
    DBG.AT = AT; DBG.pack = [ax, ay, arow, agD];
    for (const L of [LB, LF]) if (L.gl) { const fl = S.style === 'pixel' ? L.gl.NEAREST : L.gl.LINEAR; L.gl.texParameteri(L.gl.TEXTURE_2D, L.gl.TEXTURE_MIN_FILTER, fl); L.gl.texParameteri(L.gl.TEXTURE_2D, L.gl.TEXTURE_MAG_FILTER, fl); }
    for (const L of [LB, LF]) if (L.gl) L.gl.texImage2D(L.gl.TEXTURE_2D, 0, L.gl.RGBA, L.gl.RGBA, L.gl.UNSIGNED_BYTE, AT);
  }
  /* Everything that is drawn thousands of times a frame is rendered once here, into small sprites. */
  function bakeAll(haze) {
    while (agD > 0) { ag.restore(); agD--; } ax = ay = arow = 0; ag.setTransform(1, 0, 0, 1, 0, 0); ag.clearRect(0, 0, AS, AS); atl = []; heads = []; seedS = []; leafS = []; dotS = [];
    { const [wc, wg] = mkCv(10, 10); wg.fillStyle = css(lit([255, 255, 255]), .95); wg.beginPath(); wg.arc(5, 5, 4.5, 0, TAU); wg.fill(); WD = fin(wc); }
    for (let r = 0; r < NR - 1; r++) {
      const f = dep(r), hN = rowH(r), wN = Math.max(1, .7 + 2.3 * f), cw = Math.ceil(2 * wN + 4), pad = Math.ceil(wN + 1), hL = hN * .55, hU = hN * .5, chL = Math.ceil(hL + 2), chU = Math.ceil(hU + pad + 2);
      const [c, g] = mkCv(cw * 5, chL + chU), dk = css(palD[r]);
      for (let s = 0; s < 5; s++) {
        const cx = s * cw + cw / 2, by = chL - 1, uy = chL + chU - 1 - pad;
        let gr = g.createLinearGradient(0, by - hL, 0, by); gr.addColorStop(0, pal[r][s]); gr.addColorStop(1, dk); g.fillStyle = gr;
        g.beginPath(); g.moveTo(cx - wN, by); g.lineTo(cx - wN * .72, by - hL - .5); g.lineTo(cx + wN * .72, by - hL - .5); g.lineTo(cx + wN, by); g.fill();
        gr = g.createLinearGradient(0, uy - hU, 0, uy); gr.addColorStop(0, pal[r][Math.min(4, s + 1)]); gr.addColorStop(1, pal[r][s]); g.fillStyle = gr;
        g.beginPath(); g.moveTo(cx - wN * .72, uy); g.quadraticCurveTo(cx - wN * .55, uy - hU * .55, cx, uy - hU); g.quadraticCurveTo(cx + wN * .55, uy - hU * .55, cx + wN * .72, uy); g.arc(cx, uy, wN * .72, 0, PI); g.fill();
        if (S.style === 'paint') { g.lineWidth = Math.max(.6, wN * .4); g.strokeStyle = css(lit([255, 248, 215]), .3); g.beginPath(); g.moveTo(cx - wN * .45, by); g.lineTo(cx - wN * .3, by - hL); g.moveTo(cx - wN * .3, uy); g.lineTo(cx, uy - hU * .95); g.stroke(); g.strokeStyle = css(palD[r], .45); g.beginPath(); g.moveTo(cx + wN * .5, by); g.lineTo(cx + wN * .35, by - hL); g.stroke(); }
        if (r >= 5 && s >= 2 && s < 4) { g.strokeStyle = css(lit([255, 255, 235]), .22); g.lineWidth = .7; g.beginPath(); g.moveTo(cx, by - hL * .25); g.lineTo(cx, by - hL); g.moveTo(cx, uy); g.lineTo(cx, uy - hU * .9); g.stroke(); }
      }
      atl.push({ c: fin(c), cw, chL, chU, pad, hN, wN, sw: cw * SK, sL: chL * SK, sU: chU * SK });
      const a1 = 3 + 5 * f, d1 = 5 + 6 * f, a2 = 2.4 + 3.4 * f, sr = Math.ceil(a1 + 2), [sc2, sg] = mkCv(sr * 2, a1 + d1 + a2 + 4);
      sg.fillStyle = css(mix(lit(rgb(R.seedCol)), haze, (1 - f) * .35)); sg.beginPath(); sg.ellipse(sr, a1 + 1, 1.1 + 1.5 * f, a1, 0, 0, TAU); sg.fill(); sg.beginPath(); sg.ellipse(sr, a1 + 1 + d1, 1 + 1.2 * f, a2, .5, 0, TAU); sg.fill();
      seedS.push({ c: fin(sc2), w: sr * 2, h: a1 + d1 + a2 + 4, ax: sr, ay: a1 + 1 });
      const ls = .5 + .8 * f, [lc, lg] = mkCv(22 * ls, 12 * ls); lg.fillStyle = pal[r][2]; lg.beginPath(); lg.ellipse(15 * ls, 4 * ls, 5 * ls, 1.6 * ls, -.5, 0, TAU); lg.fill(); lg.beginPath(); lg.ellipse(7 * ls, 7 * ls, 5 * ls, 1.6 * ls, .5 + PI, 0, TAU); lg.fill();
      leafS.push({ c: fin(lc), w: 22 * ls, h: 12 * ls, ax: 11 * ls, ay: 4 * ls });
      const [dc, dg] = mkCv(8, 8); dg.fillStyle = pal[r][3]; dg.beginPath(); dg.arc(4, 4, 3.5, 0, TAU); dg.fill(); dotS.push(fin(dc));
      heads.push(R.flowers.map(d => {
        d.spin = d.k === 'poppy' || (d.k === 'daisy' && !d.droop && !d.cup);
        const s = .5 + .8 * f, Ln = flowerLen(d, r, 1.2), rad = Math.ceil(Math.max(.48 * Ln + 4 * s, 24 * s) + 3), [hc, hg] = mkCv(rad * 2, rad * 2), keep = ctx;
        hg.translate(rad, rad); ctx = hg;
        const fb = { fl: d, tx: 0, ty: 0, mx: 0, my: Ln * .5, x: 0, y: Ln, h: Ln, len: 1, f, r, a: 0, a2: 0, v2: 0, arch: .3, ph: .4, gone: false };
        try { if (S.style === 'paint') { hg.save(); hg.globalAlpha = .5; hg.rotate(.22); hg.scale(1.14, 1.14); drawHead(fb); hg.restore(); hg.globalAlpha = 1; } drawHead(fb); } finally { ctx = keep; }
        return { c: fin(hc), rad };
      }));
    }
  }
  const flowerLen = (d, r, m) => { const f = dep(r); return (d.low ? 9 + 13 * f : (12 + 50 * f) * Math.max(R.tall, .8) * m * (d.tall || 1) * (r > PR && !pv.top ? .7 : 1)) * pv.h(f); };
  const rowH = r => (12 + 50 * dep(r)) * R.tall * (r === NR - 1 ? 1.5 : r > PR && !pv.top ? .64 : 1) * pv.h(dep(r));
  function mk(x, y, h, w, r, f, kind, fl) {
    const n = Math.sin(x * .011 + r * 1.7) + Math.sin(x * .027 + r * .6 + 2) * .6;
    return { x, y, h: fl ? h : h * (1 + .2 * n), w, r, f, kind, fl, a: 0, v: 0, a2: 0, v2: 0, len: 1, vig: 1, regrow: 0, sh: clamp(Math.floor(1.5 + n * .9 + rnd(-1, 1)), 0, 3), ds: 0, ph: Math.random() * TAU,
      hot: false, press: 0, flat: 0, fdir: 1, curl: pv.top ? rnd(-PI, PI) : rnd(-.2, .2), arch: rnd(-.55, .55) * (fl ? .3 : 1), gone: false, shook: 0, lod: Math.random(), at: 0, tx: x, ty: y - h, mx: x, my: y - h / 2 };
  }
  function flowerAt(x, r, d) { const f = dep(r), b = mk(x, rowY[r] + rnd(-1, 1) * (pv.jit || 2), flowerLen(d, r, rnd(1, 1.4)), 1 + 1.2 * f, r, f, 0, d); b.fi = R.flowers.indexOf(d); return b; }
  function build() {
    R = REG[S.region]; pv = POV[S.pov]; W = cv.clientWidth; H = cv.clientHeight; hz = H * (pv.hzAbs || R.hz * pv.hz); sizeCanvas();
    for (const c of [cv, elA, elM, LB.el, LF.el]) if (c.style) { c.style.transform = pv.zoom > 1 ? 'scale(' + pv.zoom + ')' : ''; c.style.transformOrigin = '50% 70%'; }
    try { bok = bok || document.createElement('canvas'); bok.width = Math.ceil(W / 2); bok.height = 90; bctx = bok.getContext('2d'); } catch (_) { bctx = null; }
    rows = []; rowY = []; blades = []; fx = []; props = [];
    for (let r = 0; r < NR; r++) rowY.push(r === NR - 1 ? H + 16 : pv.top ? H * (r + .75) / (NR - .5) : hz + (H - hz) * (.07 + .86 * Math.pow(r / (NR - 1.0), 1.2)));
    for (let r = 0; r < NR; r++) {
      const f = dep(r), y = rowY[r], row = [], bok = r === NR - 1, step = bok ? 20 : (2.6 + 3.2 * f) / (R.dens * (pv.dn || 1)), jit = pv.jit || 3, h0 = rowH(r);
      for (let x = -12; x < W + 12; x += step * rnd(.5, 1.5)) row.push(mk(x, y + rnd(-jit, jit), h0 * rnd(.6, 1.25), (bok ? rnd(4, 7.5) : .7 + 2.3 * f * rnd(.7, 1.3)) * pv.w * SW(), r, f, !bok && Math.random() < R.seed ? 1 : 0, null));
      if (r >= 1 && !bok) for (let x = rnd(6, 40); x < W; x += rnd(26, 66) / (pv.fl || 1)) row.push(flowerAt(x, r, pick(R.flowers)));
      rows.push(row); for (const b of row) blades.push(b);
    }
    blooms = blades.filter(b => b.fl && b.r >= 3 && b.fl.k !== 'puff');
    for (const p of R.props || []) for (let i = 0; i < p[1]; i++) { const r = p[0] === 'shell' ? pick([PR, 7, 8]) : pick([3, 4, 5, 7]);
      props.push(Object.assign({ k: p[0], x: rnd(30, W - 30), r, s: .45 + .75 * dep(r), g: 0, wob: -9, seed: Math.random() * 99 }, p[2])); }
    rain = Array.from({ length: 150 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: rnd(.6, 1.4) }));
    flies = Array.from({ length: 16 }, () => ({ x: Math.random() * W, y: rnd(hz, H - 40), vx: 0, vy: 0, ph: Math.random() * TAU }));
    stars = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * hz * .9, s: rnd(.4, 1.6) }));
    const fl = (k, i, c) => ({ k, x: rnd(0, W), y: rnd(hz + 20, H - 80), vx: 0, vy: 0, tx: rnd(0, W), ty: rnd(hz + 20, H - 80), next: 0, ph: i * 1.7, land: false, c });
    fliers = [0, 1, 2, 3, 4].map(i => fl('bfly', i, i % 2 ? R.bfly : R.flowers[0].c || '#ffffff')).concat([0, 1, 2, 3].map(i => fl('bee', i)), [0, 1].map(i => fl('dragon', i, i ? '#3fb6c9' : '#d2553a')));
    birds = [0, 1, 2].map(i => ({ x: W * (.22 + i * .28), hx: W * (.22 + i * .28), z: 0, st: 'peck', vx: 0, t0: 0, next: 0, ph: i * 2 }));
    burrows = [.18, .5, .82].map(p => p * W);
    snail = { x: W * .65, dir: -1, hide: 0 };
    vis = { x: W * .7, tx: W * .7, st: 'graze', dir: -1, vx: 0, next: 0, up: 0, t0: 0, mov: false };
    hoppers = [0, 1, 2, 3].map(() => ({ x: rnd(40, W - 40), r: pick([PR, 7, 5]), z: 0, vz: 0, vx: 0, dir: 1 }));
    const front = blades.filter(b => !b.fl && b.r >= PR && b.r < NR - 1 && b.lod < .45);
    bugs = [0, 1, 2, 3, 4].map(i => ({ b: pick(front), away: 0, ph: i * 1.3 }));
    sc = { herd: (R.herd ? R.herd.xs : []).map(p => ({ x: p * W, y: hz + rnd(8, 15), z: 0, vz: 0, f: rnd(0, 9) })),
      cow: { x: W * .66, y: hz + 14, ring: -9 }, wm: { x: W * .8, a: 0, v: 0 }, tree: { x: W * .15, shake: 0, next: 0 }, lh: { x: W * .86, on: -9 }, dol: { t0: -9, x: W * .3, next: t + 5 },
      gir: -9, ness: -9, gey: -9, cloth: -9, ger: -9, con: { x: 0, y: 0 },
      weeds: [0, 1].map(i => ({ x: W * (.2 + i * .5), z: 0, vz: 0, rot: 0, v: 110 })), bolt: null, flash: 0, nextBolt: t + 4, clouds: [0, 1, 2].map(() => ({ x: rnd(0, W), w: rnd(140, 260), y: rnd(.2, .9) })) };
    Object.assign(pet, { x: W * .45, tx: W * .45, vx: 0, z: 0, vz: 0, rot: 0, sink: 0, st: 'idle', pause: t + 1.5, cool: t + 1, emT: 0 });
    palette();
  }

  /* ---------- sky and backdrops ---------- */
  function drawSky() {
    const k = SKY[S.time], g = ctx.createLinearGradient(0, 0, 0, hz + 20), w = S.weather, open = w === 'clear' || w === 'wind';
    g.addColorStop(0, k.top); g.addColorStop(1, k.bot); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (S.time === 'night') {
      ctx.fillStyle = '#fff';
      if (open) for (const s of stars) { ctx.globalAlpha = .4 + .5 * Math.abs(Math.sin(t * .8 + s.x)); ctx.fillRect(s.x, s.y, s.s, s.s); }
      ctx.globalAlpha = 1; ctx.fillStyle = '#eef1ff'; ctx.beginPath(); ctx.arc(W * .72, hz * .3, 16, 0, TAU); ctx.fill();
      ctx.fillStyle = k.top; ctx.beginPath(); ctx.arc(W * .72 + 7, hz * .3 - 4, 14, 0, TAU); ctx.fill();
      if (open) { if (t > star.next) { star = { t0: t, x: rnd(.1, .7) * W, y: rnd(.08, .4) * hz, next: t + rnd(8, 15) }; }
        const p = (t - star.t0) / .9; if (p >= 0 && p < 1) { ctx.strokeStyle = 'rgba(255,255,255,' + (1 - p) + ')'; ctx.lineWidth = 2; line(star.x + p * 150, star.y + p * 46, star.x + p * 150 - 46, star.y + p * 46 - 14); } }
      if (w !== 'rain' && w !== 'snow') { ctx.strokeStyle = '#0b0d18'; ctx.lineWidth = 1.8;
        for (let i = 0; i < 3; i++) { const x = (i * 311 + t * (70 + i * 25)) % (W + 40) - 20, y = hz * .4 + Math.sin(t * 3 + i * 2) * hz * .2 + Math.sin(t * 7 + i) * 8, f = Math.sin(t * 20 + i) * 4;
          ctx.beginPath(); ctx.moveTo(x - 7, y - f); ctx.lineTo(x - 3, y + 1); ctx.lineTo(x, y - 1); ctx.lineTo(x + 3, y + 1); ctx.lineTo(x + 7, y - f); ctx.stroke(); } }
    } else if (open) { ctx.fillStyle = S.time === 'day' ? '#fff6c8' : '#ffd9a0'; ctx.beginPath(); ctx.arc(W * k.sun[0], hz * k.sun[1], 20, 0, TAU); ctx.fill(); }
    if (t - rainbow < 14 && S.time !== 'night') { const a = Math.min(1, (14 - (t - rainbow)) / 3) * .5; ctx.lineWidth = 5;
      ['#e8483a', '#f2a23a', '#f6e04a', '#5fc46a', '#4a9be8', '#8a6fd8'].forEach((c, i) => { ctx.strokeStyle = css(rgb(c), a); ctx.beginPath(); ctx.arc(W * .45, hz + 30, W * .34 - i * 5, PI, TAU); ctx.stroke(); }); }
    if (!open) { ctx.fillStyle = S.time === 'night' ? 'rgba(20,24,40,.5)' : 'rgba(120,130,140,.45)'; ctx.fillRect(0, 0, W, hz + 20); }
    if (R.sky && S.time !== 'night' && w !== 'rain') {
      ctx.strokeStyle = L(R.sky); ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) { const x = (i * W / 3 + t * (18 + i * 7)) % (W + 60) - 30, y = hz * (.22 + .14 * i) + Math.sin(t + i) * 6, f = Math.sin(t * 3 + i) * 3;
        ctx.beginPath(); ctx.moveTo(x - 9, y - f); ctx.quadraticCurveTo(x - 4, y - 5, x, y); ctx.quadraticCurveTo(x + 4, y - 5, x + 9, y - f); ctx.stroke(); }
    }
  }
  function roll(a1, a2, ph, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, hz + 2);
    for (let x = 0; x <= 1.01; x += .02) ctx.lineTo(x * W, hz - (Math.sin(x * 3.1 + ph) + 1) * a1 * H - (Math.sin(x * 7 + 1 + ph) + 1) * a2 * H);
    ctx.lineTo(W, hz + 2); ctx.fill();
  }
  function water(x0, x1, hgt, c1, c2) {
    const top = hz - hgt, g = ctx.createLinearGradient(0, top, 0, hz + 1); g.addColorStop(0, L(c1)); g.addColorStop(1, L(c2)); ctx.fillStyle = g; ctx.fillRect(x0, top, x1 - x0, hgt + 1);
    ctx.strokeStyle = css(lit([255, 255, 255]), .5); ctx.lineWidth = 1.3;
    for (let i = 0; i < 14; i++) { const x = x0 + ((i * 97 + t * 9 * (i % 3 + 1)) % (x1 - x0 + 20)) - 10, y = top + 3 + (i * 13) % Math.max(4, hgt - 4); if (x > x0 && x < x1 - 14) line(x, y, x + 7 + i % 4 * 3, y); }
    return top;
  }
  function acacia(x, s) {
    ctx.strokeStyle = L('#4a3524'); ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
    line(x, hz + 8, x - 3 * s, hz - 28 * s); line(x - 3 * s, hz - 28 * s, x - 20 * s, hz - 43 * s); line(x - 3 * s, hz - 28 * s, x + 16 * s, hz - 45 * s);
    ctx.fillStyle = L('#4b5a2b'); ctx.beginPath(); ell(x - 2 * s, hz - 48 * s, 40 * s, 8 * s, 0); ell(x - 20 * s, hz - 43 * s, 20 * s, 6 * s, 0); ell(x + 18 * s, hz - 50 * s, 22 * s, 6 * s, 0); ctx.fill();
  }
  function drawHerd() {
    const hd = R.herd; if (!hd) return; ctx.lineCap = 'round';
    for (const s of sc.herd) {
      if (s.z > 0 || s.vz > 0) { s.z += s.vz * .016; s.vz -= 9; if (s.z < 0) { s.z = 0; s.vz = 0; } }
      const x = s.x, y = s.y - s.z, up = s.z > 0, graze = !up && Math.sin(t * .5 + s.f) > 0, k = hd.shape;
      if (k === 'sheep') { fillE(L('#f4f1e6'), x, y - 7, 9, 6); ctx.fillStyle = L('#2c2a28'); ctx.beginPath(); dot(x + 9, y - 9 + (graze ? 5 : 0), 3.2); ctx.fill();
        ctx.strokeStyle = L('#2c2a28'); ctx.lineWidth = 1.4; line(x - 4, y - 2, x - 4, y + 2); line(x + 4, y - 2, x + 4, y + 2); }
      else if (k === 'deer') { const nk = hd.long ? 1.35 : 1; ctx.strokeStyle = css(lit(rgb(hd.c).map(v => v * .7))); ctx.lineWidth = 1.3; for (const dx of [-6, -3, 4, 7]) line(x + dx, y - 6, x + dx, y + 2);
        fillE(L(hd.c), x, y - 9, 10, 4.5); if (hd.belly) fillE(L('#f6f1e6'), x, y - 6.5, 8, 2); else { ctx.strokeStyle = L(hd.c); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 9, y - 10); ctx.quadraticCurveTo(x - 14, y - 8, x - 13, y - 1); ctx.stroke(); }
        ctx.strokeStyle = L(hd.c); ctx.lineWidth = 3; const hy = graze ? y - 2 : y - 19 * nk, hx = graze ? x + 13 : x + 11; line(x + 8, y - 10, hx, hy);
        fillE(L(hd.c), hx + 1, hy, 3, 2.2); if (hd.horn && !graze) { ctx.strokeStyle = L('#2a2018'); ctx.lineWidth = 1; line(hx, hy - 2, hx - 1, hy - 8); line(hx + 1.5, hy - 2, hx + 1.5, hy - 8); } }
      else if (k === 'crane') { ctx.strokeStyle = L('#2c2a2a'); ctx.lineWidth = 1.2; line(x - 2, y - 10, x - 2, y + 2); line(x + 2, y - 10, x + 3, y + 2);
        fillE(L('#f6f6f2'), x, y - 14, 9, 5, -.15); fillE(L('#1e1e22'), x - 8, y - 13, 4, 2.6, .4);
        ctx.strokeStyle = L('#f6f6f2'); ctx.lineWidth = 2.2; const b = graze ? 1 : 0; ctx.beginPath(); ctx.moveTo(x + 7, y - 16); ctx.quadraticCurveTo(x + 13, y - 22, x + 10 + b * 6, y - 30 + b * 22); ctx.stroke();
        ctx.fillStyle = L('#d33a2c'); ctx.beginPath(); dot(x + 10 + b * 6, y - 31 + b * 22, 1.8); ctx.fill();
        if (up) { ctx.strokeStyle = L('#f6f6f2'); ctx.lineWidth = 3; const f = Math.sin(t * 16) * 6; line(x - 2, y - 16, x - 14, y - 26 + f); line(x + 2, y - 16, x + 12, y - 28 - f); } }
      else { const dk = css(lit(rgb(hd.c).map(v => v * .75))); ctx.strokeStyle = dk; ctx.lineWidth = 2.4; for (const dx of [-9, -5, 5, 9]) line(x + dx, y - 5, x + dx, y + 2);
        fillE(L(hd.c), x - 2, y - 10, 14, 7); fillE(dk, x + 7, y - 14, 8, 8); fillE(dk, x + 14, y - 8 + (graze ? 3 : 0), 5, 5);
        if (hd.horn) { ctx.strokeStyle = L('#e9e2d0'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + 11, y - 12); ctx.quadraticCurveTo(x + 8, y - 18, x + 4, y - 19); ctx.moveTo(x + 16, y - 12); ctx.quadraticCurveTo(x + 20, y - 18, x + 24, y - 18); ctx.stroke(); } }
    }
  }
  const BACK = {
    highveld(hill) {
      poly([[.02, 0], [.09, -.13], [.26, -.13], [.34, 0], [.5, 0], [.55, -.08], [.68, -.08], [.74, 0]], hill);
      acacia(W * .86, 1); ctx.fillStyle = L('#b99a5a'); ctx.beginPath(); for (const p of [[-22, -36], [-8, -38], [10, -40], [24, -41]]) ell(W * .86 + p[0], hz + p[1], 2.6, 3.6, 0); ctx.fill();
      fillE(L('#9a5f3a'), W * .12, hz + 6, 9, 20); drawHerd();
    },
    cape(hill) {
      water(0, W * .46, H * .07, '#2a6f9a', '#5fb6c9');
      poly([[.38, 0], [.45, -.24], [.5, -.27], [.76, -.27], [.8, -.22], [.86, 0]], hill); poly([[.84, 0], [.91, -.17], [.94, -.14], [1, -.02], [1, 0]], hill);
      const p = (t - sc.cloth) / 10; if (p >= 0 && p < 1) { const a = Math.min(1, p * 5, (1 - p) * 4); ctx.fillStyle = css(lit([255, 255, 255]), .85 * a); ctx.beginPath();
        for (let i = 0; i < 12; i++) { const x = W * (.47 + i * .027), s = Math.min(1, p * 4); dot(x, hz - .27 * H + Math.sin(t * 1.5 + i) * 2, 13); dot(x + 6, hz - .27 * H + 10 * s + Math.sin(t + i * 2) * 3, 10 * s); dot(x - 3, hz - .27 * H + 22 * s * s, 7 * s); } ctx.fill(); }
      drawHerd();
    },
    mara(hill) {
      ctx.fillStyle = hill; ctx.fillRect(0, hz - H * .015, W, H * .02); poly([[.0, 0], [.1, -.05], [.3, -.04], [.4, 0]], hill);
      acacia(W * .14, .8); acacia(W * .9, 1.05); drawHerd();
      const x = W * .7, y = hz + 10, dn = t - sc.gir < 3 ? Math.min(1, (t - sc.gir) * 2, (3 - (t - sc.gir)) * 2) : 0, c = L('#d9a85a'), hx = x + 14 + dn * 16, hy = y - 62 + dn * 40;
      ctx.strokeStyle = c; ctx.lineWidth = 2.4; for (const dx of [-8, -4, 5, 9]) line(x + dx, y - 22, x + dx, y);
      fillE(c, x, y - 26, 13, 7, -.15); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 9, y - 29); ctx.quadraticCurveTo(x + 12 + dn * 8, y - 46 + dn * 10, hx, hy); ctx.stroke(); fillE(c, hx + 3, hy, 5, 3, .3);
      ctx.fillStyle = L('#8a5a2e'); ctx.beginPath(); for (const q of [[-6, -27], [0, -24], [5, -28], [-2, -30], [8, -25]]) dot(x + q[0], y + q[1], 1.8); ctx.fill();
      ctx.strokeStyle = L('#6a4426'); ctx.lineWidth = 1.2; line(hx + 1, hy - 3, hx, hy - 7); line(hx + 3, hy - 3, hx + 3, hy - 7);
    },
    cotswolds(hill, far) {
      roll(.075, .03, 0, far); roll(.035, .02, 2, hill);
      ctx.strokeStyle = far; ctx.lineWidth = 2; for (const p of [.3, .44, .62, .8]) line(p * W, hz - 2, p * W + 30, hz - H * .09);
      const x = W * .14; ctx.strokeStyle = L('#4a3a2a'); ctx.lineWidth = 5; line(x, hz + 6, x, hz - 24);
      ctx.fillStyle = L('#3d7a3a'); ctx.beginPath(); dot(x, hz - 40, 20); dot(x - 16, hz - 30, 14); dot(x + 16, hz - 30, 15); ctx.fill();
      ctx.fillStyle = L('#4f9247'); ctx.beginPath(); dot(x - 6, hz - 44, 10); dot(x + 12, hz - 36, 8); ctx.fill();
      ctx.strokeStyle = L('#a09c90'); ctx.lineWidth = 6; ctx.lineCap = 'butt'; ctx.setLineDash([10, 2]); line(0, hz + 3, W, hz + 3); ctx.setLineDash([]); ctx.lineCap = 'round';
      drawHerd();
    },
    scotland(hill, far) {
      roll(.11, .04, 1, far); roll(.055, .03, 3.4, hill);
      const top = water(0, W * .62, H * .05, '#5f7890', '#8fa6b4');
      const p = (t - sc.ness) / 4; if (p >= 0 && p < 1) { const a = Math.sin(p * PI), x = W * .2 + p * 70; ctx.fillStyle = L('#2c3a34'); ctx.beginPath();
        for (let i = 0; i < 3; i++) ctx.ellipse(x + i * 17, top + H * .03, 7, 8 * a * (1 - i * .2), 0, PI, TAU); ctx.fill();
        ctx.strokeStyle = L('#2c3a34'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 56, top + H * .03); ctx.quadraticCurveTo(x + 60, top + H * .03 - 22 * a, x + 68, top + H * .03 - 18 * a); ctx.stroke(); }
      const sx = W * .88, sy = hz - .1 * H; ctx.fillStyle = L('#2a2622'); ctx.beginPath(); ell(sx, sy - 6, 7, 3.5, 0); dot(sx + 7, sy - 12, 2.4); ctx.fill(); ctx.strokeStyle = L('#2a2622'); ctx.lineWidth = 1; line(sx - 4, sy - 3, sx - 4, sy + 2); line(sx + 4, sy - 3, sx + 4, sy + 2); line(sx + 6, sy - 14, sx + 3, sy - 20); line(sx + 8, sy - 14, sx + 11, sy - 20); line(sx + 3, sy - 20, sx + 1, sy - 22);
      drawHerd();
    },
    iceland(hill) {
      poly([[.5, 0], [.6, -.15], [.82, -.17], [1, -.11], [1, 0]], L('#dfeaf2')); poly([[.52, 0], [.62, -.09], [.8, -.1], [1, -.06], [1, 0]], hill);
      poly([[.08, 0], [.18, -.2], [.23, -.31], [.27, -.3], [.31, -.2], [.42, 0]], L('#2f3436')); poly([[.2, -.25], [.23, -.31], [.27, -.3], [.29, -.25], [.25, -.27]], L('#e9eef2'));
      ctx.strokeStyle = css(lit([255, 255, 255]), .85); ctx.lineWidth = 2.5; line(W * .92, hz - .09 * H, W * .92, hz + 2);
      if (S.time === 'night' && (S.weather === 'clear' || S.weather === 'wind')) for (let i = 0; i < 3; i++) { ctx.fillStyle = i === 1 ? 'rgba(170,110,255,.07)' : 'rgba(90,255,170,.09)';
        for (let x = 0; x < W; x += 6) { const y0 = hz * (.18 + i * .1) + Math.sin(x * .009 + t * .35 + i * 2) * hz * .1; ctx.fillRect(x, y0, 6, 46 + Math.sin(x * .03 + t * .9 + i) * 22); } }
      drawHerd();
      const gx = W * .66, e = t - sc.gey; fillE(L('#5a5652'), gx, hz + 4, 16, 5);
      if (e >= 0 && e < 2.6) spawn(4, gx, hz - 4, { c: css(lit([255, 255, 255]), .8), vy: -330 * (1 - e / 3), sp: 36, g: 380, s: 2.6, life: 1.1 });
      else if (Math.random() < .2) spawn(1, gx, hz, { c: css(lit([255, 255, 255]), .4), vy: -26, sp: 8, g: -8, s: 3, life: 1.6 });
    },
    alps(hill) {
      poly([[0, -.08], [.15, -.36], [.28, -.13], [.42, -.44], [.58, -.1], [.72, -.3], [.88, -.08], [1, -.2], [1, 0], [0, 0]], hill);
      for (const a of [[.15, -.36], [.42, -.44], [.72, -.3]]) poly([[a[0] - .032, a[1] + .075], [a[0], a[1]], [a[0] + .034, a[1] + .08], [a[0] + .012, a[1] + .055], [a[0] - .008, a[1] + .075]], L('#f2f5fb'));
      const ix = W * .285, iy = hz - .13 * H; ctx.fillStyle = L('#2a2622'); ctx.beginPath(); ell(ix, iy - 5, 6, 3, 0); dot(ix + 6, iy - 9, 2.2); ctx.fill(); ctx.strokeStyle = L('#2a2622'); ctx.lineWidth = 1; line(ix - 3, iy - 3, ix - 3, iy + 1); line(ix + 3, iy - 3, ix + 3, iy + 1); line(ix + 6, iy - 11, ix + 2, iy - 15);
      ctx.fillStyle = L('#234f3a'); ctx.beginPath();
      for (const p of [.04, .09, .29, .33, .56, .9, .95]) { const x = p * W, h = 24 + (p * 97 % 12); ctx.moveTo(x - 8, hz + 5); ctx.lineTo(x, hz + 5 - h); ctx.lineTo(x + 8, hz + 5); }
      ctx.fill();
      const cx = W * .47; ctx.fillStyle = L('#6a4a34'); ctx.fillRect(cx - 9, hz - 6, 18, 10); ctx.fillStyle = L('#3d2c22'); ctx.beginPath(); ctx.moveTo(cx - 12, hz - 5); ctx.lineTo(cx, hz - 14); ctx.lineTo(cx + 12, hz - 5); ctx.fill();
      const c = sc.cow, sw = t - c.ring < 1.2 ? Math.sin((t - c.ring) * 18) * (1.2 - (t - c.ring)) * 4 : 0;
      ctx.fillStyle = L('#8a5a3a'); ctx.beginPath(); ell(c.x, c.y - 9, 13, 7, 0); dot(c.x + 13, c.y - 13, 5); ctx.fill();
      fillE(L('#f4efe4'), c.x - 3, c.y - 9, 5, 4);
      ctx.strokeStyle = L('#3a2a20'); ctx.lineWidth = 2; line(c.x - 8, c.y - 3, c.x - 8, c.y + 3); line(c.x + 7, c.y - 3, c.x + 7, c.y + 3);
      ctx.fillStyle = L('#e8c23a'); ctx.beginPath(); dot(c.x + 12 + sw, c.y - 6, 2.6); ctx.fill();
    },
    hokkaido(hill) {
      poly([[.5, 0], [.68, -.34], [.73, -.34], [.92, 0]], hill);
      poly([[.648, -.28], [.68, -.34], [.73, -.34], [.758, -.28], [.725, -.3], [.7, -.27], [.675, -.3]], L('#f0f4fa'));
      for (let i = 0; i < 3; i++) { const p = (t * .12 + i / 3) % 1; ctx.fillStyle = css(lit([255, 255, 255]), .35 * (1 - p)); ctx.beginPath(); dot(W * .705 + p * 26, hz - .34 * H - 6 - p * 34, 5 + p * 10); ctx.fill(); }
      for (let i = 0; i < 5; i++) { ctx.fillStyle = L(i % 2 ? '#8f73cf' : '#a58ade', .8); ctx.fillRect(W * .3, hz + 2 + i * 2.2, W * .7, 1.3); }
      drawHerd();
      const tr = sc.tree, x = tr.x + Math.sin(t * 34) * tr.shake * 3; tr.shake = Math.max(0, tr.shake - .03);
      ctx.strokeStyle = L('#3a2a24'); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(tr.x - 4, hz + 22); ctx.quadraticCurveTo(tr.x - 8, hz - 10, x + 4, hz - 40); ctx.stroke();
      ctx.lineWidth = 3; line(tr.x - 4, hz - 14, x - 30, hz - 44); line(tr.x, hz - 22, x + 36, hz - 50);
      ctx.fillStyle = L('#f3a9c6'); ctx.beginPath(); dot(x + 4, hz - 62, 30); dot(x - 30, hz - 52, 22); dot(x + 38, hz - 56, 24); dot(x - 8, hz - 84, 22); dot(x + 22, hz - 82, 20); ctx.fill();
      ctx.fillStyle = L('#fbd0e0'); ctx.beginPath(); dot(x - 4, hz - 70, 16); dot(x + 30, hz - 64, 13); dot(x - 28, hz - 58, 11); ctx.fill();
      if (t > tr.next && S.weather !== 'snow') { tr.next = t + (S.weather === 'wind' ? .05 : .4); spawn(1, x + rnd(-40, 50), hz - rnd(40, 90), { c: '#f7bcd2', k: 'oval', g: 26, fl: 1, life: 6, sp: 12, s: 2.6 }); }
    },
    mongolia(hill, far) {
      roll(.05, .02, 1.2, far); roll(.022, .012, 4, hill); drawHerd();
      const x = W * .72, y = hz + 8; ctx.fillStyle = L('#f4f1e8'); ctx.fillRect(x - 20, y - 14, 40, 14); ctx.beginPath(); ctx.moveTo(x - 23, y - 13); ctx.quadraticCurveTo(x, y - 34, x + 23, y - 13); ctx.fill();
      ctx.fillStyle = L('#d9622e'); ctx.fillRect(x - 4, y - 11, 8, 11); ctx.strokeStyle = L('#c9a23a'); ctx.lineWidth = 1.2; line(x - 20, y - 9, x - 5, y - 9); line(x + 5, y - 9, x + 20, y - 9);
      for (let i = 0; i < 3; i++) { const p = (t * .2 + i / 3) % 1; ctx.fillStyle = css(lit([240, 240, 240]), .4 * (1 - p)); ctx.beginPath(); dot(x + p * 16 + wind.bias * 60 * p, y - 28 - p * 30, 3 + p * 7); ctx.fill(); }
      if (t - sc.ger < 3 && Math.random() < .12) spawn(1, x + rnd(-6, 10), y - 30, { k: 'txt', ch: '♪', c: '#ffffff', g: -24, sp: 10, vy: -18, life: 1.6, s: 14 });
    },
    plains(hill) {
      ctx.fillStyle = hill; ctx.fillRect(0, hz - H * .012, W, H * .02);
      drawHerd();
      ctx.strokeStyle = L('#6a543a'); ctx.lineWidth = 2; for (let x = 12; x < W; x += 46) line(x, hz + 10, x, hz - 1);
      ctx.lineWidth = 1; line(0, hz + 2, W, hz + 2); line(0, hz + 6, W, hz + 6);
      const m = sc.wm, cy = hz - 54; m.v += ((S.weather === 'wind' ? 5 : S.weather === 'rain' ? 2 : .5) - m.v) * .012; m.a += m.v * .016 * (calm ? .3 : 1);
      ctx.strokeStyle = L('#5c5148'); ctx.lineWidth = 2; line(m.x - 10, hz + 10, m.x, cy); line(m.x + 10, hz + 10, m.x, cy); line(m.x - 7, hz - 10, m.x + 5, hz - 26); line(m.x + 7, hz - 10, m.x - 5, hz - 26);
      line(m.x, cy, m.x - 24, cy); ctx.fillStyle = L('#8d8377'); ctx.beginPath(); ctx.moveTo(m.x - 20, cy); ctx.lineTo(m.x - 31, cy - 7); ctx.lineTo(m.x - 31, cy + 7); ctx.fill();
      ctx.strokeStyle = L('#c9c2b6'); ctx.lineWidth = 3.4; ctx.lineCap = 'butt';
      for (let i = 0; i < 8; i++) { const a = m.a + i * TAU / 8; line(m.x + Math.cos(a) * 4, cy + Math.sin(a) * 4, m.x + Math.cos(a) * 19, cy + Math.sin(a) * 19); }
      ctx.lineCap = 'round';
    },
    patagonia(hill, far) {
      poly([[.34, 0], [.4, -.2], [.44, -.16], [.48, -.42], [.51, -.3], [.54, -.5], [.58, -.28], [.62, -.36], [.67, -.14], [.76, 0]], L('#8f8a92'));
      poly([[.465, -.36], [.48, -.42], [.495, -.35]], L('#f2f5fb')); poly([[.525, -.42], [.54, -.5], [.556, -.4]], L('#f2f5fb')); poly([[.4, -.08], [.5, -.16], [.62, -.13], [.7, -.06], [.72, 0], [.38, 0]], L('#e4eef4'));
      roll(.03, .02, 2.2, far); water(W * .3, W * .82, H * .035, '#3fa6b4', '#7fd6cf'); drawHerd();
      const c = sc.con; c.x = W * .5 + Math.cos(t * .25) * W * .32; c.y = hz * .34 + Math.sin(t * .5) * hz * .16; const tl = Math.sin(t * .25) * .25;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(tl); ctx.strokeStyle = L('#1e1c1e'); ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-24, -3); ctx.quadraticCurveTo(-10, 2, 0, 0); ctx.quadraticCurveTo(10, 2, 24, -3); ctx.stroke();
      ctx.lineWidth = 1.2; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) line(s * (24 - i * 2), -3 + i, s * (28 - i * 2), -6 + i * 2); fillE(L('#f2f2f2'), 0, -1.5, 2.2, 1.6); ctx.restore();
    },
    rottnest() {
      const top = water(0, W, H * .11, '#2a7fa6', '#6fd0cf');
      const d = sc.dol; if (t > d.next && S.weather !== 'snow') { d.t0 = t; d.x = rnd(.1, .6) * W; d.next = t + rnd(7, 13); }
      const dp = (t - d.t0) / 1.1; if (dp >= 0 && dp < 1) { const dx = d.x + dp * 56, dy = top + 16 - Math.sin(dp * PI) * 24, ro = -Math.cos(dp * PI) * .9;
        ctx.save(); ctx.translate(dx, dy); ctx.rotate(ro); fillE(L('#5d6f80'), 0, 0, 12, 4); ctx.beginPath(); ctx.moveTo(-2, -3); ctx.lineTo(-5, -9); ctx.lineTo(3, -3); ctx.fill(); ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-16, -4); ctx.lineTo(-16, 4); ctx.fill(); ctx.restore();
        if (dp < .08 || dp > .92) spawn(1, dx, top + 16, { c: 'rgba(255,255,255,.9)', sp: 50, vy: -70, g: 300, s: 1.5, life: .5 }); }
      poly([[.68, 0], [.75, -.045], [.9, -.055], [1, -.03], [1, .01], [.68, .01]], L('#c9c08a'));
      const l = sc.lh, by = hz - H * .05, on = S.time === 'night' || t < l.on;
      if (on) { const a = PI + Math.sin(t * .7) * 1.15, lx = l.x, ly = by - 36; ctx.fillStyle = 'rgba(255,244,180,' + (S.time === 'night' ? .2 : .32) + ')';
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(a - .1) * W, ly + Math.sin(a - .1) * W); ctx.lineTo(lx + Math.cos(a + .1) * W, ly + Math.sin(a + .1) * W); ctx.fill(); }
      ctx.fillStyle = L('#f6f4ee'); ctx.beginPath(); ctx.moveTo(l.x - 5, by); ctx.lineTo(l.x - 3.5, by - 32); ctx.lineTo(l.x + 3.5, by - 32); ctx.lineTo(l.x + 5, by); ctx.fill();
      ctx.fillStyle = L('#c8443a'); ctx.fillRect(l.x - 4.4, by - 20, 8.8, 5);
      ctx.fillStyle = on ? '#fff3a8' : L('#40464c'); ctx.beginPath(); dot(l.x, by - 36, 4); ctx.fill();
    }
  };
  function drawGround() {
    const k = SKY[S.time], hill = css(mix(lit(mix(rgb(R.g[2]), [70, 90, 120], .5)), rgb(k.bot), .35)), far = css(mix(lit(mix(rgb(R.g[1]), [90, 110, 140], .5)), rgb(k.bot), .5));
    const base = mix(rgb(R.g[2]).map(v => v * .85), rgb(R.soil), R.bare), g = ctx.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, css(mix(lit(base), rgb(k.bot), pv.top ? 0 : .3))); g.addColorStop(1, css(lit(base.map(v => v * .9)))); ctx.fillStyle = g; ctx.fillRect(0, hz, W, H - hz);
    if (snowLvl > 0) { ctx.fillStyle = css(lit([240, 244, 250]), snowLvl * .6); ctx.fillRect(0, hz, W, H - hz); }
    if (!DBG.noBack && !pv.top) { ctx.save(); ctx.translate(0, hz); ctx.scale(1, pv.bs); ctx.translate(0, -hz); BACK[S.region](hill, far); ctx.restore(); }
    if (S.time !== 'night' && (S.weather === 'clear' || S.weather === 'wind')) { ctx.fillStyle = 'rgba(0,10,20,.09)';
      for (const c of sc.clouds) { c.x = (c.x + (8 + wind.bias * 90) * .016 + c.w) % (W + c.w * 2) - c.w; ctx.beginPath(); ell(c.x, hz + (H - hz) * c.y, c.w, 26 + c.y * 30, 0); ctx.fill(); } }
  }

  /* ---------- grass ---------- */
  function cut(b) {
    b.len = .25; b.regrow = t + rnd(4, 7); b.flat = 0; stat.cut++; stat.xp += .05; lastCut = { x: b.x, t };
    if (Math.random() < .3) spawn(1, b.x, b.y - b.h * .5, { c: pal[b.r][b.sh], k: 'line', vy: -120, sp: 90, s: 3 + b.f * 4, life: .9 });
    if (b.fl && b.fl.c) spawn(7, b.tx, b.ty, { c: css(lit(rgb(b.fl.c))), k: 'oval', vy: -90, sp: 80, g: 160, fl: .6, s: 2.6, life: 1.6 });
    if (b.r >= PR && Math.random() < .012) { spawn(1, b.x, b.y - 2, { k: 'bug', c: '#1c1a18', g: 0, vx: pick([-1, 1]) * 90, sp: 0, life: 2.4, s: 2.6 }); meet('beetle'); sayOnce('beetle', 8, 'A beetle scuttles out from under the clippings.'); }
    if (Math.random() < 1 / 400) { badge('b-clover'); stat.xp += 10; say('A four-leaf clover, down among the clippings. +10 XP'); }
    if (stat.cut >= 300) badge('b-mow');
  }
  function brushed(b) {
    stat.brush++; rs().brush++; stat.xp += .02;
    if (S.time === 'night' && S.weather === 'rain') badge('b-vamp');
    const k = b.fl && b.fl.k;
    if (k === 'puff' && !b.gone) { b.gone = true; b.regrow = t + 9; stamp(); say('The dandelion clock comes apart and its seeds ride the wind.');
      spawn(14, b.tx, b.ty, { c: css(lit([255, 255, 255]), .9), k: 'seed', vy: -30, sp: 30, g: -6, fl: 1.4, s: 1.6, life: 5 }); }
    else if ((k === 'plume' || k === 'tuft' || k === 'thistle') && Math.random() < .5) spawn(2, b.tx, b.ty, { c: css(lit([255, 252, 235]), .8), k: 'seed', vy: -20, sp: 22, g: -4, fl: 1.2, s: 1.2, life: 3.5 });
    else if (k === 'poppy' && ptr.sp > 14 && Math.random() < .5) spawn(1, b.tx, b.ty, { c: L(b.fl.c), k: 'oval', sp: 40, g: 120, fl: .7, s: 3.4, life: 1.8 });
    else if (!k && b.kind && Math.random() < .12) spawn(1, b.tx, b.ty, { c: L(R.seedCol, .9), k: 'oval', sp: 26, vy: -20, g: 60, fl: .8, s: 1.6, life: 1.8 });
    if (snowLvl > .2 && b.shook < t) { b.shook = t + 9; if (Math.random() < .25) spawn(1, b.tx, b.ty, { c: css(lit([255, 255, 255])), sp: 40, vy: -40, g: 200, s: 1.8, life: .8 }); }
    else if ((S.weather === 'rain' || S.time === 'dawn') && Math.random() < .14) spawn(1, b.tx, b.ty, { c: 'rgba(210,235,255,.9)', sp: 50, vy: -90, g: 420, s: 1.4, life: .7 });
  }
  function sprout() {
    let r = 2; for (let i = 2; i < NR - 1; i++) if (Math.abs(rowY[i] - ptr.y - 14) < Math.abs(rowY[r] - ptr.y - 14)) r = i;
    const b = flowerAt(ptr.x + rnd(-16, 16), r, pick(R.flowers)); b.len = .04; b.regrow = t; rows[r].push(b); blades.push(b); if (b.fl.k !== 'puff' && r >= 3) blooms.push(b);
    stat.grown++; rs().grown++; stat.xp += 3; if (stat.grown >= 10) badge('b-garden'); sayOnce('sprout', 5, 'Something pushes up through the wet grass where you watered.');
  }
  function stepBlades(dt) {
    const k = Math.min(1, dt * 60), k2 = Math.min(1, dt * 120), halfFar = fpsAvg > 50, kS = .14 * R.stiff, decay = Math.pow(.3, dt), fdecay = Math.pow(.74, dt), wake = clamp(ptr.vxs * .05, -.9, .9), petOn = pet.sink < .5 && pet.st !== 'pounce' && pet.st !== 'sleep', tool = S.tool;
    if (S.weather === 'rain') for (let i = 0; i < 12; i++) pick(blades).v += rnd(.05, .16);
    for (const b of blades) {
      if (b.lod > lodCut && !b.fl) continue;
      if (halfFar && b.r < 3 && ((frameN + b.r) & 1)) continue;
      const kk = halfFar && b.r < 3 ? k2 : k, env = .55 + .9 * Math.pow(Math.max(0, Math.sin(b.x * .0028 - t * wind.sp * .55 + b.r * .25)), 2);
      let target = b.curl + ((Math.sin(b.x * .006 - t * wind.sp + b.r * .4) * .6 + Math.sin(b.x * .017 - t * wind.sp * 1.7 + 1.3) * .4) * wind.amp + wind.bias) * env + Math.sin(t * 7 + b.ph) * wind.amp * .14, f = 0;
      if (ptr.on) {
        const dx = b.x - ptr.x, dy = (b.y - b.h * .5) - ptr.y, rad = 44 + b.f * 30, d = Math.hypot(dx, dy * 1.15);
        if (d < rad) { f = 1 - d / rad; const p = ((dx >= 0 ? 1 : -1) * .85 + wake) * f; if (Math.abs(p) > Math.abs(b.press)) b.press = p;
          if (ptr.down && f > .3) {
            if (tool === 'shears') { if (f > .35 && b.len > .5) cut(b); }
            else if (tool === 'hand') { if (f > b.flat) { b.flat = f; b.fdir = Math.abs(ptr.vxs) > 1 ? Math.sign(ptr.vxs) : (dx >= 0 ? 1 : -1); } }
            else { b.vig = Math.min(1.4, b.vig + dt * .6); if (b.len < 1) b.len = Math.min(1, b.len + dt * 1.6); } } }
      }
      if (petOn && (b.r === PR || b.r === PR + 1)) { const dx = b.x - pet.x; if (dx > -28 && dx < 28) { const p = (dx >= 0 ? 1 : -1) * (1 - Math.abs(dx) / 28) * .7; if (Math.abs(p) > Math.abs(b.press)) b.press = p; } }
      target += b.press + b.fdir * b.flat * 1.2; b.press *= decay; b.flat *= fdecay; b.vig += (1 - b.vig) * dt * .03;
      if (f > .3 && !b.hot) { b.hot = true; brushed(b); } else if (f === 0) b.hot = false;
      b.v += ((target - b.a) * kS - b.v * .2) * kk; b.a += b.v * kk;
      b.v2 += ((b.a - b.a2) * .2 - b.v2 * .24) * kk; b.a2 += b.v2 * kk;
      if (b.len < 1 && t > b.regrow) b.len = Math.min(1, b.len + dt * .4);
      if (b.gone && t > b.regrow) b.gone = false;
      b.ds = b.len < .97 || b.flat > .35 ? 4 : Math.min(4, b.sh + (Math.abs(b.a - b.curl) > .26 ? 1 : 0) + (b.vig > 1.15 ? 1 : 0));
      const Ln = b.h * b.len * b.vig, at = b.at = b.a2 * 1.55 + (b.a2 - b.a) * .9 + b.arch * b.len;
      b.mx = b.x + Math.sin(b.a) * Ln * .55; b.my = b.y - Math.cos(b.a) * Ln * .55; b.tx = b.mx + Math.sin(at) * Ln * .5; b.ty = b.my - Math.cos(at) * Ln * .5;
    }
  }
  function drawHead(b) {
    const d = b.fl, Ln = b.h * b.len, tx = b.tx, ty = b.ty, s = .5 + .8 * b.f, k = d.k;
    if (b.r < 3) { ctx.fillStyle = L(d.c || '#ffffff'); ctx.beginPath(); dot(tx, ty, (d.r ? d.r * .5 : 2.6) * s); ctx.fill(); return; }
    const ux = (b.mx - tx) / (Ln * .5 || 1), uy = (b.my - ty) / (Ln * .5 || 1);
    if (k === 'spike') { ctx.fillStyle = L(d.c); ctx.beginPath(); for (let i = 0; i < 9; i++) dot(tx + ux * Ln * i * .055 + (i % 2 ? 1 : -1) * s * .8, ty + uy * Ln * i * .055, (1 + i * .28) * s); ctx.fill(); return; }
    if (k === 'puff') {
      if (b.gone) { ctx.fillStyle = L('#d9d2a0'); ctx.beginPath(); dot(tx, ty, 1.6 * s); ctx.fill(); return; }
      ctx.fillStyle = css(lit([255, 255, 255]), .5); ctx.beginPath(); dot(tx, ty, 6.5 * s); ctx.fill();
      ctx.strokeStyle = css(lit([255, 255, 255]), .8); ctx.lineWidth = .8; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10; ctx.moveTo(tx, ty); ctx.lineTo(tx + Math.cos(a) * 6.5 * s, ty + Math.sin(a) * 6.5 * s); } ctx.stroke(); return;
    }
    if (k === 'plume') { const a = Math.atan2(-ux, uy) + b.v2 * 3; ctx.fillStyle = L(d.c, .92); ctx.beginPath(); ell(tx + Math.sin(a) * 9 * s, ty - Math.cos(a) * 9 * s, 12 * s, 3.4 * s, a - PI / 2); ctx.fill();
      ctx.fillStyle = css(lit(mix(rgb(d.c), [255, 255, 255], .5)), .7); ctx.beginPath(); ell(tx + Math.sin(a) * 11 * s, ty - Math.cos(a) * 11 * s, 8 * s, 1.6 * s, a - PI / 2); ctx.fill(); return; }
    if (k === 'bell') { ctx.fillStyle = L(d.c); ctx.beginPath(); const side = b.arch >= 0 ? 1 : -1; for (let i = 0; i < 4; i++) ell(tx + ux * Ln * i * .09 + side * 2.6 * s, ty + uy * Ln * i * .09 + 3 * s, 2 * s, 3.2 * s, side * .3 + b.v2 * 4); ctx.fill(); return; }
    if (k === 'umbel') { ctx.strokeStyle = pal[b.r][1]; ctx.lineWidth = .9; ctx.beginPath(); const pts = [];
      for (let i = 0; i < 6; i++) { const a = -PI * .88 + i * PI * .76 / 5 + b.a2 * .5, px = tx + Math.cos(a) * 8 * s, py = ty + Math.sin(a) * 8 * s; ctx.moveTo(tx, ty); ctx.lineTo(px, py); pts.push([px, py]); } ctx.stroke();
      ctx.fillStyle = L(d.c); ctx.beginPath(); for (const p of pts) { dot(p[0], p[1], 2.7 * s); dot(p[0] + 2 * s, p[1] - 1.5 * s, 1.8 * s); } ctx.fill(); return; }
    if (k === 'poppy') { ctx.fillStyle = L(d.c); ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + b.ph; dot(tx + Math.cos(a) * 3 * s, ty + Math.sin(a) * 3 * s, 4.4 * s); } ctx.fill(); ctx.fillStyle = L('#1e1a1a'); ctx.beginPath(); dot(tx, ty, 2 * s); ctx.fill(); return; }
    if (k === 'thistle') { fillE(pal[b.r][1], tx, ty, 3.4 * s, 4 * s); ctx.strokeStyle = L(d.c); ctx.lineWidth = 1.3 * s; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = -PI * .85 + i * PI * .7 / 7; ctx.moveTo(tx, ty - 3 * s); ctx.lineTo(tx + Math.cos(a) * 6 * s, ty - 3 * s + Math.sin(a) * 6 * s); } ctx.stroke(); return; }
    if (k === 'tuft') { ctx.fillStyle = L(d.c, .95); ctx.beginPath(); dot(tx, ty, 3.2 * s); dot(tx + 2.4 * s, ty + 1.6 * s, 2.4 * s); dot(tx - 2.2 * s, ty + 1.8 * s, 2.2 * s); ctx.fill(); return; }
    const r = d.r * s, ox = false ? clamp((ptr.x - tx) / 160, -1, 1) * r * .3 : 0, oy = false ? clamp((ptr.y - ty) / 160, -1, 1) * r * .25 : 0;
    ctx.fillStyle = L(d.c); ctx.beginPath();
    for (let i = 0; i < d.n; i++) { const a = d.droop ? PI * .1 + i * PI * .8 / (d.n - 1) : d.cup ? -PI * 1.08 + i * PI * 1.16 / (d.n - 1) : i * TAU / d.n + b.ph; ell(tx + Math.cos(a) * r * .7, ty + Math.sin(a) * r * .7, r * .55 * (d.pl || 1), r * .26, a); }
    ctx.fill(); ctx.fillStyle = L(d.c2); ctx.beginPath(); if (d.droop) ell(tx, ty - r * .2, r * .34, r * .5, 0); else if (d.cup) ell(tx, ty - r * .15, r * .5, r * .42, 0); else dot(tx + ox, ty + oy, r * (d.face ? .5 : .36)); ctx.fill();
  }
  function drawProp(p) {
    const y = rowY[p.r], s = p.s, x = p.x;
    if (p.k === 'rock') { ctx.fillStyle = L(p.dark ? '#3a3a3e' : '#8d8a84'); ctx.beginPath(); ctx.moveTo(x - 20 * s, y + 3); ctx.quadraticCurveTo(x - 18 * s, y - 16 * s, x - 2 * s, y - 18 * s); ctx.quadraticCurveTo(x + 18 * s, y - 15 * s, x + 21 * s, y + 3); ctx.fill();
      fillE(L(p.dark ? '#55555a' : '#a5a29b'), x - 4 * s, y - 11 * s, 9 * s, 4 * s, -.2); if (p.lichen || p.dark) { ctx.fillStyle = L(p.dark ? '#8fb84a' : '#d9c64a'); ctx.beginPath(); dot(x + 7 * s, y - 8 * s, 2.6 * s); dot(x - 10 * s, y - 5 * s, 2 * s); dot(x + 2 * s, y - 14 * s, 1.6 * s); ctx.fill(); } }
    else if (p.k === 'shell') { fillE(L('#f4e6d6'), x, y - 2, 4 * s, 3 * s); ctx.strokeStyle = L('#d9a48a'); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y - 2, 2 * s, 0, 4.4); ctx.stroke(); }
    else if (p.k === 'rosette') { const n = p.fern ? 7 : 8, len = (p.low ? 11 : p.fern ? 30 : 24) * s, near = ptr.on && Math.abs(ptr.x - x) < 30 && Math.abs(ptr.y - (y - len * .5)) < 30, sway = Math.sin(t * 1.4 + p.seed) * .05 + (near ? Math.sin(t * 26) * .08 : 0) + wind.bias * .3;
      ctx.fillStyle = L(p.c);
      for (let i = 0; i < n; i++) { const a = -PI * .92 + i * PI * .84 / (n - 1) + sway, ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len * (p.fern ? .8 : 1), w = (p.fern ? 3.4 : p.low ? 2.6 : 4.2) * s;
        ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x + Math.cos(a) * len * .5 - w, y + Math.sin(a) * len * .7, ex, ey); ctx.quadraticCurveTo(x + Math.cos(a) * len * .5 + w, y + Math.sin(a) * len * .7, x + w, y); ctx.fill(); }
      if (p.c2 && !p.low) { ctx.strokeStyle = L(p.c); ctx.lineWidth = 1.6 * s; line(x, y, x + sway * 30, y - len * 1.7); ctx.fillStyle = L(p.c2); ctx.beginPath(); for (let i = 0; i < 7; i++) dot(x + sway * 30 + (i % 2 ? 1.4 : -1.4) * s, y - len * 1.7 + i * 2.6 * s, (1.4 + i * .28) * s); ctx.fill(); }
      else if (p.c2) { ctx.fillStyle = L(p.c2); ctx.beginPath(); for (let i = 0; i < n; i += 2) { const a = -PI * .92 + i * PI * .84 / (n - 1); dot(x + Math.cos(a) * len, y + Math.sin(a) * len, 1.8 * s); } ctx.fill(); } }
    else if (p.k === 'shroom') { const wet = S.weather === 'rain' || (ptr.down && S.tool === 'water' && Math.abs(ptr.x - x) < 50); p.g = clamp(p.g + (wet ? .008 : -.003), 0, 1); if (p.g < .05) return;
      const hgt = 16 * s * p.g, cy = y - hgt;
      if (ptr.on && p.g > .6 && Math.hypot(ptr.x - x, ptr.y - cy) < 14 * s + 4 && t - p.wob > 1) { p.wob = t; spawn(8, x, cy, { c: 'rgba(240,230,200,.7)', sp: 26, vy: -30, g: -4, fl: 1, s: 1.1, life: 2.2 }); sayOnce('shroom', 6, 'The mushroom wobbles and puffs out a little cloud of spores.'); }
      const wv = t - p.wob < 1 ? Math.sin((t - p.wob) * 22) * (1 - (t - p.wob)) * .25 : 0;
      fillE(L('#f1e8d6'), x, y - hgt * .5, 2.6 * s, hgt * .5); ctx.fillStyle = L(p.c); ctx.beginPath(); ctx.ellipse(x, cy, 9 * s * p.g * (1 + wv), 6.5 * s * p.g * (1 - wv), 0, PI, TAU); ctx.fill();
      if (p.spots) { ctx.fillStyle = L('#fbf7ee'); ctx.beginPath(); dot(x - 3 * s, cy - 3 * s * p.g, 1.3 * s); dot(x + 3.5 * s, cy - 2.4 * s * p.g, 1.1 * s); dot(x + .5 * s, cy - 4.6 * s * p.g, 1 * s); ctx.fill(); } }
  }
  function bladePath(c, b) {
    const tw = b.len < .95 ? b.w * .7 : 0, w = b.w;
    if (DBG.lines) { c.moveTo(b.x - w, b.y); c.lineTo(b.mx - w * .7, b.my); c.lineTo(b.tx - tw, b.ty); c.lineTo(b.tx + tw, b.ty); c.lineTo(b.mx + w * .7, b.my); c.lineTo(b.x + w, b.y); return; }
    c.moveTo(b.x - w, b.y); c.quadraticCurveTo(b.mx - w * .95, b.my, b.tx - tw, b.ty); c.lineTo(b.tx + tw, b.ty); c.quadraticCurveTo(b.mx + w * .95, b.my, b.x + w, b.y);
  }
  function drawRow(r, L) {
    if (DBG.noRows) return;
    const row = rows[r], A = atl[r], S2 = seedS[r], hs = heads[r], LS = leafS[r], DS = dotS[r], hw = A.cw / 2, ax0 = A.c.x, ay0 = A.c.y, snow = snowLvl > .15;
    for (const b of row) {
      const fl = b.fl; if (!fl && b.lod > lodCut) continue;
      const sx = (fl ? .5 : 1) * b.w / A.wN, sy = b.h * b.len * b.vig / A.hN, ca = Math.cos(b.a), sa = Math.sin(b.a), ct = Math.cos(b.at), st = Math.sin(b.at), u = ax0 + (fl ? 1 : b.ds) * A.sw;
      q(L, u, ay0, A.sw, A.sL, -hw, 1 - A.chL, A.cw, A.chL, sx * ca, sx * sa, -sy * sa, sy * ca, b.x, b.y);
      q(L, u, ay0 + A.sL, A.sw, A.sU, -hw, 1 + A.pad - A.chU, A.cw, A.chU, sx * ct, sx * st, -sy * st, sy * ct, b.mx, b.my);
      if (fl) continue;
      if (b.kind && b.len > .9) q(L, S2.c.x, S2.c.y, S2.c.w, S2.c.h, -S2.ax, -S2.ay, S2.w, S2.h, ct, st, -st, ct, b.tx, b.ty);
      if (snow && (b.sh & 1) && b.len > .9 && b.shook < t) { const rr = (.8 + 1.7 * b.f) * snowLvl; q(L, WD.x, WD.y, WD.w, WD.h, -rr, -rr, rr * 2, rr * 2, 1, 0, 0, 1, b.tx, b.ty); }
    }
    if (!DBG.noFl) for (const b of row) {
      const d = b.fl; if (!d) continue;
      if (r >= 5 && !d.low && b.len > .5) { const ca = Math.cos(b.a), sa = Math.sin(b.a); q(L, LS.c.x, LS.c.y, LS.c.w, LS.c.h, -LS.ax, -LS.ay, LS.w, LS.h, ca, sa, -sa, ca, b.x + (b.mx - b.x) * .7, b.y + (b.my - b.y) * .7); }
      if (b.len < .9 || b.gone) { if (b.gone || b.len > .3) { const rr = 1.6 * (.5 + .8 * b.f); q(L, DS.x, DS.y, DS.w, DS.h, -rr, -rr, rr * 2, rr * 2, 1, 0, 0, 1, b.tx, b.ty); } continue; }
      const hd = hs[b.fi]; let ang = Math.atan2(b.tx - b.mx, b.my - b.ty);
      if (d.spin) ang += b.ph; else if (d.k === 'plume') ang += b.v2 * 3;
      if (d.face && ptr.on) ang += clamp((ptr.x - b.tx) / 260, -.6, .6);
      const cs = Math.cos(ang), sn = Math.sin(ang), m = d.k === 'bell' && b.arch < 0 ? -1 : 1;
      q(L, hd.c.x, hd.c.y, hd.c.w, hd.c.h, -hd.rad, -hd.rad, hd.rad * 2, hd.rad * 2, cs * m * pv.hd, sn * m * pv.hd, -sn * pv.hd, cs * pv.hd, b.tx, b.ty);
    }
    if (!L.gl) { const k = cv.width / W; ctx.setTransform(k, 0, 0, k, 0, 0); }
  }
  function thatch() {
    if (R.bare >= .8) return;
    if (pv.top) { ctx.fillStyle = css(palD[4], (1 - R.bare) * .5); ctx.fillRect(0, 0, W, H); return; }
    for (let r = 0; r < NR - 1; r++) { const y = rowY[r], y1 = Math.min(H, rowY[r + 1]) + 6, g = ctx.createLinearGradient(0, y - 6, 0, y1); g.addColorStop(0, css(palD[r], 0)); g.addColorStop(.35, css(palD[r], (1 - R.bare) * .55)); g.addColorStop(1, css(palD[r], (1 - R.bare) * .3)); ctx.fillStyle = g; ctx.fillRect(0, y - 6, W, y1 - y + 6); }
  }
  function rowProps(r) { if (DBG.noProps) return; for (const p of props) if (p.r === r) drawProp(p); }
  function bokeh() {
    if (!bctx || DBG.noBok || pv.top) return; const bh = 180; bctx.setTransform(.5, 0, 0, .5, 0, -(H - bh) * .5); bctx.clearRect(0, H - bh, W, bh); bctx.fillStyle = css(palD[NR - 1].map(v => v * 1.25)); bctx.beginPath(); for (const b of rows[NR - 1]) bladePath(bctx, b); bctx.fill();
    ctx.globalAlpha = .55; ctx.drawImage(bok, 0, H - bh, W, bh); ctx.globalAlpha = 1;
  }

  /* ---------- the resident animal ---------- */
  function emote(ch, dur) { pet.em = ch; pet.emT = t + (dur || 1.3); }
  function setSt(s, dur) { pet.st = s; pet.until = t + (dur || 0); pet.t0 = t; }
  function pounce(x) { pet.px0 = pet.x; pet.px1 = clamp(x, 24, W - 24); pet.dir = pet.px1 >= pet.x ? 1 : -1; pet.vx = 0; setSt('pounce'); pet.cool = t + 1.6; }
  function startle() {
    const n = R.pet; pet.vx = 0; pet.cool = t + 3;
    if (R.startle === 'burrow') {
      if (R.yip) { setSt('yip', .5); pet.vz = 260; emote('!', .6); say('The prairie dog throws its paws up, yips, and drops down its burrow.'); }
      else { setSt('alert', .45); emote('!', .6); say(R.startleLine || 'The ' + n + ' snaps upright, then dives down a burrow.'); }
    } else if (R.startle === 'curl') { setSt('curl', 2.6); pet.vx = (pet.x > ptr.x ? 1 : -1) * 70; say('The ' + n + ' curls into a ball. Nudge it and it rolls.'); }
    else if (R.startle === 'pounce') { pounce(ptr.x); say('The ' + n + ' pounces on the spot you just touched.'); }
    else if (R.startle === 'bound') { setSt('bound', 1.1); pet.vx = (pet.x > ptr.x ? 1 : -1) * 250; pet.dir = Math.sign(pet.vx); emote('!', .5); say('The ' + n + ' bounds away in three long hops, then turns to watch you.'); }
    else { emote('♥'); pet.cool = t + 7; say('Nothing scares a quokka. It hops over to say hello.'); }
  }
  function petIt() {
    const n = R.pet, was = pet.st, before = trustLvl();
    trust[S.region] = (trust[S.region] || 0) + 1; const lvl = trustLvl();
    stat.pet++; stat.xp += 5; badge('b-friend'); meet(n);
    pet.rot = 0; pet.vx = 0; pet.awake = t + 8; setSt('loved', 1.5); pet.hold = true; pet.holdT = t; pet.nextHeart = t + .8;
    for (let i = 0; i <= lvl; i++) hearts.push({ x: pet.x - 16 + i * 11, y: rowY[PR] - 62 - (i % 2) * 6, t: t + i * .1 });
    if (was === 'sleep') { emote('?'); say('The ' + n + ' wakes with a yawn and lets you pet it.'); }
    else if (was === 'curl') say('The ' + n + ' unrolls just enough to peek at you, one eye first.');
    else if (lvl > before) { emote('♪', 1.8); say('The ' + n + ' trusts you more now. Trust level: ' + TRUST[lvl] + '.'); }
    else if (lvl === 0) { pet.x -= pet.dir * 6; emote('?'); say('The ' + n + ' flinches, then leans into your hand.'); }
    else if (lvl === 1) say('The ' + n + ' wiggles and closes its eyes.');
    else if (lvl === 2) { pet.vz = 230; say('The ' + n + ' hops on the spot.'); }
    else { pet.spin = t; say('The ' + n + ' does a happy roll.'); }
    if (lvl === 3 && Math.random() < .35) { stat.xp += 10; spawn(1, pet.x + pet.dir * 22, rowY[PR] - 8, { c: '#ffe27a', sp: 10, vy: -120, g: 300, s: 3.2, life: 1.4 }); say('The ' + n + ' drops a shiny seed at your feet. +10 XP'); }
  }
  function soak() {
    const n = R.pet, gy = rowY[PR]; pet.vx = 0; spawn(10, pet.x, gy - 30, { c: 'rgba(210,235,255,.9)', sp: 120, g: 300, s: 1.5, life: .6 });
    if (R.startle === 'friendly' || R.startle === 'pounce') { setSt('loved', 1.2); pet.vz = 230; pet.cool = t + 2.5; stat.xp += 2; hearts.push({ x: pet.x, y: gy - 62, t }); say('The ' + n + ' snaps at the spray and bounces through it. Again.'); }
    else if (R.startle === 'curl') { setSt('curl', 2.2); pet.cool = t + 4; say('The ' + n + ' rolls up tight and waits for the rain to stop.'); }
    else { setSt('grumpy', 1.6); emote('!', 1); pet.cool = t + 5; say('The ' + n + ' shakes itself dry and gives you a look.'); }
  }
  function stepPet(dt) {
    const gy = rowY[PR], d = Math.hypot(ptr.x - pet.x, ptr.y - (gy - 28)), lvl = trustLvl(), n = R.pet, asleep = S.time === 'night' && t > pet.awake;
    switch (pet.st) {
      case 'loved':
        if (pet.hold && ptr.held && t - pet.holdT > .6) { pet.until = t + .5;
          if (t > pet.nextHeart) { pet.nextHeart = t + .3; stat.xp += 1; hearts.push({ x: pet.x + rnd(-16, 16), y: gy - 62, t });
            if (!pet.said) { pet.said = true; say('You scratch behind its ears. The ' + n + ' kicks a back leg: that is the spot.'); } } }
        if (t > pet.until) setSt('idle'); break;
      case 'grumpy': if (t > pet.until) setSt('idle'); break;
      case 'yip': case 'alert': if (t > pet.until) setSt('down', 2.2); break;
      case 'down': pet.sink = Math.min(1, pet.sink + dt * 4);
        if (t > pet.until) { pet.x = pick(burrows.filter(b => Math.abs(b - pet.x) > 60)); pet.tx = pet.x; setSt('up'); } break;
      case 'up': pet.sink = Math.max(0, pet.sink - dt * 3); if (pet.sink === 0) { setSt('idle'); emote('?'); pet.pause = t + 2; say('The ' + n + ' pops up somewhere else and checks the coast is clear.'); } break;
      case 'bound': pet.x = clamp(pet.x + pet.vx * dt, 24, W - 24); if (pet.z === 0 && pet.vz === 0) pet.vz = 300;
        if (t > pet.until) { pet.vx = 0; pet.tx = pet.x; pet.dir = ptr.x > pet.x ? 1 : -1; setSt('idle'); pet.pause = t + 3; emote('?'); } break;
      case 'curl':
        if (ptr.on && d < 32) { pet.vx += (pet.x > ptr.x ? 1 : -1) * 520 * dt; pet.until = Math.max(pet.until, t + 1.6); }
        pet.vx *= Math.pow(.25, dt); pet.rot += pet.vx * dt / 16; pet.x = clamp(pet.x + pet.vx * dt, 24, W - 24);
        if (t > pet.until && Math.abs(pet.vx) < 10) { pet.vx = 0; pet.rot = 0; pet.tx = pet.x; setSt('idle'); emote('?'); say('The ' + n + ' uncurls and sniffs the air.'); } break;
      case 'pounce': { const p = (t - pet.t0) / .55;
        if (p >= 1) { pet.z = 0; pet.x = pet.tx = pet.px1; setSt('idle'); emote('♪'); pet.pause = t + 1.5; spawn(6, pet.x, gy - 6, { c: pal[PR][2], k: 'line', vy: -110, sp: 90, s: 5, life: .8 });
          for (const b of blades) { const dx = b.x - pet.x; if (b.r >= PR - 1 && dx > -70 && dx < 70) b.v += Math.sign(dx) * .4 * (1 - Math.abs(dx) / 70); } }
        else { pet.x = pet.px0 + (pet.px1 - pet.px0) * p; pet.z = Math.sin(p * PI) * 58; } break; }
      case 'sleep': if (!asleep) setSt('idle'); break;
    }
    if (pet.st === 'idle' || pet.st === 'walk') {
      if (asleep) { setSt('sleep'); pet.vx = 0; }
      else if (ptr.on && ptr.sp > 18 && d < 105 && t > pet.cool) startle();
      else if (ptr.down && S.tool === 'water' && d < 60 && t > pet.cool) soak();
      else if (t - lastCut.t < .3 && Math.abs(lastCut.x - pet.x) < 95 && t > pet.cool) {
        if (R.startle === 'pounce') { pounce(lastCut.x); say('The ' + n + ' attacks the flying clippings.'); }
        else { pet.vx = 0; pet.dir = pet.x > lastCut.x ? 1 : -1; setSt('grumpy', 2.2); emote('…', 2); pet.cool = t + 4; say('The ' + n + ' turns its back. It liked that grass.'); }
      } else {
        let goal = null, speed = 46; const shy = S.tool === 'shears' && R.startle !== 'friendly' && ptr.on;
        if (shy && d < 150) { pet.wary = t + .4;
          if (R.startle === 'pounce') { pet.dir = ptr.x > pet.x ? 1 : -1; sayOnce('shears', 12, 'The ' + n + ' drops into a crouch and watches the shears. Cut something and see what happens.'); }
          else { goal = clamp(pet.x + (pet.x > ptr.x ? 90 : -90), 24, W - 24); speed = 66; sayOnce('shears', 12, 'The ' + n + ' eyes the shears and backs off. It will not come close while you hold them.'); } }
        else if (shy) { /* keeps its distance */ }
        else if (ptr.on && S.tool === 'water' && !ptr.down && lvl >= 1 && lvl < 2 && d < 300) { goal = ptr.x; speed = 40; sayOnce('thirst', 14, 'The ' + n + ' pads over and looks up at the watering can, hoping.'); }
        else if (ptr.on && (R.startle === 'friendly' || lvl >= 2)) { goal = ptr.x; speed = 72; }
        else if (ptr.on && lvl >= 1 && ptr.still > 1.2 && d < 260) { goal = ptr.x; speed = 34; }
        if (goal !== null) {
          const gap = goal - pet.x;
          if (Math.abs(gap) > 44) pet.vx = Math.sign(gap) * speed;
          else { pet.vx = 0; pet.tx = pet.x; if (t > pet.sniffT && !shy) { pet.sniffT = t + 6; emote(lvl >= 2 ? '♪' : '?'); say(lvl >= 2 || R.startle === 'friendly' ? 'The ' + n + ' follows your hand around.' : 'You held still, so the ' + n + ' crept over to sniff your hand.'); } }
        } else if (Math.abs(pet.tx - pet.x) < 4) { pet.vx = 0; if (t > pet.pause) { pet.tx = rnd(40, W - 40); pet.pause = t + rnd(3, 7); } }
        else if (t > pet.pause - 2) pet.vx = Math.sign(pet.tx - pet.x) * 46; else pet.vx = 0;
        pet.st = pet.vx ? 'walk' : 'idle';
        pet.x = clamp(pet.x + pet.vx * dt, 24, W - 24);
        if (pet.vx) pet.dir = pet.vx > 0 ? 1 : -1; else if (ptr.on && d < 170) pet.dir = ptr.x > pet.x ? 1 : -1;
      }
    }
    if (pet.st !== 'pounce' && (pet.z > 0 || pet.vz > 0)) { pet.z += pet.vz * dt; pet.vz -= 900 * dt; if (pet.z <= 0) { pet.z = 0; pet.vz = 0; } }
  }
  function drawPet() {
    const gy = rowY[PR], st = pet.st, moving = st === 'walk' || st === 'bound', tint = SKY[S.time].tint;
    const fur = lit(rgb(R.fur)), F = css(fur), dark = css(mix(fur, [30, 20, 15], .55)), belly = css(mix(fur, [255, 250, 235].map((v, i) => v * tint[i]), .5)), soil = L(R.soil), hole = css(lit(rgb(R.soil).map(v => v * .35)));
    if (R.startle === 'burrow') for (const bx of pet.sink > 0 ? burrows.concat(pet.x) : burrows) {
      ctx.fillStyle = soil; ctx.beginPath(); ctx.ellipse(bx, gy + 3, 22, 8, 0, PI, TAU); ctx.fill(); fillE(hole, bx, gy + 1, 10, 3); }
    if (pet.sink >= 1) return;
    const bob = st === 'walk' ? Math.abs(Math.sin(t * 11)) * 5 : 0, breathe = 1 + Math.sin(t * 2.4) * .015, sq = st === 'loved' ? 1 + Math.sin(t * 16) * .07 : st === 'sleep' ? 1 + Math.sin(t * 1.6) * .035 : breathe;
    const up = R.body === 'upright' && !moving && st !== 'sleep' && st !== 'pounce';
    fillE('rgba(0,0,0,' + .22 * (1 - pet.sink) + ')', pet.x, gy + 1, Math.max(4, 21 - pet.z * .1), 5);
    ctx.save();
    if (pet.sink > 0) { ctx.beginPath(); ctx.rect(pet.x - 80, gy - 160, 160, 161); ctx.clip(); }
    ctx.translate(pet.x, gy - bob - pet.z + pet.sink * 80); ctx.scale(pv.pet, pv.pet);
    if (st === 'curl') {
      ctx.translate(0, -15); ctx.rotate(pet.rot); ctx.strokeStyle = dark; ctx.lineWidth = 2;
      if (!R.armor) { ctx.beginPath(); for (let i = 0; i < 20; i++) { const a = i * TAU / 20; ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 21); } ctx.stroke(); }
      ctx.fillStyle = F; ctx.beginPath(); dot(0, 0, 15); ctx.fill();
      if (R.armor) { ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(-14, i * 5); ctx.quadraticCurveTo(0, i * 6.4, 14, i * 5); } ctx.stroke(); }
      ctx.fillStyle = belly; ctx.beginPath(); dot(7, 5, 4); ctx.fill(); ctx.restore(); return;
    }
    const sp = (t - pet.spin) / .6; if (sp < 1) { ctx.translate(0, -18); ctx.rotate(sp * TAU * pet.dir); ctx.translate(0, 18); }
    ctx.scale(pet.dir * sq, 1 / sq);
    if (st === 'pounce') { ctx.translate(0, -14); ctx.rotate(-Math.cos((t - pet.t0) / .55 * PI) * .55); ctx.translate(0, 14); }
    else if (st === 'bound') { ctx.translate(0, -14); ctx.rotate(-clamp(pet.vz / 900, -.4, .4)); ctx.translate(0, 14); }
    const hx = up ? 2 : 17, hy = (up ? -50 : -22) + (st === 'idle' && !up ? Math.sin(t * .9) * 1.2 : 0), blink = Math.sin(t * .7 + 1) > .985;
    if (R.tail) { ctx.fillStyle = F; ctx.beginPath(); ell(-24, -15, 13, 6, -.5 + Math.sin(t * (st === 'loved' ? 14 : 3)) * .2); ctx.fill(); ctx.fillStyle = belly; ctx.beginPath(); dot(-33, -20, 4.5); ctx.fill(); }
    else if (!R.spiky) { ctx.strokeStyle = F; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; const w = Math.sin(t * (st === 'loved' ? 16 : 2.5)) * 3; if (up) line(-8, -6, -20, -3 + w); else line(-19, -12, -27, -15 + w); }
    if (!up) { ctx.strokeStyle = dark; ctx.lineWidth = 3.6; ctx.lineCap = 'round'; const sw = moving ? Math.sin(t * 22) * 5 : 0; line(-11, -5, -11 - sw, 0); line(10, -5, 10 + sw, 0); }
    ctx.fillStyle = F; ctx.beginPath(); if (up) ell(0, -23, 12, 23, 0); else ell(0, -14, 21, 14, 0); ctx.fill();
    ctx.fillStyle = belly; ctx.beginPath(); if (up) ell(3, -21, 7, 16, 0); else ell(3, -8, 14, 7, 0); ctx.fill();
    if (R.spots) { ctx.fillStyle = dark; ctx.beginPath(); for (const q of [[-12, -18], [-5, -22], [3, -20], [-9, -11], [0, -14], [9, -17], [-15, -13]]) dot(q[0], q[1], 1.6); ctx.fill(); }
    if (R.armor) { ctx.strokeStyle = dark; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = -3; i <= 3; i++) { ctx.moveTo(i * 5.4, -27 + Math.abs(i) * 1.4); ctx.lineTo(i * 5.8, -6); } ctx.stroke(); }
    if (up) { ctx.strokeStyle = dark; ctx.lineWidth = 2.4; const hi = st === 'yip'; line(5, -34, hi ? 12 : 10, hi ? -50 : -25); line(-1, -34, hi ? -8 : 4, hi ? -50 : -24); }
    if (R.spiky) { ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 11; i++) { const a = 3.25 + i * .28; ctx.moveTo(Math.cos(a) * 19 - 2, -14 + Math.sin(a) * 13); ctx.lineTo(Math.cos(a) * 27 - 2, -14 + Math.sin(a) * 20); } ctx.stroke(); }
    ctx.fillStyle = F; ctx.beginPath(); const tw = Math.sin(t * 1.3) > .96 ? 2 : 0;
    if (R.pointy) { ctx.moveTo(hx - 9, hy - 5); ctx.lineTo(hx - 6 - tw, hy - 19); ctx.lineTo(hx, hy - 9); ctx.lineTo(hx + 5, hy - 19); ctx.lineTo(hx + 8, hy - 5); }
    else if (!R.spiky) { dot(hx - 6, hy - 9 - tw * .5, 4); dot(hx + 5, hy - 9, 4); }
    dot(hx, hy, R.smile ? 12 : 11); ctx.fill();
    ctx.fillStyle = belly; ctx.beginPath(); ell(hx + 6, hy + 3, 6, 4.5, 0); ctx.fill();
    ctx.fillStyle = dark; ctx.strokeStyle = dark; ctx.lineWidth = 1.6;
    if (st === 'sleep' || st === 'loved' || blink) { ctx.beginPath(); ctx.moveTo(hx - 2, hy - 2); ctx.lineTo(hx + 2, hy - 1.5); ctx.moveTo(hx + 5, hy - 2); ctx.lineTo(hx + 8, hy - 2.5); ctx.stroke(); }
    else { const r = st === 'alert' || st === 'yip' || st === 'bound' || t < pet.wary ? 2.7 : 1.9; ctx.beginPath(); dot(hx, hy - 2, r); dot(hx + 7, hy - 2.5, r); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); dot(hx + .6, hy - 2.6, .6); dot(hx + 7.6, hy - 3.1, .6); ctx.fill(); ctx.fillStyle = dark;
      if (st === 'grumpy') { ctx.beginPath(); ctx.moveTo(hx - 3, hy - 7); ctx.lineTo(hx + 2, hy - 5); ctx.moveTo(hx + 4, hy - 5); ctx.lineTo(hx + 10, hy - 7.5); ctx.stroke(); } }
    ctx.beginPath(); dot(hx + 11, hy + 2 + Math.sin(t * 9) * .5, 2); ctx.fill();
    if (R.smile) { ctx.beginPath(); ctx.arc(hx + 6, hy + 3, 4, .2, 2.2); ctx.stroke(); }
    if (S.weather === 'rain' && st !== 'pounce' && st !== 'bound') { ctx.strokeStyle = '#3d7d3c'; ctx.lineWidth = 2; line(hx - 2, hy - 10, hx - 2, hy - 24); ctx.fillStyle = L('#56a050'); ctx.beginPath(); ctx.ellipse(hx - 2, hy - 24, 22, 9, 0, PI, TAU); ctx.fill(); }
    ctx.restore();
    const top = gy - (up ? 84 : 58) - pet.z;
    if (st === 'sleep') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '600 13px sans-serif'; for (let i = 0; i < 2; i++) { const p = (t * .5 + i * .5) % 1; ctx.globalAlpha = 1 - p; ctx.fillText('z', pet.x + 14 + p * 12, gy - 36 - p * 26); } ctx.globalAlpha = 1; }
    else if (t < pet.emT && pet.sink < .4) { const bx = pet.x + pet.dir * 12; ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.beginPath(); dot(bx, top, 10); ctx.fill();
      ctx.fillStyle = pet.em === '♥' ? '#e2457e' : '#26352b'; ctx.font = '700 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(pet.em, bx, top + 4.5); ctx.textAlign = 'left'; }
    ctx.font = '16px sans-serif'; ctx.fillStyle = '#ff6f9f'; hearts = hearts.filter(h => t - h.t < 1.2);
    for (const h of hearts) { const p = (t - h.t) / 1.2; if (p < 0) continue; ctx.globalAlpha = 1 - p; ctx.fillText('♥', h.x + Math.sin(p * 6 + h.x) * 5, h.y - p * 46); }
    ctx.globalAlpha = 1;
  }

  /* ---------- other wildlife ---------- */
  function drawBirds(dt) {
    if (S.time === 'night' || S.weather === 'rain' || S.weather === 'snow') return;
    const gy = rowY[PR - 1];
    for (const b of birds) {
      if (b.st === 'peck') {
        const bd = Math.hypot(ptr.x - b.x, ptr.y - (gy - 8)), bath = S.tool === 'water' && ptr.down;
        if (bath && bd < 340) { b.hx = clamp(ptr.x + (b.ph - 2) * 16, 30, W - 30); meet(R.birdName); sayOnce('bath', 14, 'The ' + R.birdName + 's hop into the spray for a bath.'); if (Math.random() < .05) spawn(2, b.x, gy - 10, { c: 'rgba(210,235,255,.9)', sp: 60, vy: -60, g: 300, s: 1.2, life: .4 }); }
        if (ptr.on && !bath && (bd < 85 && (ptr.sp > 10 || ptr.down) || S.tool === 'shears' && bd < 160 && ptr.sp > 2)) { b.st = 'fly'; b.vx = (b.x > ptr.x ? 1 : -1) * rnd(160, 230); meet(R.birdName); sayOnce('bird', 8, 'The ' + R.birdName + 's scatter. They will be back when it is quiet.'); }
        else { if (t > b.next) { b.hx = clamp(b.hx + rnd(-34, 34), 30, W - 30); b.next = t + rnd(1, 3);
            if (Math.random() < (S.time === 'dawn' ? .6 : .15)) spawn(1, b.x + 8, gy - 20, { k: 'txt', ch: '♪', c: '#ffffff', g: -30, sp: 8, vy: -16, life: 1.4, s: 12 }); }
          b.x += (b.hx - b.x) * Math.min(1, dt * 3); }
      } else if (b.st === 'fly') { b.x += b.vx * dt; b.z += 170 * dt; if (b.z > H) { b.st = 'away'; b.t0 = t; } }
      else if (b.st === 'away') { if (t - b.t0 > 4) { b.st = 'back'; b.x = b.hx = rnd(40, W - 40); b.z = hz + 40; } continue; }
      else { b.z -= 180 * dt; if (b.z <= 0) { b.z = 0; b.st = 'peck'; } }
      const y = gy - b.z, dir = b.z > 0 ? Math.sign(b.vx) || 1 : (b.hx >= b.x ? 1 : -1), dip = b.z === 0 ? Math.max(0, Math.sin(t * 5 + b.ph)) * 5 : 0, hopz = b.z === 0 && Math.abs(b.hx - b.x) > 2 ? Math.abs(Math.sin(t * 16)) * 3 : 0;
      ctx.save(); ctx.translate(b.x, y - hopz); ctx.scale(dir, 1);
      ctx.fillStyle = L(R.bird[0]); ctx.beginPath(); ell(0, -7, 8, 5.5, -.2); dot(7, -11 + dip, 4); ctx.moveTo(-6, -8); ctx.lineTo(-15, -11 + Math.sin(t * 6 + b.ph) * 1.5); ctx.lineTo(-7, -5); ctx.fill();
      fillE(L(R.bird[1]), 3, -5, 4.5, 3.4);
      ctx.fillStyle = L('#e8a020'); ctx.beginPath(); ctx.moveTo(10.5, -12 + dip); ctx.lineTo(15, -10 + dip); ctx.lineTo(10.5, -9 + dip); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); dot(8, -12 + dip, .9); ctx.fill();
      if (b.z > 0) { const f = Math.sin(t * 22) * 9; ctx.lineWidth = 2.6; ctx.strokeStyle = L(R.bird[0]); line(-1, -9, -7, -9 - f); line(1, -9, 5, -9 - f * .8); } else { ctx.strokeStyle = L('#3a3028'); ctx.lineWidth = 1.2; line(-2, -2, -2, 2); line(2, -2, 2, 2); }
      ctx.restore();
    }
  }
  function drawVisitor(dt) {
    const v = vis, V = R.vis; if (!V) return; const gy = rowY[PR - 2], d = Math.hypot(ptr.x - v.x, ptr.y - (gy - 12));
    if (v.st === 'graze') {
      if (ptr.on && (d < 120 && (ptr.sp > 8 || ptr.down) || S.tool === 'shears' && d < 200 && ptr.sp > 1)) { v.st = 'flee'; v.vx = (v.x > ptr.x ? 1 : -1) * V.speed; v.dir = Math.sign(v.vx); meet(V.name); sayOnce('vis', 9, V.line); }
      else { if (t > v.next) { v.tx = clamp(v.x + rnd(-80, 80), 30, W - 30); v.next = t + rnd(2, 6); v.up = Math.random() < .45 ? t + 1.6 : 0; }
        const gap = v.tx - v.x; v.mov = Math.abs(gap) > 3 && t > v.up; if (v.mov) { v.x += Math.sign(gap) * 42 * dt; v.dir = Math.sign(gap) || 1; } }
    } else if (v.st === 'flee') { v.x += v.vx * dt; v.mov = true; if (v.x < -40 || v.x > W + 40) { v.st = 'gone'; v.t0 = t; } }
    else { if (t - v.t0 > 7) { v.st = 'graze'; const left = v.x < 0; v.x = left ? -30 : W + 30; v.tx = left ? rnd(60, W * .4) : rnd(W * .6, W - 60); v.next = t + 9; v.up = 0; } return; }
    const flee = v.st === 'flee', z = v.mov ? Math.abs(Math.sin(t * (flee ? 20 : 9))) * (flee ? 9 : 4) : 0, alert = t < v.up && !V.low, c = L(V.c), el = [0, 4, 11, 16][V.ear];
    ctx.save(); ctx.translate(v.x, gy - z); ctx.scale(v.dir * .85, .85);
    if (V.tail === 'long') { ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-11, -6); ctx.quadraticCurveTo(-20, -8 + Math.sin(t * 5) * 3, -29, -5); ctx.stroke(); }
    else if (V.tail === 'bushy') fillE(c, -13, -19, 6, 11, .3 + Math.sin(t * 4) * .1);
    ctx.fillStyle = c; ctx.beginPath(); if (V.low) ell(0, -5, 15, 4.5, 0); else if (alert) ell(-2, -14, 9, 13, .2); else ell(0, -10, 13, 9, 0); ctx.fill();
    const hx = V.low ? 15 : alert ? 4 : 11, hy = V.low ? -6 : alert ? -29 : -17 + (!v.mov && !alert ? Math.max(0, Math.sin(t * 4)) * 4 : 0);
    ctx.beginPath(); dot(hx, hy, V.low ? 4 : 6); if (el) { ell(hx - 2, hy - 4 - el * .5, el * .5 + 1, 2, -1.45 - (flee ? .7 : 0)); ell(hx + 2, hy - 4 - el * .5, el * .5 + 1, 2, -1.2 - (flee ? .7 : 0)); } ctx.fill();
    if (V.tail === 'puff') fillE(L('#fbfaf4'), -13, -10, 3.6, 3.6);
    ctx.fillStyle = '#16120f'; ctx.beginPath(); dot(hx + 2, hy - 1, 1.2); ctx.fill();
    ctx.restore();
  }
  function drawSmall(dt) {
    const gy = rowY[PR], wet = S.weather === 'rain', name = wet ? 'frog' : R.hopper;
    for (const h of hoppers) {
      const y = rowY[h.r];
      if (h.z === 0 && h.vz === 0 && ptr.on && Math.hypot(ptr.x - h.x, ptr.y - (y - 6)) < 38) { h.vz = wet ? 330 : 290; h.vx = (h.x > ptr.x ? 1 : -1) * rnd(90, 190); h.dir = Math.sign(h.vx); meet(name);
        sayOnce('hop', 7, wet ? 'A frog leaps away with a wet little croak.' : 'A ' + name + ' springs out of the grass ahead of your hand.'); }
      if (h.z > 0 || h.vz > 0) { h.x = clamp(h.x + h.vx * dt, 10, W - 10); h.z += h.vz * dt; h.vz -= 900 * dt; if (h.z <= 0) { h.z = 0; h.vz = 0; h.vx = 0; } }
      else if (S.weather === 'snow' || (S.time === 'night' && !wet)) continue;
      ctx.save(); ctx.translate(h.x, y - 3 - h.z); ctx.scale(h.dir, 1);
      if (wet) { ctx.fillStyle = L('#5f9a44'); ctx.beginPath(); ell(0, -3, 7, 4.6, 0); dot(4, -7, 2.4); dot(1, -7.4, 2.2); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); dot(4.4, -7.4, .9); ctx.fill();
        ctx.strokeStyle = L('#4a7d36'); ctx.lineWidth = 2; line(-5, -1, h.z > 0 ? -13 : -8, h.z > 0 ? 3 : 1); }
      else { ctx.fillStyle = L(name === 'cricket' ? '#3a3026' : '#8fae4a'); ctx.beginPath(); ell(0, -3, 6, 2.2, -.15); dot(5.5, -4, 1.8); ctx.fill(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-2, -3); ctx.lineTo(-5, -9); ctx.lineTo(h.z > 0 ? -12 : -8, h.z > 0 ? -2 : 0); ctx.stroke(); line(6, -5, 10, -9); }
      ctx.restore();
    }
    for (const g of bugs) {
      const b = g.b;
      if (t < g.away) continue;
      if (b.hot || b.len < .9) { g.away = t + rnd(4, 8); spawn(1, b.tx, b.ty, { c: '#d8362a', sp: 30, vy: -110, vx: rnd(-60, 60), g: -40, s: 2, life: 1.4 }); do g.b = pick(blades); while (g.b.fl || g.b.r < PR || g.b.r === NR - 1 || g.b.lod > .45); meet('ladybird'); sayOnce('lady', 9, 'A ladybird opens its wing cases and flies off the blade.'); continue; }
      const p = .55 + .4 * Math.sin(t * .4 + g.ph), x = b.x + (b.tx - b.x) * p, y = b.y + (b.ty - b.y) * p;
      ctx.fillStyle = L('#d8362a'); ctx.beginPath(); dot(x, y, 2.5); ctx.fill(); ctx.fillStyle = '#16120f'; ctx.beginPath(); dot(x, y - 2.2, 1.2); dot(x - .8, y + .4, .5); dot(x + .9, y - .2, .5); ctx.fill();
    }
    if (wet) {
      const s = snail, near = ptr.on && Math.hypot(ptr.x - s.x, ptr.y - (gy - 6)) < 34;
      if (near && t > s.hide) { meet('snail'); say('The snail pulls into its shell.'); } if (near) s.hide = t + 3;
      if (t > s.hide) { s.x += s.dir * 5 * dt; if (s.x < 30 || s.x > W - 30) s.dir *= -1; }
      if (t > s.hide) { fillE(L('#c9b28a'), s.x + s.dir * 5, gy - 3, 11, 3); ctx.strokeStyle = L('#c9b28a'); ctx.lineWidth = 1.4; line(s.x + s.dir * 14, gy - 4, s.x + s.dir * 17, gy - 11); line(s.x + s.dir * 12, gy - 4, s.x + s.dir * 13, gy - 11); }
      ctx.fillStyle = L('#a86a3c'); ctx.beginPath(); dot(s.x, gy - 9, 7.5); ctx.fill(); ctx.strokeStyle = L('#6e4022'); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(s.x, gy - 9, 4.4, 0, 4.6); ctx.stroke(); ctx.beginPath(); ctx.arc(s.x + .8, gy - 8.6, 1.8, 2, 7); ctx.stroke();
    }
    if (S.region === 'plains' && S.weather === 'wind') for (const w of sc.weeds) {
      if (ptr.on && Math.hypot(ptr.x - w.x, ptr.y - (gy - 13 - w.z)) < 30 && ptr.sp > 3 && w.vz < 200) { w.vz = 300; w.v += 140; say('You flick the tumbleweed and the wind takes it.'); }
      w.x += w.v * dt; w.v += (110 - w.v) * dt * .5; w.z += w.vz * dt; w.vz -= 700 * dt; if (w.z <= 0) { w.z = 0; w.vz = rnd(70, 170); } w.rot += w.v * dt / 13; if (w.x > W + 30) w.x = -30;
      ctx.save(); ctx.translate(w.x, gy - 13 - w.z); ctx.rotate(w.rot); ctx.strokeStyle = L('#b89a62'); ctx.lineWidth = 1.3; ctx.beginPath(); dot(0, 0, 13); dot(2, 1, 8);
      for (let i = 0; i < 6; i++) { const a = i * 1.05; ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); ctx.lineTo(Math.cos(a + 2.3) * 13, Math.sin(a + 2.3) * 13); } ctx.stroke(); ctx.restore();
    }
  }
  function drawFliers(dt) {
    const w = S.weather, dry = w !== 'rain' && w !== 'snow', isDay = S.time !== 'night', edge = S.time === 'dawn' || S.time === 'dusk';
    if (dry && isDay) for (const b of fliers) {
      if (b.k === 'dragon' && !edge) continue;
      if (b.k === 'bee' && (S.time === 'dusk' || !blooms.length)) continue;
      const dx = ptr.x - b.x, dy = ptr.y - 6 - b.y, d = Math.hypot(dx, dy) || 1;
      if (b.land) { if (!ptr.on || ptr.sp > 3) { b.land = false; b.vy = -70; b.next = t + 2; } else { b.x = ptr.x; b.y = ptr.y - 6; } }
      else {
        let tx = b.tx, ty = b.ty; const sp = b.k === 'bfly' ? 70 : b.k === 'bee' ? 120 : 260;
        if (ptr.on && d < 70 && ptr.sp > 6) { b.vx -= dx / d * 900 * dt; b.vy -= dy / d * 900 * dt; if (b.k !== 'bfly') meet(b.k === 'bee' ? 'bee' : 'dragonfly'); }
        else if (b.k === 'bfly' && ptr.on && ptr.still > 1.4 && d < 280 && !fliers.some(o => o.land)) { tx = ptr.x; ty = ptr.y - 6; if (d < 8) { b.land = true; stat.xp += 3; badge('b-still'); meet('butterfly'); say('A butterfly lands on your hand. Hold still.'); } }
        else if (b.k === 'bee') { if (t > b.next || !b.fl) { b.fl = pick(blooms); b.next = t + rnd(2, 5); } tx = b.fl.tx; ty = b.fl.ty - 3; }
        else if (t > b.next) { b.tx = rnd(20, W - 20); b.ty = rnd(hz + 10, H - 70); b.next = t + (b.k === 'dragon' ? rnd(.7, 2) : rnd(2, 5)); }
        const j = b.k === 'dragon' ? 0 : b.k === 'bee' ? .4 : 1, q = b.k === 'dragon' ? 6 : 2.5, kq = b.k === 'dragon' ? 6 : 1.5;
        b.vx += (clamp((tx - b.x) * kq, -sp, sp) - b.vx) * dt * q + Math.cos(t * 5 + b.ph) * 70 * dt * j;
        b.vy += (clamp((ty - b.y) * kq, -sp * .8, sp * .8) - b.vy) * dt * q + Math.sin(t * 7 + b.ph) * 110 * dt * j;
        b.x += b.vx * dt; b.y += b.vy * dt;
      }
      if (b.k === 'bfly') { const fl = Math.abs(Math.sin(t * (b.land ? 3 : 14) + b.ph)) * .85 + .15;
        ctx.fillStyle = L(b.c); ctx.beginPath(); ell(b.x - 4.5 * fl, b.y - 2, 5 * fl, 5.5, -.3); ell(b.x + 4.5 * fl, b.y - 2, 5 * fl, 5.5, .3); ell(b.x - 3 * fl, b.y + 3.5, 3.2 * fl, 3.4, 0); ell(b.x + 3 * fl, b.y + 3.5, 3.2 * fl, 3.4, 0); ctx.fill();
        ctx.fillStyle = 'rgba(20,16,14,.55)'; ctx.beginPath(); dot(b.x - 5 * fl, b.y - 3, 1.2); dot(b.x + 5 * fl, b.y - 3, 1.2); ctx.fill();
        ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 1.5; line(b.x, b.y - 4, b.x, b.y + 4); }
      else if (b.k === 'bee') { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ell(b.x - 1, b.y - 3, 2.6, 1.6 + Math.sin(t * 60) * .6, -.4); ell(b.x + 2, b.y - 3, 2.6, 1.6 - Math.sin(t * 60) * .6, .4); ctx.fill();
        fillE(L('#f2c22e'), b.x, b.y, 3.4, 2.5); ctx.strokeStyle = '#1e1a14'; ctx.lineWidth = 1; line(b.x - .6, b.y - 2.2, b.x - .6, b.y + 2.2); line(b.x + 1.4, b.y - 2, b.x + 1.4, b.y + 2); }
      else { const a = Math.atan2(b.vy, b.vx) || 0, cxx = Math.cos(a), sy = Math.sin(a); ctx.strokeStyle = 'rgba(255,255,255,' + (.35 + Math.abs(Math.sin(t * 50)) * .3) + ')'; ctx.lineWidth = 2;
        line(b.x - sy * 8, b.y + cxx * 8, b.x + sy * 8, b.y - cxx * 8); line(b.x - cxx * 3 - sy * 7, b.y - sy * 3 + cxx * 7, b.x - cxx * 3 + sy * 7, b.y - sy * 3 - cxx * 7);
        ctx.strokeStyle = L(b.c); ctx.lineWidth = 2; line(b.x + cxx * 4, b.y + sy * 4, b.x - cxx * 10, b.y - sy * 10); ctx.fillStyle = L(b.c); ctx.beginPath(); dot(b.x + cxx * 4, b.y + sy * 4, 1.8); ctx.fill(); }
    }
    if (!isDay && dry) for (const f of flies) {
      const dx = f.x - ptr.x, dy = f.y - ptr.y, d = Math.hypot(dx, dy) || 1;
      if (ptr.on && d < 70) { f.vx += dx / d * 500 * dt; f.vy += dy / d * 500 * dt; meet('firefly'); }
      f.vx += Math.cos(t * .7 + f.ph) * 14 * dt; f.vy += Math.sin(t * .9 + f.ph * 2) * 12 * dt; f.vx *= .97; f.vy *= .97;
      f.x = (f.x + f.vx * dt + W) % W; f.y = clamp(f.y + f.vy * dt, hz - 30, H - 20);
      const a = .35 + .65 * Math.abs(Math.sin(t * 1.6 + f.ph));
      ctx.fillStyle = 'rgba(214,255,120,' + a * .25 + ')'; ctx.beginPath(); dot(f.x, f.y, 8); ctx.fill(); ctx.fillStyle = 'rgba(236,255,170,' + a + ')'; ctx.beginPath(); dot(f.x, f.y, 1.8); ctx.fill();
    }
  }
  function drawFx(dt) {
    const wx = wind.bias * 500 + wind.amp * 260;
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i]; p.life += dt; if (p.life > p.max || p.y > H + 10) { fx.splice(i, 1); continue; }
      p.vy += p.g * dt; if (p.fl) { p.vx += (wx + Math.sin(t * 2 + p.rot) * 30 - p.vx) * dt * p.fl; p.vy *= 1 - dt * p.fl; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      ctx.globalAlpha = Math.min(1, (p.max - p.life) * 2.5); ctx.fillStyle = ctx.strokeStyle = p.c;
      if (p.k === 'line') { ctx.lineWidth = 1.6; line(p.x, p.y, p.x + Math.cos(p.rot) * p.s, p.y + Math.sin(p.rot) * p.s); }
      else if (p.k === 'oval') { ctx.beginPath(); ell(p.x, p.y, p.s, p.s * .55, p.rot); ctx.fill(); }
      else if (p.k === 'seed') { ctx.lineWidth = .8; line(p.x, p.y, p.x, p.y + 5); ctx.beginPath(); dot(p.x, p.y, p.s); ctx.fill(); }
      else if (p.k === 'bug') { ctx.beginPath(); ell(p.x, p.y, p.s * 1.5, p.s * .8, 0); ctx.fill(); ctx.lineWidth = .8; const l = Math.sin(t * 40) * 2; line(p.x - 2, p.y, p.x - 3 + l, p.y + 3); line(p.x + 2, p.y, p.x + 3 - l, p.y + 3); }
      else if (p.k === 'txt') { ctx.font = '700 ' + Math.round(p.s) + 'px sans-serif'; ctx.fillText(p.ch, p.x, p.y); }
      else { ctx.beginPath(); dot(p.x, p.y, p.s); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  function drawWeather(dt) {
    const w = S.weather, n = calm ? 40 : rain.length;
    if (w === 'rain') { ctx.strokeStyle = 'rgba(200,220,255,.55)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < n; i++) { const p = rain[i]; p.y += 620 * p.s * dt; p.x -= 90 * dt; if (p.y > H) { p.y = -10; p.x = Math.random() * (W + 60); } ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 2.5, p.y + 13 * p.s); } ctx.stroke();
      if (!calm && Math.random() < .5) spawn(1, rnd(0, W), rnd(hz + 20, H), { c: 'rgba(220,235,255,.8)', sp: 30, vy: -60, g: 400, s: 1.1, life: .35 }); }
    if (w === 'snow') { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath();
      for (let i = 0; i < n * .7; i++) { const p = rain[i]; p.y += 46 * p.s * dt; p.x += Math.sin(t + i) * 14 * dt; if (p.y > H) { p.y = -5; p.x = Math.random() * W; } dot(p.x, p.y, 1.4 * p.s + .4); } ctx.fill(); }
    if (w === 'wind' && !calm && Math.random() < .25) spawn(1, -10, rnd(hz, H - 20), { c: L(S.region === 'highveld' ? '#c9a070' : R.g[1]), k: 'oval', vx: 320, sp: 40, g: 10, fl: .8, s: 2.6, life: 4 });
    if (w === 'fog') { const g = ctx.createLinearGradient(0, hz - 60, 0, H), c = S.time === 'night' ? '90,100,130' : '235,238,238';
      g.addColorStop(0, 'rgba(' + c + ',.15)'); g.addColorStop(.4, 'rgba(' + c + ',.6)'); g.addColorStop(1, 'rgba(' + c + ',.2)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (S.time === 'dawn' && w === 'clear') { const g = ctx.createLinearGradient(0, hz, 0, H); g.addColorStop(0, 'rgba(255,235,215,.34)'); g.addColorStop(.6, 'rgba(255,235,215,0)'); ctx.fillStyle = g; ctx.fillRect(0, hz - 10, W, H - hz + 10); }
    if (S.region === 'highveld' && w === 'rain' && t > sc.nextBolt) bolt(rnd(.1, .9) * W);
    if (sc.bolt && t - sc.bolt.t < .22) { ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 2.6; ctx.beginPath(); sc.bolt.p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); }
    if (sc.flash > 0) { ctx.fillStyle = 'rgba(255,255,240,' + sc.flash * .5 + ')'; ctx.fillRect(0, 0, W, H); sc.flash = Math.max(0, sc.flash - dt * 3.5); }
  }
  function bolt(x) {
    const p = [[x, 0]]; for (let y = 0; y < hz; y += hz / 7) p.push([x += rnd(-26, 26), y + hz / 7]);
    sc.bolt = { p, t }; sc.flash = calm ? .3 : 1; sc.nextBolt = t + rnd(5, 10);
    for (const s of sc.herd) if (s.z === 0) s.vz = rnd(2.6, 3.8);
  }

  /* ---------- game layer ---------- */
  function quests() {
    const r = rs(), m = Object.keys(metHere()).length;
    return [['Brush 400 blades here', r.brush, 400], ['Meet 5 species here', m, 5], ['Reach Curious with the ' + R.pet, trust[S.region] || 0, 3], ['Earn the stamp: ' + R.stamp, stamps[S.region] ? 1 : 0, 1], ['Grow 3 flowers with the watering can', r.grown, 3]];
  }
  function hud() {
    const lvl = level(), lo = 12 * (lvl - 1) ** 2, hi = 12 * lvl ** 2, n = trust[S.region] || 0, q = quests(), mh = metHere(), ro = roster();
    let done = 0;
    q.forEach((x, i) => { if (x[1] >= x[2]) { done++; const key = S.region + i; if (!P.qd[key]) { P.qd[key] = 1; stat.xp += 20; say('Quest complete: ' + x[0] + '. +20 XP'); } } });
    if (done === 5 && !P.mastered[S.region]) { P.mastered[S.region] = 1; stat.xp += 50; say('Region mastered: ' + R.label + '. +50 XP and a gold stamp.');
      for (let i = 0; i < 70; i++) spawn(1, rnd(0, W), -10, { c: pick(['#f6d743', '#e77fb3', '#7fcf7a', '#7fb4ff', '#ffffff']), k: 'oval', g: 60, fl: .4, sp: 60, vy: 60, s: 3.4, life: 4 }); }
    if (P.mastered[S.region]) $('st-' + S.region).classList.add('gold');
    if (Object.keys(P.visited).length >= 6) badge('b-globe');
    const qh = q.map(x => '<li class="' + (x[1] >= x[2] ? 'done' : '') + '"><span>' + x[0] + '</span><b>' + Math.min(x[1], x[2]) + '/' + x[2] + '</b></li>').join('');
    if (qh !== qHtml) { qHtml = qh; $('quests').innerHTML = qh; }
    const fh = ro.map(x => '<span class="badge' + (mh[x] ? ' on' : '') + '">' + (mh[x] ? x : '? ? ?') + '</span>').join('');
    if (fh !== fHtml) { fHtml = fh; $('fauna').innerHTML = fh; $('fauna-n').textContent = ro.filter(x => mh[x]).length + ' of ' + ro.length + ' met here'; }
    $('s-brush').textContent = stat.brush.toLocaleString(); $('s-seen').textContent = speciesCount(); $('s-streak').textContent = P.streak + (P.streak === 1 ? ' day' : ' days');
    $('s-trust').textContent = TRUST[trustLvl()]; $('s-petname').textContent = R.pet + ' · ' + n + (n === 1 ? ' pet' : ' pets');
    $('s-level').textContent = RANKS[lvl - 1]; $('s-xp').textContent = 'level ' + lvl + ' · ' + Math.floor(stat.xp) + ' XP';
    $('s-bar').style.width = Math.min(100, (stat.xp - lo) / (hi - lo) * 100) + '%'; $('s-calm').style.width = calmM * 100 + '%';
    $('s-breaths').textContent = stat.breaths + (stat.breaths === 1 ? ' deep breath' : ' deep breaths');
    $('perf').textContent = (LB.gl ? 'GPU ' : 'no GPU, canvas ') + '· ' + Math.round(fpsAvg) + ' fps \u00b7 display ' + Math.round(1000 / rafMin) + ' Hz \u00b7 ' + Math.round(blades.length * lodCut).toLocaleString() + ' blades \u00b7 detail ' + Math.round(lodCut * resScale * 100) + '%';
    const wb = $('tool-water'); if (lvl >= 2) { if (wb.disabled) { wb.disabled = false; wb.textContent = 'Watering can'; say('Level 2: the watering can is unlocked. Hold it over the grass to grow flowers.'); } }
    if (t > saveAt) { saveAt = t + 4; try { localStorage.setItem('tg-proto-v1', JSON.stringify(P)); } catch (_) {} }
  }
  function guide() {
    $('g-name').textContent = R.label; $('g-coord').textContent = R.coord; $('g-blurb').textContent = R.blurb;
    $('g-tries').innerHTML = R.tries.map(s => '<li>' + s + '</li>').join('');
  }
  function frame(now) {
    raf = 0; const rd = now - lastRaf; lastRaf = now; if (rd > 2 && rd < 100) { rafDt += (rd - rafDt) * .08; rafMin = Math.min(rafMin, rafDt); }
    const iv = fpsCap ? 1000 / fpsCap : 0, el = now - then; if (iv && el < iv - 1.5) { kick(); return; } then = iv && el > iv ? now - el % iv : now;
    const real = now - last, dt = Math.min(.05, real / 1000 || .016), w = S.weather; last = now; t += dt; frameN++;
    if (real > 2 && real < 500) fpsAvg += (1000 / real - fpsAvg) * .06; tune(dt);
    const base = ({ clear: .08, wind: .42, rain: .18, snow: .05, fog: .03 })[w], gu = R.gusty && w !== 'fog' ? 1 : 0, cm = calm ? .25 : 1;
    wind = { amp: Math.max(base, gu * .3) * cm, bias: (w === 'wind' ? .3 : gu * .16) * cm, sp: w === 'wind' || gu ? 2.6 : 1.2 };
    snowLvl = clamp(snowLvl + (w === 'snow' ? dt * (S.region === 'alps' ? .22 : .1) : -dt * .3), 0, 1);
    if (ptr.on) ptr.still = ptr.sp < 1 ? ptr.still + dt : 0; else ptr.still = 0;
    if (ptr.on && ptr.sp > 1.5 && ptr.sp < 13) calmM += dt * .07; else if (ptr.sp > 26) calmM -= dt * .35;
    calmM = clamp(calmM, 0, 1);
    if (calmM >= 1) { calmM = 0; stat.breaths++; stat.xp += 25; badge('b-breath'); say('That was slow and steady. Take a deep breath. +25 XP');
      for (const b of blades) if (b.fl) b.v += rnd(-.2, .2); for (let i = 0; i < 30; i++) spawn(1, rnd(0, W), rnd(hz, H - 20), { c: 'rgba(255,244,190,.9)', g: -20, sp: 14, fl: .5, s: 1.6, life: 3 }); }
    if (ptr.down && S.tool === 'water') { spawn(2, ptr.x + rnd(-14, 14), ptr.y - 26, { c: 'rgba(150,205,255,.9)', sp: 20, vy: 120, g: 500, s: 1.6, life: .45 }); waterAcc += dt; if (waterAcc > 1.1) { waterAcc = 0; sprout(); } }
    if (!DBG.noSim) stepBlades(dt); stepPet(dt); DBG.blades = blades.length; DBG.dpr = cv.width / W;
    const gl = !!LB.gl;
    ctx = cA; drawSky(); drawGround(); thatch();
    if (gl) { ctx = cM; ctx.clearRect(0, 0, W, H); }
    for (let r = 0; r <= PR; r++) { drawRow(r, LB); rowProps(r); if (r === PR - 2) drawVisitor(dt); if (r === PR - 1) drawBirds(dt); }
    if (gl) flush(LB); else { ctx = cM; ctx.clearRect(0, 0, W, H); }
    if (!DBG.noMid) drawPet();
    ctx = cT; ctx.clearRect(0, 0, W, H);
    for (let r = PR + 1; r < NR - 1; r++) { drawRow(r, LF); rowProps(r); }
    if (gl) flush(LF);
    if (!DBG.noTop) { drawSmall(dt); drawFx(dt); drawFliers(dt); bokeh(); drawWeather(dt); } DBG.gl = gl; DBG.sk = SK;
    if (t - cardT < 2.6) { const a = Math.min(1, (2.6 - (t - cardT)) * 1.5); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(10,20,14,.55)'; ctx.fillRect(14, 14, Math.min(W - 28, 330), 52);
      ctx.fillStyle = '#fff'; ctx.font = '700 19px "Bricolage Grotesque", sans-serif'; ctx.fillText(R.label, 26, 38); ctx.font = '500 12px "JetBrains Mono", monospace'; ctx.fillText(R.coord, 26, 56); ctx.globalAlpha = 1; }
    if (fade > 0) { ctx.fillStyle = css(rgb(SKY[S.time].bot), fade); ctx.fillRect(0, 0, W, H); fade = Math.max(0, fade - dt * 2.2); }
    if (pv.zoom > 1) { cam += (pet.x - cam) * Math.min(1, dt * 3); const o = cam.toFixed(1) + 'px ' + Math.round(rowY[PR] - 26) + 'px'; for (const c of [cv, elA, elM, LB.el, LF.el]) if (c.style) c.style.transformOrigin = o; }
    ptr.sp *= .9; ptr.vxs *= .86;
    if (now - hudAt > 200) { hudAt = now; hud(); }
    kick();
  }
  function tune(dt) {
    if (DBG.lock) { lodCut = DBG.lod || 1; return; }
    const target = Math.min(fpsCap || 999, 1000 / rafMin);
    if (fpsAvg < target * .85) { slowT += dt; fastT = 0; } else if (fpsAvg > target * .95) { fastT += dt; slowT = 0; } else slowT = fastT = 0;
    if (slowT > 1) { slowT = 0; if (lodCut > .6) lodCut = Math.max(.6, lodCut - .1); else if (resScale > .7) { resScale = .7; sizeCanvas(); palette(); } }
    if (fastT > 2.5) { fastT = 0; if (lodCut < 1) lodCut = Math.min(1, lodCut + .1); else if (resScale < 1) { resScale = 1; sizeCanvas(); palette(); } }
  }
  function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }

  function pos(e) { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / (r.width || W), y = (e.clientY - r.top) * H / (r.height || H);
    if (ptr.on && ptr.x > -900) ptr.vxs = clamp(ptr.vxs * .5 + (x - ptr.x), -40, 40);
    ptr.sp = Math.max(ptr.sp, Math.hypot(x - ptr.x, y - ptr.y)); ptr.x = x; ptr.y = y; ptr.on = true; }
  function clickScene() {
    if (pv.top) return false;
    const x = ptr.x, y = hz + (ptr.y - hz) / pv.bs, near = (px, py, r) => Math.hypot(x - px, y - py) < r, k = S.region, hd = R.herd;
    if (S.time === 'night' && t - star.t0 < 1.4 && y < hz) { star.t0 = -9; stat.xp += 10; badge('b-wish'); say('You caught the shooting star. Make a wish. +10 XP'); return true; }
    if (hd) for (const s of sc.herd) if (near(s.x, s.y - 9, 20) && s.z === 0) { s.vz = hd.shape === 'bulk' ? 1.6 : 3.6; stat.xp += 1; meet(hd.name);
      if (hd.shape === 'bulk') spawn(8, s.x, s.y, { c: L('#b89a6a', .7), sp: 40, vy: -40, g: 60, s: 2.6, life: 1 });
      if (hd.shape === 'crane' || hd.name === 'horse' || hd.name === 'wildebeest') for (const o of sc.herd) o.vz = rnd(1.6, 4);
      say(hd.line); return true; }
    if (k === 'highveld' && S.weather === 'rain' && y < hz) { bolt(x); stamp(); say('Lightning forks over the koppies. The springbok scatter.'); if (pet.st === 'idle' || pet.st === 'walk') { ptr.sp = 0; pet.cool = 0; startle(); } return true; }
    if (k === 'cape' && x > W * .44 && x < W * .82 && y > hz - .28 * H && y < hz) { sc.cloth = t; stamp(); say('The south-easter lays the tablecloth: cloud pours over the edge of Table Mountain.'); return true; }
    if (k === 'mara' && near(W * .7 + 8, hz - 26, 40)) { sc.gir = t; stamp(); meet('giraffe'); say('The giraffe swings its neck all the way down for a look at you.'); return true; }
    if (k === 'scotland' && x < W * .62 && y > hz - H * .055 && y < hz + 2) { sc.ness = t; stamp(); meet('something in the loch'); say('Something long surfaces in the loch, then thinks better of it.'); return true; }
    if (k === 'iceland' && near(W * .66, hz - 4, 30)) { sc.gey = t; stamp(); say('The ground gulps, and the geyser goes up.'); return true; }
    if (k === 'hokkaido' && near(sc.tree.x + 4, hz - 64, 56)) { sc.tree.shake = 1; stamp(); say('The cherry tree shivers and lets go of a cloud of petals.');
      spawn(46, sc.tree.x + 4, hz - 64, { c: '#f7bcd2', k: 'oval', g: 30, fl: 1, life: 6, sp: 120, s: 2.8 }); return true; }
    if (k === 'mongolia' && near(W * .72, hz - 6, 30)) { sc.ger = t; stamp(); say('Someone inside the ger starts a long, low song.'); return true; }
    if (k === 'alps' && near(sc.cow.x, sc.cow.y - 9, 24)) { sc.cow.ring = t; stamp(); meet('cow'); spawn(1, sc.cow.x + 18, sc.cow.y - 22, { k: 'txt', ch: '♪', c: '#ffffff', g: -30, sp: 6, vy: -18, life: 1.3, s: 14 }); say('Clonk. The cowbell carries right across the valley.'); return true; }
    if (k === 'plains' && near(sc.wm.x, hz - 40, 36)) { sc.wm.v += 14; stamp(); say('You give the windmill a shove. It creaks up to speed.'); return true; }
    if (k === 'patagonia' && near(sc.con.x, sc.con.y, 34)) { stamp(); meet('condor'); say('You pick out the condor: three metres of wing, and it has not flapped once.'); return true; }
    if (k === 'rottnest' && near(sc.lh.x, hz - H * .05 - 20, 28)) { sc.lh.on = t + 8; stamp(); say('The lighthouse lamp comes on and sweeps the bay.'); return true; }
    if (k === 'rottnest' && y > hz - H * .11 && y < hz - 2 && x < W * .68) { sc.dol.t0 = t; sc.dol.x = x - 28; sc.dol.next = t + 9; meet('dolphin'); say('A dolphin clears the swell right where you pointed.'); return true; }
    return false;
  }
  cv.addEventListener('pointermove', pos);
  cv.addEventListener('pointerdown', e => {
    ptr.x = -999; pos(e); ptr.sp = 0; ptr.vxs = 0;
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    if (pet.sink < .5 && Math.hypot(ptr.x - pet.x, ptr.y - (rowY[PR] - 30 - pet.z)) < 40) { if (S.tool === 'shears' && R.startle !== 'friendly') { pet.vz = 220; pet.x = pet.tx = clamp(pet.x + (pet.x > ptr.x ? 34 : -34), 24, W - 24); emote('!', .8); say('Not with shears in your hand. The ' + R.pet + ' ducks away. Switch to the hand to pet it.'); } else petIt(); ptr.held = true; }
    else if (clickScene()) ptr.held = true;
    else { ptr.down = true; cv.classList.add('using'); }
  });
  const up = () => { ptr.down = false; ptr.held = false; pet.hold = false; pet.said = false; cv.classList.remove('using'); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { ptr.on = false; up(); });

  function seg(id, key, after) { const el = $(id);
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const prev = S[key]; S[key] = b.dataset.v; for (const o of el.children) o.setAttribute('aria-pressed', o === b); palette(); if (after) after(prev); }); }
  seg('time', 'time');
  seg('weather', 'weather', prev => { if (prev === 'rain' && S.weather === 'clear' && S.time !== 'night') { rainbow = t; badge('b-rainbow'); stat.xp += 8; say('The rain clears and a rainbow stands over the field. +8 XP'); } });
  seg('tool', 'tool', () => { cv.dataset.tool = S.tool; say({ hand: 'Hand: move to brush, drag to press the grass flat and draw in it.', shears: 'Shears: drag to cut. It grows back paler, then greens up.', water: 'Watering can: hold over the grass. It thickens, and flowers come up.' }[S.tool]); if (S.tool === 'shears' && R.startle !== 'friendly') emote('!', 1); else if (S.tool === 'water') emote('?', 1); });
  const fe = $('fps'); for (const o of fe.children) o.setAttribute('aria-pressed', +o.dataset.v === fpsCap);
  fe.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; fpsCap = +b.dataset.v; P.fps = fpsCap; lodCut = 1; for (const o of fe.children) o.setAttribute('aria-pressed', o === b);
    say(fpsCap ? 'Frame rate capped at ' + fpsCap + ' frames a second.' : 'Frame rate follows your display, which is about ' + Math.round(1000 / rafMin) + ' Hz.'); });
  seg('style', 'style', () => { $('stage').className = 'stage ' + S.style; build(); cam = pet.x; fade = .6; say({ vector: 'Vector: flat shapes and soft gradients, drawn in code.', pixel: 'Pixel art: chunky pixels and a limited palette.', paint: 'Painterly: soft distance, brushy edges and paper grain.' }[S.style]); });
  seg('pov', 'pov', () => { build(); cam = pet.x; fade = .7; say(pv.line); });
  function go() { build(); guide(); P.visited[S.region] = 1; qHtml = fHtml = ''; hud(); fade = 1; cardT = t; say('You arrive in ' + R.label.split(',')[0] + '. A ' + R.pet + ' lives here.'); }
  const sel = $('region'), conts = ['Africa', 'Europe', 'Asia', 'Americas', 'Oceania'];
  sel.innerHTML = conts.map(c => '<optgroup label="' + c + '">' + Object.keys(REG).filter(k => REG[k].cont === c).map(k => '<option value="' + k + '">' + REG[k].label + '</option>').join('') + '</optgroup>').join('');
  sel.value = 'highveld';
  sel.addEventListener('change', e => { S.region = e.target.value; go(); });
  $('badges').innerHTML = Object.keys(REG).map(k => '<span class="badge stamp' + (stamps[k] ? ' on' : '') + (P.mastered[k] ? ' gold' : '') + '" id="st-' + k + '">' + REG[k].label.split(',')[0] + ' · ' + REG[k].stamp + '</span>').join('') +
    [['b-friend', 'First friend'], ['b-still', 'Still hands · a butterfly lands on you'], ['b-breath', 'Deep breath · fill the calm meter'], ['b-garden', 'Gardener · grow 10 flowers'], ['b-nat', 'Naturalist · meet 20 species'], ['b-globe', 'Globetrotter · visit 6 regions'],
      ['b-rainbow', 'Rainbow · clear the rain by day'], ['b-wish', 'Wish · click a shooting star'], ['b-vamp', 'Vampire hours · night rain'], ['b-mow', 'Lawnmower · 300 cuts'], ['b-clover', 'Lucky clover']]
      .map(b => '<span class="badge' + (P.badges[b[0]] ? ' on' : '') + '" id="' + b[0] + '">' + b[1] + '</span>').join('');

  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(build, 150); });
  document.addEventListener('visibilitychange', kick);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(cv);
  go(); kick();
})();
