// Booking request form: validates input, saves it to Firestore, queues an email
// for the sendBookingEmail Cloud Function, and confirms once the email is delivered.
import { loadFirestore, withTimeout } from './firebase.js';
import { BOOKING_EMAIL, COLLECTIONS } from './firebase-config.js';

const DELIVERY_TIMEOUT_MS = 45000;

// Keep these limits in step with firestore.rules.
const FIELDS = {
    name: { required: 'Enter your name.', max: 100 },
    email: { required: 'Enter your email address so Chris can reply.', max: 254, email: true },
    kennelClub: { required: 'Enter the kennel club hosting the show.', max: 150 },
    showName: { required: 'Enter the name of the show.', max: 150 },
    showDate: { required: 'Choose the show date.', date: true },
    location: { required: 'Enter the show’s city and state.', max: 150 },
    additionalInfo: { max: 2000 },
};

// Same pattern as firestore.rules: something@domain.tld, no spaces.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const todayISO = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
};

function validateField(name, rawValue) {
    const rule = FIELDS[name];
    const value = rawValue.trim();

    if (rule.required && !value) return rule.required;
    if (rule.max && value.length > rule.max) {
        return `Keep this under ${rule.max.toLocaleString()} characters.`;
    }
    if (rule.email && value && !EMAIL_PATTERN.test(value)) {
        return 'Enter an email address like name@example.com.';
    }
    if (rule.date && value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
            return 'Enter the date as month, day and year.';
        }
        if (value < todayISO()) return 'Choose a date that hasn’t passed yet.';
    }
    return '';
}

function formatShowDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
}

const escapeHTML = (s) => s.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

function buildEmail(data) {
    const rows = [
        ['Name', data.name],
        ['Email', data.email],
        ['Kennel club', data.kennelClub],
        ['Show name', data.showName],
        ['Show date', formatShowDate(data.showDate)],
        ['Location', data.location],
        ['Additional information', data.additionalInfo || 'None'],
    ];
    return {
        subject: `Announcing request: ${data.showName} (${data.kennelClub})`,
        text: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
        html: `<h2>New announcing request</h2><table cellpadding="6">${rows
            .map(([k, v]) => `<tr><th align="left" valign="top">${k}</th><td>${escapeHTML(v).replace(/\n/g, '<br>')}</td></tr>`)
            .join('')}</table>`,
    };
}

// Resolves when the sendBookingEmail function reports the email sent; rejects on error or timeout.
function waitForDelivery(fs, statusRef) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(reject, new Error('delivery-timeout')), DELIVERY_TIMEOUT_MS);
        const unsubscribe = fs.onSnapshot(statusRef, (snap) => {
            const state = snap.data()?.state;
            if (state === 'SUCCESS') finish(resolve);
            else if (state === 'ERROR') finish(reject, new Error('delivery-error'));
        }, (err) => finish(reject, err));

        function finish(fn, arg) {
            clearTimeout(timer);
            unsubscribe();
            fn(arg);
        }
    });
}

async function saveAndEmail(data) {
    const { db, fs } = await loadFirestore();
    const inquiryRef = fs.doc(fs.collection(db, COLLECTIONS.inquiries));
    const mailRef = fs.doc(db, COLLECTIONS.mail, inquiryRef.id);

    // One atomic write: the request is stored and the email is queued together.
    const batch = fs.writeBatch(db);
    batch.set(inquiryRef, { ...data, createdAt: fs.serverTimestamp() });
    // replyTo lets Chris answer the requester straight from his inbox.
    batch.set(mailRef, { to: BOOKING_EMAIL, replyTo: data.email, message: buildEmail(data), inquiryId: inquiryRef.id });
    try {
        await withTimeout(batch.commit(), 20000, 'Saving the request');
    } catch (err) {
        err.stage = 'save';
        throw err;
    }

    await waitForDelivery(fs, fs.doc(db, COLLECTIONS.mailStatus, inquiryRef.id));
}

export function initBookingForm(form) {
    if (!form) return;

    const status = form.querySelector('[data-form-status]');
    const submit = form.querySelector('[type="submit"]');
    const success = document.getElementById(form.dataset.successTarget);
    const touched = new Set();

    form.elements.showDate.min = todayISO();

    const showError = (input, message) => {
        const errorEl = document.getElementById(`${input.id}-error`);
        input.setAttribute('aria-invalid', message ? 'true' : 'false');
        if (errorEl) errorEl.textContent = message;
    };

    const checkInput = (input) => {
        const message = validateField(input.name, input.value);
        showError(input, message);
        return !message;
    };

    Object.keys(FIELDS).forEach((name) => {
        const input = form.elements[name];
        input.addEventListener('blur', () => {
            touched.add(name);
            checkInput(input);
        });
        input.addEventListener('input', () => {
            if (touched.has(name)) checkInput(input);
        });
    });

    const setStatus = (html, tone) => {
        status.innerHTML = html;
        status.dataset.tone = tone || '';
    };

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const inputs = Object.keys(FIELDS).map((name) => form.elements[name]);
        inputs.forEach((input) => touched.add(input.name));
        const invalid = inputs.filter((input) => !checkInput(input));

        if (invalid.length) {
            setStatus(`Fix the ${invalid.length === 1 ? 'highlighted field' : `${invalid.length} highlighted fields`} to send your request.`, 'error');
            invalid[0].focus();
            return;
        }

        const data = Object.fromEntries(inputs.map((input) => [input.name, input.value.trim()]));
        const mailto = `<a href="mailto:${BOOKING_EMAIL}">${BOOKING_EMAIL}</a>`;

        submit.disabled = true;
        form.setAttribute('aria-busy', 'true');
        setStatus('Sending your request…', 'pending');

        try {
            await saveAndEmail(data);
            form.reset();
            touched.clear();
            setStatus('', '');
            success.querySelector('[data-success-show]').textContent = data.showName;
            success.querySelector('[data-success-email]').textContent = data.email;
            form.hidden = true;
            success.hidden = false;
            success.focus();
        } catch (err) {
            console.error('Booking request failed:', err);
            if (err.stage === 'save' || !err.message.startsWith('delivery')) {
                setStatus(`Your request didn’t send. Check your connection and try again, or email ${mailto}.`, 'error');
            } else {
                setStatus(`Your request was saved, but the email to Chris didn’t go out. Email ${mailto} so it reaches him.`, 'error');
            }
        } finally {
            submit.disabled = false;
            form.removeAttribute('aria-busy');
        }
    });

    success?.querySelector('[data-success-reset]')?.addEventListener('click', () => {
        success.hidden = true;
        form.hidden = false;
        form.elements.name.focus();
    });
}
