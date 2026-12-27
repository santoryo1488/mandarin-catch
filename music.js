"use strict";
(() => {
  const tracks = [
    { title: "Snowball Party", url: "audio/snowball-party.mp3" },
    { title: "Santa's Got the Groove", url: "audio/santas-got-the-groove.mp3" },
    { title: "Mandarin Christmas Eve", url: "audio/mandarin-christmas-eve.mp3" },
    { title: "Jolly Old Saint Nicholas", url: "audio/jolly-old-saint-nicholas.mp3" },
    { title: "Jingle Bells", url: "audio/jingle-bells.mp3" },
    { title: "Up on the Housetop", url: "audio/up-on-the-housetop.mp3" }
  ];
  const audio = document.getElementById("background-music");
  const title = document.getElementById("track-title");
  const toggle = document.getElementById("music-toggle");
  const next = document.getElementById("music-next");
  const visitedKey = "mandarin-catch-christmas-played-v1";
  const lastKey = "mandarin-catch-christmas-last-v1";
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key,value) => { try { localStorage.setItem(key,value); } catch {} };
  let enabled = read("mandarin-catch-music") !== "0", active = false, blocked = false;
  let attempt = 0, index, queue = [], failures = 0, unavailable = false;
  function shuffle(items) {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i],a[j]] = [a[j],a[i]];
    }
    return a;
  }
  function shuffledCycle(avoid) {
    const a = shuffle(tracks.map((_,i)=>i));
    if (a.length > 1 && a[0] === avoid) [a[0],a[1]] = [a[1],a[0]];
    return a;
  }
  // First successful playback is remembered, not merely opening the page.
  const lastValue = read(lastKey);
  queue = read(visitedKey) === "1"
    ? shuffledCycle(lastValue === null ? -1 : Number(lastValue))
    : [0, ...shuffle(tracks.map((_,i)=>i).slice(1))];
  index = queue.shift();
  audio.volume = .32;

  function update() {
    title.textContent = tracks[index].title;
    toggle.textContent = unavailable ? "Повторить" : blocked && active && enabled ? "Включить музыку" : enabled ? "Музыка: вкл." : "Музыка: выкл.";
    toggle.setAttribute("aria-pressed", String(enabled && !blocked && !unavailable));
    toggle.setAttribute("aria-label", unavailable ? "Повторить загрузку музыки" : enabled && !blocked ? "Выключить фоновую музыку" : "Включить фоновую музыку");
  }
  function load() {
    blocked = unavailable = false;
    audio.src = tracks[index].url;
    update();
  }
  function play() {
    if (!active || !enabled) return;
    const generation = ++attempt;
    blocked = false; update();
    function rejected(error) {
      if (generation !== attempt || !active || !enabled) return;
      if (error?.name === "AbortError") return;
      if (error?.name === "NotSupportedError" || audio.error) { failTrack(); return; }
      blocked = true; update();
    }
    try {
      const result = audio.play();
      if (result && typeof result.then === "function") {
        result.then(() => {
          if (generation !== attempt || !active || !enabled) return;
          failures = 0;
          write(visitedKey, "1"); write(lastKey, String(index));
        }).catch(rejected);
      }
    } catch (error) { rejected(error); }
  }
  function pause() { ++attempt; audio.pause(); blocked = false; update(); }
  function advance(manual = false) {
    if (manual) failures = 0;
    pause();
    if (!queue.length) queue = shuffledCycle(index);
    index = queue.shift();
    load(); play();
  }
  toggle.addEventListener("click", () => {
    if (unavailable) { failures = 0; load(); if (active) play(); return; }
    if (blocked && active && enabled) { play(); return; }
    enabled = !enabled;
    write("mandarin-catch-music", enabled ? "1" : "0");
    if (enabled) play(); else pause();
    update();
  });
  next.addEventListener("click", () => advance(true));
  audio.addEventListener("ended", () => { if (active && enabled) advance(); });
  function failTrack() {
    if (!active || !enabled || unavailable) return;
    if (++failures < tracks.length) advance();
    else { unavailable = true; blocked = true; update(); }
  }
  audio.addEventListener("error", () => { if (audio.error) failTrack(); });
  window.kabanMusic = {
    start() { active = true; if (unavailable) { failures = 0; load(); } play(); },
    pause() { active = false; pause(); }
  };
  load();
})();
