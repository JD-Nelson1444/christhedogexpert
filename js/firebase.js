// Loads Firebase from Google's CDN only when a page needs it, so the home page
// stays light until someone submits the booking form.
import { APP_CHECK_SITE_KEY, firebaseConfig, isFirebaseConfigured } from './firebase-config.js';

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

// Must run before the first database request. If it can't load (a content blocker, say),
// the page carries on, and the database decides whether to accept the request.
async function startAppCheck(firebaseApp) {
    if (!APP_CHECK_SITE_KEY) return;
    // On this computer, the browser console shows a debug token to register in the Firebase console.
    if (['localhost', '127.0.0.1'].includes(window.location.hostname)) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    try {
        const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import(`${SDK}/firebase-app-check.js`);
        initializeAppCheck(firebaseApp, {
            provider: new ReCaptchaEnterpriseProvider(APP_CHECK_SITE_KEY),
            isTokenAutoRefreshEnabled: true,
        });
    } catch (err) {
        console.warn('App Check could not start:', err);
    }
}

let firebaseApp;

export function loadFirestore() {
    if (!isFirebaseConfigured) {
        return Promise.reject(new Error('Firebase is not configured. Add your project settings to js/firebase-config.js.'));
    }
    firestorePromise ??= Promise.all([
        import(`${SDK}/firebase-app.js`),
        import(`${SDK}/firebase-firestore.js`),
    ]).then(async ([app, firestore]) => {
        if (!firebaseApp) {
            firebaseApp = app.initializeApp(firebaseConfig);
            await startAppCheck(firebaseApp);
        }
        return { db: firestore.getFirestore(firebaseApp), fs: firestore };
    }).catch((err) => {
        firestorePromise = undefined; // let the next attempt retry the download
        throw err;
    });
    return firestorePromise;
}
