/* =========================================================
   INPUT VALIDATION
   All data from the client is untrusted until it passes through here.
========================================================= */

import { CONFIG } from "../config.js";
import { ApiError } from "../utils/http.js";

/* A short list of throw-away email domains (extend it when you see abuse) */
const DISPOSABLE_EMAIL_DOMAINS = new Set([
    "mailinator.com", "guerrillamail.com", "guerrillamail.net", "10minutemail.com", "10minutemail.net",
    "tempmail.com", "temp-mail.org", "throwawaymail.com", "yopmail.com", "trashmail.com",
    "getnada.com", "sharklasers.com", "dispostable.com", "maildrop.cc", "fakeinbox.com"
]);

const COMMON_PASSWORDS = new Set([
    "password123", "1234567890", "qwertyuiop", "password1234", "iloveyou123",
    "admin12345", "letmein1234", "welcome1234", "qwerty12345", "abc1234567"
]);

const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Every validator returns { value } or throws a 400 with a clear field error */
function fieldError(field, message) {
    return new ApiError(400, "validation_failed", message, { field });
}

export function validateUsername(input) {
    if (typeof input !== "string") throw fieldError("username", "Username is required.");

    const value = input.trim();
    const { minLength, maxLength } = CONFIG.username;

    if (value.length < minLength || value.length > maxLength) {
        throw fieldError("username", `Username must be ${minLength}-${maxLength} characters.`);
    }
    if (!USERNAME_PATTERN.test(value)) {
        throw fieldError("username", "Username can only contain English letters, digits and underscore.");
    }
    return value;
}

export function validateEmail(input) {
    if (typeof input !== "string") throw fieldError("email", "Email is required.");

    const value = input.trim().toLowerCase();

    if (value.length > 254 || !EMAIL_PATTERN.test(value)) {
        throw fieldError("email", "Email address is not valid.");
    }

    const [localPart, domain] = value.split("@");
    if (localPart.length > 64) throw fieldError("email", "Email address is not valid.");

    if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
        throw fieldError("email", "Disposable email addresses are not allowed.");
    }
    return value;
}

/* Password strength: length first, then no obvious choices */
export function validatePassword(input, { username = "", email = "" } = {}) {
    if (typeof input !== "string") throw fieldError("password", "Password is required.");

    const { minLength, maxLength } = CONFIG.password;

    if (input.length < minLength || input.length > maxLength) {
        throw fieldError("password", `Password must be ${minLength}-${maxLength} characters.`);
    }
    if (!/[A-Za-z]/.test(input) || !/[0-9]/.test(input)) {
        throw fieldError("password", "Password must contain at least one letter and one digit.");
    }

    const lower = input.toLowerCase();
    if (COMMON_PASSWORDS.has(lower)) {
        throw fieldError("password", "This password is too common.");
    }
    if (username.length >= 4 && lower.includes(username.toLowerCase())) {
        throw fieldError("password", "Password must not contain your username.");
    }
    if (email && lower === email.split("@")[0].toLowerCase()) {
        throw fieldError("password", "Password must not be your email name.");
    }
    return input;
}

/* A 6 digit code typed by the user */
export function validateCode(input) {
    if (typeof input !== "string" || !/^[0-9]{6}$/.test(input.trim())) {
        throw fieldError("code", "The code must be 6 digits.");
    }
    return input.trim();
}

export function validateSlug(input) {
    if (typeof input !== "string" || !/^[a-z0-9-]{1,50}$/.test(input)) {
        throw new ApiError(400, "validation_failed", "Invalid game slug.", { field: "slug" });
    }
    return input;
}

export function validateAvatar(input) {
    if (typeof input !== "string" || !CONFIG.avatarPresets.includes(input)) {
        throw fieldError("avatar", "Unknown avatar.");
    }
    return `preset:${input}`;
}

/* A whole non-negative number inside a range (scores, durations) */
export function validateInteger(input, field, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
    if (!Number.isInteger(input) || input < min || input > max) {
        throw fieldError(field, `${field} must be a whole number between ${min} and ${max}.`);
    }
    return input;
}

/* ?page=1&limit=25 */
export function parsePagination(searchParams) {
    const { defaultLimit, maxLimit } = CONFIG.pagination;

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    let limit = parseInt(searchParams.get("limit") || String(defaultLimit), 10) || defaultLimit;
    limit = Math.min(Math.max(1, limit), maxLimit);

    return { page, limit, offset: (page - 1) * limit };
}

export function maskEmail(email) {
    const [local, domain] = email.split("@");
    return `${local.slice(0, 2)}${"*".repeat(Math.max(1, local.length - 2))}@${domain}`;
}
