// Reads blog posts and videos from Firestore, with display helpers both pages share.
import { loadFirestore, withTimeout } from './firebase.js';
import { COLLECTIONS, isFirebaseConfigured } from './firebase-config.js';
import { stripLinks } from './links.js';

// Announcing Tips and Showing & Handling are retired; the labels stay so older posts still show a badge.
export const BLOG_CATEGORIES = {
    announcing: 'Announcing Tips',
    breeds: 'Breed Insights',
    showing: 'Showing & Handling',
    events: 'Events and News',
};

export const imageUrl = (name) => `images/${encodeURI(name)}`;
export const videoFileUrl = (name) => `videos/${encodeURI(name)}`;

const newestFirst = (a, b) => String(b.date).localeCompare(String(a.date));

async function loadCollection(name, sampleUrl) {
    if (!isFirebaseConfigured) {
        // Local preview without Firebase; these files are also the starter data.
        const res = await fetch(sampleUrl);
        if (!res.ok) throw new Error(`Could not load ${sampleUrl} (${res.status})`);
        return (await res.json()).map((row, i) => ({ id: String(i), ...row })).sort(newestFirst);
    }
    const { db, fs } = await loadFirestore();
    const snap = await withTimeout(fs.getDocs(fs.collection(db, name)), 15000, `Loading ${name}`);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(newestFirst);
}

export const loadBlogPosts = () => loadCollection(COLLECTIONS.blogPosts, 'data/blog-posts.json');
export const loadVideos = () => loadCollection(COLLECTIONS.videos, 'data/videos.json');

export function formatDate(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    if (!y || !m || !d) return '';
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function formatMonth(value) {
    const [y, m] = String(value).split('-').map(Number);
    if (!y || !m) return '';
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function readTime(body) {
    const words = stripLinks(body).trim().split(/\s+/).filter(Boolean).length;
    return `${Math.max(1, Math.round(words / 200))} min read`;
}

// The card text: the summary if there is one, otherwise the start of the post.
export function cardText(post) {
    if (post.excerpt) return post.excerpt;
    const flat = stripLinks(post.body ?? '').replace(/\s+/g, ' ').trim();
    if (flat.length <= 220) return flat;
    return `${flat.slice(0, 220).replace(/\s+\S*$/, '')}…`;
}
