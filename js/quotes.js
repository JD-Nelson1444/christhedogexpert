/**
 * Testimonials show their first paragraph only. A "Read more" button
 * reveals the rest. Without JavaScript every paragraph stays visible.
 */
const MORE = 'Read more';
const LESS = 'Read less';

function collapsible(quote, index) {
    const blockquote = quote.querySelector('blockquote');
    const extra = blockquote ? [...blockquote.querySelectorAll('p')].slice(1) : [];
    if (!extra.length) return;

    const id = `quote-more-${index}`;
    const rest = document.createElement('div');
    rest.id = id;
    rest.hidden = true;
    extra[0].before(rest);
    rest.append(...extra);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quote__more';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', id);
    button.textContent = MORE;
    blockquote.after(button);

    button.addEventListener('click', () => {
        const open = rest.hidden;
        rest.hidden = !open;
        button.setAttribute('aria-expanded', String(open));
        button.textContent = open ? LESS : MORE;
    });
}

export function initQuotes(root = document) {
    root.querySelectorAll('.quote').forEach(collapsible);
}
