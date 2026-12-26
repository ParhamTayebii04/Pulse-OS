/* =========================================================
   EMAIL PROVIDER (replaceable)
   Cloudflare's own email sending only reaches your own verified addresses on
   the Free plan, so a free transactional provider is used instead.
   To use another provider: add a function here and a case in sendEmail().
   EMAIL_PROVIDER = "resend" | "brevo"
========================================================= */

import { ApiError } from "../utils/http.js";

/* "PULSE <no-reply@pulsegrid.ir>" -> { name, email } */
function parseSender(from) {
    const match = /^(.*)<([^>]+)>\s*$/.exec(from || "");
    if (match) return { name: match[1].trim().replace(/^"|"$/g, "") || "PULSE", email: match[2].trim() };
    return { name: "PULSE", email: (from || "").trim() };
}

async function sendWithResend(env, message) {
    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${env.EMAIL_API_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            from: env.EMAIL_FROM,
            to: [message.to],
            subject: message.subject,
            text: message.text,
            html: message.html
        })
    });
    return response.ok;
}

async function sendWithBrevo(env, message) {
    const sender = parseSender(env.EMAIL_FROM);

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "api-key": env.EMAIL_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            sender,
            to: [{ email: message.to }],
            subject: message.subject,
            textContent: message.text,
            htmlContent: message.html
        })
    });
    return response.ok;
}

/* Sends one email. Throws a 502 if the provider refuses. */
export async function sendEmail(env, message) {
    if (!env.EMAIL_API_KEY || !env.EMAIL_FROM) {
        throw new ApiError(500, "server_misconfigured", "The server is not configured correctly.");
    }

    let sent = false;

    try {
        switch ((env.EMAIL_PROVIDER || "resend").toLowerCase()) {
            case "resend":
                sent = await sendWithResend(env, message);
                break;
            case "brevo":
                sent = await sendWithBrevo(env, message);
                break;
            default:
                throw new ApiError(500, "server_misconfigured", "The server is not configured correctly.");
        }
    } catch (err) {
        if (err instanceof ApiError) throw err;
        sent = false;
    }

    if (!sent) {
        throw new ApiError(502, "email_send_failed", "The email could not be sent. Please try again later.");
    }
}
