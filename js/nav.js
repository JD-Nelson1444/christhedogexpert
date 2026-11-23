// Site header: active link, sticky shadow and the tap-to-open menu on small screens.

const MOBILE_BREAKPOINT = 860;

function markActiveLink(menu) {
    const page = document.body.dataset.navPage || window.location.pathname.split('/').pop() || 'index.html';
    menu.querySelectorAll('a').forEach((link) => {
        const href = link.getAttribute('href');
        link.classList.toggle('active', href === page);
        if (href === page) link.setAttribute('aria-current', 'page');
    });
}

function initMobileMenu(toggle, menu) {
    const setOpen = (isOpen) => {
        menu.classList.toggle('open', isOpen);
        toggle.classList.toggle('active', isOpen);
        toggle.setAttribute('aria-expanded', String(isOpen));
        toggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
        document.body.classList.toggle('nav-open', isOpen);
    };

    toggle.addEventListener('click', () => setOpen(!menu.classList.contains('open')));

    menu.querySelectorAll('a:not(.dropdown-toggle)').forEach((link) => {
        link.addEventListener('click', () => {
            if (window.innerWidth <= MOBILE_BREAKPOINT) setOpen(false);
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && menu.classList.contains('open')) {
            setOpen(false);
            toggle.focus();
        }
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth > MOBILE_BREAKPOINT && menu.classList.contains('open')) setOpen(false);
    });
}

function initNav() {
    const navbar = document.querySelector('.navbar');
    const toggle = document.querySelector('.nav-toggle');
    const menu = document.querySelector('.nav-menu');
    if (!navbar || !menu) return;

    markActiveLink(menu);
    if (toggle) initMobileMenu(toggle, menu);

    const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
}

initNav();
