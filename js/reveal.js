// Slides [data-reveal="left|right"] blocks in from the side as they scroll into view.
// The hidden starting state lives in CSS under .js-reveal, so content stays visible
// if this script never runs, and prefers-reduced-motion skips the motion entirely.

export function initReveal(root = document) {
    const items = root.querySelectorAll('[data-reveal]');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!items.length || reduceMotion || !('IntersectionObserver' in window)) return;

    document.documentElement.classList.add('js-reveal');

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.2, rootMargin: '0px 0px -40px 0px' });

    items.forEach((item) => observer.observe(item));
}
