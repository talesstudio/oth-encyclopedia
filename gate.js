const stampOf = new URL(document.currentScript.src).search;
const breath = { air: new AudioContext(), open: null };
window.breath = breath;

(async () => {
  const { air } = breath;
  breath.open = air.createGain();
  breath.open.gain.value = 0;
  breath.open.connect(air.destination);
  const answer = await fetch(`assets/sound/restfall.m4a${stampOf}`);
  const source = air.createBufferSource();
  source.buffer = await air.decodeAudioData(await answer.arrayBuffer());
  source.loop = true;
  source.loopStart = 0.25;
  source.loopEnd = 84.25;
  source.connect(breath.open);
  source.start(0, 0.25);
  if (!breath.held) breath.open.gain.setTargetAtTime(0.52, air.currentTime, 1.6);
})().catch(() => {});

const inhale = () => {
  if (breath.air.state === "suspended" && !document.hidden) breath.air.resume();
};
for (const kind of ["pointerdown", "pointerup", "keydown", "touchend"]) addEventListener(kind, inhale, { passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) breath.air.suspend();
  else breath.air.resume();
});
inhale();

history.scrollRestoration = "manual";
addEventListener("popstate", () => location.reload());

for (const link of document.querySelectorAll("nav a")) {
  link.addEventListener("click", async event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (chosen) return;
    chosen = true;
    toward = link === document.querySelector("nav a") ? 0 : 8;
    const address = link.href;
    try {
      inhale();
      document.body.classList.add("leaving");
      const [answer] = await Promise.all([fetch(address), new Promise(done => setTimeout(done, 1700))]);
      if (!answer.ok) throw new Error(answer.status);
      const book = new DOMParser().parseFromString(await answer.text(), "text/html");
      history.pushState(null, "", address);
      document.documentElement.lang = book.documentElement.lang;
      document.title = book.title;
      document.body.replaceWith(document.adoptNode(book.body));
      scrollTo(0, 0);
      const script = document.createElement("script");
      script.src = new URL(book.querySelector("script[src*=book]").getAttribute("src"), address).href;
      document.head.append(script);
    } catch {
      location.href = `${address}#in`;
    }
  });
}

document.querySelectorAll("nav a").forEach(link => Glow.spell(link, "ask", true));
Glow.start();

const face = document.querySelector(".face-turn");
let turned = 4;
let toward = 4;
let chosen = false;

const look = x => {
  if (chosen) return;
  const middle = innerWidth / 2;
  const box = document.querySelectorAll("nav a")[x < middle ? 0 : 1].getBoundingClientRect();
  const reach = Math.abs(box.left + box.width / 2 - middle);
  toward = 4 + Math.round(Math.min(1, Math.max(-1, (x - middle) / reach)) * 4);
};

addEventListener("pointermove", event => look(event.clientX), { passive: true });
addEventListener("pointerdown", event => look(event.clientX), { passive: true });
document.documentElement.addEventListener("pointerleave", () => {
  if (!chosen) toward = 4;
});
document.querySelectorAll("nav a").forEach((link, side) => link.addEventListener("focus", () => {
  if (!chosen) toward = side * 8;
}));

const turning = setInterval(() => {
  if (!face.isConnected) return clearInterval(turning);
  if (turned === toward) return;
  turned += Math.sign(toward - turned);
  face.style.backgroundPositionX = `calc(var(--p) * ${-240 * turned}px)`;
}, 60);
