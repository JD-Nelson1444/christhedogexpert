// "Stay Updated" form on the blog page: saves the address to Firestore. The startSubscription
// Cloud Function then emails a confirmation link, and the subscription starts once it is used.
import { loadFirestore, withTimeout } from './firebase.js';
import { COLLECTIONS } from './firebase-config.js';

// Same pattern and limit as firestore.rules.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

function validate(email) {
    if (!email) return 'Enter your email address.';
    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
        return 'Enter an email address like name@example.com.';
    }
    return '';
}

async function saveSubscriber(email) {
    const { db, fs } = await loadFirestore();
    const write = fs.addDoc(fs.collection(db, COLLECTIONS.subscribers), { email, createdAt: fs.serverTimestamp() });
    await withTimeout(write, 20000, 'Subscribing');
}

function initNewsletterForm(form) {
    if (!form) return;

    const input = form.elements.email;
    const trap = form.elements.website;
    const submit = form.querySelector('[type="submit"]');
    const status = form.querySelector('[data-newsletter-status]');
    const success = document.querySelector('[data-newsletter-success]');

    const setStatus = (message, tone = '') => {
        status.textContent = message;
        status.dataset.tone = tone;
        input.setAttribute('aria-invalid', tone === 'error' ? 'true' : 'false');
    };

    const showSuccess = (email) => {
        success.querySelector('[data-newsletter-email]').textContent = email;
        form.hidden = true;
        success.hidden = false;
        success.focus();
    };

    input.addEventListener('input', () => {
        if (status.dataset.tone === 'error') setStatus('');
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = input.value.trim();

        const problem = validate(email);
        if (problem) {
            setStatus(problem, 'error');
            input.focus();
            return;
        }

        // The "website" field is hidden from people; only automated form-fillers complete it.
        if (trap.value) {
            showSuccess(email);
            return;
        }

        submit.disabled = true;
        form.setAttribute('aria-busy', 'true');
        setStatus('Subscribing…', 'pending');

        try {
            await saveSubscriber(email);
            form.reset();
            setStatus('');
            showSuccess(email);
        } catch (err) {
            console.error('Subscribing failed:', err);
            setStatus('That didn’t go through. Check your connection and try again.', 'error');
        } finally {
            submit.disabled = false;
            form.removeAttribute('aria-busy');
        }
    });
}

initNewsletterForm(document.querySelector('[data-newsletter-form]'));
