/* =========================================================
   EMAIL TEXTS (Persian + English)
========================================================= */

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
}

const TEXTS = {
    verify: {
        subject: "PULSE - کد تأیید ایمیل / Email verification code",
        fa: "برای فعال‌سازی حساب PULSE این کد را وارد کنید:",
        en: "Enter this code to activate your PULSE account:"
    },
    reset: {
        subject: "PULSE - کد بازیابی رمز عبور / Password reset code",
        fa: "برای تعیین رمز عبور جدید این کد را وارد کنید:",
        en: "Enter this code to set a new password:"
    }
};

export function buildCodeEmail({ purpose, code, ttlMinutes, username }) {
    const texts = TEXTS[purpose];
    const name = escapeHtml(username || "");

    const text = [
        `${texts.fa}`,
        "",
        code,
        "",
        `این کد ${ttlMinutes} دقیقه معتبر است. اگر شما درخواست نداده‌اید، این ایمیل را نادیده بگیرید.`,
        "",
        "---",
        `${texts.en}`,
        "",
        code,
        "",
        `The code is valid for ${ttlMinutes} minutes. If you did not ask for it, ignore this email.`
    ].join("\n");

    const html = `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;background:#05080c;color:#e2e8f0;border-radius:12px;">
            <h2 style="color:#d4af37;margin:0 0 12px;">PULSE</h2>
            ${name ? `<p style="margin:0 0 8px;">${name}</p>` : ""}
            <p dir="rtl" style="margin:0 0 8px;">${texts.fa}</p>
            <p style="margin:0 0 16px;">${texts.en}</p>
            <div style="font-size:32px;letter-spacing:8px;font-weight:700;color:#22d3ee;background:#0b1220;padding:16px;text-align:center;border-radius:8px;">${escapeHtml(code)}</div>
            <p dir="rtl" style="font-size:12px;color:#94a3b8;margin-top:16px;">این کد ${ttlMinutes} دقیقه معتبر است. اگر شما درخواست نداده‌اید، این ایمیل را نادیده بگیرید.</p>
            <p style="font-size:12px;color:#94a3b8;">Valid for ${ttlMinutes} minutes. If you did not ask for it, ignore this email.</p>
        </div>`;

    return { subject: texts.subject, text, html };
}
