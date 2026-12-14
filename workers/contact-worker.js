/**
 * Davis Tool Inc. — Contact Form Worker (Cloudflare Email Sending)
 * ================================================================
 * Accepts POST /api/contact submissions from the website contact form and sends
 * custom-styled HTML + plain-text emails via Cloudflare's native `send_email`
 * binding (`EmailMessageBuilder` API).
 *
 * Designed to work seamlessly across domains (testing on a current/staging
 * domain and later migrating to a new production domain) with zero code edits:
 *   - Serves `/api/contact` on the same origin as the static site when deployed
 *     via root `wrangler.jsonc` (`assets` + `main`), falling back to `env.ASSETS`
 *     for all other routes.
 *   - Also works standalone at `/` or `/api/contact` if deployed separately via
 *     `workers/wrangler.toml`.
 *
 * Required Worker Binding (configured in wrangler.jsonc / workers/wrangler.toml):
 *   SEND_EMAIL        — Cloudflare Email Sending binding (`send_email`)
 *
 * Required Environment Variables (set in Cloudflare Dashboard → Worker →
 * Settings → Variables and Secrets, via `npx wrangler secret bulk .env`, or in
 * `.env` / `.dev.vars` for local testing):
 *   SENDER_EMAIL      — "From" email on a domain onboarded in Cloudflare Email
 *                       Sending, e.g. contact@davistoolinc.com.
 *   RECIPIENT_EMAILS  — Comma-separated list of destination email addresses,
 *                       e.g. "first@example.com, second@gmail.com".
 *                       On the Workers Free plan, every recipient must be a
 *                       verified Destination Address in Cloudflare Email Service.
 *
 * Optional Environment Variables:
 *   SENDER_NAME       — Display name for the "From" header
 *                       (default: "Davis Tool Website").
 *   SITE_DOMAIN       — Domain shown in the email header subtitle
 *                       (default: the hostname handling the request).
 *   ALLOWED_ORIGIN    — Comma-separated allowed CORS origins (or "*").
 *                       Same-origin requests are always allowed automatically.
 */

const DEFAULT_SENDER_NAME = 'Davis Tool Website';
const DEFAULT_SITE_DOMAIN = 'davistoolinc.com';
const MAX_RECIPIENTS      = 50; // Cloudflare Email Sending limit across to/cc/bcc
const EMAIL_REGEX         = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── Email Visual Theme (edit colors/typography here to restyle emails) ───────
const EMAIL_THEME = {
    fontFamily:  'Arial, Helvetica, sans-serif',
    pageBg:      '#f3f4f6',
    cardBg:      '#ffffff',
    cardBorder:  '#e5e7eb',
    headerBg:    '#0f1115',
    accent:      '#f59e0b',
    accentDark:  '#d97706',
    accentTint:  '#fef3c7',
    accentLine:  '#fcd34d',
    headerMuted: '#9ca3af',
    labelColor:  '#6b7280',
    textPrimary: '#111827',
    textBody:    '#1f2937',
    linkColor:   '#2563eb',
    surfaceBg:   '#f9fafb',
    divider:     '#e5e7eb',
};

// ── Entry Point ──────────────────────────────────────────────────────────────
export default {
    async fetch(request, env) {
        const url      = new URL(request.url);
        const pathname = url.pathname.replace(/\/+$/, '') || '/';

        // Unified Worker + Static Assets mode (root wrangler.jsonc):
        // pass everything except /api/contact directly to static assets.
        if (env.ASSETS && pathname !== '/api/contact') {
            return env.ASSETS.fetch(request);
        }

        const corsOrigin = resolveCorsOrigin(request, env, url.origin);

        // Standalone Worker mode: only serve / and /api/contact
        if (!env.ASSETS && pathname !== '/' && pathname !== '/api/contact') {
            return jsonResponse({ ok: false, error: 'Not found' }, 404, corsOrigin);
        }

        // Handle CORS preflight
        if (request.method === 'OPTIONS') {
            return new Response(null, {
                status: 204,
                headers: corsHeaders(corsOrigin),
            });
        }

        // Only accept POST
        if (request.method !== 'POST') {
            return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsOrigin);
        }

        // Parse JSON body
        let body;
        try {
            body = await request.json();
        } catch {
            return jsonResponse({ ok: false, error: 'Invalid request body.' }, 400, corsOrigin);
        }

        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return jsonResponse({ ok: false, error: 'Invalid request body.' }, 400, corsOrigin);
        }

        // ── Honeypot check (server-side, second layer) ────────────────────────
        if (body.website_url_hp && String(body.website_url_hp).trim() !== '') {
            // Silently "succeed" — don't reveal to bots that they were caught
            return jsonResponse({ ok: true }, 200, corsOrigin);
        }

        // ── Normalize and validate required fields ────────────────────────────
        let rawFirstName = body.first_name ?? body.firstName;
        let rawLastName  = body.last_name ?? body.lastName;

        // Fallback for legacy clients sending a single 'name' field
        if ((!rawFirstName || !rawLastName) && body.name) {
            const parts  = String(body.name).trim().split(/\s+/);
            rawFirstName = rawFirstName || parts[0];
            rawLastName  = rawLastName || parts.slice(1).join(' ') || parts[0];
        }

        if (!rawFirstName || String(rawFirstName).trim() === '') {
            return jsonResponse(
                { ok: false, error: 'Please fill in the required field: first_name.' },
                422,
                corsOrigin
            );
        }

        if (!rawLastName || String(rawLastName).trim() === '') {
            return jsonResponse(
                { ok: false, error: 'Please fill in the required field: last_name.' },
                422,
                corsOrigin
            );
        }

        for (const field of ['email', 'message']) {
            if (!body[field] || String(body[field]).trim() === '') {
                return jsonResponse(
                    { ok: false, error: `Please fill in the required field: ${field}.` },
                    422,
                    corsOrigin
                );
            }
        }

        const cleanEmail = cleanHeaderValue(body.email);
        if (!EMAIL_REGEX.test(cleanEmail)) {
            return jsonResponse(
                { ok: false, error: 'Please enter a valid email address.' },
                422,
                corsOrigin
            );
        }

        // ── Validate Cloudflare Email Sending configuration ───────────────────
        if (!env.SEND_EMAIL || typeof env.SEND_EMAIL.send !== 'function') {
            console.error('Missing SEND_EMAIL binding. Add `send_email` to wrangler.jsonc.');
            return jsonResponse(
                { ok: false, error: 'Email service is not configured yet. Please call us directly at (509) 891-5568.' },
                500,
                corsOrigin
            );
        }

        const senderEmail = cleanHeaderValue(env.SENDER_EMAIL || '');
        if (!EMAIL_REGEX.test(senderEmail)) {
            console.error(
                'Invalid or missing SENDER_EMAIL env var. Set SENDER_EMAIL to an address on your onboarded Cloudflare Email Sending domain.'
            );
            return jsonResponse(
                { ok: false, error: 'Email service is not configured yet. Please call us directly at (509) 891-5568.' },
                500,
                corsOrigin
            );
        }

        const recipients = parseRecipients(env.RECIPIENT_EMAILS);
        if (recipients.length === 0) {
            console.error(
                'Invalid or missing RECIPIENT_EMAILS env var. Set RECIPIENT_EMAILS to one or more comma-separated verified email addresses.'
            );
            return jsonResponse(
                { ok: false, error: 'Email service is not configured yet. Please call us directly at (509) 891-5568.' },
                500,
                corsOrigin
            );
        }

        // ── Clean inputs for headers/plain-text vs escaped HTML ───────────────
        const senderName    = cleanHeaderValue(env.SENDER_NAME || DEFAULT_SENDER_NAME);
        const siteDomain    = cleanHeaderValue(env.SITE_DOMAIN || url.hostname || DEFAULT_SITE_DOMAIN);
        const cleanFirst    = cleanHeaderValue(rawFirstName);
        const cleanLast     = cleanHeaderValue(rawLastName);
        const cleanName     = `${cleanFirst} ${cleanLast}`.trim();
        const cleanCompany  = cleanHeaderValue(body.company || '—') || '—';
        const cleanPhone    = cleanHeaderValue(body.phone || '—') || '—';
        const cleanInterest = body.interest ? cleanHeaderValue(body.interest) : '';
        const cleanMessage  = cleanMultilineText(body.message);

        const subject = cleanInterest
            ? `Website Inquiry — ${cleanInterest}`
            : `Website Inquiry — ${cleanName}`;

        // ── Send email via Cloudflare Email Sending ───────────────────────────
        try {
            const sendResult = await env.SEND_EMAIL.send({
                from: {
                    email: senderEmail,
                    name:  senderName,
                },
                to: recipients,
                replyTo: {
                    email: cleanEmail,
                    name:  cleanName,
                },
                subject,
                html: buildEmailHtml({
                    name:       escapeHtml(cleanName),
                    company:    escapeHtml(cleanCompany),
                    email:      escapeHtml(cleanEmail),
                    phone:      escapeHtml(cleanPhone),
                    interest:   escapeHtml(cleanInterest),
                    message:    escapeHtml(cleanMessage),
                    siteDomain: escapeHtml(siteDomain),
                }),
                text: buildEmailText({
                    name:       cleanName,
                    company:    cleanCompany,
                    email:      cleanEmail,
                    phone:      cleanPhone,
                    interest:   cleanInterest,
                    message:    cleanMessage,
                    siteDomain,
                }),
            });

            if (sendResult && sendResult.messageId) {
                console.log('Contact email sent via Cloudflare Email Sending:', {
                    messageId:  sendResult.messageId,
                    recipients: recipients.length,
                    siteDomain,
                });
            }

            return jsonResponse({ ok: true }, 200, corsOrigin);
        } catch (err) {
            console.error('Cloudflare Email Sending error:', {
                code:    err?.code,
                message: err?.message,
                error:   String(err),
            });
            return jsonResponse(
                { ok: false, error: 'Email delivery failed. Please try again or call us directly.' },
                502,
                corsOrigin
            );
        }
    },
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function resolveCorsOrigin(request, env, selfOrigin) {
    const requestOrigin = request.headers.get('Origin');
    const configured    = (env.ALLOWED_ORIGIN || '').trim();

    if (configured === '*') {
        return '*';
    }

    if (configured) {
        const allowlist = configured
            .split(',')
            .map(origin => origin.trim().replace(/\/+$/, ''))
            .filter(Boolean);

        if (requestOrigin && (requestOrigin === selfOrigin || allowlist.includes(requestOrigin))) {
            return requestOrigin;
        }
        return allowlist[0] || selfOrigin;
    }

    // Default: automatically permit same-origin requests on whichever domain hosts the site
    if (requestOrigin && requestOrigin === selfOrigin) {
        return requestOrigin;
    }
    return selfOrigin;
}

function corsHeaders(origin) {
    const headers = {
        'Access-Control-Allow-Origin':  origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age':       '86400',
    };
    if (origin !== '*') {
        headers['Vary'] = 'Origin';
    }
    return headers;
}

function jsonResponse(data, status, origin) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json',
            ...corsHeaders(origin),
        },
    });
}

/**
 * Parse RECIPIENT_EMAILS from a comma/semicolon-separated string or JSON array.
 * Returns deduplicated valid email addresses (up to Cloudflare's 50-recipient cap).
 */
function parseRecipients(rawValue) {
    if (!rawValue) return [];

    let items = [];
    if (Array.isArray(rawValue)) {
        items = rawValue;
    } else {
        const str = String(rawValue).trim();
        if (!str) return [];

        if (str.startsWith('[')) {
            try {
                const parsed = JSON.parse(str);
                if (Array.isArray(parsed)) {
                    items = parsed;
                }
            } catch {
                items = str.split(/[,;]+/);
            }
        } else {
            items = str.split(/[,;]+/);
        }
    }

    const seen = new Set();
    const valid = [];
    for (const item of items) {
        const email = cleanHeaderValue(item);
        const key   = email.toLowerCase();
        if (EMAIL_REGEX.test(email) && !seen.has(key)) {
            seen.add(key);
            valid.push(email);
            if (valid.length >= MAX_RECIPIENTS) break;
        }
    }
    return valid;
}

/** Strip CR/LF line breaks to prevent header injection in Subject / From / Reply-To */
function cleanHeaderValue(str) {
    return String(str)
        .replace(/[\r\n]+/g, ' ')
        .trim();
}

/** Normalize line endings for plain-text and multiline body content */
function cleanMultilineText(str) {
    return String(str)
        .replace(/\r\n?/g, '\n')
        .trim();
}

/** Escape HTML special characters to prevent injection in the HTML email body */
function escapeHtml(str) {
    return String(str)
        .replace(/&/g,  '&amp;')
        .replace(/</g,  '&lt;')
        .replace(/>/g,  '&gt;')
        .replace(/"/g,  '&quot;')
        .replace(/'/g,  '&#39;');
}

/** Build the plain-text fallback email body (improves deliverability & accessibility) */
function buildEmailText({ name, company, email, phone, interest, message, siteDomain }) {
    const lines = [
        'Davis Tool Inc. — Website Inquiry',
        `Submitted via the contact form at ${siteDomain}`,
        '==================================================',
        '',
        `Contact: ${company !== '—' ? `${name} — ${company}` : name}`,
        `Email:   ${email}`,
        `Phone:   ${phone}`,
    ];

    if (interest) {
        lines.push(`Area of Interest: ${interest}`);
    }

    lines.push(
        '',
        'Message:',
        '--------------------------------------------------',
        message,
        '--------------------------------------------------',
        '',
        `Hit Reply to respond directly to ${name} at ${email}.`
    );

    return lines.join('\n');
}

/**
 * Build the custom-styled HTML email body.
 * Uses inline styles + table layout so styling renders reliably in Gmail,
 * Outlook desktop, and Apple Mail, with a <style> fallback for mobile padding.
 */
function buildEmailHtml({ name, company, email, phone, interest, message, siteDomain }) {
    const t = EMAIL_THEME;
    const messageHtml = message.replace(/\n/g, '<br>');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Website Inquiry — Davis Tool Inc.</title>
  <style>
    @media only screen and (max-width: 620px) {
      .email-outer { padding: 16px 10px !important; }
      .email-header, .email-body, .email-footer { padding-left: 22px !important; padding-right: 22px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${t.pageBg};font-family:${t.fontFamily};color:${t.textPrimary};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:${t.pageBg};">
    <tr>
      <td align="center" class="email-outer" style="padding:32px 16px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background-color:${t.cardBg};border:1px solid ${t.cardBorder};border-radius:10px;overflow:hidden;border-collapse:separate;">
          <tr>
            <td class="email-header" style="background-color:${t.headerBg};padding:28px 36px;">
              <h1 style="margin:0 0 4px 0;font-family:${t.fontFamily};font-size:20px;line-height:1.3;letter-spacing:0.06em;text-transform:uppercase;color:${t.accent};">Davis Tool Inc. &mdash; Website Inquiry</h1>
              <p style="margin:0;font-family:${t.fontFamily};font-size:13px;line-height:1.4;color:${t.headerMuted};">Submitted via the contact form at ${siteDomain}</p>
            </td>
          </tr>
          <tr>
            <td class="email-body" style="padding:32px 36px;">
              <div style="margin-bottom:22px;">
                <span style="display:block;font-size:11px;font-weight:700;letter-spacing:0.15em;text-transform:uppercase;color:${t.labelColor};margin-bottom:5px;">Contact</span>
                <div style="font-size:15px;color:${t.textPrimary};line-height:1.55;">
                  <strong>${name}</strong>${company !== '—' ? ` &mdash; ${company}` : ''}
                </div>
              </div>

              <div style="margin-bottom:22px;">
                <span style="display:block;font-size:11px;font-weight:700;letter-spacing:0.15em;text-transform:uppercase;color:${t.labelColor};margin-bottom:5px;">Email</span>
                <div style="font-size:15px;color:${t.textPrimary};line-height:1.55;">
                  <a href="mailto:${email}" style="color:${t.linkColor};text-decoration:none;">${email}</a>
                </div>
              </div>

              <div style="margin-bottom:22px;">
                <span style="display:block;font-size:11px;font-weight:700;letter-spacing:0.15em;text-transform:uppercase;color:${t.labelColor};margin-bottom:5px;">Phone</span>
                <div style="font-size:15px;color:${t.textPrimary};line-height:1.55;">${phone}</div>
              </div>

              <hr style="border:none;border-top:1px solid ${t.divider};margin:24px 0;">
${interest ? `
              <div style="margin-bottom:22px;">
                <span style="display:block;font-size:11px;font-weight:700;letter-spacing:0.15em;text-transform:uppercase;color:${t.labelColor};margin-bottom:5px;">Area of Interest</span>
                <div style="font-size:15px;color:${t.textPrimary};line-height:1.55;">
                  <span style="display:inline-block;background-color:${t.accentTint};border:1px solid ${t.accentLine};color:${t.accentDark};font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;padding:3px 10px;border-radius:4px;">${interest}</span>
                </div>
              </div>
` : ''}
              <div style="margin-bottom:4px;">
                <span style="display:block;font-size:11px;font-weight:700;letter-spacing:0.15em;text-transform:uppercase;color:${t.labelColor};margin-bottom:5px;">Message</span>
                <div style="background-color:${t.surfaceBg};border-left:4px solid ${t.accent};padding:16px 18px;border-radius:0 6px 6px 0;font-size:15px;color:${t.textBody};line-height:1.65;">${messageHtml}</div>
              </div>
            </td>
          </tr>
          <tr>
            <td class="email-footer" style="background-color:${t.surfaceBg};border-top:1px solid ${t.cardBorder};padding:16px 36px;font-size:12px;line-height:1.5;color:${t.headerMuted};text-align:center;">
              This message was submitted via the Davis Tool Inc. website contact form.<br>
              Hit <strong>Reply</strong> to respond directly to <strong>${name}</strong> at ${email}.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
