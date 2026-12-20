// A plan's Source panel on plandl.org (_partials/plandl-source-tabs.html): Copy copies the plan's file as it is (the
// figure's data-source, which viewer.js draws), Expand all opens every object of a tree and Collapse all puts it back,
// and a JSON Pointer in the Check tab opens the Source tab's tree at what the diagnostic is about. Without JavaScript the
// bar stays hidden and the trees open and close on their own, as <details> do.
(() => {
  const findFigure = (name) => [...document.querySelectorAll("figure.plandl-view")].find((figure) => figure.dataset.plan === name);

  // Where the page may not write the clipboard, the old way: select the text in a textarea and copy it.
  function copyBySelection(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  }

  function copy(button) {
    const source = findFigure(button.closest(".plandl-source-bar").dataset.plan)?.dataset.source;
    if (source === undefined) return;
    const done = (copied) => {
      button.classList.toggle("copied", copied);
      button.textContent = copied ? "Copied" : "Copy failed";
      setTimeout(() => {
        button.classList.remove("copied");
        button.textContent = "Copy";
      }, 1200);
    };
    const written = navigator.clipboard?.writeText(source) ?? Promise.reject(new Error("no clipboard"));
    written.then(() => done(true), () => done(copyBySelection(source)));
  }

  function expand(button) {
    const tree = button.closest(".plandl-source")?.querySelector(".plandl-tree");
    if (!tree) return;
    const nodes = tree.querySelectorAll("details.pt-node");
    const open = button.getAttribute("aria-pressed") !== "true";
    for (const node of nodes) {
      if (node.dataset.opened === undefined) node.dataset.opened = node.open ? "1" : "";
      node.open = open || node.dataset.opened === "1";
    }
    button.setAttribute("aria-pressed", String(open));
    button.textContent = open ? "Collapse all" : "Expand all";
  }

  // The deepest object of the tree at or above `pointer`: a diagnostic about a value names the value.
  function nodeAt(tree, pointer) {
    for (let at = pointer; ; at = at.slice(0, at.lastIndexOf("/"))) {
      const node = [...tree.querySelectorAll("[data-pointer]")].find((element) => element.dataset.pointer === at);
      if (node || at === "") return node;
    }
  }

  function show(button) {
    const views = button.closest(".plandl-source-views, .plandl-step-views");
    const tab = [...(views?.querySelectorAll('[role="tab"]') ?? [])].find((element) => element.textContent.trim() === "Source");
    const panel = tab && document.getElementById(tab.getAttribute("aria-controls"));
    const tree = panel?.querySelector(".plandl-tree");
    if (!tree) return;
    tab.click();
    const node = nodeAt(tree, button.dataset.pointer);
    if (!node) return;
    for (let parent = node.parentElement?.closest("details"); parent && tree.contains(parent); parent = parent.parentElement?.closest("details")) parent.open = true;
    if (node.tagName === "DETAILS") node.open = true;
    tree.querySelectorAll(".pt-found").forEach((element) => element.classList.remove("pt-found"));
    node.classList.add("pt-found");
    const target = node.tagName === "DETAILS" ? node.querySelector(":scope > summary") : node;
    // Scroll the tree, which scrolls on its own, and then the page.
    tree.scrollTop += target.getBoundingClientRect().top - tree.getBoundingClientRect().top - tree.clientHeight / 3;
    target.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element && event.target.closest("button");
    if (!button) return;
    if (button.matches(".plandl-source-copy")) copy(button);
    else if (button.matches(".plandl-source-expand")) expand(button);
    else if (button.matches(".plandl-check .pc-pointer")) show(button);
  });

  const reveal = () => document.querySelectorAll(".plandl-source-bar[hidden]").forEach((bar) => (bar.hidden = false));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", reveal);
  else reveal();
})();
