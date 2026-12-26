const stamp = new URL(document.currentScript.src).search;
if (!window.breath && location.hash !== "#in") location.replace("../");

const pick = selector => document.querySelector(selector);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const mix = (from, to, at) => from + (to - from) * at;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

let unit = 2;
let width = innerWidth;
let height = innerHeight;

const lens = pick(".lens");
const finding = pick(".finding");
const lensInk = lens.getContext("2d");
const cinematic = false;
const shots = [
  { name: "far", frames: 12, lasts: 3.6, x: 382, y: 92 },
  { name: "near", frames: 12, lasts: 2.6, x: 338, y: 190 },
  { name: "hollow", frames: 10, lasts: 2.8, x: 265, y: 140 },
  { name: "white", frames: 13, lasts: 1.5, x: 265, y: 140, once: true }
];
for (const shot of cinematic ? shots : []) {
  shot.image = new Image();
  shot.image.src = `../assets/${shot.name}.webp${stamp}`;
}

const watching = { shot: 0, time: 0, haste: 0, over: false };

function hurry() {
  watching.haste = performance.now() + 500;
}

function arrive() {
  watching.over = true;
  for (const kind of ["wheel", "touchmove", "keydown"]) removeEventListener(kind, hurry);
  finding.remove();
  document.body.classList.remove("watching", "plain", "lifting");
  if (cinematic) document.body.classList.add("arrived");
}

function find(step, now) {
  if (watching.over || !cinematic) return;
  const shot = shots[watching.shot];
  if (!shot.image.complete) return;
  watching.time += step * (now < watching.haste ? 5 : 1);
  if (watching.time >= shot.lasts || !shot.image.naturalWidth) {
    watching.time = 0;
    watching.shot++;
    if (watching.shot === shots.length) arrive();
    return;
  }
  const scale = Math.max(1, Math.ceil(Math.max(width / 480, height / 270) - 0.15));
  const wide = Math.min(480, Math.ceil(width / scale));
  const tall = Math.min(270, Math.ceil(height / scale));
  if (lens.width !== wide || lens.height !== tall) {
    lens.width = wide;
    lens.height = tall;
  }
  const frame = shot.once
    ? Math.min(shot.frames - 1, Math.floor(watching.time / shot.lasts * shot.frames))
    : Math.floor(now / 1000 * 5) % shot.frames;
  const x = Math.round(clamp(shot.x - wide / 2, 0, 480 - wide));
  const y = Math.round(clamp(shot.y - tall / 2, 0, 270 - tall));
  lensInk.drawImage(shot.image, frame * 480 + x, y, wide, tall, 0, 0, wide, tall);
}

history.scrollRestoration = "manual";
scrollTo(0, 0);
if (still) arrive();
else if (!cinematic) {
  document.body.classList.add("watching", "plain");
  const plate = new Image();
  plate.src = `../assets/place.webp${stamp}`;
  const loaded = Promise.all([pick("h1 img").decode(), plate.decode(), document.fonts.ready]).catch(() => {});
  Promise.race([loaded, new Promise(done => setTimeout(done, 4000))]).then(() => {
    finding.addEventListener("animationend", arrive, { once: true });
    document.body.classList.add("lifting");
  });
} else {
  document.body.classList.add("watching");
  for (const kind of ["wheel", "touchmove", "keydown"]) addEventListener(kind, hurry, { passive: true });
}

const tide = pick(".tide");
const tideInk = tide.getContext("2d");

const surge = { high: [], fast: [], drops: [], press: 0, hold: 0 };
const weight = speed => Math.sign(speed) * (1 - Math.exp(-Math.abs(speed) / 1.1));

function stir(speed, sunk) {
  if (still || !surge.high.length) return;
  const rush = weight(speed);
  const reach = 15 + surge.high.length / 28;
  for (let i = 0; i < 3 + rush * 60; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = surge.high.length / 2 + side * reach * (sunk ? 1.1 + Math.random() * 0.7 : Math.random() * 0.8);
    surge.drops.push({ x, y: null, vx: side * (0.15 + Math.random() * rush * 1.3), vy: -(0.7 + Math.random() * (0.4 + rush * 2.6)) });
  }
}

function ripple(step, speed) {
  const { high, fast } = surge;
  const beats = Math.max(1, Math.round(step * 60));
  const goal = weight(speed);
  surge.press += (goal - surge.press) * Math.min(1, step * (Math.abs(goal) > Math.abs(surge.press) ? 14 : 3.2));
  const depth = surge.press * (surge.press > 0 ? 84 : 48);
  surge.hold += (Math.min(1, Math.abs(goal) * 3) - surge.hold) * Math.min(1, step * 9);
  const grip = surge.hold * 0.008;
  const middle = high.length / 2;
  const reach = 15 + high.length / 28;
  for (let turn = beats * 3; turn > 0; turn--) {
    for (let i = 0; i < high.length; i++) {
      const left = high[Math.max(0, i - 1)];
      const right = high[Math.min(high.length - 1, i + 1)];
      const near = ((i - middle) / reach) ** 2;
      const touch = Math.exp(-near / 2);
      fast[i] = (fast[i] + (left + right - 2 * high[i]) * 0.5 - high[i] * 0.0008 + (depth * (1 - near * 0.4) * touch - high[i]) * touch * grip) * (0.992 - touch * grip * 7);
    }
    for (let i = 0; i < high.length; i++) high[i] = clamp(high[i] + fast[i], -28, 78);
  }
  for (const drop of surge.drops) {
    if (drop.y === null) continue;
    for (let turn = beats; turn > 0; turn--) {
      drop.x += drop.vx;
      drop.y += drop.vy;
      drop.vy += 0.07;
    }
  }
}

function flow(now, step) {
  const box = tide.getBoundingClientRect();
  const wide = Math.ceil(width / unit);
  if (surge.high.length !== wide) [surge.high, surge.fast, surge.drops] = [new Array(wide).fill(0), new Array(wide).fill(0), []];
  if (box.bottom < 0 || box.top > height) return;
  if (tide.width !== wide || tide.height !== 144) {
    tide.width = wide;
    tide.height = 144;
  }
  if (!still) ripple(step, (scrollY - scrolled) / height / step);
  const time = still ? 0 : Math.floor(now / 90) * 0.09;
  tideInk.clearRect(0, 0, wide, 144);
  const line = [];
  for (let x = 0; x < wide; x++) {
    const swell = Math.sin(x * 0.021 + time * 0.7) * 5 + Math.sin(x * 0.057 - time * 1.1) * 2.5 + Math.sin(x * 0.13 + time * 1.9);
    const top = Math.round(38 + swell + surge.high[x]);
    line.push(top);
    if (top > 62) {
      tideInk.fillStyle = "#000";
      tideInk.fillRect(x, 62, 1, top - 62);
    }
    tideInk.fillStyle = "#941e2f";
    tideInk.fillRect(x, top, 1, 1);
    tideInk.fillStyle = "#62081f";
    tideInk.fillRect(x, top + 1, 1, 3);
    tideInk.fillStyle = "#3b0303";
    tideInk.fillRect(x, top + 4, 1, 144);
  }
  tideInk.fillStyle = "#941e2f";
  surge.drops = surge.drops.filter(drop => {
    const x = Math.floor(drop.x);
    if (drop.y === null) drop.y = line[x] - 1;
    if (!(drop.y < line[x])) return false;
    tideInk.fillRect(x, Math.floor(drop.y), 1, drop.vy < 0.6 ? 1 : 2);
    return true;
  });
}

const cast = {
  fae: { names: [1, 2, 3, 4, 5].map(n => `fae_tic_${n}`), volumes: [0.16, 0.16, 0.16, 0.16, 0.16] },
  watcher: { names: [1, 2, 3].map(n => `watcher_tic_${n}`), volumes: [0.2, 0.2, 0.2] },
  wanderer: { names: [1, 2, 3].map(n => `wanderer_tic_${n}`), volumes: [0.14, 0.2, 0.2] }
};
const crossings = { enter: ["blood_enter_1", "blood_enter_2"], leave: ["blood_leave_1", "blood_leave_2"] };
const sound = { air: null, clips: {}, hushed: false };

async function clip(name) {
  const answer = await fetch(`../assets/sound/${name}.m4a${stamp}`);
  sound.clips[name] = await sound.air.decodeAudioData(await answer.arrayBuffer());
}

function surround(name, length, into = sound.water) {
  const level = sound.air.createGain();
  level.gain.value = 0;
  level.connect(into);
  clip(name).then(() => {
    const source = sound.air.createBufferSource();
    source.buffer = sound.clips[name];
    source.loop = true;
    source.loopStart = 0.25;
    source.loopEnd = 0.25 + length;
    source.connect(level);
    source.start(0, 0.25);
  }).catch(() => {});
  return level;
}

function listen(air, open) {
  if (sound.air) return;
  sound.air = air;
  sound.all = air.createGain();
  sound.all.gain.value = open ? 1 : 0;
  sound.all.connect(air.destination);
  sound.water = air.createBiquadFilter();
  sound.water.type = "lowpass";
  sound.water.frequency.value = 20000;
  sound.water.connect(sound.all);
  if (open) {
    sound.open = open;
    open.connect(sound.water);
    open.disconnect(air.destination);
  } else sound.open = surround("restfall", 84);
  sound.caves = surround("restfall_caves", 24);
  sound.skin = air.createBiquadFilter();
  sound.skin.type = "lowpass";
  sound.skin.frequency.value = 20000;
  sound.skin.connect(sound.all);
  sound.pool = surround("blood_calm", 15, sound.skin);
  for (const name of [...crossings.enter, ...crossings.leave]) clip(name).catch(() => {});
  sound.side = air.createStereoPanner();
  sound.side.connect(sound.water);
  sound.voice = air.createGain();
  sound.voice.gain.value = 0;
  sound.voice.connect(sound.side);
  for (const name of Object.values(cast).flatMap(voice => voice.names)) clip(name).catch(() => {});
  sound.all.gain.setTargetAtTime(sound.hushed ? 0 : 1, air.currentTime, 1.6);
}

function wake() {
  if (!sound.air) listen(new AudioContext());
  if (sound.air.state === "suspended" && !document.hidden) sound.air.resume();
}

function hushAll() {
  if (!sound.air) return;
  sound.hushed = !sound.hushed;
  sound.all.gain.setTargetAtTime(sound.hushed ? 0 : 1, sound.air.currentTime, 0.25);
}

const songs = [
  { name: "lights_reach_side", host: pick(".wanderer"), loud: 0.36 },
  { name: "virtuoso", host: pick(".within"), until: pick(".journey"), loud: 0.72 }
];

function accompany() {
  if (!sound.air || sound.air.state !== "running") return false;
  let nearest = null;
  let least = Infinity;
  for (const song of songs) {
    const { top } = song.host.getBoundingClientRect();
    const { bottom } = (song.until || song.host).getBoundingClientRect();
    if (!song.player && top < height * 3 && bottom > -height) {
      song.player = new Audio(`../assets/sound/${song.name}.mp3${stamp}`);
      song.player.preload = "auto";
      song.level = sound.air.createGain();
      song.level.gain.value = 0;
      sound.air.createMediaElementSource(song.player).connect(song.level).connect(sound.all);
    }
    song.fade = song.until ? clamp((bottom / height - 0.5) / 0.3, 0, 1) : 1;
    const away = Math.max(0, top - height / 2, height / 2 - bottom);
    if (song.player && top < height * 0.96 && bottom > 0 && song.fade && away < least) [nearest, least] = [song, away];
  }
  for (const song of songs) {
    if (!song.player) continue;
    const here = song === nearest;
    if (here && !song.here && (song.player.ended || !song.player.currentTime)) {
      song.player.currentTime = 0;
      song.player.play().catch(() => {});
    }
    song.here = here;
    song.level.gain.setTargetAtTime(here ? song.loud * song.fade : 0, sound.air.currentTime, here ? 0.7 : 0.5);
  }
  return Boolean(nearest) && !nearest.player.ended && !nearest.player.paused;
}

function nearness(quote) {
  const box = quote.getBoundingClientRect();
  const away = Math.max(0, box.top - height / 2, height / 2 - box.bottom) / height;
  return (1 - clamp((away - 0.06) / 0.44, 0, 1)) ** 1.5;
}

function whereabouts(quote) {
  const who = quote.dataset.who;
  if (who === "fae" && fae.heat > 0.5) return fae.x * unit;
  const box = (speakers[who] || quote).getBoundingClientRect();
  return (box.left + box.right) / 2;
}

function place(now, ease) {
  if (!speaker) return;
  sound.voice.gain.setTargetAtTime(nearness(speaker), now, ease);
  sound.side.pan.setTargetAtTime(clamp(whereabouts(speaker) / width * 2 - 1, -1, 1) * 0.8, now, ease);
}

const surface = { sunk: null, splash: null };

function cross(sunk, speed) {
  if (surface.sunk === sunk) return;
  const first = surface.sunk === null;
  surface.sunk = sunk;
  if (!first) stir(speed, sunk);
  if (first || !sound.air || sound.air.state !== "running") return;
  const now = sound.air.currentTime;
  const names = crossings[sunk ? "enter" : "leave"];
  const buffer = sound.clips[names[Math.floor(Math.random() * names.length)]];
  if (!buffer) return;
  if (surface.splash) surface.splash.gain.setTargetAtTime(0, now, 0.06);
  const source = sound.air.createBufferSource();
  const muffle = sound.air.createBiquadFilter();
  const level = sound.air.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 0.94 + Math.random() * 0.12;
  muffle.type = "lowpass";
  muffle.frequency.value = sunk ? 20000 : 700;
  muffle.frequency.setTargetAtTime(sunk ? 700 : 20000, now + (sunk ? 0.3 : 0), sunk ? 0.3 : 0.12);
  level.gain.value = 0.22 + 0.33 * Math.min(1, speed / 2.5);
  source.connect(muffle).connect(level).connect(sound.all);
  source.start();
  surface.splash = level;
}

function lull(sunk, now) {
  const middle = height * 0.6;
  const away = Math.max(0, tide.getBoundingClientRect().top + 24 * unit - middle, middle - marks.clot.getBoundingClientRect().top) / height;
  sound.pool.gain.setTargetAtTime(0.5 * (1 - clamp(away / 0.6, 0, 1)) ** 2, now, 0.2);
  sound.skin.frequency.setTargetAtTime(sunk ? 1300 : 20000, now, 0.2);
}

function surroundings(depth, sunk, speed) {
  cross(sunk, speed);
  if (!sound.air) return;
  const now = sound.air.currentTime;
  lull(sunk, now);
  sound.open.gain.setTargetAtTime(0.52 * (1 - depth) * (accompany() ? 0.45 : 1), now, 0.5);
  sound.caves.gain.setTargetAtTime(0.65 * depth, now, 0.5);
  sound.water.frequency.setTargetAtTime(sunk ? 420 : 20000, now, 0.35);
  place(now, 0.05);
}

function tic(who) {
  const voice = cast[who];
  if (!voice || !sound.air || sound.air.state !== "running") return;
  const chosen = Math.floor(Math.random() * voice.names.length);
  const buffer = sound.clips[voice.names[chosen]];
  if (!buffer) return;
  const source = sound.air.createBufferSource();
  const level = sound.air.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 0.95 + Math.random() * 0.1;
  level.gain.value = voice.volumes[chosen];
  source.connect(level).connect(sound.voice);
  source.start();
}

const touched = event => fae.heat > 0.5 && Math.hypot(event.clientX - fae.x * unit, event.clientY - fae.y * unit) < 17 * unit;

addEventListener("pointerup", event => {
  const first = !sound.air;
  wake();
  if (!first && touched(event)) hushAll();
});
addEventListener("keydown", event => {
  const first = !sound.air;
  wake();
  if (!first && event.key.toLowerCase() === "m" && !event.repeat) hushAll();
});
document.addEventListener("visibilitychange", () => {
  if (!sound.air) return;
  if (document.hidden) sound.air.suspend();
  else sound.air.resume();
  for (const { player } of songs) {
    if (!player?.currentTime || player.ended) continue;
    if (document.hidden) player.pause();
    else player.play().catch(() => {});
  }
});

const veil = pick(".veil");
const gl = veil.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
const vertex = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const fragment = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform float root;
uniform vec2 fae;
uniform vec2 velocity;
uniform vec2 sight;
uniform float open;
uniform float heat;
uniform float glow;

float bayer2(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float bayer4(vec2 a) { return bayer2(a * .5) * .25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(a * .5) * .25 + bayer2(a); }

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1. + 2. * fract(sin(p) * 43758.5453);
}

float gnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(
    mix(dot(hash2(i), f), dot(hash2(i + vec2(1., 0.)), f - vec2(1., 0.)), u.x),
    mix(dot(hash2(i + vec2(0., 1.)), f - vec2(0., 1.)), dot(hash2(i + vec2(1., 1.)), f - vec2(1., 1.)), u.x),
    u.y);
}

float ridge(vec2 p) {
  float n = 1. - abs(gnoise(p));
  return n * n;
}

float branches(vec2 uv) {
  vec2 p = uv * 7.;
  float t = time * .02;
  vec2 q = vec2(gnoise(p + vec2(t, 0.)), gnoise(p + vec2(5.2, 1.3 - t)));
  p += 2.2 * q;
  vec2 r = vec2(gnoise(p + vec2(1.7 - t * .8, 9.2)), gnoise(p + vec2(8.3, 2.8 + t * 1.2)));
  p += 1.4 * r;
  return .55 * ridge(p) + .3 * ridge(p * 2.3 + vec2(3.1, 1.7)) + .15 * ridge(p * 4.8 + vec2(6.4, 2.9));
}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float value(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.;
  float a = .5;
  for (int i = 0; i < 3; i++) {
    v += a * value(p);
    p = p * 2. + 100.;
    a *= .5;
  }
  return v;
}

vec4 flame(vec2 p) {
  const float radius = .09;
  float beat = floor(time * 14.) / 14.;
  float speed = length(velocity);
  vec2 wake = speed > .01 ? -velocity / speed : vec2(0., -1.);
  float along = dot(p, wake);
  float pull = along > 0. ? along * (1. - 1. / (1. + .12 * speed)) : 0.;
  vec2 stretched = p - wake * pull;
  float distance = length(p);
  float body = max(1. - distance / radius, min(1. - length(stretched) / radius, mix(1., .45, .85)));
  float flow = beat * .75;
  vec2 noise = stretched * 16.;
  float n1 = fbm(noise - flow);
  float n2 = fbm(noise + n1 * 2. - flow * .5);
  float shield = pow(clamp(distance / radius, 0., 1.), 5.);
  float warmth = clamp((body - n2 * shield - (1. - heat)) * 2., 0., 1.);
  vec3 color = vec3(1., 1., .74);
  color = mix(color, vec3(1., .863, .098), smoothstep(.1, .5, warmth));
  color = mix(color, vec3(1., 1., .196), smoothstep(.5, .9, warmth));
  vec2 lid = p * vec2(1., 2.);
  lid.y /= max(.001, open);
  float ball = radius * .6;
  float eye = 1. - smoothstep(ball * .4, ball + .001, length(lid));
  eye *= smoothstep(.4, .6, warmth) * step(.01, open);
  color = mix(color, vec3(1.), eye);
  float pupil = ball * .4;
  float hole = 1. - smoothstep(pupil * .4, pupil + .001, length(p - sight * ball));
  color = mix(color, vec3(.196, .037, .037), hole * clamp(eye * 1.5, 0., 1.));
  float alpha = step(.08, warmth);
  return vec4(pow(color, vec3(1. / 2.2)), alpha);
}

void main() {
  vec2 cell = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 px = floor(cell);
  float grain = bayer8(px);
  vec4 result = vec4(0.);

  vec2 away = px - floor(fae);
  float distance = length(away);
  if (heat > 0. && distance < 145. * glow) {
    float breath = 1. + sin(time * .7) * .06 + sin(time * 11.3) * .012;
    float light = heat * smoothstep(130. * breath * glow, 8., distance) * (.34 + .08 * glow);
    light = floor(light * 6. + grain) / 6.;
    result = vec4(vec3(1., .96, .36) * light, light) * .8;
  }

  vec2 uv = (px + .5) / size;
  vec2 edges = min(uv, 1. - uv);
  float edge = min(edges.x, edges.y);
  float front = root * .5;
  if (root > 0. && edge < front) {
    float depth = edge / front;
    float limit = mix(.8, .95, pow(depth, .8));
    if (branches(uv) > limit) {
      float cover = max(.25, root * .85 + .25);
      cover = floor(cover * 4. + grain) / 4.;
      result = mix(result, vec4(0., 0., 0., 1.), clamp(cover, 0., 1.));
    }
  }

  if (heat > 0. && distance < 90.) {
    vec4 body = flame(vec2(away.x, -away.y) / 160.);
    result = mix(result, vec4(body.rgb, 1.), body.a);
  }
  gl_FragColor = result;
}`;

let uniforms = null;

function kindle() {
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, "a");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
  uniforms = Object.fromEntries(["size", "time", "root", "fae", "velocity", "sight", "open", "heat", "glow"].map(name => [name, gl.getUniformLocation(program, name)]));
}

const marks = {
  sky: pick(".sky article"),
  ridge: pick(".ridge"),
  clot: pick(".clot"),
  light: pick(".light"),
  you: pick(".you"),
  risen: pick(".you p:last-of-type"),
  dawn: pick(".dawn")
};
const shy = [...document.querySelectorAll("[data-shy]")];
const ledge = pick(".ledge");
const wanderer = pick(".wanderer");
const journey = pick(".journey");
const speakers = { watcher: pick(".watcher"), wanderer };
let speaker = null;
const perches = [...document.querySelectorAll("[data-perch]")];
const lines = [...document.querySelectorAll('blockquote[data-who="fae"]')];
const pointer = { x: -1, y: 0, at: -1e9 };
const fae = { x: 0, y: 0, vx: 0, vy: 0, heat: 0, open: 1, sx: 0, sy: 0, blink: 3000, alight: false, glow: 1, centred: false };
let root = 0;
let scrolled = scrollY;

addEventListener("pointermove", event => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.at = performance.now();
}, { passive: true });

const map = pick(".map");
const zones = [...document.querySelectorAll(".zone")];
const tales = [...document.querySelectorAll(".tale")];
let reading = -1;

function read(index) {
  if (index === reading) return;
  reading = index;
  map.classList.toggle("reading", index >= 0);
  zones.forEach((zone, place) => zone.classList.toggle("active", place === index));
  tales.forEach((tale, place) => tale.classList.toggle("active", place === index));
  for (const piece of map.querySelectorAll("[data-zone]")) piece.classList.toggle("active", Number(piece.dataset.zone) === index);
  if (index < 0) return;
  const [x, y] = zones[index].dataset.hit.split(" ");
  map.style.setProperty("--x", x);
  map.style.setProperty("--y", y);
}

function under(event) {
  const label = zones.indexOf(event.target.closest?.(".zone"));
  if (label >= 0) return label;
  const box = map.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width * 610;
  const y = (event.clientY - box.top) / box.height * 330;
  let best = -1;
  let least = 1;
  zones.forEach((zone, index) => {
    const [cx, cy, rx, ry] = zone.dataset.hit.split(" ").map(Number);
    const away = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (away < least) [best, least] = [index, away];
  });
  return best;
}

journey.addEventListener("pointermove", event => {
  if (event.pointerType === "mouse") read(under(event));
});
journey.addEventListener("pointerleave", event => {
  if (event.pointerType === "mouse") read(-1);
});
journey.addEventListener("click", event => read(under(event)));
zones.forEach((zone, index) => zone.addEventListener("focus", () => {
  if (zone.matches(":focus-visible")) read(index);
}));

const stage = pick(".visitor");
const lore = pick(".lore");
const stageInk = stage.getContext("2d");
const visit = { asked: false, score: null, sheets: [], time: -1, rest: 0, next: 0, here: false, frame: -1 };

function noise(name, loud) {
  const buffer = sound.clips[`rooted_${name}`];
  if (!buffer || !visit.level || sound.air.state !== "running") return null;
  const source = sound.air.createBufferSource();
  const level = sound.air.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 0.95 + Math.random() * 0.1;
  level.gain.value = loud;
  source.connect(level).connect(visit.level);
  source.start();
  return level;
}

async function summon() {
  const answer = await fetch(`../assets/visitor.json${stamp}`);
  if (!answer.ok) throw new Error(answer.status);
  const score = await answer.json();
  visit.sheets = await Promise.all(Array.from({ length: score.sheets }, (_, part) => new Promise((done, lost) => {
    const sheet = new Image();
    sheet.onload = () => done(sheet);
    sheet.onerror = lost;
    sheet.src = `../assets/visitor-${part}.webp${stamp}`;
  })));
  visit.score = score;
}

function approach(step) {
  const box = stage.getBoundingClientRect();
  if (!visit.asked) {
    if (box.top > height * 3) return;
    visit.asked = true;
    summon().catch(() => setTimeout(() => {
      visit.asked = false;
    }, 1500));
  }
  if (sound.air && !visit.level) {
    visit.side = sound.air.createStereoPanner();
    visit.side.connect(sound.water);
    visit.level = sound.air.createGain();
    visit.level.gain.value = 0;
    visit.level.connect(visit.side);
    for (const name of ["step", "scream", "dig"]) clip(`rooted_${name}`).catch(() => {});
  }
  if (!visit.score) return;
  const { size: [wide, tall], below, rate, left, events, across, each } = visit.score;
  const grid = parseFloat(getComputedStyle(stage).getPropertyValue("--p")) || unit;
  const room = Math.ceil(width / grid);
  const middle = (box.top + box.bottom) / 2;
  const here = middle < height * 0.8 && middle > height * 0.1;
  visit.rest = here && visit.time < 0 && !still ? visit.rest + step : 0;
  const entered = here && (!visit.here || visit.rest > 9);
  visit.here = here;
  if (still) visit.time = visit.score.leave - 4;
  else if (entered && visit.time < 0) {
    visit.time = 0;
    visit.next = 0;
  }
  const frame = visit.time < 0 ? -1 : Math.floor(visit.time * rate);
  const x = frame < 0 ? room : left[Math.min(frame, left.length - 1)] + Math.max(room - 217, 33);
  lore.classList.toggle("seen", visit.time >= 0 && !(visit.time > visit.score.leave && x >= room));
  if (visit.level) {
    const now = sound.air.currentTime;
    visit.level.gain.setTargetAtTime(nearness(stage), now, 0.08);
    visit.side.pan.setTargetAtTime(clamp((x + wide / 2) / room * 2 - 1, -1, 1) * 0.8, now, 0.05);
  }
  if (frame !== visit.frame || stage.width !== room) {
    visit.frame = frame;
    if (stage.width !== room || stage.height !== 150) {
      stage.width = room;
      stage.height = 150;
    }
    stageInk.clearRect(0, 0, room, 150);
    if (frame >= 0 && frame < left.length) {
      stageInk.drawImage(visit.sheets[Math.floor(frame / each)], frame % across * wide, Math.floor(frame % each / across) * tall, wide, tall, x, 131 + below - tall, wide, tall);
    }
  }
  if (visit.time < 0 || still) return;
  visit.time += step;
  while (visit.next < events.length && events[visit.next][0] <= visit.time) {
    const [, name, loud] = events[visit.next++];
    const level = noise(name, name === "scream" ? 0.6 : loud);
    if (level && name === "dig") level.gain.setTargetAtTime(0, sound.air.currentTime + 2.2, 0.25);
  }
  if (visit.time > left.length / rate + 3) visit.time = -1;
}

const inView = box => box.bottom > height * 0.12 && box.top < height * 0.88;

function haunt() {
  fae.centred = false;
  const column = Math.min(760, width - 56);
  const margin = (width - column) / 2;
  if (lore.classList.contains("seen")) {
    const ground = stage.getBoundingClientRect();
    const time = performance.now() / 1000;
    return [width * ((width > 760 ? 0.16 : 0.76) + 0.05 * Math.sin(time * 0.31)), ground.top + ground.height * ((width > 760 ? 0.5 : 0.29) + 0.03 * Math.sin(time * 0.43))];
  }
  const field = journey.getBoundingClientRect();
  if (field.top < height * 0.5) {
    if (performance.now() - pointer.at < 5000) return [pointer.x + (pointer.x < width / 2 ? 1 : -1) * 70 * unit, pointer.y - 60 * unit];
    const time = performance.now() / 1000;
    return [width * (0.5 + 0.34 * Math.sin(time * 0.23)), height * (0.42 + 0.26 * Math.sin(time * 0.31 + 1.4))];
  }
  const sill = ledge.getBoundingClientRect();
  if (inView(sill) && sill.top > -200) return [width * 0.3, Math.max(90, sill.top + 6 * unit)];
  const crag = shy[0].getBoundingClientRect();
  if (inView(crag)) return width > 760 ? [width * 0.8, crag.top + 4 * unit] : [width * 0.74, crag.top + 70 * unit];
  for (const perch of perches) {
    const box = perch.getBoundingClientRect();
    const middle = (box.top + box.bottom) / 2;
    if (middle < height * 0.06 || middle > height * 0.9) continue;
    fae.centred = true;
    return [width / 2, middle];
  }
  const rest = margin > 90 ? margin * 0.5 : 0;
  for (const line of lines) {
    const box = line.getBoundingClientRect();
    if (inView(box)) return rest ? [rest + margin * 0.18, box.top + 24] : [width - 26, box.top - 44];
  }
  if (!rest) return [width - 6, height * 0.3];
  if (performance.now() - pointer.at > 6000) return [rest, height * 0.42];
  return [pointer.x < width / 2 ? rest : width - rest, clamp(pointer.y - 60, 70, height - 70)];
}

function live(now, step) {
  const middle = height * 0.6;
  const at = element => middle - element.getBoundingClientRect().top;
  const span = (from, to) => clamp(at(from) / (at(from) - at(to)), 0, 1);
  const reach = clamp((width - Math.min(760, width - 56)) / width * 1.15, 0.24, 0.62);
  let grown = 0;
  if (at(marks.sky) > 0) grown = mix(0, 0.55, span(marks.sky, marks.ridge));
  if (at(marks.ridge) > 0) grown = mix(0.55, 1, span(marks.ridge, marks.you));
  if (at(marks.risen) > 0) grown = clamp(1 - at(marks.risen) / (height * 0.4), 0, 1);
  root += (grown * reach - root) * Math.min(1, step * 2.4);
  if (root < 0.004) root = 0;

  const below = at(marks.ridge) > marks.ridge.offsetHeight * 0.75 && at(marks.dawn) < marks.dawn.offsetHeight * 0.45;
  const sunk = at(tide) > 24 * unit && at(marks.clot) < 0;
  const near = at(marks.light) > 0;
  const timid = shy.some(place => inView(place.getBoundingClientRect()));
  fae.heat += ((near ? 1 : 0) - fae.heat) * Math.min(1, step * (near ? 1.1 : 3));
  if (fae.heat < 0.01) fae.heat = 0;

  const moved = scrollY - scrolled;
  scrolled = scrollY;
  const [goalX, goalY] = haunt();
  const wide = Math.min(2.3, width / unit / 130);
  fae.glow += ((fae.centred ? Math.max(1.2, wide) : 1) - fae.glow) * Math.min(1, step * 1.3);
  const drift = still ? 0 : 1;
  const x = goalX / unit + drift * (Math.sin(now * 0.00071) * 7 + Math.sin(now * 0.0017) * 3);
  const y = goalY / unit + drift * (Math.sin(now * 0.00093 + 2) * 6 + Math.sin(now * 0.0021) * 3);
  if (!fae.alight || still) {
    fae.x = x;
    fae.y = y;
    fae.vx = fae.vy = 0;
  } else {
    fae.y -= clamp(moved / unit, -60, 60) * 0.55;
    const beats = Math.max(1, Math.round(step * 60));
    for (let i = 0; i < beats; i++) {
      fae.vx = fae.vx * 0.88 + (x - fae.x) * 0.011;
      fae.vy = fae.vy * 0.88 + (y - fae.y) * 0.011;
      fae.x += fae.vx;
      fae.y += fae.vy;
    }
  }
  fae.alight = fae.heat > 0;

  const speed = Math.hypot(fae.vx, fae.vy);
  let lookX = fae.vx * 0.2;
  let lookY = fae.vy * 0.2;
  if (speed < 0.6) {
    const towardX = (pointer.x < 0 ? width / 2 : pointer.x) - fae.x * unit;
    const towardY = (pointer.x < 0 ? height / 2 : pointer.y) - fae.y * unit;
    const far = Math.hypot(towardX, towardY) || 1;
    lookX = towardX / far * 0.5;
    lookY = towardY / far * 0.5;
  }
  const length = Math.max(1, Math.hypot(lookX, lookY) / 0.5);
  fae.sx += (lookX / length - fae.sx) * Math.min(1, step * 6);
  fae.sy += (lookY / length - fae.sy) * Math.min(1, step * 6);

  surroundings(below ? 1 : 0, sunk, Math.abs(moved) / height / step);

  if (now > fae.blink + 150) fae.blink = now + 2000 + Math.random() * 4000;
  const lids = sunk || timid || sound.hushed || now > fae.blink ? 0 : 1;
  fae.open += (lids - fae.open) * Math.min(1, step * (sunk || timid || sound.hushed ? 3 : 24));
}

function shine(now) {
  if (!uniforms) return;
  const wide = Math.ceil(width / unit);
  const tall = Math.ceil(height / unit);
  if (veil.width !== wide || veil.height !== tall) {
    veil.width = wide;
    veil.height = tall;
    gl.viewport(0, 0, wide, tall);
  }
  gl.uniform2f(uniforms.size, wide, tall);
  gl.uniform1f(uniforms.time, still ? 0 : now / 1000);
  gl.uniform1f(uniforms.root, root);
  gl.uniform2f(uniforms.fae, fae.x, fae.y);
  const rush = 6 * Math.min(1, 2.6 / (Math.hypot(fae.vx, fae.vy) || 1));
  gl.uniform2f(uniforms.velocity, fae.vx * rush, -fae.vy * rush);
  gl.uniform2f(uniforms.sight, fae.sx, -fae.sy);
  gl.uniform1f(uniforms.open, fae.open < 0.04 ? 0 : fae.open);
  gl.uniform1f(uniforms.heat, fae.heat);
  gl.uniform1f(uniforms.glow, fae.glow);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

const wait = time => new Promise(done => setTimeout(done, time));
const pace = { ",": 7, ".": 10, "?": 13 };
let speaking = Promise.resolve();
const spoken = new Map();

async function utter(quote) {
  const { steps } = spoken.get(quote);
  const gone = () => {
    if (nearness(quote) > 0) return false;
    for (const { mark } of steps) if (mark) mark.className = "said";
    return true;
  };
  if (gone()) return;
  speaker = quote;
  if (sound.air) place(sound.air.currentTime, 0.01);
  await wait(150);
  for (const { letter, mark } of steps) {
    if (gone()) return;
    if (mark) mark.className = "said";
    tic(quote.dataset.who);
    await wait(50 * (pace[letter] || 1) + 14);
  }
}

function speak(quote) {
  speaking = speaking.then(() => utter(quote));
}

if (!still) {
  const ears = new IntersectionObserver(seen => {
    for (const { isIntersecting, target } of seen) {
      if (!isIntersecting) continue;
      ears.unobserve(target);
      speak(target);
    }
  }, { rootMargin: "-32% 0px -60% 0px" });
  for (const quote of document.querySelectorAll("blockquote")) {
    const style = quote.closest(".light") ? "light" : quote.dataset.who;
    spoken.set(quote, Glow.spell(quote.querySelector("p"), style, false));
    ears.observe(quote);
  }
  for (const word of document.querySelectorAll("main article > p em")) {
    for (const { mark } of Glow.spell(word, "deal", true).steps) if (mark) mark.className = "said";
  }
  Glow.start();
}

function measure() {
  unit = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--p")) || 2;
  width = document.documentElement.clientWidth;
  height = innerHeight;
}

let last = 0;

function beat(now) {
  requestAnimationFrame(beat);
  if (now - last < 24) return;
  const step = Math.min(0.1, (now - last) / 1000);
  last = now;
  find(step, now);
  flow(now, step);
  live(now, step);
  approach(step);
  shine(now);
}

addEventListener("resize", measure);
measure();
kindle();
if (window.breath) {
  window.breath.held = true;
  listen(window.breath.air, window.breath.open);
}
requestAnimationFrame(beat);
