// Blog subscriptions.
//
//   subscribers/{id}         one sign-up from the "Stay Updated" form on the blog page:
//                            { email, createdAt } from the website, then
//                            { emailKey, status: pending | confirmed | unsubscribed, token, lastEmailAt } from here.
//   newsletterSends/{postId} written by the admin tool to email one blog post to every confirmed subscriber.
//                            The result is recorded in `delivery`.
//
// Confirming and unsubscribing happen on the website (subscription.html). firestore.rules only
// lets a visitor change a record when their link carries that record's secret token.
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { defineString } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import nodemailer from 'nodemailer';
import { GMAIL_APP_PASSWORD, REGION } from './config.js';
import { gmailTransportOptions } from './mailer.js';
import {
    buildConfirmationEmail,
    buildPostEmail,
    MAX_CONFIRMATIONS_PER_DAY,
    MAX_RECIPIENTS_PER_SEND,
    newToken,
    normalizeEmail,
    normalizeSiteUrl,
    PENDING_EXPIRES_MS,
    planSignup,
} from './newsletter.js';

// The public address of the website, used for the links in subscription emails.
// `firebase deploy` asks for it the first time and saves it in functions/.env.<project>.
const SITE_URL = defineString('SITE_URL', {
    description: 'Public address of the website, such as https://example.github.io/ChrisTheDogExpert',
});

// Postal address shown at the bottom of each blog email. US law (CAN-SPAM) requires one
// on mailing-list email; a PO box is fine.
const MAILING_ADDRESS = defineString('MAILING_ADDRESS', {
    default: '',
    description: 'Postal address for the footer of blog emails',
});

const SEND_CONCURRENCY = 3;

const gmail = (options = {}) =>
    nodemailer.createTransport({ ...gmailTransportOptions(GMAIL_APP_PASSWORD.value()), ...options });

// Counts today's confirmation emails so a flood of fake sign-ups can't use up Gmail's daily limit.
async function reserveConfirmation(db) {
    const ref = db.doc('newsletterMeta/confirmations');
    const day = new Date().toISOString().slice(0, 10);
    return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const count = snap.get('day') === day ? snap.get('count') ?? 0 : 0;
        if (count >= MAX_CONFIRMATIONS_PER_DAY) return false;
        tx.set(ref, { day, count: count + 1 });
        return true;
    });
}

// Sends the confirmation link. If it can't go out, clears lastEmailAt so asking again retries.
async function sendConfirmation(db, ref, { email, token }) {
    const siteUrl = normalizeSiteUrl(SITE_URL.value());
    try {
        if (!siteUrl) throw new Error('SITE_URL is not set to an https address');
        if (!(await reserveConfirmation(db))) throw new Error('Daily limit for confirmation emails reached');
        await gmail().sendMail(buildConfirmationEmail({ email, id: ref.id, token, siteUrl }));
        logger.info('Confirmation email sent', { id: ref.id });
    } catch (err) {
        logger.error('Confirmation email failed', { id: ref.id, error: err.message });
        await ref.update({ lastEmailAt: null });
    }
}

export const startSubscription = onDocumentCreated(
    {
        document: 'subscribers/{id}',
        region: REGION,
        secrets: [GMAIL_APP_PASSWORD],
        maxInstances: 2,
        timeoutSeconds: 60,
    },
    async (event) => {
        const ref = event.data?.ref;
        if (!ref) return;
        const db = getFirestore();

        const email = normalizeEmail(event.data.get('email'));
        if (!email) {
            await ref.delete();
            return;
        }

        const matches = await db.collection('subscribers').where('emailKey', '==', email).get();
        const others = matches.docs.filter((doc) => doc.id !== ref.id);
        const plan = planSignup(
            others.map((doc) => ({
                id: doc.id,
                status: doc.get('status'),
                lastEmailAt: doc.get('lastEmailAt')?.toMillis() ?? 0,
            })),
            Date.now(),
        );

        if (plan.action !== 'start') {
            // This address is already on file, so the new record isn't needed.
            await ref.delete();
            if (plan.action === 'resend') {
                const existing = others.find((doc) => doc.id === plan.target);
                await existing.ref.update({ lastEmailAt: FieldValue.serverTimestamp() });
                await sendConfirmation(db, existing.ref, { email, token: existing.get('token') });
            }
            return;
        }

        // Events can occasionally be delivered twice. Claim the record first
        // so one sign-up never sends two emails.
        const token = await db.runTransaction(async (tx) => {
            const snap = await tx.get(ref);
            if (!snap.exists || snap.get('status')) return null;
            const fresh = newToken();
            tx.update(ref, { emailKey: email, status: 'pending', token: fresh, lastEmailAt: FieldValue.serverTimestamp() });
            return fresh;
        });
        if (!token) return;

        await Promise.all(plan.remove.map((id) => db.collection('subscribers').doc(id).delete()));
        await sendConfirmation(db, ref, { email, token });
    },
);

// Removes people who unsubscribed, and sign-ups that were never confirmed.
async function removeStaleSubscribers(db) {
    const [unsubscribed, pending] = await Promise.all([
        db.collection('subscribers').where('status', '==', 'unsubscribed').get(),
        db.collection('subscribers').where('status', '==', 'pending').get(),
    ]);
    const cutoff = Date.now() - PENDING_EXPIRES_MS;
    const stale = [
        ...unsubscribed.docs,
        ...pending.docs.filter((doc) => (doc.get('createdAt')?.toMillis() ?? 0) < cutoff),
    ];
    await Promise.all(stale.map((doc) => doc.ref.delete()));
}

export const sendNewsletter = onDocumentCreated(
    {
        document: 'newsletterSends/{postId}',
        region: REGION,
        secrets: [GMAIL_APP_PASSWORD],
        maxInstances: 1,
        timeoutSeconds: 540,
    },
    async (event) => {
        const ref = event.data?.ref;
        if (!ref) return;
        const db = getFirestore();
        const { postId } = event.params;

        const claimed = await db.runTransaction(async (tx) => {
            const snap = await tx.get(ref);
            if (!snap.exists || snap.get('delivery')) return false;
            tx.update(ref, { delivery: { state: 'PROCESSING', startTime: FieldValue.serverTimestamp() } });
            return true;
        });
        if (!claimed) return;

        const finish = (state, fields = {}) => ref.update({
            'delivery.state': state,
            'delivery.endTime': FieldValue.serverTimestamp(),
            ...Object.fromEntries(Object.entries(fields).map(([key, value]) => [`delivery.${key}`, value])),
        });

        let transport;
        try {
            const siteUrl = normalizeSiteUrl(SITE_URL.value());
            if (!siteUrl) throw new Error('SITE_URL is not set to an https address');

            const post = await db.collection('BlogPosts').doc(postId).get();
            if (!post.exists) throw new Error('That blog post no longer exists');

            const confirmed = await db.collection('subscribers').where('status', '==', 'confirmed').get();
            const recipients = confirmed.docs.slice(0, MAX_RECIPIENTS_PER_SEND);
            const skipped = confirmed.size - recipients.length;

            transport = gmail({ pool: true, maxConnections: SEND_CONCURRENCY });
            const mailingAddress = MAILING_ADDRESS.value();
            let sent = 0;
            let failed = 0;

            for (let i = 0; i < recipients.length; i += SEND_CONCURRENCY) {
                const results = await Promise.allSettled(recipients.slice(i, i + SEND_CONCURRENCY).map((doc) =>
                    transport.sendMail(buildPostEmail({
                        post: post.data(),
                        postId,
                        subscriber: { id: doc.id, email: doc.get('emailKey'), token: doc.get('token') },
                        siteUrl,
                        mailingAddress,
                    }))));
                results.forEach((result) => {
                    if (result.status === 'fulfilled') {
                        sent += 1;
                    } else {
                        failed += 1;
                        logger.warn('Blog email failed for one subscriber', { postId, error: result.reason?.message });
                    }
                });
            }

            await finish(failed && !sent ? 'ERROR' : 'DONE', { sent, failed, skipped });
            logger.info('Blog post emailed', { postId, sent, failed, skipped });
        } catch (err) {
            logger.error('Blog email failed', { postId, error: err.message });
            await finish('ERROR', { error: String(err.message).slice(0, 500) });
        } finally {
            transport?.close();
        }

        await removeStaleSubscribers(db).catch((err) => logger.warn('Cleanup failed', { error: err.message }));
    },
);
