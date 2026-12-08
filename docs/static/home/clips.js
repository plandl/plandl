// The front page's clips (layouts/_shortcodes/home-clip.html): each plays, muted and looping, while at least a third of
// it is on screen, and pauses off it. A button in its corner pauses it and plays it again. A reader who prefers reduced
// motion gets the poster and the browser's own controls instead, to play a clip by choice; so does one without
// JavaScript, since the controls are in the markup.
(() => {
  const clips = [...document.querySelectorAll("video.pd-clip-video")];
  if (clips.length === 0) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onScreen = new Set();
  const heldByReader = new Set();

  const sync = (video) => {
    if (!still.matches && onScreen.has(video) && !heldByReader.has(video)) {
      video.play().catch(() => {});
    } else if (!still.matches) {
      video.pause();
    }
  };

  const buttons = new Map();
  const label = (video) => {
    const button = buttons.get(video);
    const playing = !heldByReader.has(video);
    button.setAttribute("aria-label", playing ? "Pause the clip" : "Play the clip");
    button.dataset.state = playing ? "playing" : "paused";
  };

  for (const video of clips) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pd-clip-toggle";
    button.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path class="pd-clip-pause" d="M5 3.5v9M11 3.5v9"/><path class="pd-clip-play" d="M5.5 3.2v9.6L13 8z"/></svg>';
    button.addEventListener("click", () => {
      if (heldByReader.has(video)) heldByReader.delete(video);
      else heldByReader.add(video);
      label(video);
      sync(video);
    });
    buttons.set(video, button);
    video.after(button);
    label(video);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
        sync(entry.target);
      }
    },
    { threshold: 0.34 }
  );

  const apply = () => {
    for (const video of clips) {
      video.controls = still.matches;
      buttons.get(video).hidden = still.matches;
      if (still.matches) video.pause();
      sync(video);
    }
  };
  still.addEventListener("change", apply);
  apply();
  for (const video of clips) observer.observe(video);
})();
