/*! React Rewards 3.2.0, bundled canvas effects for the phone.
MIT License

Copyright (c) 2018-2025 Develobear

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

// node_modules/react-rewards/dist/index.js
import { useCallback, useEffect, useInsertionEffect, useRef, useState } from "react";
var defineEffect = (definition) => Object.freeze({
  ...definition,
  defaults: Object.freeze({
    ...definition.defaults
  })
});
var resolveConfig = (effect, overrides = {}) => {
  const config = {
    ...effect.defaults
  };
  for (const key of Object.keys(overrides)) {
    const value = overrides[key];
    if (void 0 !== value) config[key] = value;
  }
  return config;
};
var createPacker = (initialWidth, initialHeight, padding) => {
  let width = initialWidth;
  let height = initialHeight;
  const shelves = [];
  let bottom = padding;
  return {
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    pack: (boxWidth, boxHeight) => {
      const cellWidth = boxWidth + padding;
      const cellHeight = boxHeight + padding;
      for (const shelf of shelves) if (shelf.height >= cellHeight && shelf.height <= 2 * cellHeight && shelf.x + cellWidth <= width) {
        const point2 = {
          x: shelf.x,
          y: shelf.y
        };
        shelf.x += cellWidth;
        return point2;
      }
      if (padding + cellWidth > width || bottom + cellHeight > height) return;
      shelves.push({
        y: bottom,
        height: cellHeight,
        x: padding + cellWidth
      });
      const point = {
        x: padding,
        y: bottom
      };
      bottom += cellHeight;
      return point;
    },
    grow: (nextWidth, nextHeight) => {
      width = Math.max(width, nextWidth);
      height = Math.max(height, nextHeight);
    }
  };
};
var EMOJI_BOX = 1.25;
var EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
var spriteSize = (source) => {
  if ("emoji" in source) {
    const side = source.size * EMOJI_BOX;
    return {
      width: side,
      height: side
    };
  }
  if ("shape" in source && "circle" === source.shape) return {
    width: source.size,
    height: source.size
  };
  return {
    width: source.width,
    height: source.height
  };
};
var spriteKey = (source) => {
  const { width, height } = spriteSize(source);
  const size = `${width}x${height}`;
  if ("shape" in source) return `${source.shape}|${source.color}|${size}`;
  if ("emoji" in source) return `emoji|${source.emoji}|${size}`;
  if ("svg" in source) return `svg|${source.svg}|${size}`;
  return `draw|${source.key}|${size}`;
};
var drawSprite = (ctx, source, image) => {
  const { width, height } = spriteSize(source);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  if ("shape" in source) {
    ctx.fillStyle = source.color;
    if ("rect" === source.shape) ctx.fillRect(0, 0, width, height);
    else {
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, width / 2, 0, 2 * Math.PI);
      ctx.fill();
    }
  } else if ("emoji" in source) {
    ctx.font = `${source.size}px ${EMOJI_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(source.emoji, width / 2, height / 2);
  } else if ("svg" in source) {
    if (image) ctx.drawImage(image, 0, 0, width, height);
  } else source.draw(ctx, width, height);
  ctx.restore();
};
var loadSvgImage = async (svg) => {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
};
var PADDING = 2;
var createDomCanvas = (width, height) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};
var context2d = (canvas) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("The sprite atlas needs a 2D canvas context.");
  return ctx;
};
var createAtlas = (options = {}) => {
  const { createCanvas = createDomCanvas, loadImage = loadSvgImage, initialSize = 256, maxSize = 2048 } = options;
  let canvas;
  let packer = createPacker(initialSize, initialSize, PADDING);
  let version = 0;
  const regions = /* @__PURE__ */ new Map();
  const pending = /* @__PURE__ */ new Map();
  const currentCanvas = () => {
    canvas ??= createCanvas(initialSize, initialSize);
    return canvas;
  };
  const grow = () => {
    const side = Math.max(packer.width, packer.height);
    if (side >= maxSize) return false;
    const next = createCanvas(Math.min(2 * side, maxSize), Math.min(2 * side, maxSize));
    context2d(next).drawImage(currentCanvas(), 0, 0);
    canvas = next;
    packer.grow(next.width, next.height);
    version += 1;
    return true;
  };
  const place = (source, dpr, image) => {
    const { width, height } = spriteSize(source);
    const sw = Math.ceil(width * dpr);
    const sh = Math.ceil(height * dpr);
    if (sw + 2 * PADDING > maxSize || sh + 2 * PADDING > maxSize) throw new RangeError(`A ${sw}x${sh} px sprite does not fit a ${maxSize} px atlas.`);
    let point = packer.pack(sw, sh);
    while (!point) {
      if (!grow()) throw new RangeError("The sprite atlas is full.");
      point = packer.pack(sw, sh);
    }
    const ctx = context2d(currentCanvas());
    ctx.setTransform(dpr, 0, 0, dpr, point.x, point.y);
    drawSprite(ctx, source, image);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    version += 1;
    return {
      sx: point.x,
      sy: point.y,
      sw,
      sh,
      width,
      height
    };
  };
  const loadOne = (source, dpr) => {
    const key = `${spriteKey(source)}@${dpr}`;
    const cached = regions.get(key);
    if (cached) return cached;
    if (!("svg" in source)) {
      const region = place(source, dpr);
      regions.set(key, region);
      return region;
    }
    const inFlight = pending.get(key);
    if (inFlight) return inFlight;
    const promise = loadImage(source.svg).then((image) => {
      const region = place(source, dpr, image);
      regions.set(key, region);
      return region;
    }).finally(() => {
      if (pending.get(key) === promise) pending.delete(key);
    });
    pending.set(key, promise);
    return promise;
  };
  return {
    get canvas() {
      return currentCanvas();
    },
    get version() {
      return version;
    },
    load: (sources, dpr) => {
      try {
        return Promise.all(sources.map((source) => loadOne(source, dpr)));
      } catch (error) {
        return Promise.reject(error);
      }
    },
    clear: () => {
      regions.clear();
      pending.clear();
      packer = createPacker(initialSize, initialSize, PADDING);
      canvas = void 0;
      version += 1;
    }
  };
};
var MAX_DT = 1 / 30;
var createLoop = (scheduler, maxDt = MAX_DT) => {
  const callbacks = /* @__PURE__ */ new Set();
  let handle;
  let lastTime;
  const frame = (time) => {
    handle = scheduler.request(frame);
    const elapsed = void 0 === lastTime ? 0 : (time - lastTime) / 1e3;
    const dt = Math.min(Math.max(elapsed, 0), maxDt);
    lastTime = time;
    for (const callback of [
      ...callbacks
    ]) if (callbacks.has(callback)) callback(dt);
  };
  return {
    get running() {
      return void 0 !== handle;
    },
    add: (callback) => {
      callbacks.add(callback);
      if (void 0 === handle) {
        lastTime = void 0;
        handle = scheduler.request(frame);
      }
      return () => {
        if (!callbacks.delete(callback)) return;
        if (0 === callbacks.size && void 0 !== handle) {
          scheduler.cancel(handle);
          handle = void 0;
        }
      };
    }
  };
};
var ticker_shared;
var getLoop = () => {
  ticker_shared ??= createLoop({
    request: (callback) => requestAnimationFrame(callback),
    cancel: (handle) => cancelAnimationFrame(handle)
  });
  return ticker_shared;
};
var QUERY = "(prefers-reduced-motion: reduce)";
var prefersReducedMotion = () => "function" == typeof matchMedia && matchMedia(QUERY).matches;
var centre = (target) => {
  const box = target.getBoundingClientRect();
  return {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2
  };
};
var resolveOrigin = (origin) => {
  if ("getBoundingClientRect" in origin) return centre(origin);
  if ("current" in origin) return origin.current ? centre(origin.current) : void 0;
  return {
    x: origin.x,
    y: origin.y
  };
};
var createCanvasRenderer = (canvas, ctx) => {
  let dpr = 1;
  const clear = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  return {
    kind: "canvas",
    canvas,
    resize: (width, height, ratio) => {
      dpr = ratio;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    },
    draw: ({ atlas, batches }) => {
      clear();
      const image = atlas.canvas;
      for (const { pool, regions, blend } of batches) {
        ctx.globalCompositeOperation = "additive" === blend ? "lighter" : "source-over";
        const { x, y, rotation, scale, scaleX, scaleY, alpha, sprite } = pool.fields;
        for (let i = 0; i < pool.count; i++) {
          const opacity = alpha[i] ?? 0;
          const region = regions[(sprite[i] ?? 0) | 0];
          if (opacity <= 0 || !region) continue;
          const size = (scale[i] ?? 0) * dpr;
          const kx = size * (scaleX[i] ?? 0);
          const ky = size * (scaleY[i] ?? 0);
          if (0 === kx || 0 === ky) continue;
          const angle = rotation[i] ?? 0;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          ctx.globalAlpha = Math.min(opacity, 1);
          ctx.setTransform(cos * kx, sin * kx, -sin * ky, cos * ky, (x[i] ?? 0) * dpr, (y[i] ?? 0) * dpr);
          ctx.drawImage(image, region.sx, region.sy, region.sw, region.sh, -region.width / 2, -region.height / 2, region.width, region.height);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
    clear,
    dispose: () => {
      clear();
      canvas.width = 0;
      canvas.height = 0;
    }
  };
};
var INSTANCE_FLOATS = 11;
var createInstances = (initialCapacity = 256) => {
  let data = new Float32Array(Math.max(1, Math.floor(initialCapacity)) * INSTANCE_FLOATS);
  let count = 0;
  const runs = [];
  const spare = [];
  const reserve = (needed) => {
    if (needed * INSTANCE_FLOATS <= data.length) return;
    let capacity = data.length / INSTANCE_FLOATS;
    while (capacity < needed) capacity *= 2;
    const next = new Float32Array(capacity * INSTANCE_FLOATS);
    next.set(data.subarray(0, count * INSTANCE_FLOATS));
    data = next;
  };
  const write = (batches) => {
    count = 0;
    runs.length = 0;
    for (const { pool, regions, blend } of batches) {
      reserve(count + pool.count);
      const start = count;
      const { x, y, rotation, scale, scaleX, scaleY, alpha, sprite } = pool.fields;
      for (let i = 0; i < pool.count; i++) {
        const opacity = alpha[i] ?? 0;
        const region = regions[(sprite[i] ?? 0) | 0];
        if (opacity <= 0 || !region || 0 === region.sw || 0 === region.sh) continue;
        const size = scale[i] ?? 0;
        const kx = size * (scaleX[i] ?? 0);
        const ky = size * (scaleY[i] ?? 0);
        if (0 === kx || 0 === ky) continue;
        const ux = kx * region.width / region.sw;
        const uy = ky * region.height / region.sh;
        const angle = rotation[i] ?? 0;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const o = count * INSTANCE_FLOATS;
        data[o] = x[i] ?? 0;
        data[o + 1] = y[i] ?? 0;
        data[o + 2] = Math.min(opacity, 1);
        data[o + 3] = cos * ux;
        data[o + 4] = sin * ux;
        data[o + 5] = -sin * uy;
        data[o + 6] = cos * uy;
        data[o + 7] = region.sx;
        data[o + 8] = region.sy;
        data[o + 9] = region.sw;
        data[o + 10] = region.sh;
        count += 1;
      }
      const written = count - start;
      if (0 === written) continue;
      const last = runs[runs.length - 1];
      if (last?.blend === blend) {
        last.count += written;
        continue;
      }
      let run = spare[runs.length];
      if (!run) {
        run = {
          blend,
          start,
          count: 0
        };
        spare.push(run);
      }
      run.blend = blend;
      run.start = start;
      run.count = written;
      runs.push(run);
    }
  };
  return {
    get data() {
      return data;
    },
    get count() {
      return count;
    },
    runs,
    write
  };
};
var VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec3 a_center;
layout(location = 1) in vec4 a_axes;
layout(location = 2) in vec4 a_rect;
uniform vec2 u_view;
uniform vec2 u_texel;
out vec2 v_uv;
out float v_alpha;
const float MARGIN = 1.0;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 offset = corner * (a_rect.zw * 0.5 + MARGIN);
  vec2 position = a_center.xy + mat2(a_axes) * offset;
  gl_Position = vec4(position * u_view + vec2(-1.0, 1.0), 0.0, 1.0);
  v_uv = (a_rect.xy + a_rect.zw * 0.5 + offset) * u_texel;
  v_alpha = a_center.z;
}
`;
var FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D u_atlas;
in vec2 v_uv;
in float v_alpha;
out vec4 color;
void main() {
  color = texture(u_atlas, v_uv) * v_alpha;
}
`;
var compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("WebGL could not create a shader.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};
var createProgram = (gl) => {
  const program = gl.createProgram();
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`The sprite program failed to link: ${log}`);
  }
  return program;
};
var STRIDE = 44;
var ATTRIBUTES = [
  [
    0,
    3,
    0
  ],
  [
    1,
    4,
    3
  ],
  [
    2,
    4,
    7
  ]
];
var CONTEXT_ATTRIBUTES = {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  preserveDrawingBuffer: false
};
var createWebglRenderer = (canvas, gl, onLost) => {
  const program = createProgram(gl);
  const view = gl.getUniformLocation(program, "u_view");
  const texel = gl.getUniformLocation(program, "u_texel");
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  const instances = createInstances();
  let dpr = 1;
  let uploaded = -1;
  let lost = false;
  gl.useProgram(program);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [location] of ATTRIBUTES) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribDivisor(location, 1);
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  const handleLost = () => {
    lost = true;
    onLost?.();
  };
  canvas.addEventListener("webglcontextlost", handleLost);
  const point = (start) => {
    for (const [location, size, offset] of ATTRIBUTES) gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE, start * STRIDE + 4 * offset);
  };
  const clear = () => {
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  return {
    kind: "webgl",
    canvas,
    resize: (width, height, ratio) => {
      dpr = ratio;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    },
    draw: ({ atlas, batches }) => {
      if (lost) return;
      clear();
      instances.write(batches);
      if (0 === instances.count) return;
      if (atlas.version !== uploaded) {
        const image = atlas.canvas;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.uniform2f(texel, 1 / image.width, 1 / image.height);
        uploaded = atlas.version;
      }
      gl.uniform2f(view, 2 * dpr / canvas.width, -2 * dpr / canvas.height);
      gl.bufferData(gl.ARRAY_BUFFER, instances.data, gl.DYNAMIC_DRAW, 0, 11 * instances.count);
      for (const run of instances.runs) {
        if ("additive" === run.blend) gl.blendFunc(gl.ONE, gl.ONE);
        else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        point(run.start);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, run.count);
      }
    },
    clear: () => {
      if (!lost) clear();
    },
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", handleLost);
      gl.deleteBuffer(buffer);
      gl.deleteTexture(texture);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.width = 0;
      canvas.height = 0;
    }
  };
};
var factories = {
  webgl: (canvas, onLost) => {
    const gl = canvas.getContext("webgl2", CONTEXT_ATTRIBUTES);
    if (!gl) return;
    try {
      return createWebglRenderer(canvas, gl, onLost);
    } catch {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return;
    }
  },
  canvas: (canvas) => {
    const ctx = canvas.getContext("2d");
    return ctx ? createCanvasRenderer(canvas, ctx) : void 0;
  }
};
var select_createRenderer = (preference, createCanvas, onLost = () => {
}) => {
  const kinds = "auto" === preference ? [
    "webgl",
    "canvas"
  ] : [
    preference
  ];
  for (const kind of kinds) {
    const renderer = factories[kind](createCanvas(), onLost);
    if (renderer) return renderer;
  }
};
var IDLE_TIMEOUT = 5e3;
var STYLE = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;";
var createDefaultCanvas = () => document.createElement("canvas");
var createOverlay = (options = {}) => {
  const { createRenderer = (createCanvas, onLost) => select_createRenderer("auto", createCanvas, onLost), idleTimeout = IDLE_TIMEOUT, onUnmount } = options;
  const leases = /* @__PURE__ */ new Set();
  let canvas;
  let renderer;
  let observer;
  let idleTimer;
  let size = "";
  let stale = false;
  const resize = () => {
    if (!canvas || !renderer) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (0 === width || 0 === height) return;
    const dpr = window.devicePixelRatio || 1;
    const next = `${width}x${height}@${dpr}`;
    if (next === size) return;
    size = next;
    renderer.resize(width, height, dpr);
  };
  const mount = () => {
    const created = createRenderer(createDefaultCanvas, () => {
      if (renderer === created) lose();
    });
    if (!created) return;
    const element = created.canvas;
    element.setAttribute("aria-hidden", "true");
    element.style.cssText = STYLE;
    document.body.appendChild(element);
    canvas = element;
    renderer = created;
    if ("function" == typeof ResizeObserver) {
      observer = new ResizeObserver(resize);
      observer.observe(element);
    }
    return created;
  };
  const unmount = () => {
    idleTimer = void 0;
    observer?.disconnect();
    renderer?.dispose();
    canvas?.remove();
    observer = void 0;
    renderer = void 0;
    canvas = void 0;
    size = "";
    stale = false;
    onUnmount?.();
  };
  const lose = () => {
    const lost = [
      ...leases
    ];
    leases.clear();
    clearTimeout(idleTimer);
    unmount();
    for (const lease of lost) lease.onLost?.();
  };
  const highestZ = () => Math.max(...[
    ...leases
  ].map((lease) => lease.zIndex));
  const release = (lease) => {
    if (!leases.delete(lease) || !canvas) return;
    if (leases.size > 0) {
      canvas.style.zIndex = String(highestZ());
      return;
    }
    if (stale) return void unmount();
    renderer?.clear();
    canvas.style.display = "none";
    idleTimer = setTimeout(unmount, idleTimeout);
  };
  return {
    acquire: (zIndex, onLost) => {
      clearTimeout(idleTimer);
      idleTimer = void 0;
      const current = renderer ?? mount();
      if (!current || !canvas) return;
      const lease = {
        zIndex,
        onLost
      };
      leases.add(lease);
      canvas.style.display = "";
      canvas.style.zIndex = String(highestZ());
      resize();
      return {
        renderer: current,
        release: () => release(lease)
      };
    },
    reset: () => {
      if (!renderer) return;
      if (leases.size > 0) {
        stale = true;
        return;
      }
      clearTimeout(idleTimer);
      unmount();
    }
  };
};
var randomSeed = () => Math.floor(Math.random() * 2 ** 32);
var createRng = (seed = randomSeed()) => {
  let state = 0 | seed;
  const next = () => {
    state = state + 1831565813 | 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
  };
  return {
    seed,
    next,
    range: (min, max) => min + next() * (max - min),
    int: (min, max) => min + Math.floor(next() * (max - min)),
    pick: (items) => {
      if (0 === items.length) throw new RangeError("pick() needs at least one item.");
      return items[Math.floor(next() * items.length)];
    }
  };
};
var FIELDS = [
  "x",
  "y",
  "vx",
  "vy",
  "rotation",
  "scale",
  "scaleX",
  "scaleY",
  "alpha",
  "sprite",
  "age",
  "life",
  "s0",
  "s1",
  "s2",
  "s3"
];
var DEFAULTS = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  rotation: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  alpha: 1,
  sprite: 0,
  age: 0,
  life: 0,
  s0: 0,
  s1: 0,
  s2: 0,
  s3: 0
};
var allocateFields = (capacity) => Object.fromEntries(FIELDS.map((field) => [
  field,
  new Float32Array(capacity)
]));
var createPool = (initialCapacity = 64) => {
  let capacity = Math.max(1, Math.floor(initialCapacity));
  let count = 0;
  const fields = allocateFields(capacity);
  const grow = () => {
    capacity *= 2;
    for (const field of FIELDS) {
      const next = new Float32Array(capacity);
      next.set(fields[field]);
      fields[field] = next;
    }
  };
  return {
    get count() {
      return count;
    },
    get capacity() {
      return capacity;
    },
    fields,
    alloc: () => {
      if (count === capacity) grow();
      const index = count;
      count += 1;
      for (const field of FIELDS) fields[field][index] = DEFAULTS[field];
      return index;
    },
    free: (index) => {
      if (!Number.isInteger(index) || index < 0 || index >= count) throw new RangeError(`No live particle at index ${index}.`);
      const last = count - 1;
      if (index !== last) for (const field of FIELDS) {
        const values = fields[field];
        values[index] = values[last] ?? 0;
      }
      count = last;
    },
    clear: () => {
      count = 0;
    }
  };
};
function _define_property(obj, key, value) {
  if (key in obj) Object.defineProperty(obj, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true
  });
  else obj[key] = value;
  return obj;
}
var ParticleView = class {
  get x() {
    return this.pool.fields.x[this.index] ?? 0;
  }
  set x(value) {
    this.pool.fields.x[this.index] = value;
  }
  get y() {
    return this.pool.fields.y[this.index] ?? 0;
  }
  set y(value) {
    this.pool.fields.y[this.index] = value;
  }
  get vx() {
    return this.pool.fields.vx[this.index] ?? 0;
  }
  set vx(value) {
    this.pool.fields.vx[this.index] = value;
  }
  get vy() {
    return this.pool.fields.vy[this.index] ?? 0;
  }
  set vy(value) {
    this.pool.fields.vy[this.index] = value;
  }
  get rotation() {
    return this.pool.fields.rotation[this.index] ?? 0;
  }
  set rotation(value) {
    this.pool.fields.rotation[this.index] = value;
  }
  get scale() {
    return this.pool.fields.scale[this.index] ?? 0;
  }
  set scale(value) {
    this.pool.fields.scale[this.index] = value;
  }
  get scaleX() {
    return this.pool.fields.scaleX[this.index] ?? 0;
  }
  set scaleX(value) {
    this.pool.fields.scaleX[this.index] = value;
  }
  get scaleY() {
    return this.pool.fields.scaleY[this.index] ?? 0;
  }
  set scaleY(value) {
    this.pool.fields.scaleY[this.index] = value;
  }
  get alpha() {
    return this.pool.fields.alpha[this.index] ?? 0;
  }
  set alpha(value) {
    this.pool.fields.alpha[this.index] = value;
  }
  get sprite() {
    return this.pool.fields.sprite[this.index] ?? 0;
  }
  set sprite(value) {
    this.pool.fields.sprite[this.index] = value;
  }
  get age() {
    return this.pool.fields.age[this.index] ?? 0;
  }
  get life() {
    return this.pool.fields.life[this.index] ?? 0;
  }
  set life(value) {
    this.pool.fields.life[this.index] = value;
  }
  get s0() {
    return this.pool.fields.s0[this.index] ?? 0;
  }
  set s0(value) {
    this.pool.fields.s0[this.index] = value;
  }
  get s1() {
    return this.pool.fields.s1[this.index] ?? 0;
  }
  set s1(value) {
    this.pool.fields.s1[this.index] = value;
  }
  get s2() {
    return this.pool.fields.s2[this.index] ?? 0;
  }
  set s2(value) {
    this.pool.fields.s2[this.index] = value;
  }
  get s3() {
    return this.pool.fields.s3[this.index] ?? 0;
  }
  set s3(value) {
    this.pool.fields.s3[this.index] = value;
  }
  constructor(pool) {
    _define_property(this, "index", 0);
    _define_property(this, "pool", void 0);
    this.pool = pool;
  }
};
var createSimulation = (effect, config, options) => {
  const rng = createRng(options.seed);
  const count = Math.max(0, Math.floor(config.count));
  const life = config.lifetime / 1e3;
  const pool = createPool(count);
  const { fields } = pool;
  const current = new ParticleView(pool);
  const child = new ParticleView(pool);
  const add = (x, y) => {
    const index = pool.alloc();
    fields.x[index] = x;
    fields.y[index] = y;
    fields.life[index] = life;
    return index;
  };
  const context = {
    rng,
    spawn: (init) => {
      child.index = add(current.x, current.y);
      init(child);
    }
  };
  for (let i = 0; i < count; i++) {
    current.index = add(options.origin.x, options.origin.y);
    effect.spawn(current, config, rng, i);
  }
  return {
    pool,
    rng,
    get done() {
      return 0 === pool.count;
    },
    step: (dt) => {
      for (let i = pool.count - 1; i >= 0; i--) {
        fields.age[i] = (fields.age[i] ?? 0) + dt;
        const vx = fields.vx[i] ?? 0;
        const vy = fields.vy[i] ?? 0;
        current.index = i;
        effect.update(current, dt, config, context);
        fields.x[i] = (fields.x[i] ?? 0) + (vx + (fields.vx[i] ?? 0)) / 2 * dt;
        fields.y[i] = (fields.y[i] ?? 0) + (vy + (fields.vy[i] ?? 0)) / 2 * dt;
        if ((fields.age[i] ?? 0) >= (fields.life[i] ?? 0)) pool.free(i);
      }
    }
  };
};
var resolveElement = (origin, element) => {
  const target = element ?? ("getBoundingClientRect" in origin || "current" in origin ? origin : void 0);
  if (!target) return;
  return "getBoundingClientRect" in target ? target : target.current ?? void 0;
};
var animatable = (element) => "function" == typeof element.animate;
var playOn = (element, motion, playing) => {
  if (!animatable(element)) return;
  let animation;
  try {
    playing.get(element)?.cancel();
    animation = element.animate([
      ...motion.keyframes
    ], {
      duration: motion.duration,
      easing: motion.easing ?? "linear",
      composite: "add"
    });
  } catch {
    return;
  }
  playing.set(element, animation);
  return () => {
    if (playing.get(element) !== animation) return;
    playing.delete(element);
    animation.cancel();
  };
};
var DEFAULT_Z_INDEX = 2147483647;
var pixelRatio = () => globalThis.devicePixelRatio || 1;
var createStage = ({ loop, overlay, atlas }) => {
  const running = /* @__PURE__ */ new Set();
  const batches = [];
  let stop;
  const playing = /* @__PURE__ */ new WeakMap();
  const frame = (dt) => {
    for (const burst of running) {
      try {
        burst.simulation.step(dt);
      } catch {
        burst.end("complete");
        continue;
      }
      if (burst.simulation.done) burst.end("complete");
    }
    batches.length = 0;
    let renderer;
    for (const burst of running) {
      batches.push(burst.batch);
      renderer = burst.renderer;
    }
    renderer?.draw({
      atlas,
      batches
    });
  };
  const fire = (effect, options) => {
    let resolve = () => {
    };
    const finished = new Promise((settle) => {
      resolve = settle;
    });
    let ended = false;
    let release;
    let still;
    let entry;
    const end = (how) => {
      if (ended) return;
      ended = true;
      if (entry) {
        running.delete(entry);
        if (0 === running.size) {
          stop?.();
          stop = void 0;
        }
      }
      release?.();
      if ("cancelled" === how) still?.();
      const { onComplete } = options;
      if (onComplete && "cancelled" !== how) queueMicrotask(onComplete);
      resolve(how);
    };
    const burst = (renderer) => ({
      cancel: () => end("cancelled"),
      finished,
      renderer: renderer?.kind
    });
    const respectReducedMotion = options.respectReducedMotion ?? true;
    const origin = resolveOrigin(options.origin);
    const element = resolveElement(options.origin, options.element);
    if (respectReducedMotion && prefersReducedMotion() || !origin) {
      end("skipped");
      return burst();
    }
    const lease = overlay.acquire(options.zIndex ?? DEFAULT_Z_INDEX, () => end(entry ? "complete" : "skipped"));
    if (!lease) {
      end("skipped");
      return burst();
    }
    release = lease.release;
    let config;
    let sources;
    let motion;
    try {
      config = resolveConfig(effect, options.config);
      sources = effect.sprites(config);
      motion = element ? effect.animation?.(config) : void 0;
    } catch {
      end("skipped");
      return burst(lease.renderer);
    }
    atlas.load(sources, pixelRatio()).then((regions) => {
      if (ended) return;
      let simulation;
      try {
        simulation = createSimulation(effect, config, {
          origin,
          seed: options.seed
        });
      } catch {
        end("skipped");
        return;
      }
      entry = {
        simulation,
        batch: {
          pool: simulation.pool,
          regions,
          blend: effect.blend
        },
        renderer: lease.renderer,
        end
      };
      running.add(entry);
      stop ??= loop.add(frame);
      if (element && motion) still = playOn(element, motion, playing);
    }, () => end("skipped"));
    return burst(lease.renderer);
  };
  return {
    fire
  };
};
var stage_preference = "auto";
var stage_shared;
var getStage = () => {
  if (!stage_shared) {
    const atlas = createAtlas();
    const overlay = createOverlay({
      createRenderer: (createCanvas, onLost) => select_createRenderer(stage_preference, createCanvas, onLost),
      onUnmount: () => atlas.clear()
    });
    stage_shared = {
      stage: createStage({
        loop: getLoop(),
        atlas,
        overlay
      }),
      overlay
    };
  }
  return stage_shared.stage;
};
var setRenderer = (next) => {
  if (next === stage_preference) return;
  stage_preference = next;
  stage_shared?.overlay.reset();
};
var stage_fire = (effect, options) => getStage().fire(effect, options);
var clamp = (value, min, max) => Math.min(Math.max(value, min), max);
var lerp = (from, to, t) => from + (to - from) * t;
var degToRad = (degrees) => Math.PI / 180 * degrees;
var damp = (value, rate, dt) => value * Math.exp(-rate * dt);
var accelerate = (velocity, acceleration, drag, dt) => {
  if (0 === drag) return velocity + acceleration * dt;
  const terminal = acceleration / drag;
  return terminal + (velocity - terminal) * Math.exp(-drag * dt);
};
var easeOutCubic = (t) => 1 - (1 - t) ** 3;
var easeInOutCubic = (t) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
var ASPECT = 3040 / 976;
var POP = 0.15;
var emoji_effect_FADE = 0.2;
var effect_TILT = degToRad(15);
var emoji = /* @__PURE__ */ defineEffect({
  name: "emoji",
  blend: "normal",
  defaults: {
    count: 20,
    size: 25,
    emojis: [
      "\u{1F984}",
      "\u26A1\uFE0F",
      "\u{1F970}"
    ],
    angle: 90,
    spread: 45,
    velocity: 1500,
    drag: 3,
    gravity: 900,
    lifetime: 3e3,
    rotate: true
  },
  sprites: ({ size, emojis }) => emojis.map((glyph) => ({
    emoji: glyph,
    size
  })),
  spawn: (p, config, rng, index) => {
    const direction = degToRad(config.angle + rng.range(-0.5, 0.5) * config.spread);
    const speed = config.velocity * rng.range(0.5, 1.5);
    p.vx = Math.cos(direction) * speed;
    p.vy = -Math.sin(direction) * speed;
    p.sprite = index % config.emojis.length;
    p.life *= rng.range(0.85, 1);
    p.s0 = rng.range(0.9, 1.1);
    p.scale = 0;
    const tilt = rng.range(-effect_TILT, effect_TILT);
    const spin = rng.range(0.5, 2) * (rng.next() < 0.5 ? -1 : 1);
    if (config.rotate) {
      p.rotation = tilt;
      p.s1 = spin;
    }
  },
  update: (p, dt, config) => {
    p.vx = damp(p.vx, config.drag, dt);
    p.vy = accelerate(p.vy, config.gravity, config.drag, dt);
    p.rotation += p.s1 * dt;
    p.scale = p.s0 * easeOutCubic(clamp(p.age / POP, 0, 1));
    p.alpha = clamp((p.life - p.age) / (p.life * emoji_effect_FADE), 0, 1);
  }
});
var noise_noise = (seed, n) => {
  let h = Math.imul(0 | seed, 668265261) ^ Math.imul(0 | n, 2654435761);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  return ((h ^ h >>> 16) >>> 0) / 2 ** 32;
};
var path_TRAIL = 3;
var placeAt = (path, t) => {
  const { theta, from, swirl, drag } = path;
  const flown = Math.max(0, t - path.delay);
  const left = Math.exp(-drag * flown);
  const q = 1 - left;
  const back = Math.max(0, 1 - path_TRAIL * left);
  const span = path.to - from;
  const r = from + span * q;
  const angle = theta + swirl * q;
  const middle = (q + back) / 2;
  const across = (from + span * middle) * swirl;
  return {
    x: r * Math.cos(angle),
    y: r * Math.sin(angle),
    direction: theta + swirl * middle + Math.atan2(across, span),
    length: (q - back) * Math.hypot(span, across),
    flown,
    covered: q
  };
};
var ringAt = (drag, t) => 1 - Math.exp(-drag * Math.max(0, t));
var BACK = 3;
var easeOutBack = (t) => {
  const x = t - 1;
  return 1 + (BACK + 1) * x * x * x + BACK * x * x;
};
var STAR_BOX = 1.75;
var STAR_ACROSS = 0.8;
var STAR_WAIST = 0.16;
var TAIL_BOX = 0.7;
var TAIL_CORE = 0.08;
var TAIL_HALO = 0.22;
var TAIL_WIDEST = 0.85;
var DOT_BOX = 2.4;
var FLASH_TINT = 0.65;
var sprites_channels = (ctx, color) => {
  ctx.fillStyle = color;
  const value = String(ctx.fillStyle);
  if (/^#[\da-f]{6}$/i.test(value)) {
    const n = Number.parseInt(value.slice(1), 16);
    return [
      n >> 16 & 255,
      n >> 8 & 255,
      255 & n
    ];
  }
  const match = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(value);
  return match ? [
    Number(match[1]),
    Number(match[2]),
    Number(match[3])
  ] : void 0;
};
var rgba = ([r, g, b], alpha) => `rgba(${r},${g},${b},${alpha})`;
var sprites_star = (color, size) => ({
  key: `pop-star|${color}`,
  width: size * STAR_BOX,
  height: size * STAR_BOX,
  draw: (ctx, width) => {
    const c = width / 2;
    const rgb = sprites_channels(ctx, color);
    if (rgb) {
      const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
      halo.addColorStop(0, rgba(rgb, 0.45));
      halo.addColorStop(0.3, rgba(rgb, 0.2));
      halo.addColorStop(0.62, rgba(rgb, 0.06));
      halo.addColorStop(1, rgba(rgb, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, width);
    }
    const along = width / STAR_BOX / 2;
    const across = along * STAR_ACROSS;
    const waist = along * STAR_WAIST;
    ctx.beginPath();
    ctx.moveTo(c + along, c);
    ctx.quadraticCurveTo(c + waist, c + waist, c, c + across);
    ctx.quadraticCurveTo(c - waist, c + waist, c - along, c);
    ctx.quadraticCurveTo(c - waist, c - waist, c, c - across);
    ctx.quadraticCurveTo(c + waist, c - waist, c + along, c);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
});
var tail = (color, size) => ({
  key: `pop-tail|${color}`,
  width: 2 * size,
  height: size * TAIL_BOX,
  draw: (ctx, width, height) => {
    const length = width / 2;
    const middle = height / 2;
    const needle = (half) => {
      ctx.beginPath();
      ctx.moveTo(0, middle);
      ctx.lineTo(length * TAIL_WIDEST, middle - half);
      ctx.quadraticCurveTo(length, middle - half, length, middle);
      ctx.quadraticCurveTo(length, middle + half, length * TAIL_WIDEST, middle + half);
      ctx.closePath();
    };
    const rgb = sprites_channels(ctx, color);
    if (!rgb) {
      needle(length * TAIL_CORE);
      ctx.fillStyle = color;
      ctx.fill();
      return;
    }
    const fade = (alpha) => {
      const gradient = ctx.createLinearGradient(0, 0, length, 0);
      gradient.addColorStop(0, rgba(rgb, 0));
      gradient.addColorStop(0.5, rgba(rgb, 0.35 * alpha));
      gradient.addColorStop(1, rgba(rgb, alpha));
      return gradient;
    };
    needle(length * TAIL_HALO);
    ctx.fillStyle = fade(0.2);
    ctx.fill();
    needle(length * TAIL_CORE);
    ctx.fillStyle = fade(1);
    ctx.fill();
  }
});
var dot = (color, diameter) => ({
  key: `pop-dot|${color}`,
  width: diameter * DOT_BOX,
  height: diameter * DOT_BOX,
  draw: (ctx, width) => {
    const c = width / 2;
    const core = c / DOT_BOX;
    const rgb = sprites_channels(ctx, color);
    if (rgb) {
      const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
      halo.addColorStop(0, rgba(rgb, 0.5));
      halo.addColorStop(1 / DOT_BOX, rgba(rgb, 0.3));
      halo.addColorStop(0.7, rgba(rgb, 0.08));
      halo.addColorStop(1, rgba(rgb, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, width);
    }
    ctx.beginPath();
    ctx.arc(c, c, core, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
});
var sprites_flash = (color, size) => ({
  key: `pop-flash|${color}`,
  width: size,
  height: size,
  draw: (ctx, width) => {
    const r = width / 2;
    const rgb = sprites_channels(ctx, color);
    if (!rgb) {
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(r, r, r / 2, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      return;
    }
    const paler = (v) => Math.round(v + (255 - v) * FLASH_TINT);
    const pale = [
      paler(rgb[0]),
      paler(rgb[1]),
      paler(rgb[2])
    ];
    const light = ctx.createRadialGradient(r, r, 0, r, r, r);
    light.addColorStop(0, rgba(pale, 1));
    light.addColorStop(0.25, rgba(rgb, 0.7));
    light.addColorStop(0.55, rgba(rgb, 0.25));
    light.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, width);
  }
});
var LONG = 0;
var SHORT = 1;
var LONG_TAIL = 2;
var DOT = 4;
var pop_effect_FLASH = 5;
var DONE = 0;
var FRESH = 1;
var LEAD = 2;
var SHARED = 1013904242;
var JITTER = 0.12;
var START = 0.2;
var SHORT_REACH = 0.62;
var SHORT_SIZE = 0.7;
var REACH_JITTER = 0.06;
var SIZE_JITTER = 0.1;
var STREAK_DRAG = 6;
var SHORT_DELAY = 0.06;
var TIP = 0.35;
var BLOOM_FROM = 0.25;
var BLOOM_TO = 0.5;
var TWINKLE_MIN = 3;
var TWINKLE_MAX = 4.5;
var TWINKLE_RAMP = 0.12;
var TWINKLE_SHRINK = 0.4;
var TWINKLE_DIM = 0.25;
var SHRINK = 0.25;
var END_JITTER = 0.08;
var effect_SPIN = 1.5;
var TAIL_LIFE = 0.75;
var TAIL_FADE = 0.1;
var RING_DRAG = 8;
var RING_FROM = 0.3;
var RING_TO = 1.15;
var RING_LIFE = 0.45;
var THIN = 0.55;
var DOT_SIZE = 0.2;
var effect_FLASH_LIFE = 0.12;
var effect_FLASH_SIZE = 1.2;
var FLASH_FROM = 0.6;
var effect_FLASH_ALPHA = 0.85;
var HIDE = 0.03;
var RETURN = 0.175;
var SETTLE = 0.6;
var SPRING = "cubic-bezier(0.3, 1.9, 0.6, 1)";
var seconds = (config) => Math.max(config.lifetime, 1) / 1e3;
var sizeOf = (kind, seed) => (kind === LONG ? 1 : SHORT_SIZE) * (1 + SIZE_JITTER * (2 * noise_noise(seed, 0) - 1));
var pathOf = (kind, theta, seed, config) => {
  const time = seconds(config);
  const long = kind === LONG;
  return {
    theta,
    from: config.radius * START,
    to: config.radius * (long ? 1 : SHORT_REACH) * (1 + REACH_JITTER * (2 * noise_noise(seed, 0) - 1)),
    swirl: -degToRad(config.swirl),
    drag: STREAK_DRAG / time,
    delay: long ? 0 : SHORT_DELAY * time
  };
};
var effect_shine = (p, config, path, at, t) => {
  if (t < path.delay) {
    p.alpha = 0;
    return;
  }
  const time = seconds(config);
  const seed = p.s2;
  const since = at.flown / time;
  const bloom = lerp(TIP, 1, easeOutBack(clamp((since - BLOOM_FROM) / (BLOOM_TO - BLOOM_FROM), 0, 1)));
  const twinkling = since - BLOOM_TO;
  let dip = 0;
  if (twinkling > 0) {
    const rate = lerp(TWINKLE_MIN, TWINKLE_MAX, noise_noise(seed, 1));
    const phase = 2 * Math.PI * (rate * twinkling + noise_noise(seed, 2));
    dip = easeInOutCubic(clamp(twinkling / TWINKLE_RAMP, 0, 1)) * (1 - Math.cos(phase)) / 2;
  }
  const shrink = easeOutCubic(clamp((p.life - p.age) / (SHRINK * time), 0, 1));
  p.alpha = 1 - TWINKLE_DIM * dip;
  p.scale = sizeOf(p.s0, seed) * bloom * (1 - TWINKLE_SHRINK * dip) * shrink;
  p.rotation = at.direction + effect_SPIN * path.swirl * since * at.covered;
};
var streak = (p, config, at, kind) => {
  const base = sizeOf(kind, p.s2);
  const width = config.size * base;
  const stretch = width > 0 ? at.length / width : 0;
  p.rotation = at.direction;
  p.scale = base;
  p.scaleX = stretch;
  p.alpha = clamp(stretch, 0, 1) * clamp((p.life - p.age) / (TAIL_FADE * seconds(config)), 0, 1);
};
var ring = (p, config, t, covered) => {
  const spent = clamp(t / (RING_LIFE * seconds(config)), 0, 1);
  p.scale = 1 - THIN * covered;
  p.alpha = 1 - spent * spent;
};
var effect_glow = (p, config, t) => {
  const x = clamp(t / (effect_FLASH_LIFE * seconds(config)), 0, 1);
  p.scale = lerp(FLASH_FROM, 1, easeOutCubic(x));
  p.alpha = effect_FLASH_ALPHA * (1 - x);
};
var emit = (p, config, ctx, path, at, t) => {
  const time = seconds(config);
  const colours = config.colors.length;
  const kind = p.s0;
  const theta = p.s1;
  const seed = p.s2;
  const lead = p.s3 === LEAD;
  const tailSprite = colours + p.sprite;
  const tailLife = path.delay + TAIL_LIFE * time - t;
  if (tailLife > 0) ctx.spawn((s) => {
    s.s0 = kind + LONG_TAIL;
    s.s1 = theta;
    s.s2 = seed;
    s.s3 = t;
    s.sprite = tailSprite;
    s.life = tailLife;
    streak(s, config, at, kind);
  });
  if (!lead) return;
  const flashLife = effect_FLASH_LIFE * time - t;
  if (flashLife > 0) ctx.spawn((f) => {
    f.s0 = pop_effect_FLASH;
    f.s3 = t;
    f.sprite = 2 * colours + 1;
    f.life = flashLife;
    f.x -= at.x;
    f.y -= at.y;
    effect_glow(f, config, t);
  });
  const dots = Math.max(0, Math.floor(config.dots));
  const ringLife = RING_LIFE * time - t;
  if (ringLife <= 0) return;
  const turn = createRng(ctx.rng.seed ^ SHARED).next() * Math.PI * 2;
  const covered = ringAt(RING_DRAG / time, t);
  const r = config.radius * lerp(RING_FROM, RING_TO, covered);
  for (let j = 0; j < dots; j++) {
    const angle = turn + Math.PI * (2 * j + 1) / dots;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.spawn((d) => {
      d.s0 = DOT;
      d.s1 = cos;
      d.s2 = sin;
      d.s3 = t;
      d.sprite = 2 * colours;
      d.life = ringLife;
      d.x += r * cos - at.x;
      d.y += r * sin - at.y;
      ring(d, config, t, covered);
    });
  }
};
var pop_effect_pop = /* @__PURE__ */ defineEffect({
  name: "pop",
  blend: "normal",
  defaults: {
    count: 10,
    dots: 5,
    size: 18,
    radius: 80,
    swirl: 20,
    lifetime: 1500,
    bounce: true,
    colors: [
      "#FF4D79",
      "#F59E0B",
      "#8B5CF6",
      "#1FB2F5"
    ]
  },
  sprites: (config) => {
    const { colors, size } = config;
    const first = colors[0];
    if (void 0 === first) return [];
    return [
      ...colors.map((color) => sprites_star(color, size)),
      ...colors.map((color) => tail(color, size)),
      dot(first, size * DOT_SIZE),
      sprites_flash(first, config.radius * effect_FLASH_SIZE)
    ];
  },
  animation: (config) => config.bounce ? {
    duration: 1e3 * seconds(config) * SETTLE,
    keyframes: [
      {
        transform: "scale(1)",
        easing: "ease-in"
      },
      {
        transform: "scale(0)",
        offset: HIDE / SETTLE
      },
      {
        transform: "scale(0)",
        offset: RETURN / SETTLE,
        easing: SPRING
      },
      {
        transform: "scale(1)"
      }
    ]
  } : void 0,
  spawn: (p, config, rng, index) => {
    const stars = Math.max(1, Math.floor(config.count));
    const colours = Math.max(1, config.colors.length);
    const shared = createRng(rng.seed ^ SHARED);
    const turn = shared.next() * Math.PI * 2;
    const first = shared.int(0, colours);
    const share = (index + rng.range(-JITTER, JITTER)) / stars;
    const seed = rng.int(0, 2 ** 24);
    const kind = index % 2 === 0 ? LONG : SHORT;
    p.s0 = kind;
    p.s1 = (turn + share * Math.PI * 2) % (2 * Math.PI);
    p.s2 = seed;
    p.s3 = 0 === index ? LEAD : FRESH;
    p.sprite = (first + index) % colours;
    p.life *= 1 - END_JITTER * noise_noise(seed, 3);
    const path = pathOf(kind, p.s1, seed, config);
    const at = placeAt(path, 0);
    p.x += at.x;
    p.y += at.y;
    effect_shine(p, config, path, at, 0);
  },
  update: (p, dt, config, ctx) => {
    const role = p.s0;
    if (role === pop_effect_FLASH) return void effect_glow(p, config, p.age + p.s3);
    if (role === DOT) {
      const t2 = p.age + p.s3;
      const drag = RING_DRAG / seconds(config);
      const covered = ringAt(drag, t2);
      const out = config.radius * (RING_TO - RING_FROM) * (covered - ringAt(drag, t2 - dt));
      p.x += out * p.s1;
      p.y += out * p.s2;
      ring(p, config, t2, covered);
      return;
    }
    const isTail = role >= LONG_TAIL;
    const kind = isTail ? role - LONG_TAIL : role;
    const t = p.age + (isTail ? p.s3 : 0);
    const path = pathOf(kind, p.s1, p.s2, config);
    const was = placeAt(path, t - dt);
    const at = placeAt(path, t);
    p.x += at.x - was.x;
    p.y += at.y - was.y;
    if (isTail) return void streak(p, config, at, kind);
    if (p.s3 !== DONE) {
      emit(p, config, ctx, path, at, t);
      p.s3 = DONE;
    }
    effect_shine(p, config, path, at, t);
  }
});
export {
  emoji,
  stage_fire as fire,
  pop_effect_pop as pop,
  setRenderer
};
