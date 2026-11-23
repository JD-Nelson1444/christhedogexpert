// Loads Firebase from Google's CDN only when a page needs it, so the home page
// stays light until someone submits the booking form.
import { firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.2.0';

let firestorePromise;

// Firestore retries quietly when it can't reach the database (offline, or the
// database hasn't been created yet). This stops visitors waiting forever.
export function withTimeout(promise, ms, label) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function loadFirestore() {
    if (!isFirebaseConfigured) {
        return Promise.reject(new Error('Firebase is not configured. Add your project settings to js/firebase-config.js.'));
    }
    firestorePromise ??= Promise.all([
        import(`${SDK}/firebase-app.js`),
        import(`${SDK}/firebase-firestore.js`),
    ]).then(([app, firestore]) => ({
        db: firestore.getFirestore(app.initializeApp(firebaseConfig)),
        fs: firestore,
    })).catch((err) => {
        firestorePromise = undefined; // let the next attempt retry the download
        throw err;
    });
    return firestorePromise;
}
