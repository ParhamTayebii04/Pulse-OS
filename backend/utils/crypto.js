/* =========================================================
   CRYPTO HELPERS (Web Crypto only, no dependencies)
========================================================= */

const encoder = new TextEncoder();

export function toBase64Url(bytes) {
    let binary = "";
    bytes.forEach(byte => {
        binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(text) {
    const padded = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
    const binary = atob(padded);
    return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function toHex(buffer) {
    return Array.from(new Uint8Array(buffer))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

/* Cryptographically secure random token (session ids, game sessions) */
export function randomToken(byteLength = 32) {
    return toBase64Url(crypto.getRandomValues(new Uint8Array(byteLength)));
}

/* Random digits without modulo bias (used for email codes) */
export function randomDigits(length) {
    let digits = "";

    while (digits.length < length) {
        const [value] = crypto.getRandomValues(new Uint32Array(1));
        // 4,294,967,290 is the biggest multiple of 10 that fits in 32 bits
        if (value >= 4294967290) continue;
        digits += String(value % 10);
    }
    return digits;
}

export async function sha256Hex(text) {
    return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}

export async function hmacSha256Hex(secret, message) {
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
    );
    return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

/* Compares two strings without stopping at the first difference */
export function timingSafeEqualStrings(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;

    let difference = 0;
    for (let i = 0; i < a.length; i++) {
        difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return difference === 0;
}

/* =========================================================
   PASSWORD HASHING (PBKDF2-SHA256)
   Stored as:  pbkdf2-sha256$<iterations>$<salt>$<hash>
   The iteration count is stored per hash, so it can be raised later and
   old hashes still verify (and can be upgraded after a login).
========================================================= */

const HASH_ALGORITHM = "pbkdf2-sha256";
const MAX_VERIFY_ITERATIONS = 1_000_000; // protects against a tampered hash string

async function derivePasswordBits(password, salt, iterations) {
    const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations },
        key,
        256
    );
    return new Uint8Array(bits);
}

export async function hashPassword(password, iterations) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derivePasswordBits(password, salt, iterations);
    return `${HASH_ALGORITHM}$${iterations}$${toBase64Url(salt)}$${toBase64Url(hash)}`;
}

export async function verifyPassword(password, stored) {
    if (typeof stored !== "string") return false;

    const [algorithm, iterationText, saltText, hashText] = stored.split("$");
    const iterations = Number(iterationText);

    if (algorithm !== HASH_ALGORITHM || !Number.isInteger(iterations) || iterations < 1 || iterations > MAX_VERIFY_ITERATIONS) {
        return false;
    }

    try {
        const expected = fromBase64Url(hashText);
        const actual = await derivePasswordBits(password, fromBase64Url(saltText), iterations);
        return timingSafeEqualStrings(toBase64Url(actual), toBase64Url(expected));
    } catch (err) {
        return false;
    }
}

export function passwordNeedsRehash(stored, wantedIterations) {
    const [algorithm, iterationText] = String(stored).split("$");
    return algorithm !== HASH_ALGORITHM || Number(iterationText) < wantedIterations;
}

/* A fair random whole number from min to max (both included), no modulo bias */
export function randomInt(min, max) {
    const range = max - min + 1;
    const limit = Math.floor(4294967296 / range) * range;

    let value;
    do {
        [value] = crypto.getRandomValues(new Uint32Array(1));
    } while (value >= limit);

    return min + (value % range);
}
