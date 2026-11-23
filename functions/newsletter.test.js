import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOKING_EMAIL, gmailTransportOptions } from './mailer.js';
import {
    buildConfirmationEmail,
    buildPostEmail,
    newToken,
    normalizeEmail,
    normalizeSiteUrl,
    planSignup,
    RESEND_AFTER_MS,
    summarize,
} from './newsletter.js';

const SITE = 'https://example.github.io/ChrisTheDogExpert';
const subscriber = { id: 'sub1', email: 'pat@example.com', token: 'abc123' };
const post = { title: 'Ring Calls', date: '2026-11-01', excerpt: '', body: 'First paragraph.\n\nSecond paragraph.' };

test('normalizes email addresses and rejects anything that is not one', () => {
    assert.equal(normalizeEmail('  Pat@Example.COM '), 'pat@example.com');
    assert.equal(normalizeEmail('not an email'), '');
    assert.equal(normalizeEmail(`${'a'.repeat(250)}@x.co`), '');
    assert.equal(normalizeEmail(undefined), '');
});

test('accepts only https site addresses and drops a trailing slash', () => {
    assert.equal(normalizeSiteUrl(`${SITE}/`), SITE);
    assert.equal(normalizeSiteUrl('https://thedogexpert.com'), 'https://thedogexpert.com');
    assert.equal(normalizeSiteUrl('http://thedogexpert.com'), '');
    assert.equal(normalizeSiteUrl('https://evil.example/?next='), '');
    assert.equal(normalizeSiteUrl(''), '');
});

test('tokens are long, random and safe to put in a link', () => {
    assert.match(newToken(), /^[0-9a-f]{48}$/);
    assert.notEqual(newToken(), newToken());
});

test('a new address starts a subscription and replaces old unsubscribed records', () => {
    assert.deepEqual(planSignup([], 0), { action: 'start', remove: [] });
    assert.deepEqual(planSignup([{ id: 'old', status: 'unsubscribed' }], 0), { action: 'start', remove: ['old'] });
});

test('an address that is already subscribed is left alone', () => {
    assert.deepEqual(planSignup([{ id: 'a', status: 'confirmed' }, { id: 'b', status: 'pending' }], 0), { action: 'ignore', remove: [] });
});

test('an address waiting to confirm gets the link again, but not more than once an hour', () => {
    const now = 10 * RESEND_AFTER_MS;
    const waiting = (lastEmailAt) => [{ id: 'a', status: 'pending', lastEmailAt }];
    assert.equal(planSignup(waiting(now - 1000), now).action, 'ignore');
    assert.deepEqual(planSignup(waiting(now - RESEND_AFTER_MS), now), { action: 'resend', target: 'a', remove: [] });
    // A confirmation that failed to send clears lastEmailAt, so the next try goes out.
    assert.equal(planSignup(waiting(0), now).action, 'resend');
});

test('the confirmation email links to the confirm page with the id and token', () => {
    const msg = buildConfirmationEmail({ email: subscriber.email, id: 'sub 1', token: 'abc123', siteUrl: SITE });
    const link = `${SITE}/subscription.html?action=confirm&id=sub%201&token=abc123`;
    assert.equal(msg.to, subscriber.email);
    assert.equal(msg.from.address, BOOKING_EMAIL);
    assert.ok(msg.text.includes(link));
    assert.ok(msg.html.includes(link.replace(/&/g, '&amp;')));
});

test('a post email carries the summary, a link to the post and an unsubscribe link', () => {
    const msg = buildPostEmail({ post, postId: 'p1', subscriber, siteUrl: SITE, mailingAddress: 'PO Box 1, Tacoma, WA 98401' });
    const unsubscribe = `${SITE}/subscription.html?action=unsubscribe&id=sub1&token=abc123`;
    assert.equal(msg.to, subscriber.email);
    assert.equal(msg.subject, 'Ring Calls');
    assert.equal(msg.headers['List-Unsubscribe'], `<${unsubscribe}>`);
    for (const part of ['First paragraph.', 'November 1, 2026', `${SITE}/blog-post.html?id=p1`, unsubscribe, 'PO Box 1, Tacoma, WA 98401']) {
        assert.ok(msg.text.includes(part), `text is missing ${part}`);
        assert.ok(msg.html.includes(part.replace(/&/g, '&amp;')), `html is missing ${part}`);
    }
});

test('a post email escapes HTML and keeps line breaks out of the subject', () => {
    const msg = buildPostEmail({
        post: { ...post, title: 'Tips\r\nBcc: x@y.z', excerpt: '<script>alert(1)</script>' },
        postId: 'p1',
        subscriber,
        siteUrl: SITE,
    });
    assert.equal(msg.subject, 'Tips Bcc: x@y.z');
    assert.ok(!msg.html.includes('<script>'));
    assert.ok(msg.html.includes('&lt;script&gt;'));
});

test('the summary prefers the excerpt and otherwise trims a long post at a word', () => {
    assert.equal(summarize({ excerpt: ' Short teaser. ', body: 'Long body.' }), 'Short teaser.');
    assert.equal(summarize(post), 'First paragraph.\n\nSecond paragraph.');

    const long = summarize({ body: `${'word '.repeat(400)}` });
    assert.ok(long.length <= 601);
    assert.ok(long.endsWith('word…'));
});

test('Gmail settings sign in as the booking address with the spaces stripped from the password', () => {
    assert.deepEqual(gmailTransportOptions('abcd efgh ijkl mnop').auth, { user: BOOKING_EMAIL, pass: 'abcdefghijklmnop' });
});
