import { test } from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';
import { BOOKING_EMAIL, buildMessage, normalizeAppPassword } from './mailer.js';

const valid = {
    to: BOOKING_EMAIL,
    replyTo: 'chair@olympickc.org',
    inquiryId: 'abc123',
    message: {
        subject: 'Announcing request: Spring Classic (Olympic Kennel Club)',
        text: 'Name: Pat\nEmail: chair@olympickc.org',
        html: '<h2>New announcing request</h2>',
    },
};

test('builds a Gmail message addressed to Chris with the requester as Reply-To', () => {
    const msg = buildMessage(valid);
    assert.equal(msg.to, BOOKING_EMAIL);
    assert.equal(msg.from.address, BOOKING_EMAIL);
    assert.equal(msg.replyTo, 'chair@olympickc.org');
    assert.equal(msg.subject, valid.message.subject);
});

test('refuses any other recipient', () => {
    assert.throws(() => buildMessage({ ...valid, to: 'someone@else.com' }), /recipient/);
});

test('refuses a message without a subject or text', () => {
    assert.throws(() => buildMessage({ ...valid, message: { subject: '', text: 'x' } }), /subject/);
    assert.throws(() => buildMessage({ ...valid, message: { subject: 'x' } }), /subject/);
});

test('drops a malformed Reply-To and strips line breaks from the subject', () => {
    const msg = buildMessage({ ...valid, replyTo: 'not an email', message: { ...valid.message, subject: 'A\r\nBcc: x@y.z' } });
    assert.equal(msg.replyTo, undefined);
    assert.equal(msg.subject, 'A Bcc: x@y.z');
});

test('accepts App Passwords pasted with spaces', () => {
    assert.equal(normalizeAppPassword('abcd efgh ijkl mnop'), 'abcdefghijklmnop');
});

test('Nodemailer renders the expected headers', async () => {
    const transport = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });
    const info = await transport.sendMail(buildMessage(valid));
    const raw = info.message.toString();
    assert.match(raw, /^To: thedogexpert12@gmail\.com$/m);
    assert.match(raw, /^Reply-To: chair@olympickc\.org$/m);
    assert.match(raw, /^Subject: Announcing request: Spring Classic/m);
    assert.match(raw, /^From: The Dog Expert website <thedogexpert12@gmail\.com>$/m);
});
