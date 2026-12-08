// The front page's clips (layouts/_shortcodes/home-clip.html). Nothing plays by itself: each clip shows its poster with
// a play mark, plays while a mouse rests on it, and pauses when the mouse leaves. A click or a tap anywhere on the clip
// (it is one button, so Enter and Space too) plays it until it is clicked again or scrolled off screen, and pauses any
// other clip a click started. A reader who prefers reduced motion gets no hover playing, only the click. Without
// JavaScript the browser's own controls show, since they are in the markup.
(() => {
  const clips = [...document.querySelectorAll("video.pd-clip-video")];
  if (clips.length === 0) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  /** Clips a click started: they play until clicked again or scrolled off screen. */
  const clicked = new Set();
  /** Clips the mouse is on. */
  const hovered = new Set();
  /** Clips a click paused while the mouse was on them: hover does not start them again until the mouse leaves. */
  const stopped = new Set();
  const buttons = new Map();

  const sync = (video) => {
    const play = clicked.has(video) || (hovered.has(video) && !stopped.has(video) && !still.matches);
    if (play) video.play().catch(() => {});
    else video.pause();
    const button = buttons.get(video);
    button.dataset.state = play ? "playing" : "paused";
    button.setAttribute("aria-label", `${play ? "Pause" : "Play"}: ${video.getAttribute("aria-label") ?? "the clip"}`);
  };

  for (const video of clips) {
    video.controls = false;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pd-clip-toggle";
    button.innerHTML =
      '<span class="pd-clip-badge"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="pd-clip-pause" d="M5 3.5v9M11 3.5v9"/><path class="pd-clip-play" d="M5.5 3.2v9.6L13 8z"/></svg></span>';
    button.addEventListener("click", () => {
      const playing = buttons.get(video).dataset.state === "playing";
      if (playing) {
        clicked.delete(video);
        if (hovered.has(video)) stopped.add(video);
      } else {
        for (const other of clicked) {
          clicked.delete(other);
          sync(other);
        }
        clicked.add(video);
        stopped.delete(video);
      }
      sync(video);
    });
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      hovered.add(video);
      sync(video);
    });
    button.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "mouse") return;
      hovered.delete(video);
      stopped.delete(video);
      sync(video);
    });
    buttons.set(video, button);
    video.after(button);
    sync(video);
  }

  // Off screen, a clip stops, however it was started.
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) continue;
        clicked.delete(entry.target);
        hovered.delete(entry.target);
        stopped.delete(entry.target);
        sync(entry.target);
      }
    },
    { threshold: 0.34 }
  );
  for (const video of clips) observer.observe(video);
  still.addEventListener("change", () => clips.forEach(sync));
})();
