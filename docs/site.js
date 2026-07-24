const thoughts = [
  "一声一念，念起即觉",
  "不追过去，不等将来",
  "听见回声，也听见自己",
  "心若清净，处处皆安",
  "慢一点，答案会浮现",
  "放下所想，回到此刻",
];

const instrument = document.querySelector("#instrument");
const thoughtNode = document.querySelector("#thought");
const countNode = document.querySelector("#count");
const soundButton = document.querySelector("#sound-control");
const soundLabel = document.querySelector("#sound-label");
const loopButton = document.querySelector("#loop-button");
const loopLabel = document.querySelector("#loop-label");

const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
};

let count = Number.parseInt(
  window.localStorage.getItem(`zen-count-${todayKey()}`) || "0",
  10,
);
let musicOn = false;
let loopOn = false;
let musicHasStarted = false;
let strikeTimer = null;
let audioContext = null;
let ambientGain = null;
let ambientSources = [];
let strikeAudioIndex = 0;

countNode.textContent = `今日 · ${count} 念`;

const strikeAudioPool = Array.from({ length: 4 }, () => {
  const audio = new Audio("./assets/mokugyo-strike.m4a");
  audio.preload = "auto";
  audio.volume = 0.92;
  audio.load();
  return audio;
});

const loopAudio = new Audio("./assets/zen-loop.mp3");
loopAudio.loop = true;
loopAudio.preload = "auto";
loopAudio.volume = 0.62;
loopAudio.load();

const ensureAmbient = () => {
  if (audioContext) {
    if (audioContext.state === "suspended") void audioContext.resume();
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  audioContext = new AudioContextClass();
  ambientGain = audioContext.createGain();
  const lowPass = audioContext.createBiquadFilter();
  lowPass.type = "lowpass";
  lowPass.frequency.value = 260;
  ambientGain.gain.value = 0.0001;
  ambientGain.connect(lowPass).connect(audioContext.destination);

  ambientSources = [55, 82.41, 110].map((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const voiceGain = audioContext.createGain();
    oscillator.type = index === 0 ? "sine" : "triangle";
    oscillator.frequency.value = frequency;
    oscillator.detune.value = index * 3;
    voiceGain.gain.value = [0.5, 0.12, 0.045][index];
    oscillator.connect(voiceGain).connect(ambientGain);
    oscillator.start();
    return oscillator;
  });
};

const setAmbient = (enabled) => {
  ensureAmbient();
  const now = audioContext.currentTime;
  ambientGain.gain.cancelScheduledValues(now);
  ambientGain.gain.setValueAtTime(
    Math.max(ambientGain.gain.value, 0.0001),
    now,
  );
  ambientGain.gain.exponentialRampToValueAtTime(
    enabled ? 0.055 : 0.0001,
    now + 1.8,
  );
};

const updateMusicButton = () => {
  soundButton.classList.toggle("is-on", musicOn);
  soundButton.setAttribute("aria-pressed", String(musicOn));
  soundButton.setAttribute("aria-label", musicOn ? "关闭禅音" : "开启禅音");
  soundLabel.textContent = musicOn ? "禅音 · 开" : "禅音 · 关";
};

const updateLoopButton = () => {
  loopButton.classList.toggle("is-on", loopOn);
  loopButton.setAttribute("aria-pressed", String(loopOn));
  loopButton.setAttribute("aria-label", loopOn ? "暂停循环播放" : "开始循环播放");
  loopLabel.textContent = loopOn ? "暂停循环" : "循环播放";
};

const stopLoop = () => {
  loopAudio.pause();
  loopOn = false;
  updateLoopButton();
};

const toggleMusic = () => {
  const next = !musicOn;
  musicHasStarted = true;
  if (next) stopLoop();
  musicOn = next;
  setAmbient(next);
  updateMusicButton();
};

const toggleLoop = async () => {
  if (loopOn) {
    stopLoop();
    return;
  }

  musicHasStarted = true;
  musicOn = false;
  setAmbient(false);
  updateMusicButton();
  loopOn = true;
  updateLoopButton();

  try {
    await loopAudio.play();
  } catch {
    loopOn = false;
    updateLoopButton();
  }
};

const playWoodenStrike = () => {
  const audio = strikeAudioPool[strikeAudioIndex % strikeAudioPool.length];
  strikeAudioIndex += 1;
  audio.currentTime = 0;
  void audio.play();
};

const strike = () => {
  playWoodenStrike();

  if (!musicHasStarted) {
    musicHasStarted = true;
    musicOn = true;
    setAmbient(true);
    updateMusicButton();
  }

  instrument.classList.remove("is-striking");
  void instrument.offsetWidth;
  instrument.classList.add("is-striking");
  window.clearTimeout(strikeTimer);
  strikeTimer = window.setTimeout(
    () => instrument.classList.remove("is-striking"),
    520,
  );

  count += 1;
  window.localStorage.setItem(`zen-count-${todayKey()}`, String(count));
  thoughtNode.textContent = thoughts[count % thoughts.length];
  countNode.textContent = `今日 · ${count} 念`;
};

instrument.addEventListener("click", strike);
soundButton.addEventListener("click", toggleMusic);
loopButton.addEventListener("click", toggleLoop);

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" && event.target === document.body && !event.repeat) {
    event.preventDefault();
    strike();
  }
});

window.addEventListener("beforeunload", () => {
  ambientSources.forEach((source) => source.stop());
  void audioContext?.close();
});
