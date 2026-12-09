// A plan's id: the SHA-256 of its text's UTF-8 bytes, written in base58 with the Bitcoin alphabet (no 0, O, I or l, so
// ids survive being read aloud or retyped). PLAN lines name the plans a site places by this id (HASH=), and plandl.com
// stores and serves plans under it, so the same text always has the same id, everywhere. Works in browsers and in
// Node 20 and later (WebCrypto).

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** Base58 with the Bitcoin alphabet: the bytes read as one big-endian number, each leading zero byte written as "1". */
export function encodeBase58(bytes: Uint8Array): string {
  const digits: number[] = [];
  for (const byte of bytes) {
    let carry = byte;
    for (let index = 0; index < digits.length; index += 1) {
      carry += digits[index]! * 256;
      digits[index] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
  return "1".repeat(zeros) + digits.reverse().map((digit) => ALPHABET[digit]).join("");
}

/** The bytes base58 text stands for, or undefined when it has a character outside the alphabet. */
export function decodeBase58(text: string): Uint8Array | undefined {
  const bytes: number[] = [];
  for (const char of text) {
    let carry = ALPHABET.indexOf(char);
    if (carry < 0) return undefined;
    for (let index = 0; index < bytes.length; index += 1) {
      carry += bytes[index]! * 58;
      bytes[index] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  let zeros = 0;
  while (zeros < text.length && text[zeros] === "1") zeros += 1;
  return new Uint8Array([...new Array<number>(zeros).fill(0), ...bytes.reverse()]);
}

/** A plan's id from its text, or from its exact bytes. */
export async function planId(plan: string | Uint8Array): Promise<string> {
  const bytes = typeof plan === "string" ? new TextEncoder().encode(plan) : plan;
  return encodeBase58(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>)));
}

/** True for text that could be a plan id: base58 that decodes to exactly 32 bytes. */
export function isPlanId(text: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(text) && decodeBase58(text)?.length === 32;
}
