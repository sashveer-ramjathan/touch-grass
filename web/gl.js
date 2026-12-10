// @ts-check
// The GPU renderer. The simulation hands over every blade as eight numbers; that array goes to the
// graphics card untouched, and a vertex shader turns each blade into a tapered, curved ribbon. No
// per-blade work happens in JavaScript, which is what keeps thousands of blades smooth.

/** @typedef {import('./look.js').Palette} Palette */

/**
 * @typedef {object} Scene
 * @property {number} width        Field width in field units.
 * @property {number} height
 * @property {number} horizon      Fraction of the height from the top.
 * @property {Float32Array} blades Eight numbers per blade, far to near.
 * @property {number} count
 * @property {number} frontStart   First blade drawn in front of the resident.
 * @property {Palette} palette
 * @property {number} time         Seconds, for clouds and stars.
 * @property {number} wind         Signed wind strength, -1 to 1.
 * @property {number} skyline      A number that gives each region its own hills.
 * @property {HTMLCanvasElement} sprite  The resident, already drawn.
 * @property {{ x: number, y: number, w: number, h: number }} spriteBox  Where it goes, in field units.
 */

const SKY_VS = `#version 300 es
void main() {
  // One triangle that covers the whole view.
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const SKY_FS = `#version 300 es
precision highp float;
uniform vec2 u_pixels;
uniform float u_horizon, u_time, u_wind, u_cover, u_discOn, u_stars, u_skyline;
uniform vec3 u_top, u_bottom, u_cloud, u_disc, u_hillFar, u_hillNear, u_groundFar, u_groundNear;
uniform vec2 u_discAt;
out vec4 o_color;

// An integer hash: the usual sine trick gives different answers for the same cell on some GPUs,
// which shows up as square-edged clouds.
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  return float(n >> 8) / 16777216.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) { sum += amp * noise(p); p *= 2.03; amp *= 0.5; }
  return sum;
}
float ridge(float x, float seed, float height) {
  return height * (0.55 + 0.3 * sin(x * 4.3 + seed) + 0.15 * sin(x * 10.7 + seed * 2.7) + 0.06 * sin(x * 23.0 + seed * 5.3));
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_pixels;
  uv.y = 1.0 - uv.y;
  float aspect = u_pixels.x / u_pixels.y;
  vec3 col;
  if (uv.y < u_horizon) {
    float down = uv.y / u_horizon;
    col = mix(u_top, u_bottom, pow(down, 1.25));

    vec2 star = floor(vec2(uv.x * aspect, uv.y) * 150.0);
    float spark = step(0.988, hash(star)) * (0.6 + 0.4 * sin(u_time * 1.7 + hash(star + 9.0) * 40.0));
    col += vec3(spark) * u_stars * (1.0 - down * 0.8);

    vec2 toDisc = (uv - vec2(u_discAt.x, u_discAt.y * u_horizon)) * vec2(aspect, 1.0);
    float r = length(toDisc);
    col += u_disc * u_discOn * (smoothstep(0.036, 0.031, r) * 0.9 + 0.3 * exp(-r * 8.0));

    float drift = u_time * 0.012 * (0.4 + abs(u_wind)) * sign(u_wind + 0.001);
    float puff = fbm(vec2(uv.x * aspect * 2.2 - drift, uv.y * 6.5 + 3.0));
    float cloud = smoothstep(0.62 - u_cover * 0.42, 0.86 - u_cover * 0.36, puff);
    col = mix(col, u_cloud, cloud * (0.45 + 0.5 * u_cover) * (1.0 - down * 0.35));

    float x = uv.x * aspect;
    if (uv.y > u_horizon - ridge(x, u_skyline, 0.085)) col = u_hillFar;
    if (uv.y > u_horizon - ridge(x * 1.7 + 4.0, u_skyline * 1.9 + 1.0, 0.04)) col = u_hillNear;
  } else {
    float down = (uv.y - u_horizon) / (1.0 - u_horizon);
    col = mix(u_groundFar, u_groundNear, pow(down, 0.8));
  }
  o_color = vec4(col, 1.0);
}`;

// Shared by the blade and seed-head shaders: the per-blade numbers and how to read them.
const BLADE_INPUT = `
layout(location = 1) in vec4 a_rootJoint;
layout(location = 2) in vec4 a_tipWidthTag;
uniform vec2 u_size;
uniform vec3 u_haze;
vec4 place(vec2 pos) {
  vec2 clip = pos / u_size * 2.0 - 1.0;
  return vec4(clip.x, -clip.y, 0.0, 1.0);
}
float vary(vec2 root, float row) { return fract(sin(root.x * 12.9898 + row * 78.233) * 43758.5453); }`;

const BLADE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_ribbon;   // x: -1 or 1 across the blade, y: 0 at the root to 1 at the tip
${BLADE_INPUT}
uniform vec3 u_tips, u_body, u_base, u_shine;
uniform float u_width;
out vec3 v_col;
void main() {
  vec2 root = a_rootJoint.xy, joint = a_rootJoint.zw, tip = a_tipWidthTag.xy;
  float tag = a_tipWidthTag.w;
  float row = mod(tag, 16.0), cut = step(32.0, tag), depth = row / 8.0;
  float t = a_ribbon.y;
  // A curve from root to tip that passes through the joint half way along.
  vec2 pull = 2.0 * joint - 0.5 * (root + tip);
  vec2 pos = mix(mix(root, pull, t), mix(pull, tip, t), t);
  vec2 along = mix(pull - root, tip - pull, t);
  along /= max(length(along), 1e-4);
  float taper = mix(1.0 - t * t, 1.0, cut * 0.75);
  pos += vec2(-along.y, along.x) * a_ribbon.x * a_tipWidthTag.z * u_width * max(taper, 0.07);

  vec3 col = t < 0.5 ? mix(u_base, u_body, t * 2.0) : mix(u_body, u_tips, t * 2.0 - 1.0);
  col *= 0.84 + 0.3 * vary(root, row);
  col *= 1.0 + 0.1 * a_ribbon.x;                       // one edge catches the light
  col += u_shine * along.x * along.x * t;              // bent grass shows its paler side
  col = mix(col, col * vec3(0.95, 0.88, 0.62), cut * 0.5 * t);   // cut ends dry out
  v_col = mix(col, u_haze, (1.0 - depth) * 0.42);
  gl_Position = place(pos);
}`;

const SEED_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_corner;   // -1 to 1 across and along the seed head
${BLADE_INPUT}
uniform vec3 u_seed;
out vec3 v_col;
out vec2 v_at;
void main() {
  vec2 root = a_rootJoint.xy, joint = a_rootJoint.zw, tip = a_tipWidthTag.xy;
  float tag = a_tipWidthTag.w;
  float row = mod(tag, 16.0), depth = row / 8.0;
  if (mod(floor(tag / 16.0), 2.0) < 0.5 || tag >= 32.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);   // no seed head, or cut off: put it off screen
    return;
  }
  vec2 along = tip - joint;
  along /= max(length(along), 1e-4);
  float len = 3.0 + 6.5 * depth, wide = 0.9 + 1.7 * depth;
  vec2 pos = tip + along * len * (a_corner.y * 0.5 + 0.3) + vec2(-along.y, along.x) * a_corner.x * wide;
  v_at = a_corner;
  v_col = mix(u_seed * (0.82 + 0.36 * vary(root, row)), u_haze, (1.0 - depth) * 0.42);
  gl_Position = place(pos);
}`;

const SEED_FS = `#version 300 es
precision mediump float;
in vec3 v_col;
in vec2 v_at;
out vec4 o_color;
void main() {
  if (dot(v_at, v_at) > 1.0) discard;
  o_color = vec4(v_col * (0.92 + 0.16 * v_at.x), 1.0);
}`;

const FLAT_FS = `#version 300 es
precision mediump float;
in vec3 v_col;
out vec4 o_color;
void main() { o_color = vec4(v_col, 1.0); }`;

const SPRITE_VS = `#version 300 es
uniform vec4 u_box;    // left, top, width, height in field units
uniform vec2 u_size;
out vec2 v_uv;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
  vec2 clip = (u_box.xy + corner * u_box.zw) / u_size * 2.0 - 1.0;
  v_uv = corner;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const SPRITE_FS = `#version 300 es
precision mediump float;
uniform sampler2D u_image;
in vec2 v_uv;
out vec4 o_color;
void main() { o_color = texture(u_image, v_uv); }`;

/** Segments along a blade. More gives a smoother curve; five is enough at this size. */
const SEGMENTS = 5;
const BYTES_PER_BLADE = 32;

export class GlRenderer {
  kind = /** @type {const} */ ('gpu');

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ strict?: boolean }} [options]  `strict` refuses a software-emulated context.
   */
  constructor(canvas, options = {}) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: options.strict === true,
    });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.canvas = canvas;
    this.gl = gl;
    /** How many blades the instance buffer on the GPU has room for. */
    this.capacity = 0;
    this.gpu = this.build();
  }

  /** Creates every GPU object again, after the context was lost and restored. */
  setUp() {
    this.capacity = 0;
    this.gpu = this.build();
  }

  /** Compiles the shaders and creates the buffers and the texture. */
  build() {
    const gl = this.gl;
    const ribbon = new Float32Array((SEGMENTS + 1) * 4);
    for (let i = 0; i <= SEGMENTS; i++) ribbon.set([-1, i / SEGMENTS, 1, i / SEGMENTS], i * 4);
    const instances = gl.createBuffer();
    const texture = gl.createTexture();
    const gpu = {
      sky: this.program(SKY_VS, SKY_FS),
      blade: this.program(BLADE_VS, FLAT_FS),
      seed: this.program(SEED_VS, SEED_FS),
      sprite: this.program(SPRITE_VS, SPRITE_FS),
      instances,
      bladeShape: this.shape(ribbon, instances),
      seedShape: this.shape(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), instances),
      empty: gl.createVertexArray(),
      texture,
    };
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return gpu;
  }

  /**
   * A vertex array that draws `vertices` once per blade.
   * @param {Float32Array} vertices  Two numbers per vertex.
   * @param {WebGLBuffer | null} instances  The buffer the blades are uploaded to.
   */
  shape(vertices, instances) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (const location of [1, 2]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribDivisor(location, 1);
    }
    gl.bindVertexArray(null);
    return { vao, vertices: vertices.length / 2 };
  }

  /** @param {string} vertex @param {string} fragment */
  program(vertex, fragment) {
    const gl = this.gl;
    const program = gl.createProgram();
    for (const [type, source] of /** @type {const} */ ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]])) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('could not create a shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(`shader did not compile: ${gl.getShaderInfoLog(shader)}`);
      }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`shaders did not link: ${gl.getProgramInfoLog(program)}`);
    }
    /** @type {Record<string, WebGLUniformLocation | null>} */
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
    return { program, uniforms };
  }

  get lost() {
    return this.gl.isContextLost();
  }

  /** @param {number} width  CSS pixels @param {number} height @param {number} ratio  Device pixels per CSS pixel. */
  resize(width, height, ratio) {
    this.canvas.width = Math.max(1, Math.round(width * ratio));
    this.canvas.height = Math.max(1, Math.round(height * ratio));
  }

  /** @param {Scene} scene */
  draw(scene) {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    const pal = scene.palette;
    const gpu = this.gpu;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    gl.disable(gl.BLEND);
    let u = this.use(gpu.sky);
    gl.bindVertexArray(gpu.empty);
    gl.uniform2f(u.u_pixels, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.u_horizon, scene.horizon);
    gl.uniform1f(u.u_time, scene.time % 3600);
    gl.uniform1f(u.u_wind, scene.wind);
    gl.uniform1f(u.u_cover, pal.cover);
    gl.uniform1f(u.u_discOn, pal.discOn);
    gl.uniform1f(u.u_stars, pal.stars);
    gl.uniform1f(u.u_skyline, scene.skyline);
    gl.uniform2f(u.u_discAt, pal.discAt[0], pal.discAt[1]);
    gl.uniform3fv(u.u_top, pal.top);
    gl.uniform3fv(u.u_bottom, pal.bottom);
    gl.uniform3fv(u.u_cloud, pal.cloud);
    gl.uniform3fv(u.u_disc, pal.disc);
    gl.uniform3fv(u.u_hillFar, pal.hillFar);
    gl.uniform3fv(u.u_hillNear, pal.hillNear);
    gl.uniform3fv(u.u_groundFar, pal.groundFar);
    gl.uniform3fv(u.u_groundNear, pal.groundNear);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // The blades go to the GPU exactly as the simulation produced them.
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.instances);
    const used = scene.blades.subarray(0, scene.count * 8);
    if (scene.count > this.capacity) {
      gl.bufferData(gl.ARRAY_BUFFER, used, gl.DYNAMIC_DRAW);
      this.capacity = scene.count;
    } else {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, used);
    }

    const front = Math.min(Math.max(scene.frontStart, 0), scene.count);
    this.grass(scene, 0, front);

    gl.enable(gl.BLEND);
    u = this.use(gpu.sprite);
    gl.bindVertexArray(gpu.empty);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene.sprite);
    gl.uniform1i(u.u_image, 0);
    gl.uniform2f(u.u_size, scene.width, scene.height);
    gl.uniform4f(u.u_box, scene.spriteBox.x, scene.spriteBox.y, scene.spriteBox.w, scene.spriteBox.h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);

    this.grass(scene, front, scene.count - front);
    gl.bindVertexArray(null);
  }

  /**
   * Draws a run of blades and then their seed heads.
   * @param {Scene} scene @param {number} first @param {number} count
   */
  grass(scene, first, count) {
    if (count <= 0) return;
    const gl = this.gl;
    const pal = scene.palette;
    const gpu = this.gpu;
    for (const [pass, shape] of /** @type {const} */ ([[gpu.blade, gpu.bladeShape], [gpu.seed, gpu.seedShape]])) {
      const u = this.use(pass);
      gl.bindVertexArray(shape.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gpu.instances);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, BYTES_PER_BLADE, first * BYTES_PER_BLADE);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, BYTES_PER_BLADE, first * BYTES_PER_BLADE + 16);
      gl.uniform2f(u.u_size, scene.width, scene.height);
      gl.uniform3fv(u.u_haze, pal.haze);
      if (pass === gpu.blade) {
        gl.uniform3fv(u.u_tips, pal.tips);
        gl.uniform3fv(u.u_body, pal.body);
        gl.uniform3fv(u.u_base, pal.base);
        gl.uniform3fv(u.u_shine, pal.shine);
        gl.uniform1f(u.u_width, 0.62);
      } else {
        gl.uniform3fv(u.u_seed, pal.seed);
      }
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, shape.vertices, count);
    }
  }

  /** @param {{ program: WebGLProgram, uniforms: Record<string, WebGLUniformLocation | null> }} pass */
  use(pass) {
    this.gl.useProgram(pass.program);
    return pass.uniforms;
  }
}
