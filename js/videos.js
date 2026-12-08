// Videos page: renders video cards from the database, with search.
import { formatMonth, loadVideos, videoFileUrl } from './content-data.js';
import { linkedText, stripLinks } from './links.js';

const grid = document.querySelector('[data-grid]');
const message = document.querySelector('[data-message]');
const search = document.getElementById('videoSearch');

let videos = [];

function el(tag, className, textContent) {
    return Object.assign(document.createElement(tag), { className, textContent: textContent ?? '' });
}

function youtubePlayer(video) {
    if (!/^[\w-]{11}$/.test(video.youtubeId ?? '')) return null;
    const start = Number(video.startSeconds) > 0 ? `?start=${Number(video.startSeconds)}` : '';
    const frame = Object.assign(document.createElement('iframe'), {
        src: `https://www.youtube.com/embed/${video.youtubeId}${start}`,
        title: video.title,
        loading: 'lazy',
        allowFullscreen: true,
    });
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    return frame;
}

// Shows the thumbnail with a play button; the video itself only downloads once played.
function filePlayer(video) {
    const button = Object.assign(el('button', 'video-play'), { type: 'button' });
    button.setAttribute('aria-label', `Play ${video.title}`);

    if (video.posterFilename) {
        button.append(Object.assign(el('img', 'video-placeholder'), {
            src: videoFileUrl(video.posterFilename),
            alt: '',
            loading: 'lazy',
            decoding: 'async',
        }));
    }

    const play = el('span', 'play-button');
    play.innerHTML = '<svg viewBox="0 0 24 24" fill="white" width="60" height="60" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
    button.append(play);

    button.addEventListener('click', () => {
        const player = Object.assign(document.createElement('video'), {
            src: videoFileUrl(video.videoFilename),
            controls: true,
            autoplay: true,
        });
        player.setAttribute('aria-label', video.title);
        button.replaceWith(player);
        player.focus();
    });
    return button;
}

function renderCard(video) {
    const card = el('article', 'video-card');

    const thumb = el('div', 'video-thumb');
    const player = video.sourceType === 'file' ? filePlayer(video) : youtubePlayer(video);
    if (player) thumb.append(player);

    const info = el('div', 'video-info');
    if (video.show) info.append(el('span', 'video-show', video.show));
    info.append(el('span', 'video-date', formatMonth(video.date)));

    card.append(thumb, info, el('h3', '', video.title));
    if (video.description) {
        const description = el('p', 'video-description');
        description.append(...linkedText(video.description));
        card.append(description);
    }
    return card;
}

function render() {
    const term = search.value.trim().toLowerCase();
    const visible = videos.filter((video) =>
        !term || `${video.title} ${video.show ?? ''} ${stripLinks(video.description ?? '')}`.toLowerCase().includes(term));

    grid.replaceChildren(...visible.map(renderCard));

    message.hidden = visible.length > 0;
    if (!visible.length) {
        message.textContent = videos.length
            ? `No videos match “${search.value.trim()}”. Clear the search to see them all.`
            : 'No videos yet. Check back soon.';
    }
}

async function init() {
    message.hidden = false;
    message.textContent = 'Loading videos…';
    try {
        videos = await loadVideos();
        render();
    } catch (err) {
        console.error('Videos failed to load:', err);
        message.hidden = false;
        message.textContent = 'The videos couldn’t load. Refresh the page to try again.';
    }
    search.addEventListener('input', render);
}

init();
