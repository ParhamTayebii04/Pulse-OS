/* =========================================================
   HTTP HELPERS
========================================================= */

import { CONFIG } from "../config.js";

/* An error that is safe to show to the user (status + code + message) */
export class ApiError extends Error {
    constructor(status, code, message, details = undefined) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

const BASE_HEADERS = {
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store"
};

export function jsonResponse(data, { status = 200, headers = {} } = {}) {
    return new Response(JSON.stringify({ ok: true, data }), {
        status,
        headers: { ...BASE_HEADERS, ...headers }
    });
}

export function errorResponse(error, headers = {}) {
    const body = {
        ok: false,
        error: {
            code: error.code,
            message: error.message,
            ...(error.details ? { details: error.details } : {})
        }
    };

    return new Response(JSON.stringify(body), {
        status: error.status,
        headers: { ...BASE_HEADERS, ...headers }
    });
}

/* Reads and checks a JSON request body. Never trusts size or type. */
export async function readJsonBody(request) {
    const contentType = request.headers.get("Content-Type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
        throw new ApiError(415, "unsupported_media_type", "Content-Type must be application/json.");
    }

    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > CONFIG.maxBodyBytes) {
        throw new ApiError(413, "body_too_large", "The request body is too large.");
    }

    const text = await request.text();
    if (text.length > CONFIG.maxBodyBytes) {
        throw new ApiError(413, "body_too_large", "The request body is too large.");
    }

    let parsed;
    try {
        parsed = JSON.parse(text);
    } catch (err) {
        throw new ApiError(400, "invalid_json", "The request body is not valid JSON.");
    }

    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new ApiError(400, "invalid_json", "The request body must be a JSON object.");
    }
    return parsed;
}

/* The real client IP (set by Cloudflare, cannot be faked by the client) */
export function getClientIp(request) {
    return request.headers.get("CF-Connecting-IP") || "unknown";
}

export function parseCookies(header) {
    const cookies = {};
    if (!header) return cookies;

    header.split(";").forEach(part => {
        const index = part.indexOf("=");
        if (index === -1) return;
        const name = part.slice(0, index).trim();
        const value = part.slice(index + 1).trim();
        if (name) cookies[name] = value;
    });
    return cookies;
}

export function buildCookie(name, value, { maxAgeSeconds, secure }) {
    const parts = [
        `${name}=${value}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        `Max-Age=${maxAgeSeconds}`
    ];
    if (secure) parts.push("Secure");
    return parts.join("; ");
}
