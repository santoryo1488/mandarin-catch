"use strict";
(() => {
  const tracks = [
    { title: "THINK TWICE", url: "audio/think-twice.mp3" },
    { title: "Haunted House", url: "audio/haunted-house.mp3" },
    { title: "The Rest of Your Life", url: "audio/the-rest-of-your-life.mp3" }
  ];
  const audio = document.getElementById("background-music");
  const title = document.getElementById("track-title");
  const toggle = document.getElementById("music-toggle");
  const next = document.getElementById("music-next");
  let enabled = true, active = false, blocked = false, index = 0, attempt = 0;
  try { enabled = localStorage.getItem("mandarin-catch-music") !== "0"; } catch {}
  function update() {
    title.textContent = tracks[index].title;
    toggle.textContent = blocked && active && enabled ? "Включить музыку" : enabled ? "Музыка: вкл." : "Музыка: выкл.";
    toggle.setAttribute("aria-pressed", String(enabled && !blocked));
    toggle.setAttribute("aria-label", enabled && !blocked ? "Выключить фоновую музыку" : "Включить фоновую музыку");
  }
  function load() {
    blocked = false;
    audio.src = tracks[index].url;
    update();
  }
  function play() {
    if (!active || !enabled) return;
    const generation = ++attempt;
    blocked = false; update();
    // Call directly from the game-start/toggle gesture to satisfy mobile autoplay rules.
    try {
      const result = audio.play();
      if (result && typeof result.catch === "function") result.catch(() => {
        if (generation !== attempt || !active || !enabled) return;
        blocked = true; update();
      });
    } catch { blocked = true; update(); }
  }
  function pause() { ++attempt; audio.pause(); blocked = false; update(); }
  function advance() { pause(); index = (index + 1) % tracks.length; load(); play(); }
  toggle.addEventListener("click", () => {
    if (blocked && active && enabled) { play(); return; }
    enabled = !enabled;
    try { localStorage.setItem("mandarin-catch-music", enabled ? "1" : "0"); } catch {}
    if (enabled) play(); else pause();
    update();
  });
  next.addEventListener("click", advance);
  audio.addEventListener("ended", advance);
  audio.addEventListener("error", () => {
    if (!active || !enabled) return;
    blocked = true; update();
  });
  window.kabanMusic = {
    start() { active = true; play(); },
    pause() { active = false; pause(); }
  };
  load();
})();
