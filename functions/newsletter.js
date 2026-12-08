// Blog subscription emails: the rules for sign-ups and the text of each message.
// Kept free of Firebase so it can be tested on its own (see newsletter.test.js).
import { randomBytes } from 'node:crypto';
import { BOOKING_EMAIL } from './mailer.js';

export const SENDER = { name: 'Chris Nelson, The Dog Expert', address: BOOKING_EMAIL };

// Gmail allows about 500 recipients a day. These leave room for booking emails.
export const MAX_RECIPIENTS_PER_SEND = 400;
export const MAX_CONFIRMATIONS_PER_DAY = 100;

// Asking again for the same address re-sends the confirmation at most this often.
export const RESEND_AFTER_MS = 60 * 60 * 1000;
// Sign-ups that are never confirmed are removed after this long.
export const PENDING_EXPIRES_MS = 30 * 24 * 60 * 60 * 1000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUMMARY_LENGTH = 600;

export function normalizeEmail(value) {
    if (typeof value !== 'string') return '';
    const email = value.trim().toLowerCase();
    return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : '';
}

export const newToken = () => randomBytes(24).toString('hex');

// Returns the address without a trailing slash, or '' unless it is a plain https address.
export function normalizeSiteUrl(value) {
    const url = String(value ?? '').trim().replace(/\/+$/, '');
    return /^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$/.test(url) ? url : '';
}

export const subscriptionLink = (siteUrl, action, { id, token }) =>
    `${siteUrl}/subscription.html?action=${action}&id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`;

export const postLink = (siteUrl, postId) => `${siteUrl}/blog-post.html?id=${encodeURIComponent(postId)}`;

// Decides what a new sign-up means, given the other records for the same address.
//   start:  a new subscriber. Send the confirmation email.
//   resend: already waiting to confirm. Send the link again from the earlier record.
//   ignore: already subscribed, or a confirmation went out recently.
// `remove` lists old unsubscribed records that the new sign-up replaces.
export function planSignup(others, now) {
    if (others.some((o) => o.status === 'confirmed')) return { action: 'ignore', remove: [] };

    const pending = others
        .filter((o) => o.status === 'pending')
        .sort((a, b) => (b.lastEmailAt ?? 0) - (a.lastEmailAt ?? 0))[0];
    if (pending) {
        const due = now - (pending.lastEmailAt ?? 0) >= RESEND_AFTER_MS;
        return { action: due ? 'resend' : 'ignore', target: pending.id, remove: [] };
    }

    return { action: 'start', remove: others.filter((o) => o.status === 'unsubscribed').map((o) => o.id) };
}

const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const oneLine = (s) => String(s).replace(/[\r\n]+/g, ' ').trim();

function formatDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return '';
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
        timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric',
    });
}

// The post's own summary, or the opening of the post cut at a paragraph or word.
export function summarize(post) {
    const excerpt = (post.excerpt ?? '').trim();
    if (excerpt) return excerpt;

    // Links in a post are written [words](address); the email shows just the words.
    const body = (post.body ?? '').replace(/\[([^\]\n]+)\]\((?:https?:|mailto:)[^)\s]+\)/g, '$1');
    const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    let summary = '';
    for (const paragraph of paragraphs) {
        if (summary && summary.length + paragraph.length > SUMMARY_LENGTH) break;
        summary = summary ? `${summary}\n\n${paragraph}` : paragraph;
    }
    if (summary.length <= SUMMARY_LENGTH) return summary;
    return `${summary.slice(0, SUMMARY_LENGTH).replace(/\s+\S*$/, '')}…`;
}

const paragraphsToHtml = (text) => text
    .split(/\n\s*\n/)
    .map((p) => `<p style="margin:0 0 16px;">${escapeHTML(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

const button = (href, label) =>
    `<p style="margin:24px 0;"><a href="${escapeHTML(href)}" style="display:inline-block;background:#D4AF37;color:#0B1F3B;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:6px;">${escapeHTML(label)}</a></p>`;

const layout = (content, footer) => `<!DOCTYPE html>
<html lang="en"><body style="margin:0;padding:0;background:#F3E7C5;">
<div style="max-width:560px;margin:0 auto;padding:24px 16px;font-family:Georgia,'Times New Roman',serif;color:#1C1C1C;font-size:16px;line-height:1.6;">
<p style="margin:0 0 20px;font-size:14px;font-weight:bold;letter-spacing:0.04em;color:#123B6D;">THE DOG EXPERT · CHRIS NELSON</p>
<div style="background:#ffffff;border-top:4px solid #D4AF37;padding:28px 24px;">${content}</div>
<div style="padding:16px 8px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#5b5b5b;">${footer}</div>
</div></body></html>`;

export function buildConfirmationEmail({ email, id, token, siteUrl }) {
    const link = subscriptionLink(siteUrl, 'confirm', { id, token });
    const intro = 'Thanks for subscribing to The Dog Expert blog. Confirm your email address to start getting new posts from Chris Nelson.';
    const ignore = 'If you didn’t ask to subscribe, ignore this email and you won’t hear from us again.';

    return {
        from: SENDER,
        to: email,
        subject: 'Confirm your subscription to The Dog Expert blog',
        text: `${intro}\n\nConfirm your subscription:\n${link}\n\n${ignore}`,
        html: layout(
            `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#0B1F3B;">Confirm your subscription</h1>
<p style="margin:0 0 16px;">${escapeHTML(intro)}</p>${button(link, 'Confirm subscription')}
<p style="margin:0;font-size:14px;color:#5b5b5b;">If the button doesn’t work, copy this address into your browser:<br>${escapeHTML(link)}</p>`,
            escapeHTML(ignore),
        ),
    };
}

export function buildPostEmail({ post, postId, subscriber, siteUrl, mailingAddress = '' }) {
    const title = oneLine(post.title ?? '') || 'A new post from The Dog Expert';
    const date = formatDate(post.date);
    const summary = summarize(post);
    const readLink = postLink(siteUrl, postId);
    const unsubscribeLink = subscriptionLink(siteUrl, 'unsubscribe', subscriber);
    const address = oneLine(mailingAddress);
    const why = 'You’re getting this because you subscribed to The Dog Expert blog.';

    return {
        from: SENDER,
        to: subscriber.email,
        subject: title.slice(0, 200),
        // Shows an unsubscribe option beside the sender in Gmail, Outlook and Apple Mail.
        headers: { 'List-Unsubscribe': `<${unsubscribeLink}>` },
        text: [
            title,
            date,
            summary,
            `Read the full post:\n${readLink}`,
            '--',
            `${why}\nUnsubscribe: ${unsubscribeLink}`,
            address,
        ].filter(Boolean).join('\n\n'),
        html: layout(
            `${date ? `<p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#5b5b5b;">${escapeHTML(date)}</p>` : ''}
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;color:#0B1F3B;">${escapeHTML(title)}</h1>
${paragraphsToHtml(summary)}${button(readLink, 'Read the full post')}`,
            `${escapeHTML(why)} <a href="${escapeHTML(unsubscribeLink)}" style="color:#123B6D;">Unsubscribe</a>${address ? `<br>${escapeHTML(address)}` : ''}`,
        ),
    };
}
