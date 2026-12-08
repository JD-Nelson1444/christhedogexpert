// A single blog post, chosen by ?id= in the address.
import { BLOG_CATEGORIES, formatDate, imageUrl, loadBlogPosts, readTime } from './content-data.js';
import { linkedText } from './links.js';

const article = document.querySelector('[data-post]');
const message = document.querySelector('[data-message]');

function el(tag, className, textContent) {
    return Object.assign(document.createElement(tag), { className, textContent: textContent ?? '' });
}

function photo(name, className, loading) {
    return Object.assign(el('img', className), { src: imageUrl(name), alt: '', loading, decoding: 'async' });
}

// A blank line starts a new paragraph; a single line break stays a line break.
function renderBody(body) {
    return body.split(/\n\s*\n/).map((block) => {
        const paragraph = el('p');
        block.trim().split('\n').forEach((line, i) => {
            if (i) paragraph.append(document.createElement('br'));
            paragraph.append(...linkedText(line));
        });
        return paragraph;
    });
}

function renderPost(post) {
    document.title = `${post.title} | The Dog Expert`;

    const header = el('header', 'post__header');
    const meta = el('p', 'post__meta');
    meta.append(
        el('span', 'blog-category', BLOG_CATEGORIES[post.category] ?? ''),
        el('span', 'blog-date', formatDate(post.date)),
    );
    if (post.body) meta.append(el('span', 'blog-date', readTime(post.body)));
    header.append(meta, el('h1', '', post.title));

    const [lead, ...more] = post.imageFilenames ?? [];
    const content = el('div', 'post__body');
    content.append(...renderBody(post.body || post.excerpt || ''));

    article.append(header);
    if (lead) article.append(photo(lead, 'post__lead', 'eager'));
    article.append(content);

    if (more.length) {
        const gallery = el('div', 'post__gallery');
        gallery.append(...more.map((name) => photo(name, '', 'lazy')));
        article.append(gallery);
    }
}

async function init() {
    const id = new URLSearchParams(window.location.search).get('id');
    try {
        const post = (await loadBlogPosts()).find((p) => p.id === id);
        if (post) {
            renderPost(post);
            message.hidden = true;
        } else {
            message.textContent = 'That post isn’t here anymore. Head back to the blog to see the latest.';
        }
    } catch (err) {
        console.error('Post failed to load:', err);
        message.textContent = 'This post couldn’t load. Refresh the page to try again.';
    }
}

init();
