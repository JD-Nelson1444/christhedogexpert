// Paste the web app config from Firebase console > Project settings > Your apps.
// These values identify the project; they are not secrets. Access is controlled
// by firestore.rules, so keep those rules deployed.
export const firebaseConfig = {
    apiKey: 'AIzaSyCkvBextZo7d4r40C_2m41VZ7tjGfq0yrc',
    authDomain: 'thedogexpert-8b1a5.firebaseapp.com',
    projectId: 'thedogexpert-8b1a5',
    storageBucket: 'thedogexpert-8b1a5.firebasestorage.app',
    messagingSenderId: '81163537540',
    appId: '1:81163537540:web:a82282f38cd08b640886d1',
};

// App Check proves requests come from this website, which blocks scripts that send fake ones.
// Paste the reCAPTCHA Enterprise site key here (it is public). Blank means App Check is off.
export const APP_CHECK_SITE_KEY = '6LdNm0wuAAAAANe8X2a3pldOiw65anBen0bWLm1L';

// Where booking requests are emailed. firestore.rules only accepts this address.
export const BOOKING_EMAIL = 'thedogexpert12@gmail.com';

export const COLLECTIONS = {
    inquiries: 'bookingInquiries',
    mail: 'mail',           // watched by the sendBookingEmail Cloud Function
    mailStatus: 'mailStatus', // SUCCESS or ERROR for each email, written by that function
    seenItList: 'SeenItList',
    blogPosts: 'BlogPosts',
    videos: 'Videos',
    subscribers: 'subscribers', // watched by the startSubscription Cloud Function
};

export const isFirebaseConfigured = !Object.values(firebaseConfig).some((v) => v.startsWith('YOUR_'));
