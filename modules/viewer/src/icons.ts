// The line icons of the controls, 16 px, drawn in the text's colour (style/controls.css, .plandl-icon).

function icon(paths: string, className = ""): string {
  return `<svg class="plandl-icon${className ? ` ${className}` : ""}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

export const OUTSIDE_ICON = icon('<path d="M1.8 7.6 8 2.4l6.2 5.2M3.6 6.4v7.1h8.8V6.4M6.6 13.5V9.6h2.8v3.9"/>');
export const WALK_ICON = icon('<circle cx="8.9" cy="2.5" r="1.3"/><path d="M8.4 5.3 7.5 9.2l2.3 1.9.7 3.3M7.5 9.2l-.8 2.5-2 2.7M8.4 5.3 5.7 6.5 5 8.8M8.6 5.6l1.5 2 2 .6"/>');
export const SUN_ICON = icon('<circle cx="8" cy="8" r="2.9"/><path d="M8 1.4v1.5M8 13.1v1.5M1.4 8h1.5M13.1 8h1.5M3.3 3.3l1.1 1.1M11.6 11.6l1.1 1.1M3.3 12.7l1.1-1.1M11.6 4.4l1.1-1.1"/>');
export const STOREY_ICON = icon('<path d="M8 2 14.2 5 8 8 1.8 5zM1.8 8 8 11l6.2-3M1.8 11 8 14l6.2-3"/>', "plandl-storey-icon");
/** Options: two switches, one on and one off. */
export const OPTIONS_ICON = icon('<path d="M1.8 4.5h12.4M1.8 11.5h12.4"/><circle cx="10.5" cy="4.5" r="1.9" fill="currentColor"/><circle cx="5.5" cy="11.5" r="1.9" fill="white"/>');
export const CARET_ICON = icon('<path d="m4.5 6.5 3.5 3.5 3.5-3.5"/>', "plandl-caret");
export const GRID_ICON = icon('<path d="M5.5 1.5v13M10.5 1.5v13M1.5 5.5h13M1.5 10.5h13" stroke-dasharray="2.2 1.4"/>');
export const CLEARANCES_ICON = icon('<rect x="1.5" y="1.5" width="13" height="13" rx="1" stroke-dasharray="2.2 1.4"/><rect x="5" y="5" width="6" height="6" fill="currentColor" stroke="none"/>');
export const ISSUES_ICON = icon('<circle cx="8" cy="8" r="6.5"/><path d="M8 4.6v4.2M8 11.3v.1" stroke-width="1.7"/>');
export const MORE_ICON = icon('<g fill="currentColor" stroke="none"><circle cx="3" cy="8" r="1.25"/><circle cx="8" cy="8" r="1.25"/><circle cx="13" cy="8" r="1.25"/></g>');
export const ROTATE_ICON = icon('<path d="M13 8a5 5 0 1 1-1.6-3.7M13.2 2v2.8h-2.8"/>');
export const MIRROR_ICON = icon('<path d="M8 1.8v12.4" stroke-dasharray="2 1.4"/><path d="M5.6 4.2v7.6L1.6 11.8zM10.4 4.2v7.6l4 0z"/>');
export const EDIT_ICON = icon('<path d="M6.5 3H3v10h10V9.5M9.5 2.5h4v4M13.3 2.7 7.5 8.5"/>');
export const ENTER_FULL_ICON = icon('<path stroke-width="1.6" d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/>');
export const EXIT_FULL_ICON = icon('<path stroke-width="1.6" d="M6 2v4H2M14 6h-4V2M10 14v-4h4M2 10h4v4"/>');
export const MINUS_ICON = icon('<path d="M3 8h10"/>');
export const PLUS_ICON = icon('<path d="M3 8h10M8 3v10"/>');
export const PLAY_ICON = icon('<path d="M5 3.2v9.6L13 8z" fill="currentColor"/>');
export const PAUSE_ICON = icon('<path d="M5.5 3.5v9M10.5 3.5v9" stroke-width="2.4"/>');
/** The compass: a ring, a needle whose red half points north, and an N beyond its tip. The needle's group turns. */
export const COMPASS = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46" fill="white" fill-opacity="0.92" stroke="#4a5568" stroke-width="2.5"/><g class="plandl-north-needle"><polygon points="0,-26 10,0 -10,0" fill="#c53030"/><polygon points="0,26 10,0 -10,0" fill="#a0aec0"/><text y="-34" text-anchor="middle" dominant-baseline="central" font-family="system-ui, sans-serif" font-size="17" font-weight="700" fill="#c53030">N</text></g></svg>';
