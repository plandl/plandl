// Where the viewer remembers a reader's choices (grid, units, shading, walking, the Sun panel's place and each plan's
// north): the page's localStorage unless a host says otherwise. In a sandboxed frame, such as an MCP app in a chat,
// localStorage may be missing or may throw; mountViewer's `storage: "memory"` keeps the choices for the page's life
// only. One store serves every viewer on the page, as the choices are shared between them.

/** The part of the Web Storage API the viewer uses. */
export interface ViewerStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A store that forgets everything when the page goes. */
export function memoryStorage(): ViewerStorage {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key)
  };
}

let chosen: ViewerStorage | undefined;

/** Sets the page's store: a Storage (localStorage, sessionStorage or your own), or "memory". */
export function useStorage(storage: ViewerStorage | "memory"): void {
  chosen = storage === "memory" ? memoryStorage() : storage;
}

/** The page's store: the one chosen, else localStorage (the preference modules catch what it throws). */
export function viewerStorage(): ViewerStorage {
  return chosen ?? globalThis.localStorage;
}
