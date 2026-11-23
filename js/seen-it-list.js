// Seen It List page: renders breed cards, search and filter, and the photo lightbox.
import { loadSeenItList } from './seen-it-data.js';

const grid = document.querySelector('[data-grid]');
const empty = document.querySelector('[data-empty]');
const notice = document.querySelector('[data-notice]');
const tally = document.querySelector('[data-tally]');
const search = document.getElementById('seen-search');
const filterInputs = document.querySelectorAll('input[name="seen-filter"]');

let breeds = [];

// ---------- Cards ----------

function renderCard(item, index) {
    const li = document.createElement('li');
    li.className = 'breed';
    li.dataset.seen = item.seenIt;

    const media = item.photos.length
        ? Object.assign(document.createElement('button'), { type: 'button', className: 'breed__media' })
        : Object.assign(document.createElement('div'), { className: 'breed__media breed__media--empty' });

    if (item.photos.length) {
        const img = Object.assign(document.createElement('img'), {
            src: item.photos[0].src,
            alt: '',
            loading: index < 6 ? 'eager' : 'lazy',
            decoding: 'async',
        });
        media.append(img);
        media.setAttribute('aria-label', `View ${item.breed} photo${item.photos.length > 1 ? `s (${item.photos.length})` : ''}`);
        media.addEventListener('click', () => lightbox.open(item));
        if (item.photos.length > 1) {
            const count = Object.assign(document.createElement('span'), {
                className: 'breed__count',
                textContent: `${item.photos.length} photos`,
            });
            count.setAttribute('aria-hidden', 'true');
            media.append(count);
        }
    } else {
        media.textContent = item.breed.charAt(0);
        media.setAttribute('aria-hidden', 'true');
    }

    const body = document.createElement('div');
    body.className = 'breed__body';

    const badge = Object.assign(document.createElement('p'), {
        className: `breed__badge breed__badge--${item.seenIt === 'Yes' ? 'yes' : 'no'}`,
        textContent: item.seenIt === 'Yes' ? 'Seen it' : 'Not yet',
    });
    const name = Object.assign(document.createElement('h2'), { className: 'breed__name', textContent: item.breed });
    body.append(name, badge);
    if (item.description) {
        body.append(Object.assign(document.createElement('p'), { className: 'breed__desc', textContent: item.description }));
    }

    li.append(media, body);
    return li;
}

function currentFilter() {
    return [...filterInputs].find((i) => i.checked)?.value ?? 'all';
}

function render() {
    const term = search.value.trim().toLowerCase();
    const filter = currentFilter();
    const visible = breeds.filter((b) =>
        (filter === 'all' || b.seenIt === filter) &&
        (!term || b.breed.toLowerCase().includes(term) || b.description.toLowerCase().includes(term)));

    grid.replaceChildren(...visible.map(renderCard));

    empty.hidden = visible.length > 0;
    if (!visible.length) {
        empty.textContent = term
            ? `No breeds match “${search.value.trim()}”. Clear the search to see the full list.`
            : `No breeds are marked “${filter === 'Yes' ? 'Seen it' : 'Not yet'}” yet. Choose All to see the full list.`;
    }
}

function renderTally() {
    const seen = breeds.filter((b) => b.seenIt === 'Yes').length;
    tally.textContent = `${seen} of ${breeds.length} breed${breeds.length === 1 ? '' : 's'} seen`;
}

// ---------- Lightbox ----------

const lightbox = (() => {
    const dialog = document.querySelector('[data-lightbox]');
    const img = dialog.querySelector('[data-lightbox-img]');
    const title = dialog.querySelector('[data-lightbox-title]');
    const text = dialog.querySelector('[data-lightbox-text]');
    const count = dialog.querySelector('[data-lightbox-count]');
    const prev = dialog.querySelector('[data-lightbox-prev]');
    const next = dialog.querySelector('[data-lightbox-next]');
    let item = null;
    let index = 0;

    function show(i) {
        index = (i + item.photos.length) % item.photos.length;
        const photo = item.photos[index];
        img.src = photo.src;
        img.alt = `${item.breed}, photo ${index + 1} of ${item.photos.length}`;
        text.textContent = photo.caption || item.description;
        count.textContent = item.photos.length > 1 ? `Photo ${index + 1} of ${item.photos.length}` : '';
    }

    function open(breed) {
        item = breed;
        title.textContent = breed.breed;
        const multiple = breed.photos.length > 1;
        prev.hidden = !multiple;
        next.hidden = !multiple;
        show(0);
        dialog.showModal();
    }

    prev.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    dialog.querySelector('[data-lightbox-close]').addEventListener('click', () => dialog.close());

    // Click on the dimmed backdrop closes the photo
    dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog.close();
    });

    dialog.addEventListener('keydown', (e) => {
        if (!item || item.photos.length < 2) return;
        if (e.key === 'ArrowLeft') show(index - 1);
        if (e.key === 'ArrowRight') show(index + 1);
    });

    // Swipe between photos on touch screens
    let startX = null;
    img.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    img.addEventListener('touchend', (e) => {
        if (startX === null || item.photos.length < 2) return;
        const dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 40) show(index + (dx < 0 ? 1 : -1));
        startX = null;
    });

    return { open };
})();

// ---------- Start ----------

async function init() {
    try {
        const { breeds: loaded, source } = await loadSeenItList();
        breeds = loaded;
        if (source === 'sample') {
            console.warn('Seen It List: Firebase is not configured, showing data/seen-it-list.json.');
        }
        renderTally();
        render();
    } catch (err) {
        console.error('Seen It List failed to load:', err);
        notice.hidden = false;
        notice.textContent = 'The Seen It List couldn’t load. Refresh the page to try again.';
    } finally {
        grid.removeAttribute('aria-busy');
    }

    search.addEventListener('input', render);
    filterInputs.forEach((input) => input.addEventListener('change', render));
}

init();
