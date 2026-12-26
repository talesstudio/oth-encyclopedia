const Glow = (() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const linear = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const grey = linear(214 / 255);
  const seen = (...tones) => tones.map(tone => linear(tone / 255) / 2 ** 0.5);
  const styles = {
    fae: { colour: [1, 1, 0.39215687], bright: seen(255, 176, 64), bloom: 0.5, speed: 4, sway: 0.045, size: 38.6 },
    light: { colour: [1, 1, 0.39215687], bright: [1, 1, 0.39215687], bloom: 0.75, speed: 4, sway: 2.5 / 74, size: 74 },
    ask: { colour: [1, 1, 0.39215687], bright: [1, 1, 0.39215687], bloom: 1, speed: 2.5, sway: 2.5 / 54, size: 54 },
    told: { colour: [grey, grey, grey], bright: [grey, grey, grey], bloom: 0.5, speed: 4, sway: 0, size: 38.6 },
    deal: { colour: [1, 1, 0.39215687], bright: [1, 1, 0.39215687], bloom: 0.5, speed: 4, sway: 0, size: 38.6 },
    blood: { colour: [grey, grey, grey], bright: [grey, grey, grey], bloom: 0.5, speed: 4, sway: 0, size: 38.6 },
    virtuoso: { colour: [grey, grey, grey], bright: [1, 0.26, 0.27], bloom: 0.5, speed: 4, sway: 0.045, size: 38.6 },
    watcher: { colour: [0, 0, 0], bright: [0.6862745, 0.6862745, 0.6862745], bloom: 0.5, speed: 4, sway: 0.045, size: 38.6 },
    wanderer: { colour: [0, 0, 0], bright: seen(168, 14, 30), bloom: 0.5, speed: 4, sway: 0.045, size: 38.6 }
  };
  const spread = 21;
  const threshold = linear(0.5);
  const intensity = 0.25;
  const scatter = 0.7;
  const levels = 6;
  const cell = 32;
  const foot = 22;

  const lines = [];
  const slots = new Map();
  let gl = null;
  let canvas = null;
  let atlas = null;
  let programs = null;
  let targets = null;
  let buffer = null;
  let ready = false;
  let blank = false;

  const vertex = `#version 300 es
in vec2 a;
out vec2 uv;
void main() { uv = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;

  const sources = {
    letters: [`#version 300 es
in vec2 at;
in vec2 cut;
in vec3 tint;
uniform vec2 size;
out vec2 texel;
out vec3 colour;
void main() {
  texel = cut;
  colour = tint;
  gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0., 1.);
}`, `#version 300 es
precision highp float;
in vec2 texel;
in vec3 colour;
uniform sampler2D atlas;
uniform vec2 sheet;
out vec4 result;
void main() {
  vec2 wide = fwidth(texel);
  vec2 seam = floor(texel + .5);
  vec2 spot = seam + clamp((texel - seam) / wide, -.5, .5);
  float cover = texture(atlas, spot / sheet).a;
  result = vec4(colour * cover, cover);
}`],
    threshold: [vertex, `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D source;
uniform vec2 step_;
uniform float limit;
out vec4 result;
vec3 pass(vec2 at) {
  vec3 c = texture(source, at).rgb;
  float knee = limit * .5;
  float peak = max(c.r, max(c.g, c.b));
  float soft = clamp(peak - limit + knee, 0., 2. * knee);
  soft = soft * soft / (4. * knee + 1e-5);
  return c * max(soft, peak - limit) / max(peak, 1e-5);
}
void main() {
  vec2 h = step_ * .5;
  result = vec4((pass(uv - h) + pass(uv + h) + pass(uv + vec2(h.x, -h.y)) + pass(uv + vec2(-h.x, h.y))) * .25, 1.);
}`],
    copy: [vertex, `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D source;
out vec4 result;
void main() { result = texture(source, uv); }`],
    blur: [vertex, `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D source;
uniform vec2 step_;
out vec4 result;
void main() {
  vec3 sum = texture(source, uv).rgb * .2270270270;
  sum += (texture(source, uv + step_).rgb + texture(source, uv - step_).rgb) * .1945945946;
  sum += (texture(source, uv + step_ * 2.).rgb + texture(source, uv - step_ * 2.).rgb) * .1216216216;
  sum += (texture(source, uv + step_ * 3.).rgb + texture(source, uv - step_ * 3.).rgb) * .0540540541;
  sum += (texture(source, uv + step_ * 4.).rgb + texture(source, uv - step_ * 4.).rgb) * .0162162162;
  result = vec4(sum, 1.);
}`],
    rise: [vertex, `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D source;
uniform sampler2D low;
uniform float amount;
out vec4 result;
void main() { result = vec4(mix(texture(source, uv).rgb, texture(low, uv).rgb, amount), 1.); }`],
    final: [vertex, `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D source;
uniform sampler2D low;
uniform float amount;
out vec4 result;
vec3 encode(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main() {
  vec4 base = texture(source, uv);
  vec3 c = base.rgb + texture(low, uv).rgb * amount;
  vec3 seen = encode(min(c, 1.));
  result = vec4(seen, max(base.a, max(seen.r, max(seen.g, seen.b))));
}`]
  };

  function build([vert, frag]) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, vert === vertex ? "a" : "at");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const spots = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i);
      spots[name] = gl.getUniformLocation(program, name);
    }
    return { program, spots };
  }

  function draw(letters) {
    const across = 16;
    const sheet = document.createElement("canvas");
    sheet.width = across * cell;
    sheet.height = Math.ceil(letters.length / across) * cell;
    const ink = sheet.getContext("2d", { willReadFrequently: true });
    ink.font = '16px "Tales", "Marks"';
    letters.forEach((letter, index) => {
      const x = index % across * cell;
      const y = Math.floor(index / across) * cell;
      ink.fillText(letter, x + 6, y + foot);
      slots.set(letter, [x, y]);
    });
    const pixels = ink.getImageData(0, 0, sheet.width, sheet.height);
    for (let i = 3; i < pixels.data.length; i += 4) {
      const solid = pixels.data[i] > 127 ? 255 : 0;
      pixels.data[i - 3] = pixels.data[i - 2] = pixels.data[i - 1] = pixels.data[i] = solid;
    }
    atlas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    atlas.size = [sheet.width, sheet.height];
  }

  function target(wide, tall) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, wide, tall);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, frame, wide, tall };
  }

  function fit(scale) {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const wide = Math.max(1, Math.round(innerWidth * ratio));
    const tall = Math.max(1, Math.round(innerHeight * ratio));
    if (targets && targets.scene.wide === wide && targets.scene.tall === tall && targets.scale === scale) return ratio;
    if (targets) {
      for (const item of [targets.scene, ...targets.down, ...targets.side, ...targets.soft, ...targets.up]) {
        gl.deleteTexture(item.texture);
        gl.deleteFramebuffer(item.frame);
      }
    }
    canvas.width = wide;
    canvas.height = tall;
    const half = value => Math.max(1, value + 1 >> 1);
    let [w, h] = [half(Math.round(innerWidth * scale)), half(Math.round(innerHeight * scale))];
    targets = { scale, scene: target(wide, tall), down: [], side: [], soft: [], up: [] };
    for (let i = 0; i < levels; i++) {
      for (const kind of ["down", "side", "soft", "up"]) targets[kind].push(target(w, h));
      [w, h] = [half(w), half(h)];
    }
    return ratio;
  }

  function use(name, into, inputs, values = {}) {
    const { program, spots } = programs[name];
    gl.useProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into ? into.frame : null);
    gl.viewport(0, 0, into ? into.wide : canvas.width, into ? into.tall : canvas.height);
    Object.entries(inputs).forEach(([key, input], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, input.texture);
      gl.uniform1i(spots[key], unit);
    });
    for (const [key, value] of Object.entries(values)) {
      if (Array.isArray(value)) gl.uniform2f(spots[key], ...value);
      else gl.uniform1f(spots[key], value);
    }
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer.screen);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function settle(line) {
    const origin = line.host.getBoundingClientRect();
    line.em = parseFloat(getComputedStyle(line.host).fontSize);
    if (!line.letters.length) return;
    const probe = document.createElement("b");
    probe.className = "probe";
    const first = line.letters[0];
    first.mark.append(probe);
    line.base = (probe.getBoundingClientRect().bottom - first.mark.getBoundingClientRect().top) / line.em;
    probe.remove();
    for (const letter of line.letters) {
      const box = letter.mark.getBoundingClientRect();
      letter.x = box.left - origin.left;
      letter.y = box.top - origin.top + line.base * line.em;
    }
    line.wide = origin.width;
  }

  function paint(now) {
    requestAnimationFrame(paint);
    const time = calm ? 0 : now / 1000;
    const quads = [];
    let ratio = 0;
    for (const line of lines) {
      if (!line.host.isConnected) continue;
      const box = line.host.getBoundingClientRect();
      if (box.bottom < -100 || box.top > innerHeight + 100) continue;
      if (box.width !== line.wide) settle(line);
      ratio ||= fit(Math.round(line.style.size / line.em * 20) / 20);
      const { speed, sway, bloom, colour, bright } = line.style;
      const push = 2 ** bloom;
      const unit = line.em / 16 * ratio;
      for (const letter of line.letters) {
        if (!line.whole && letter.mark.className !== "said") continue;
        const slot = slots.get(letter.mark.textContent);
        const x = Math.round((box.left + letter.x) * ratio) - 6 * unit;
        const y = (box.top + letter.y - (calm ? 0 : Math.sin(time * speed + letter.index * spread) * sway * line.em)) * ratio - foot * unit;
        const side = cell * unit;
        const [r, g, b] = (letter.bright ? bright : colour).map(value => value * push);
        const corner = (dx, dy) => quads.push(x + dx * side, y + dy * side, slot[0] + dx * cell, slot[1] + dy * cell, r, g, b);
        corner(0, 0);
        corner(1, 0);
        corner(0, 1);
        corner(0, 1);
        corner(1, 0);
        corner(1, 1);
      }
    }
    if (!quads.length) {
      if (!blank) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        blank = true;
      }
      return;
    }
    blank = false;

    const { scene, down, side, soft, up } = targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.frame);
    gl.viewport(0, 0, scene.wide, scene.tall);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const { program, spots } = programs.letters;
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.uniform1i(spots.atlas, 0);
    gl.uniform2f(spots.sheet, ...atlas.size);
    gl.uniform2f(spots.size, scene.wide, scene.tall);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer.quads);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(quads), gl.STREAM_DRAW);
    [["at", 2, 0], ["cut", 2, 8], ["tint", 3, 16]].forEach(([name, count, offset]) => {
      const spot = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(spot);
      gl.vertexAttribPointer(spot, count, gl.FLOAT, false, 28, offset);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, quads.length / 7);
    for (let i = 1; i < 3; i++) gl.disableVertexAttribArray(i);

    use("threshold", down[0], { source: scene }, { step_: [1 / scene.wide, 1 / scene.tall], limit: threshold });
    for (let i = 1; i < levels; i++) use("copy", down[i], { source: down[i - 1] });
    for (let i = 0; i < levels; i++) {
      use("blur", side[i], { source: down[i] }, { step_: [1 / down[i].wide, 0] });
      use("blur", soft[i], { source: side[i] }, { step_: [0, 1 / down[i].tall] });
    }
    let low = soft[levels - 1];
    for (let i = levels - 2; i >= 0; i--) {
      use("rise", up[i], { source: soft[i], low }, { amount: scatter });
      low = up[i];
    }
    use("final", null, { source: scene, low }, { amount: intensity });
  }

  function show() {
    if (atlas) gl.deleteTexture(atlas);
    draw([...new Set(lines.flatMap(line => line.letters.map(letter => letter.mark.textContent)))]);
    document.body.append(canvas);
    document.body.classList.add("glowing");
  }

  async function start() {
    if (canvas) {
      if (ready) show();
      return;
    }
    canvas = document.createElement("canvas");
    canvas.className = "glow-layer";
    canvas.setAttribute("aria-hidden", "true");
    gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return;
    try {
      await Promise.all([document.fonts.load('16px "Tales"', "a"), document.fonts.load('16px "Marks"', ",")]);
      programs = Object.fromEntries(Object.entries(sources).map(([name, pair]) => [name, build(pair)]));
      buffer = { screen: gl.createBuffer(), quads: gl.createBuffer() };
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer.screen);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      show();
    } catch (problem) {
      console.error(problem);
      return;
    }
    ready = true;
    requestAnimationFrame(paint);
  }

  function spell(host, name, whole) {
    const line = { host, style: styles[name] || styles.told, whole, letters: [], steps: [], wide: -1 };
    const shell = document.createElement("span");
    shell.setAttribute("aria-hidden", "true");
    const plain = host.textContent;
    let index = 0;
    const write = (text, parent, bright) => {
      for (const piece of text.split(/( )/)) {
        if (piece === " ") {
          parent.append(" ");
          line.steps.push({ letter: " " });
          index++;
        }
        if (!piece.trim()) continue;
        const word = document.createElement("span");
        word.className = "word";
        for (const letter of piece) {
          const mark = document.createElement("i");
          mark.textContent = letter;
          word.append(mark);
          line.letters.push({ mark, index: index++, bright, x: 0, y: 0 });
          line.steps.push({ letter, mark });
        }
        parent.append(word);
      }
    };
    for (const node of [...host.childNodes]) {
      if (node.nodeType === 3) write(node.data, shell, false);
      else {
        const bright = document.createElement("em");
        write(node.textContent, bright, true);
        shell.append(bright);
      }
    }
    host.replaceChildren(shell);
    host.setAttribute("aria-label", plain);
    lines.push(line);
    return line;
  }

  return { spell, start, get ready() { return ready; } };
})();
