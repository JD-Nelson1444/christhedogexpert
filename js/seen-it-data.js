// Reads the SeenItList collection and groups its rows by breed.
// Each record is one breed: { breed, description, seenIt: "Yes" | "No", imageFilenames: [...] }.
// Records in the older one-photo form (imageFilename) still work, and any that
// share a breed name are shown together as one breed.
import { loadFirestore, withTimeout } from './firebase.js';
import { COLLECTIONS, isFirebaseConfigured } from './firebase-config.js';

const IMAGE_DIR = 'images/';
const SAMPLE_DATA_URL = 'data/seen-it-list.json';

async function fetchRows() {
    if (!isFirebaseConfigured) {
        // Local preview before Firebase is set up; this file is also the seed data.
        const res = await fetch(SAMPLE_DATA_URL);
        if (!res.ok) throw new Error(`Could not load ${SAMPLE_DATA_URL} (${res.status})`);
        return { rows: await res.json(), source: 'sample' };
    }
    const { db, fs } = await loadFirestore();
    const snap = await withTimeout(fs.getDocs(fs.collection(db, COLLECTIONS.seenItList)), 15000, 'Loading the Seen It List');
    return { rows: snap.docs.map((d) => d.data()), source: 'firestore' };
}

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

export function groupByBreed(rows) {
    const breeds = new Map();

    rows.forEach((row) => {
        const name = clean(row.breed);
        if (!name) return;
        const key = name.toLowerCase();
        const entry = breeds.get(key) ?? { breed: name, description: '', seenIt: 'No', photos: [] };

        const description = clean(row.description);
        const files = (Array.isArray(row.imageFilenames) ? row.imageFilenames : [row.imageFilename]).map(clean).filter(Boolean);
        if (description && !entry.description) entry.description = description;
        if (clean(row.seenIt).toLowerCase() === 'yes') entry.seenIt = 'Yes';
        files.forEach((file) => entry.photos.push({ src: IMAGE_DIR + encodeURI(file), caption: description }));

        breeds.set(key, entry);
    });

    return [...breeds.values()].sort((a, b) => a.breed.localeCompare(b.breed));
}

export async function loadSeenItList() {
    const { rows, source } = await fetchRows();
    return { breeds: groupByBreed(rows), source };
}
