// Blog subscription page: finishes the action in an email link.
//   subscription.html?action=confirm&id=...&token=...       confirms as soon as the page opens
//   subscription.html?action=unsubscribe&id=...&token=...   asks first, then unsubscribes
// firestore.rules only allow the change when the token matches the subscriber's record.
import { loadFirestore, withTimeout } from './firebase.js';
import { COLLECTIONS } from './firebase-config.js';

const STATUS_FOR = { confirm: 'confirmed', unsubscribe: 'unsubscribed' };

const title = document.querySelector('[data-subscription-title]');
const text = document.querySelector('[data-subscription-text]');
const actionButton = document.querySelector('[data-subscription-action]');

function show(heading, message) {
    title.textContent = heading;
    text.textContent = message;
    document.title = `${heading} | The Dog Expert`;
}

async function setStatus(id, token, status) {
    const { db, fs } = await loadFirestore();
    const write = fs.updateDoc(fs.doc(db, COLLECTIONS.subscribers, id), { status, proof: token });
    await withTimeout(write, 20000, 'Updating the subscription');
}

// The database refuses a link that is wrong or out of date; anything else is a connection problem.
const isRefused = (err) => err?.code === 'permission-denied' || err?.code === 'not-found';

async function confirm(id, token) {
    show('Confirming your subscription', 'One moment…');
    try {
        await setStatus(id, token, STATUS_FOR.confirm);
        show('You’re subscribed', 'Thanks for confirming. New blog posts from Chris will arrive in your inbox.');
    } catch (err) {
        console.error('Confirming failed:', err);
        if (isRefused(err)) {
            show('This link no longer works', 'It may be out of date, or the subscription was cancelled. Subscribe again from the blog page to get a new link.');
        } else {
            show('We couldn’t confirm your subscription', 'Check your connection, then refresh this page to try again.');
        }
    }
    title.focus();
}

function offerUnsubscribe(id, token) {
    show('Unsubscribe from the blog?', 'You’ll stop getting emails about new blog posts from The Dog Expert.');
    actionButton.hidden = false;

    actionButton.addEventListener('click', async () => {
        actionButton.disabled = true;
        text.textContent = 'Unsubscribing…';
        try {
            await setStatus(id, token, STATUS_FOR.unsubscribe);
            actionButton.hidden = true;
            show('You’re unsubscribed', 'You won’t get any more blog emails. You can subscribe again at any time from the blog page.');
        } catch (err) {
            console.error('Unsubscribing failed:', err);
            if (isRefused(err)) {
                actionButton.hidden = true;
                show('You’re not subscribed', 'This address isn’t on the list, so there is nothing to cancel. You won’t get blog emails.');
            } else {
                actionButton.disabled = false;
                show('We couldn’t unsubscribe you', 'Check your connection and select Unsubscribe again.');
            }
        }
        title.focus();
    });
}

function init() {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const id = params.get('id');
    const token = params.get('token');

    // Record ids never contain a slash; refusing one keeps the link pointed at a single record.
    if (!STATUS_FOR[action] || !id || id.includes('/') || !token) {
        show('This link is incomplete', 'Open the link from your email again, or copy the whole address into your browser.');
        return;
    }

    if (action === 'confirm') confirm(id, token);
    else offerUnsubscribe(id, token);
}

init();
