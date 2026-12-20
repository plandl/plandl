import type { Diagnostic } from "@plandl/core/internal";

// A diagnostic as one line of text, as the viewers and the playground list them: where it is in the plan's JSON (line
// and column, and the JSON Pointer of the object it is about), its code and its message.

/** "12:7 /building:House/room:Living ROOM_TOO_SMALL Living is ..."; a diagnostic about the whole plan has no place. */
export function diagnosticText(diagnostic: Diagnostic): string {
  const location = diagnostic.location;
  const place = location ? `${location.line}:${location.column} ${location.pointer ? `${location.pointer} ` : ""}` : "";
  return `${place}${diagnostic.code} ${diagnostic.message}`;
}
