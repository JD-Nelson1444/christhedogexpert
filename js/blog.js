// Blog page: renders post cards from the database, with search and category filter.
import { BLOG_CATEGORIES, cardText, formatDate, imageUrl, loadBlogPosts, readTime } from './content-data.js';
import { stripLinks } from './links.js';

const grid = document.querySelector('[data-grid]');
const message = document.querySelector('[data-message]');
const search = document.getElementById('blogSearch');
const category = document.getElementById('categoryFilter');

let posts = [];

function el(tag, className, textContent) {
    return Object.assign(document.createElement(tag), { className, textContent: textContent ?? '' });
}

function renderCard(post) {
    const card = el('article', 'blog-card');
    const hasFullPost = Boolean(post.body);
    const postUrl = `blog-post.html?id=${encodeURIComponent(post.id)}`;

    if (post.imageFilenames?.length) {
        const photo = Object.assign(el('img', 'blog-card__photo'), {
            src: imageUrl(post.imageFilenames[0]),
            alt: '',
            loading: 'lazy',
            decoding: 'async',
        });
        if (hasFullPost) {
            // The photo opens the post too. The title is the link people tab to and
            // screen readers announce, so this one is skipped by both.
            const link = Object.assign(el('a', 'blog-card__photo-link'), { href: postUrl, tabIndex: -1 });
            link.setAttribute('aria-hidden', 'true');
            link.append(photo);
            card.append(link);
        } else {
            card.append(photo);
        }
    }

    const header = el('div', 'blog-header-content');
    header.append(
        el('span', 'blog-category', BLOG_CATEGORIES[post.category] ?? ''),
        el('span', 'blog-date', formatDate(post.date)),
    );

    const title = el('h2');
    if (hasFullPost) title.append(Object.assign(el('a', '', post.title), { href: postUrl }));
    else title.textContent = post.title;

    card.append(header, title, el('p', 'blog-excerpt', cardText(post)));

    if (hasFullPost) {
        const meta = el('div', 'blog-meta');
        meta.append(el('span', 'read-time', readTime(post.body)));
        card.append(meta);
    }
    return card;
}

function render() {
    const term = search.value.trim().toLowerCase();
    const chosen = category.value;
    const visible = posts.filter((post) =>
        (!chosen || post.category === chosen) &&
        (!term || `${post.title} ${post.excerpt ?? ''} ${stripLinks(post.body ?? '')}`.toLowerCase().includes(term)));

    grid.replaceChildren(...visible.map(renderCard));

    message.hidden = visible.length > 0;
    if (!visible.length) {
        message.textContent = posts.length
            ? 'No posts match. Clear the search or choose All Categories.'
            : 'No posts yet. Check back soon.';
    }
}

async function init() {
    message.hidden = false;
    message.textContent = 'Loading posts…';
    try {
        posts = await loadBlogPosts();
        render();
    } catch (err) {
        console.error('Blog failed to load:', err);
        message.hidden = false;
        message.textContent = 'The blog couldn’t load. Refresh the page to try again.';
    }
    search.addEventListener('input', render);
    category.addEventListener('change', render);
}

init();
