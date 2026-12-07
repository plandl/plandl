// plandl.com, the PlanDL editor, stores plans by content: a plan's id is base58(SHA-256) of its exact bytes, so the same
// text always gets the same id and storing it again changes nothing. plandl publish stores one plan; npm run site:plans
// stores every plan plandl.org shows (scripts/upload-plans.mjs, through scripts/plandl-com.mjs, which re-exports this).
import { createHash } from "node:crypto";

/** A stored plan opens in the editor at EDITOR_URL + id. */
export const EDITOR_URL = "https://plandl.com/edit#";
/** A stored plan's text is served at PLAN_URL + id. */
export const PLAN_URL = "https://plandl.com/p/";
/** Where plans are saved. PLANDL_COM_SAVE_URL points it elsewhere, for testing. */
export const saveUrl = process.env.PLANDL_COM_SAVE_URL ?? "https://plandl.com/api/plans";
/** plandl.com refuses plans of this many bytes or more. */
export const MAX_PLAN_BYTES = 20480;

const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** Base58 with the Bitcoin alphabet: the bytes read as one big-endian number, each leading zero byte written as "1". */
export function base58(bytes: Uint8Array): string {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  let digits = "";
  while (value > 0n) {
    digits = alphabet[Number(value % 58n)] + digits;
    value /= 58n;
  }
  return "1".repeat(zeros) + digits;
}

/** The bytes stored for a plan's text: UTF-8 with LF line endings (plandl.com does no normalisation). */
export function planBytesOf(text: string): Buffer {
  return Buffer.from(text.replace(/\r\n?/g, "\n"), "utf8");
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** The id plandl.com gives these bytes. */
export function planId(bytes: Uint8Array): string {
  return base58(createHash("sha256").update(bytes).digest());
}

export type UploadResult =
  | { status: "stored"; id: string; created: boolean; code: number; message: string }
  | { status: "refused"; code: number; message: string }
  | { status: "unreachable"; message: string };

/**
 * Saves one plan: POST the bytes with their SHA-256 in x-amz-content-sha256. 429 (the save function runs one save at
 * a time) is retried with backoff; so are network errors, a few times. A refusal carries plandl.com's reason, such as
 * a 422 when plandl.com reads an older PlanDL than the plan is written in.
 */
export async function uploadPlan(bytes: Uint8Array, { attempts = 6, url = saveUrl }: { attempts?: number; url?: string } = {}): Promise<UploadResult> {
  const hash = sha256Hex(bytes);
  for (let attempt = 1; ; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "text/plain; charset=utf-8", "x-amz-content-sha256": hash },
        body: bytes,
        signal: AbortSignal.timeout(20000)
      });
    } catch (error) {
      if (attempt < 3) {
        await sleep(1000 * attempt);
        continue;
      }
      const cause = (error as { cause?: { message?: string } }).cause?.message;
      return { status: "unreachable", message: String(cause ?? (error instanceof Error ? error.message : error)) };
    }
    if (response.status === 429 && attempt < attempts) {
      await sleep(500 * 2 ** (attempt - 1));
      continue;
    }
    const text = await response.text();
    let body: { id?: unknown; created?: unknown; error?: unknown } | undefined;
    try {
      body = JSON.parse(text) as typeof body;
    } catch {
      body = undefined;
    }
    if ((response.status === 200 || response.status === 201) && typeof body?.id === "string") {
      const created = body.created === true;
      return { status: "stored", id: body.id, created, code: response.status, message: created ? "stored" : "already stored" };
    }
    const reasons: Record<number, string> = {
      404: "refused the request (a missing or wrong content hash comes back as 404)",
      413: `too large (plans must be under ${MAX_PLAN_BYTES} bytes)`,
      400: "empty or not UTF-8",
      429: "still throttled after retries"
    };
    const message = typeof body?.error === "string" ? body.error : reasons[response.status] ?? `HTTP ${response.status}`;
    return { status: "refused", code: response.status, message };
  }
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
