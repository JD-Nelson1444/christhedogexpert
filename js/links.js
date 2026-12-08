// Links in blog posts and video descriptions are written as [words](address),
// the format the admin tool's Link button inserts. Only web and email addresses
// become links: anything else stays as the plain text it was typed as.

const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

export function safeHref(address) {
    try {
        const url = new URL(address);
        return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

// Splits text into plain strings and { text, href } links.
export function parseLinks(text) {
    const parts = [];
    let last = 0;
    for (const match of text.matchAll(LINK)) {
        const href = safeHref(match[2]);
        if (!href) continue;
        if (match.index > last) parts.push(text.slice(last, match.index));
        parts.push({ text: match[1], href });
        last = match.index + match[0].length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
}

// The words only, for cards, search and reading time.
export const stripLinks = (text) => parseLinks(text).map((part) => (typeof part === 'string' ? part : part.text)).join('');

// Builds the text with working links. Links to other websites open in a new tab.
export function linkedText(text) {
    return parseLinks(text).map((part) => {
        if (typeof part === 'string') return document.createTextNode(part);
        const link = Object.assign(document.createElement('a'), { href: part.href, textContent: part.text });
        if (new URL(part.href).origin !== window.location.origin && !part.href.startsWith('mailto:')) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
        return link;
    });
}
