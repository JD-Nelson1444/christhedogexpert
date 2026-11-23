// Cloud Functions for The Dog Expert site. Blog subscription emails live in
// subscriptions.js; the function in this file sends booking request emails. It replaces the "Trigger Email from Firestore"
// extension, which Google is retiring, and uses the same document format:
//
//   mail/{id}: { to, replyTo, message: { subject, text, html }, inquiryId }
//
// When a document is created, this sends it through Gmail and records the
// result in `delivery.state` (SUCCESS or ERROR). The website waits for that
// field before showing "Email Sent!".
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import * as logger from 'firebase-functions/logger';
import nodemailer from 'nodemailer';
import { GMAIL_APP_PASSWORD, REGION } from './config.js';
import { buildMessage, gmailTransportOptions } from './mailer.js';

initializeApp();

// Stay Updated hidden for now: uncomment to deploy the blog subscription functions.
// export { sendNewsletter, startSubscription } from './subscriptions.js';

export const sendBookingEmail = onDocumentCreated(
    {
        document: 'mail/{id}',
        region: REGION,
        secrets: [GMAIL_APP_PASSWORD],
        maxInstances: 2,
        timeoutSeconds: 60,
    },
    async (event) => {
        const ref = event.data?.ref;
        if (!ref) return;

        // Events can occasionally be delivered twice. Claim the document first
        // so the same request never sends two emails.
        const mail = await getFirestore().runTransaction(async (tx) => {
            const snap = await tx.get(ref);
            if (!snap.exists || snap.get('delivery')) return null;
            tx.update(ref, { delivery: { state: 'PROCESSING', startTime: FieldValue.serverTimestamp() } });
            return snap.data();
        });
        if (!mail) return;

        try {
            const transport = nodemailer.createTransport(gmailTransportOptions(GMAIL_APP_PASSWORD.value()));
            const info = await transport.sendMail(buildMessage(mail));

            await ref.update({
                'delivery.state': 'SUCCESS',
                'delivery.endTime': FieldValue.serverTimestamp(),
                'delivery.messageId': info.messageId ?? null,
            });
            logger.info('Booking email sent', { id: ref.id, inquiryId: mail.inquiryId });
        } catch (err) {
            logger.error('Booking email failed', { id: ref.id, inquiryId: mail.inquiryId, error: err.message });
            await ref.update({
                'delivery.state': 'ERROR',
                'delivery.endTime': FieldValue.serverTimestamp(),
                'delivery.error': String(err.message).slice(0, 500),
            });
        }
    },
);
