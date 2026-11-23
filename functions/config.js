// Settings shared by every Cloud Function.
import { defineSecret } from 'firebase-functions/params';

// Must match the Firestore database location (us-west1, Oregon).
export const REGION = 'us-west1';

// Set once with: firebase functions:secrets:set GMAIL_APP_PASSWORD
export const GMAIL_APP_PASSWORD = defineSecret('GMAIL_APP_PASSWORD');
