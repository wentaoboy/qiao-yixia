"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const THOUGHTS = [
  "一声一念，念起即觉",
  "不追过去，不等将来",
  "听见回声，也听见自己",
  "心若清净，处处皆安",
  "慢一点，答案会浮现",
  "放下所想，回到此刻",
];

type ZenAudio = {
  context: AudioContext;
  ambientGain: GainNode;
  sources: OscillatorNode[];
};

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export default function Home() {
  const [count, setCount] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [isStriking, setIsStriking] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [thought, setThought] = useState(THOUGHTS[0]);
  const audioRef = useRef<ZenAudio | null>(null);
  const strikeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const musicHasStartedRef = useRef(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(`zen-count-${todayKey()}`);
    if (stored) setCount(Number.parseInt(stored, 10) || 0);

    return () => {
      if (strikeTimerRef.current) clearTimeout(strikeTimerRef.current);
      audioRef.current?.sources.forEach((source) => source.stop());
      audioRef.current?.context.close();
    };
  }, []);

  const ensureAudio = useCallback(() => {
    if (audioRef.current) {
      if (audioRef.current.context.state === "suspended") {
        void audioRef.current.context.resume();
      }
      return audioRef.current;
    }

    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const context = new AudioContextClass();
    const ambientGain = context.createGain();
    const lowPass = context.createBiquadFilter();
    lowPass.type = "lowpass";
    lowPass.frequency.value = 260;
    ambientGain.gain.value = 0.0001;
    ambientGain.connect(lowPass).connect(context.destination);

    const sources = [55, 82.41, 110].map((frequency, index) => {
      const oscillator = context.createOscillator();
      const voiceGain = context.createGain();
      oscillator.type = index === 0 ? "sine" : "triangle";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index * 3;
      voiceGain.gain.value = [0.5, 0.12, 0.045][index];
      oscillator.connect(voiceGain).connect(ambientGain);
      oscillator.start();
      return oscillator;
    });

    audioRef.current = { context, ambientGain, sources };
    return audioRef.current;
  }, []);

  const setAmbient = useCallback(
    (enabled: boolean) => {
      const { context, ambientGain } = ensureAudio();
      const now = context.currentTime;
      ambientGain.gain.cancelScheduledValues(now);
      ambientGain.gain.setValueAtTime(
        Math.max(ambientGain.gain.value, 0.0001),
        now,
      );
      ambientGain.gain.exponentialRampToValueAtTime(
        enabled ? 0.055 : 0.0001,
        now + 1.8,
      );
    },
    [ensureAudio],
  );

  const playWoodenStrike = useCallback(() => {
    const { context } = ensureAudio();
    const now = context.currentTime;

    const body = context.createOscillator();
    const bodyGain = context.createGain();
    const bodyFilter = context.createBiquadFilter();
    body.type = "sine";
    body.frequency.setValueAtTime(228, now);
    body.frequency.exponentialRampToValueAtTime(96, now + 0.18);
    bodyFilter.type = "bandpass";
    bodyFilter.frequency.value = 310;
    bodyFilter.Q.value = 1.1;
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.34, now + 0.008);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    body.connect(bodyFilter).connect(bodyGain).connect(context.destination);
    body.start(now);
    body.stop(now + 0.38);

    const noiseLength = Math.floor(context.sampleRate * 0.075);
    const buffer = context.createBuffer(1, noiseLength, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < noiseLength; index += 1) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / noiseLength);
    }
    const knock = context.createBufferSource();
    const knockFilter = context.createBiquadFilter();
    const knockGain = context.createGain();
    knock.buffer = buffer;
    knockFilter.type = "bandpass";
    knockFilter.frequency.value = 820;
    knockFilter.Q.value = 1.8;
    knockGain.gain.setValueAtTime(0.12, now);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    knock.connect(knockFilter).connect(knockGain).connect(context.destination);
    knock.start(now);
  }, [ensureAudio]);

  const handleStrike = useCallback(() => {
    playWoodenStrike();

    if (!musicHasStartedRef.current) {
      musicHasStartedRef.current = true;
      setMusicOn(true);
      setAmbient(true);
    }

    setIsStriking(false);
    window.requestAnimationFrame(() => setIsStriking(true));
    if (strikeTimerRef.current) clearTimeout(strikeTimerRef.current);
    strikeTimerRef.current = setTimeout(() => setIsStriking(false), 520);
    setPulse((current) => current + 1);

    setCount((current) => {
      const next = current + 1;
      window.localStorage.setItem(`zen-count-${todayKey()}`, String(next));
      setThought(THOUGHTS[next % THOUGHTS.length]);
      return next;
    });
  }, [playWoodenStrike, setAmbient]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.code === "Space" &&
        event.target === document.body &&
        !event.repeat
      ) {
        event.preventDefault();
        handleStrike();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleStrike]);

  const toggleMusic = () => {
    const next = !musicOn;
    musicHasStartedRef.current = true;
    setMusicOn(next);
    setAmbient(next);
  };

  return (
    <main className="zen-page">
      <header className="topbar">
        <a className="brand" href="#" aria-label="一念首页">
          <span className="brand-mark">一</span>
          <span className="brand-name">一念</span>
        </a>
        <button
          className={`sound-control ${musicOn ? "is-on" : ""}`}
          type="button"
          onClick={toggleMusic}
          aria-pressed={musicOn}
          aria-label={musicOn ? "关闭禅音" : "开启禅音"}
        >
          <span className="sound-bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>{musicOn ? "禅音 · 开" : "禅音 · 关"}</span>
        </button>
      </header>

      <section className="meditation">
        <div className="intro">
          <p className="eyebrow">一声木鱼 · 一念归心</p>
          <h1>敲一下，想一下</h1>
          <p className="subtitle">把纷乱交给回声。此刻，只听一声。</p>
        </div>

        <button
          className={`instrument ${isStriking ? "is-striking" : ""}`}
          type="button"
          onClick={handleStrike}
          aria-label="敲击木鱼，静心一念"
        >
          <img
            className="mokugyo-image"
            src="/mokugyo-hero.jpg"
            alt="暖白背景上的木鱼与禅修坐垫"
            draggable="false"
          />
          <span className="mallet" aria-hidden="true">
            <span className="mallet-handle" />
            <span className="mallet-head" />
          </span>
          <span className="strike-point" aria-hidden="true">
            <span key={`ring-a-${pulse}`} className="ring ring-a" />
            <span key={`ring-b-${pulse}`} className="ring ring-b" />
            <span key={`ring-c-${pulse}`} className="ring ring-c" />
            <span key={`spark-${pulse}`} className="spark" />
          </span>
        </button>

        <div className="reflection" aria-live="polite">
          <span className="thought">{thought}</span>
          <span className="divider" aria-hidden="true" />
          <span className="count">今日 · {count} 念</span>
        </div>
      </section>

      <footer className="footer">
        <span className="hint-dot" aria-hidden="true" />
        <span>轻触木鱼</span>
        <span className="hint-separator">或</span>
        <kbd>SPACE</kbd>
      </footer>

      <div className="side-note" aria-hidden="true">
        静&nbsp;&nbsp;·&nbsp;&nbsp;听
      </div>
    </main>
  );
}
