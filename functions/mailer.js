// Turns a document from the `mail` collection into a Nodemailer message.
// Kept separate from index.js so it can be tested without Firebase.

export const BOOKING_EMAIL = 'thedogexpert12@gmail.com';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Throws if the document isn't a booking email this function should send.
// firestore.rules already enforce this; checking again means a rules mistake
// can't turn the function into an open mail relay.
export function buildMessage(mail) {
    if (!mail || mail.to !== BOOKING_EMAIL) {
        throw new Error(`Refusing to send: recipient must be ${BOOKING_EMAIL}`);
    }
    const { subject, text, html } = mail.message ?? {};
    if (typeof subject !== 'string' || !subject.trim() || typeof text !== 'string' || !text.trim()) {
        throw new Error('Refusing to send: message needs a subject and text');
    }

    return {
        from: { name: 'The Dog Expert website', address: BOOKING_EMAIL },
        to: BOOKING_EMAIL,
        // Lets Chris reply straight to the person who sent the request.
        replyTo: typeof mail.replyTo === 'string' && EMAIL_PATTERN.test(mail.replyTo) ? mail.replyTo : undefined,
        subject: subject.replace(/[\r\n]+/g, ' ').slice(0, 400),
        text,
        html: typeof html === 'string' ? html : undefined,
    };
}

// Gmail shows App Passwords as four groups of letters; accept them pasted with spaces.
export const normalizeAppPassword = (value) => value.replace(/\s+/g, '');

// Nodemailer settings for sending through Chris's Gmail account.
export const gmailTransportOptions = (appPassword) => ({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: BOOKING_EMAIL, pass: normalizeAppPassword(appPassword) },
});
