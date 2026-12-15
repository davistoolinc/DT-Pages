// ============================================================
// Davis Tool, Inc. — Single Scrollable Page
// ============================================================

// ---- Init -----------------------------------------------------
initHeaderNav();
initFooterYear();
initFoundedClock();
const carouselController = initCarousel();
initContactForm();
initScrollSpy();
initStickyHeaderFallback();
initLogoTransition();
initHeroMottoRing();
initFabContact();
initPhotoLightbox(carouselController);

// ---- Header Navigation ----------------------------------------
function initHeaderNav() {
    const hamburgerBtn = document.getElementById('hamburger-btn');
    if (hamburgerBtn) {
        hamburgerBtn.addEventListener('click', toggleNav);
    }

    // Close mobile nav when any nav link is clicked
    const header = document.getElementById('header');
    if (header) {
        header.querySelectorAll('.nav-links a').forEach(link => {
            link.addEventListener('click', closeNav);
        });
    }
}

function toggleNav() {
    const btn = document.getElementById('hamburger-btn');
    const nav = document.getElementById('mobile-nav');
    if (!btn || !nav) return;
    const isOpening = !nav.classList.contains('active');

    btn.classList.toggle('active', isOpening);
    nav.classList.toggle('active', isOpening);
    btn.setAttribute('aria-expanded', String(isOpening));
    btn.setAttribute('aria-label', isOpening ? 'Close navigation menu' : 'Open navigation menu');
    nav.setAttribute('aria-hidden', String(!isOpening));
    document.body.classList.toggle('nav-open', isOpening);
}

function closeNav() {
    const btn = document.getElementById('hamburger-btn');
    const nav = document.getElementById('mobile-nav');
    if (!btn || !nav) return;
    btn.classList.remove('active');
    nav.classList.remove('active');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open navigation menu');
    nav.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('nav-open');
}

// Close mobile menu on Escape key press
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeNav();
});

// Close mobile menu if clicked outside
document.addEventListener('click', e => {
    const nav = document.getElementById('mobile-nav');
    const btn = document.getElementById('hamburger-btn');
    if (nav && nav.classList.contains('active')) {
        if (!nav.contains(e.target) && !btn.contains(e.target)) {
            closeNav();
        }
    }
});

// Automatically close mobile menu when resizing past mobile breakpoint (768px)
window.addEventListener('resize', () => {
    if (window.innerWidth >= 768) {
        closeNav();
    }
});

// Close mobile menu on scroll
window.addEventListener('scroll', () => {
    const nav = document.getElementById('mobile-nav');
    if (nav && nav.classList.contains('active')) {
        closeNav();
    }
}, { passive: true });

// ---- Footer ---------------------------------------------------
function initFooterYear() {
    const yearEl = document.getElementById('current-year');
    if (yearEl) {
        yearEl.textContent = new Date().getFullYear();
    }
}

// ---- Live elapsed years since September 1994 ------------------
function initFoundedClock() {
    const clockEl = document.getElementById('founded-clock');
    const yearsEl = document.getElementById('years-count');
    if (!clockEl && !yearsEl) return;

    // Founded in September 1994
    const FOUNDED_YEAR = 1994;
    const FOUNDED_MONTH = 8; // September is month 8 (0-indexed)
    const now = new Date();

    let years = now.getFullYear() - FOUNDED_YEAR;
    if (now.getMonth() < FOUNDED_MONTH) {
        years--;
    }

    if (clockEl) clockEl.textContent = `${years} years`;
    if (yearsEl) yearsEl.textContent = `${years}+`;
}

// ============================================================
// Contact Form Handler
// ============================================================
function initContactForm() {
    const form        = document.getElementById('contact-form');
    const submitBtn   = form ? form.querySelector('.form-submit') : null;
    const successMsg  = document.getElementById('form-success');
    const errorMsg    = document.getElementById('form-error');
    if (!form) return;

    const formLoadedAt = Date.now();

    // Track required fields and live pre-submission requirements status
    const requiredItems = [
        { el: form.querySelector('#cf-first-name'), label: 'First Name' },
        { el: form.querySelector('#cf-last-name'),  label: 'Last Name' },
        { el: form.querySelector('#cf-email'), label: 'Email' },
        { el: form.querySelector('#cf-message'), label: 'Message' }
    ].filter(item => item.el !== null);

    const submitHint = document.getElementById('form-submit-hint');

    function updateRequirementsStatus() {
        if (!submitHint) return;

        const missing = requiredItems
            .filter(item => !item.el.validity.valid || item.el.value.trim() === '')
            .map(item => item.label);

        if (missing.length === 0) {
            submitHint.innerHTML = '<span class="req-check" aria-hidden="true">✓</span> All required fields complete — ready to send!';
            submitHint.classList.add('is-ready');
        } else {
            const formatted = missing.join(', ');
            submitHint.innerHTML = `<span class="required-mark" aria-hidden="true">*</span> Required before submission: <strong>${formatted}</strong>`;
            submitHint.classList.remove('is-ready');
        }
    }

    function updateAccessibilityState(input) {
        let isUserInvalid = false;
        try {
            isUserInvalid = input.matches(':user-invalid');
        } catch {
            isUserInvalid = false;
        }
        const errorSpan = document.getElementById(`${input.id}-error`);
        if (isUserInvalid) {
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-errormessage', `${input.id}-error`);
            if (errorSpan) errorSpan.style.display = 'block';
        } else {
            input.removeAttribute('aria-invalid');
            input.removeAttribute('aria-errormessage');
            if (errorSpan) errorSpan.style.display = '';
        }
    }

    requiredItems.forEach(({ el: input }) => {
        input.addEventListener('blur', () => {
            updateAccessibilityState(input);
            updateRequirementsStatus();
        });
        input.addEventListener('input', () => {
            updateAccessibilityState(input);
            updateRequirementsStatus();
        });
    });

    updateRequirementsStatus();

    const TURNSTILE_SITEKEY = '0x4AAAAAAGwNbBPTkFLFm5sN';
    const TURNSTILE_ACTION  = 'contact';
    const turnstileContainer = document.getElementById('contact-turnstile');
    let contactWidgetId;

    function renderContactTurnstile() {
        if (!turnstileContainer || !window.turnstile || contactWidgetId !== undefined) return;
        contactWidgetId = window.turnstile.render('#contact-turnstile', {
            sitekey: TURNSTILE_SITEKEY,
            action:  TURNSTILE_ACTION,
            theme:   'dark',
        });
    }

    window.onContactTurnstileLoad = renderContactTurnstile;
    if (window.turnstile) {
        renderContactTurnstile();
    }

    // ── Contact Worker endpoint (same-origin via root wrangler.jsonc) ────────
    // Works automatically on localhost (wrangler dev), branch previews, the
    // current testing domain, and the future production domain with no edits.
    const CONTACT_ENDPOINT = '/api/contact';

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const data = new FormData(form);

        // ── Native HTML5 validation ───────────────────────────────────────────
        if (!form.checkValidity()) {
            requiredItems.forEach(({ el: input }) => {
                const errorSpan = document.getElementById(`${input.id}-error`);
                if (!input.validity.valid) {
                    input.setAttribute('aria-invalid', 'true');
                    input.setAttribute('aria-errormessage', `${input.id}-error`);
                    if (errorSpan) errorSpan.style.display = 'block';
                }
            });
            updateRequirementsStatus();
            form.reportValidity();
            return;
        }

        // ── Turnstile token check ─────────────────────────────────────────────
        const turnstileToken = (
            (contactWidgetId !== undefined && window.turnstile
                ? window.turnstile.getResponse(contactWidgetId)
                : '') ||
            data.get('cf-turnstile-response') ||
            ''
        ).trim();

        if (!turnstileToken) {
            hideMessages();
            showError('Please complete the verification check and try again.');
            return;
        }

        // ── Loading state ─────────────────────────────────────────────────────
        setSubmitting(true);
        hideMessages();

        // ── Build payload ─────────────────────────────────────────────────────
        const payload = {
            company_fax:             data.get('company_fax') || '',
            form_elapsed_ms:         Math.max(0, Date.now() - formLoadedAt),
            first_name:              data.get('first_name')     || '',
            last_name:               data.get('last_name')      || '',
            company:                 data.get('company')  || '',
            email:                   data.get('email')    || '',
            phone:                   data.get('phone')    || '',
            message:                 data.get('message')  || '',
            'cf-turnstile-response': turnstileToken,
        };

        // ── POST to Cloudflare Worker ─────────────────────────────────────────
        try {
            const response = await fetch(CONTACT_ENDPOINT, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify(payload),
            });

            const contentType = response.headers.get('content-type') || '';
            const result = contentType.includes('application/json')
                ? await response.json()
                : { ok: false, error: 'Email delivery is unavailable right now. Please try again or call us directly at (509) 891-5568.' };

            if (response.ok && result.ok) {
                showSuccess();
                form.reset();
                requiredItems.forEach(({ el: input }) => {
                    input.removeAttribute('aria-invalid');
                    input.removeAttribute('aria-errormessage');
                    const errorSpan = document.getElementById(`${input.id}-error`);
                    if (errorSpan) errorSpan.style.display = '';
                });
                updateRequirementsStatus();
            } else {
                showError(result.error || 'Something went wrong. Please try again.');
            }
        } catch (err) {
            console.error('Contact form error:', err);
            showError('Could not reach the server. Please check your connection and try again, or call us directly at (509) 891-5568.');
        } finally {
            setSubmitting(false);
            if (contactWidgetId !== undefined && window.turnstile) {
                window.turnstile.reset(contactWidgetId);
            }
        }
    });

    // ── Helpers ───────────────────────────────────────────────────────────────

    function setSubmitting(busy) {
        if (!submitBtn) return;
        submitBtn.disabled    = busy;
        submitBtn.textContent = busy ? 'Sending…' : 'Send Message';
        submitBtn.style.opacity = busy ? '0.7' : '';
    }

    function hideMessages() {
        if (successMsg) successMsg.style.display = 'none';
        if (errorMsg)   errorMsg.style.display   = 'none';
    }

    function showSuccess() {
        if (!successMsg) return;
        successMsg.textContent = '✓ Message sent! We\'ll be in touch shortly.';
        successMsg.style.display = 'block';
        successMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        setTimeout(() => { successMsg.style.display = 'none'; }, 8000);
    }

    function showError(msg) {
        if (!errorMsg) return;
        errorMsg.textContent = '⚠ ' + msg;
        errorMsg.style.display = 'block';
        errorMsg.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// ============================================================
// Scrollspy — highlights active nav link on scroll
// Synchronizes desktop .large-nav, .cta-btn, and mobile #mobile-nav
// Uses precomputed layout metrics to avoid main-thread layout thrashing
// Only updates DOM classes/attributes when the active section changes
// ============================================================
function initScrollSpy() {
    const navLinks = document.querySelectorAll(
        '.large-nav a[href^="#"], .cta-btn[href^="#"], #mobile-nav a[href^="#"]'
    );
    const sectionEls = Array.from(document.querySelectorAll('main section[id]'));
    if (!sectionEls.length || !navLinks.length) return;

    let sectionPositions = [];
    let headerHeight = 70;
    let docHeight = 0;
    let currentActiveId = null;
    let ticking = false;

    function refreshLayoutMetrics() {
        const header = document.getElementById('header');
        headerHeight = header ? header.offsetHeight : 70;
        docHeight = document.documentElement.scrollHeight;
        const currentScrollY = window.scrollY || window.pageYOffset;

        sectionPositions = sectionEls.map(sec => {
            const rect = sec.getBoundingClientRect();
            return {
                id: sec.getAttribute('id'),
                top: rect.top + currentScrollY,
                bottom: rect.bottom + currentScrollY
            };
        });
    }

    function getActiveSectionId(scrollY, windowHeight) {
        // When near the bottom of document, activate Contact
        if (scrollY + windowHeight >= docHeight - 80) {
            return 'contact';
        }
        // When near top of page, activate Home
        if (scrollY < 100) {
            return 'home';
        }

        const vTop = scrollY + headerHeight;
        const vBottom = scrollY + windowHeight;

        // Find all sections currently visible in the viewport
        const inView = sectionPositions.filter(sec => 
            sec.bottom > vTop + 30 && sec.top < vBottom - 60
        );

        if (inView.length > 0) {
            // When any two (or more) links/sections are in view, highlight ONLY the next (incoming) one
            return inView[inView.length - 1].id;
        }

        // Fallback: section that spans the header probe line
        for (let i = sectionPositions.length - 1; i >= 0; i--) {
            if (sectionPositions[i].top <= vTop + 100) {
                return sectionPositions[i].id;
            }
        }
        return 'home';
    }

    function updateActiveLinks() {
        const scrollY = window.scrollY || window.pageYOffset;
        const windowHeight = window.innerHeight;
        const activeId = getActiveSectionId(scrollY, windowHeight);

        // Only modify DOM if active section actually changed
        if (activeId !== currentActiveId) {
            currentActiveId = activeId;
            navLinks.forEach(link => {
                const href = link.getAttribute('href');
                const isActive = href === `#${activeId}`;

                link.classList.toggle('active', isActive);
                if (isActive) {
                    link.setAttribute('aria-current', 'true');
                } else {
                    link.removeAttribute('aria-current');
                }
            });
        }

        ticking = false;
    }

    function onScroll() {
        if (!ticking) {
            window.requestAnimationFrame(updateActiveLinks);
            ticking = true;
        }
    }

    function onResize() {
        refreshLayoutMetrics();
        updateActiveLinks();
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('scrollend', updateActiveLinks);

    // Instant visual update on click
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const href = link.getAttribute('href');
            if (!href || !href.startsWith('#')) return;
            const targetId = href.substring(1);
            currentActiveId = targetId;
            navLinks.forEach(l => {
                const isMatch = l.getAttribute('href') === `#${targetId}`;
                l.classList.toggle('active', isMatch);
                if (isMatch) {
                    l.setAttribute('aria-current', 'true');
                } else {
                    l.removeAttribute('aria-current');
                }
            });
        });
    });

    // Initial measurement
    refreshLayoutMetrics();
    updateActiveLinks();
    setTimeout(refreshLayoutMetrics, 250);
}

// ============================================================
// Sticky Header Fallback
// Applies .is-stuck to the container for Firefox/Safari
// which don't yet support container scroll-state queries
// ============================================================
function initStickyHeaderFallback() {
    const container = document.querySelector('.header-sticky-container');
    if (!container) return;

    // If scroll-state queries are supported, CSS handles everything
    const supportsScrollState = CSS.supports('container-type', 'scroll-state');
    if (supportsScrollState) return;

    // IntersectionObserver sentinel: a 1px element placed above the header
    const sentinel = document.createElement('div');
    sentinel.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:1px;pointer-events:none;';
    document.body.prepend(sentinel);

    const observer = new IntersectionObserver(([entry]) => {
        container.classList.toggle('is-stuck', !entry.isIntersecting);
    }, { threshold: [1] });

    observer.observe(sentinel);
}

// ============================================================
// Desktop Logo Transition Controller
// Coordinates moving the logo from next to the hero heading
// up to the nav bar when scrolled past, or upon clicking a nav link.
// Uses precomputed scroll thresholds to eliminate layout thrashing.
// ============================================================
function initLogoTransition() {
    const headerLogoLink = document.querySelector('.header-logo-link') || document.querySelector('.header-logo');
    const heroLogo = document.querySelector('.hero-logo-badge') || document.querySelector('.hero-logo');
    const headerContainer = document.querySelector('.header-sticky-container');
    const navLinks = document.querySelectorAll(
        '.large-nav a[href^="#"], .cta-btn[href^="#"], #mobile-nav a[href^="#"], .hero-actions a[href^="#"], .footer-nav-links a[href^="#"]'
    );

    let isHeaderLogoActive = false;
    let ticking = false;
    let activateThreshold = 350;
    let deactivateThreshold = 325;
    let isDesktop = window.innerWidth >= 768;

    function refreshThresholds() {
        isDesktop = window.innerWidth >= 768;
        if (!isDesktop) return;

        const header = document.getElementById('header');
        const headerHeight = header ? header.offsetHeight : 70;
        const scrollY = window.scrollY || window.pageYOffset;

        if (heroLogo) {
            const heroLogoDocTop = heroLogo.getBoundingClientRect().top + scrollY;
            const rawThreshold = Math.round(heroLogoDocTop - headerHeight - 4);
            activateThreshold = Math.max(18, rawThreshold);
            deactivateThreshold = Math.max(8, activateThreshold - 10);
        } else {
            activateThreshold = 400;
            deactivateThreshold = 380;
        }
    }

    function updateLogoState() {
        if (!isDesktop) {
            if (isHeaderLogoActive) {
                isHeaderLogoActive = false;
                document.body.classList.remove('header-has-logo');
                if (headerContainer) headerContainer.classList.remove('has-logo');
            }
            ticking = false;
            return;
        }

        const scrollY = window.scrollY || window.pageYOffset;
        const shouldHaveLogo = scrollY <= 2
            ? false
            : isHeaderLogoActive
                ? (scrollY >= deactivateThreshold)
                : (scrollY >= activateThreshold);

        if (shouldHaveLogo !== isHeaderLogoActive) {
            isHeaderLogoActive = shouldHaveLogo;
            document.body.classList.toggle('header-has-logo', shouldHaveLogo);
            if (headerContainer) headerContainer.classList.toggle('has-logo', shouldHaveLogo);
        }

        ticking = false;
    }

    function onScroll() {
        if (!ticking) {
            window.requestAnimationFrame(updateLogoState);
            ticking = true;
        }
    }

    function onResize() {
        refreshThresholds();
        updateLogoState();
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('scrollend', updateLogoState);

    // Nav link click handling: let smooth scroll transition naturally, but ensure state updates
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const href = link.getAttribute('href');
            if (!href || !href.startsWith('#')) return;
            const targetId = href.substring(1);

            if (!isDesktop) return;

            if (targetId === 'home') {
                if (window.scrollY < 200) {
                    isHeaderLogoActive = false;
                    document.body.classList.remove('header-has-logo');
                    if (headerContainer) headerContainer.classList.remove('has-logo');
                }
            }
            // Trigger state checks as smooth scroll moves the document
            setTimeout(updateLogoState, 100);
            setTimeout(updateLogoState, 350);
            setTimeout(updateLogoState, 600);
        });
    });

    // Clicking header logo navigates smoothly to home and returns logo to hero
    if (headerLogoLink) {
        headerLogoLink.addEventListener('click', (e) => {
            const href = headerLogoLink.getAttribute('href');
            if (href === '#home') {
                e.preventDefault();
                const homeSection = document.getElementById('home');
                if (homeSection) {
                    homeSection.scrollIntoView({ behavior: 'smooth' });
                } else {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
            }
        });
    }

    // Initial check on load
    refreshThresholds();
    updateLogoState();
    setTimeout(refreshThresholds, 250);
}

// ============================================================
// ============================================================
// ============================================================
// Carousel Controller
// Flies initial desktop slides in from the left on load, then
// smoothly auto-scrolls right-to-left with infinite wrap-around.
// ============================================================
function initCarousel() {
    const track = document.getElementById('carousel-track');
    const trackWrap = document.getElementById('carousel-track-wrap') || (track ? track.parentElement : null);
    const stage = trackWrap ? trackWrap.closest('.carousel-stage') : null;
    const heroShowcase = document.getElementById('hero-showcase');
    const prevBtn = document.getElementById('carousel-prev');
    const nextBtn = document.getElementById('carousel-next');
    const lightboxEl = document.getElementById('photo-lightbox');
    const dots = document.querySelectorAll('.indicator-dot');
    if (!track) return;

    const desktopMq = window.matchMedia('(min-width: 992px)');
    const reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Grab original slides
    const originalSlides = Array.from(track.querySelectorAll('.carousel-slide:not(.carousel-slide-clone)'));
    const totalOriginals = originalSlides.length;
    if (totalOriginals === 0) return;

    function prepareClone(slide) {
        const clone = slide.cloneNode(true);
        clone.classList.add('carousel-slide-clone');
        clone.setAttribute('aria-hidden', 'true');
        clone.querySelectorAll('a, button').forEach(el => el.setAttribute('tabindex', '-1'));
        clone.querySelectorAll('img').forEach(img => {
            img.setAttribute('fetchpriority', 'low');
            if (!desktopMq.matches || reducedMotionMq.matches) {
                img.setAttribute('loading', 'lazy');
            } else {
                img.setAttribute('loading', 'eager');
            }
        });
        return clone;
    }

    // Clone all slides: one full set before, and one full set after
    // Result: [Clones 0..N-1] [Originals 0..N-1] [Clones 0..N-1]
    originalSlides.forEach(slide => {
        track.insertBefore(prepareClone(slide), originalSlides[0]);
    });

    originalSlides.forEach(slide => {
        track.appendChild(prepareClone(slide));
    });

    // Ensure original showcase slides also decode right away on desktop for smooth fly-in & auto-scroll
    if (desktopMq.matches && !reducedMotionMq.matches) {
        track.querySelectorAll('img[loading="lazy"]').forEach(img => {
            img.setAttribute('loading', 'eager');
        });
    }

    const allSlides = Array.from(track.children);
    let currentIndex = totalOriginals; // Start at original slide 0 (index = totalOriginals)
    let scrollOffsetPx = 0;
    let slideWidthWithGap = 0;
    let lastIndicatorIdx = -1;

    const MANUAL_DURATION = 550;       // ms
    const AUTO_SPEED_PX_PER_SEC = 52;  // px/s right-to-left glide
    const MANUAL_RESUME_DELAY = 1200;  // ms pause after manual click/drag before auto-scroll resumes

    let isTransitioning = false;
    let transitionTimeout = null;
    let resumeTimer = null;
    let flyInTimer = null;
    let rafId = null;
    let lastFrameTime = 0;

    let isFlyInComplete = !(desktopMq.matches && !reducedMotionMq.matches);
    let isHoverPaused = false;
    let isFocusPaused = false;
    let isPointerDown = false;
    let isInView = true;

    function finishFlyIn() {
        clearTimeout(flyInTimer);
        flyInTimer = null;
        if (isFlyInComplete) return;
        isFlyInComplete = true;
        originalSlides.forEach(slide => {
            slide.classList.remove('is-hero-entering');
            slide.style.removeProperty('--fly-from');
            slide.style.removeProperty('--fly-delay');
            slide.style.removeProperty('--fly-duration');
        });
    }

    // Fly-in sequence on initial desktop load: each visible card sweeps in from off-left across into its slot
    if (!isFlyInComplete) {
        const flyInConfig = [
            { idx: 2, from: '-340%', delay: '0.05s', duration: '0.78s' },
            { idx: 1, from: '-230%', delay: '0.25s', duration: '0.72s' },
            { idx: 0, from: '-120%', delay: '0.45s', duration: '0.66s' },
        ];
        flyInConfig.forEach(cfg => {
            const slide = originalSlides[cfg.idx];
            if (!slide) return;
            slide.style.setProperty('--fly-from', cfg.from);
            slide.style.setProperty('--fly-delay', cfg.delay);
            slide.style.setProperty('--fly-duration', cfg.duration);
            slide.classList.add('is-hero-entering');
        });
        flyInTimer = setTimeout(() => {
            finishFlyIn();
            syncAutoScroll();
        }, 1220);
    }

    function measureSlideDimensions() {
        if (allSlides.length >= 2) {
            slideWidthWithGap = allSlides[1].offsetLeft - allSlides[0].offsetLeft;
        } else if (allSlides.length === 1) {
            slideWidthWithGap = allSlides[0].offsetWidth;
        }
    }

    function getSlideOffset(idx) {
        if (!slideWidthWithGap) measureSlideDimensions();
        return idx * slideWidthWithGap;
    }

    function normalizeLoopOffset(px) {
        if (!slideWidthWithGap) measureSlideDimensions();
        const span = totalOriginals * slideWidthWithGap;
        if (!span) return px;
        const loopMin = span;
        const loopMax = span * 2;
        while (px < loopMin) px += span;
        while (px >= loopMax) px -= span;
        return px;
    }

    function updateIndicators(realIdx) {
        if (realIdx === lastIndicatorIdx) return;
        lastIndicatorIdx = realIdx;
        dots.forEach((dot, idx) => {
            const isActive = idx === realIdx;
            dot.classList.toggle('active', isActive);
            dot.setAttribute('aria-selected', String(isActive));
        });
    }

    function syncIndicatorsFromOffset(px) {
        if (!slideWidthWithGap) measureSlideDimensions();
        if (!slideWidthWithGap) return;
        const nearestIdx = Math.round(px / slideWidthWithGap);
        currentIndex = nearestIdx;
        const realIdx = ((nearestIdx - totalOriginals) % totalOriginals + totalOriginals) % totalOriginals;
        updateIndicators(realIdx);
    }

    function applyTrackOffset(px) {
        scrollOffsetPx = px;
        track.style.transform = `translate3d(-${scrollOffsetPx}px, 0, 0)`;
    }

    function stopAutoScroll() {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        lastFrameTime = 0;
    }

    function canAutoScroll() {
        return Boolean(
            isFlyInComplete &&
            desktopMq.matches &&
            !reducedMotionMq.matches &&
            !isTransitioning &&
            !isHoverPaused &&
            !isFocusPaused &&
            !isPointerDown &&
            isInView &&
            !document.hidden &&
            !(lightboxEl && lightboxEl.open)
        );
    }

    function autoScrollFrame(now) {
        rafId = null;
        if (!canAutoScroll()) {
            lastFrameTime = 0;
            return;
        }
        if (!lastFrameTime) {
            lastFrameTime = now;
        }
        const dtSec = Math.min((now - lastFrameTime) / 1000, 0.05);
        lastFrameTime = now;

        if (!slideWidthWithGap) measureSlideDimensions();
        if (slideWidthWithGap > 0) {
            track.style.transition = 'none';
            // Incrementing scrollOffsetPx moves track (-X), gliding photos continuously right to left
            const nextOffset = normalizeLoopOffset(scrollOffsetPx + AUTO_SPEED_PX_PER_SEC * dtSec);
            applyTrackOffset(nextOffset);
            syncIndicatorsFromOffset(nextOffset);
        }

        rafId = requestAnimationFrame(autoScrollFrame);
    }

    function syncAutoScroll() {
        if (!canAutoScroll()) {
            stopAutoScroll();
            return;
        }
        if (rafId === null) {
            lastFrameTime = 0;
            rafId = requestAnimationFrame(autoScrollFrame);
        }
    }

    function scheduleAutoScrollAfterInteraction() {
        clearTimeout(resumeTimer);
        stopAutoScroll();
        if (!desktopMq.matches || reducedMotionMq.matches) return;
        resumeTimer = setTimeout(() => {
            resumeTimer = null;
            syncAutoScroll();
        }, MANUAL_RESUME_DELAY);
    }

    function commitWrapBoundary() {
        clearTimeout(transitionTimeout);
        isTransitioning = false;
        const normalized = normalizeLoopOffset(scrollOffsetPx);
        track.style.transition = 'none';
        if (Math.abs(normalized - scrollOffsetPx) > 0.5) {
            applyTrackOffset(normalized);
            void track.offsetWidth;
        } else {
            applyTrackOffset(normalized);
        }
        syncIndicatorsFromOffset(scrollOffsetPx);
    }

    function goToSlide(targetIdx, animated = true) {
        if (reducedMotionMq.matches) animated = false;

        finishFlyIn();
        clearTimeout(resumeTimer);
        stopAutoScroll();

        currentIndex = targetIdx;
        const realIdx = ((currentIndex - totalOriginals) % totalOriginals + totalOriginals) % totalOriginals;
        updateIndicators(realIdx);

        const targetOffset = getSlideOffset(currentIndex);
        clearTimeout(transitionTimeout);

        if (animated && Math.abs(targetOffset - scrollOffsetPx) > 0.5) {
            isTransitioning = true;
            track.style.transition = `transform ${MANUAL_DURATION}ms cubic-bezier(0.22, 1, 0.36, 1)`;
            applyTrackOffset(targetOffset);
            transitionTimeout = setTimeout(() => {
                commitWrapBoundary();
                scheduleAutoScrollAfterInteraction();
            }, MANUAL_DURATION + 80);
        } else {
            isTransitioning = false;
            track.style.transition = 'none';
            applyTrackOffset(targetOffset);
            commitWrapBoundary();
            syncAutoScroll();
        }
    }

    // Seamless wrap-around listener when manual transition completes
    track.addEventListener('transitionend', (e) => {
        if (e.target !== track || e.propertyName !== 'transform') return;
        if (!isTransitioning) return;
        commitWrapBoundary();
        scheduleAutoScrollAfterInteraction();
    });

    function nextSlide() {
        if (isTransitioning) return;
        if (!slideWidthWithGap) measureSlideDimensions();
        const targetIdx = slideWidthWithGap
            ? Math.ceil((scrollOffsetPx + 1) / slideWidthWithGap)
            : currentIndex + 1;
        goToSlide(targetIdx, true);
    }

    function prevSlide() {
        if (isTransitioning) return;
        if (!slideWidthWithGap) measureSlideDimensions();
        const targetIdx = slideWidthWithGap
            ? Math.floor((scrollOffsetPx - 1) / slideWidthWithGap)
            : currentIndex - 1;
        goToSlide(targetIdx, true);
    }

    if (nextBtn) nextBtn.addEventListener('click', nextSlide);
    if (prevBtn) prevBtn.addEventListener('click', prevSlide);

    dots.forEach((dot, idx) => {
        dot.addEventListener('click', () => {
            goToSlide(totalOriginals + idx, true);
        });
    });

    // Pause continuous auto-scroll cleanly on hover or keyboard focus inside the stage
    if (stage) {
        stage.addEventListener('pointerenter', () => {
            isHoverPaused = true;
            syncAutoScroll();
        });
        stage.addEventListener('pointerleave', () => {
            isHoverPaused = false;
            syncAutoScroll();
        });
        stage.addEventListener('focusin', (e) => {
            if (e.target && typeof e.target.matches === 'function' && e.target.matches(':focus-visible')) {
                isFocusPaused = true;
                syncAutoScroll();
            }
        });
        stage.addEventListener('focusout', (e) => {
            if (!stage.contains(e.relatedTarget)) {
                isFocusPaused = false;
                syncAutoScroll();
            }
        });
    }

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            stopAutoScroll();
        } else {
            syncAutoScroll();
        }
    });

    const onBreakpointOrMotionChange = () => {
        finishFlyIn();
        clearTimeout(resumeTimer);
        stopAutoScroll();
        if (desktopMq.matches && !reducedMotionMq.matches) {
            track.querySelectorAll('img[loading="lazy"]').forEach(img => img.setAttribute('loading', 'eager'));
        }
        slideWidthWithGap = 0;
        measureSlideDimensions();
        const alignedIdx = slideWidthWithGap
            ? Math.round(scrollOffsetPx / slideWidthWithGap)
            : currentIndex;
        goToSlide(alignedIdx, false);
        syncAutoScroll();
    };
    desktopMq.addEventListener('change', onBreakpointOrMotionChange);
    reducedMotionMq.addEventListener('change', onBreakpointOrMotionChange);

    if ('IntersectionObserver' in window && (heroShowcase || trackWrap)) {
        const observer = new IntersectionObserver(([entry]) => {
            isInView = entry.isIntersecting;
            syncAutoScroll();
        }, { threshold: 0.15 });
        observer.observe(heroShowcase || trackWrap);
    }

    // Touch & pointer swipe support
    if (trackWrap) {
        let startX = 0;
        let dragDelta = 0;
        let dragBaseOffset = 0;
        let hasCaptured = false;
        let suppressNextClick = false;

        trackWrap.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            isPointerDown = true;
            finishFlyIn();
            clearTimeout(resumeTimer);
            clearTimeout(transitionTimeout);
            isTransitioning = false;
            stopAutoScroll();
            hasCaptured = false;
            startX = e.clientX;
            dragDelta = 0;
            dragBaseOffset = normalizeLoopOffset(scrollOffsetPx);
            track.style.transition = 'none';
            applyTrackOffset(dragBaseOffset);
        });

        window.addEventListener('pointermove', (e) => {
            if (!isPointerDown) return;
            dragDelta = e.clientX - startX;
            if (!hasCaptured && Math.abs(dragDelta) > 5) {
                hasCaptured = true;
                try {
                    trackWrap.setPointerCapture(e.pointerId);
                } catch (_) {}
            }
            if (hasCaptured) {
                applyTrackOffset(normalizeLoopOffset(dragBaseOffset - dragDelta));
            }
        });

        const endDrag = (e) => {
            if (!isPointerDown) return;
            isPointerDown = false;
            const didDrag = Math.abs(dragDelta) > 6;
            if (didDrag) {
                suppressNextClick = true;
                setTimeout(() => { suppressNextClick = false; }, 50);
            }
            try {
                if (e && e.pointerId && trackWrap.hasPointerCapture(e.pointerId)) {
                    trackWrap.releasePointerCapture(e.pointerId);
                }
            } catch (_) {}

            if (!slideWidthWithGap) measureSlideDimensions();
            if (Math.abs(dragDelta) > 50 && slideWidthWithGap) {
                const targetIdx = dragDelta < 0
                    ? Math.ceil((scrollOffsetPx + 1) / slideWidthWithGap)
                    : Math.floor((scrollOffsetPx - 1) / slideWidthWithGap);
                goToSlide(targetIdx, true);
            } else if (didDrag && slideWidthWithGap) {
                const nearestIdx = Math.round(scrollOffsetPx / slideWidthWithGap);
                goToSlide(nearestIdx, true);
            } else {
                isTransitioning = false;
                syncAutoScroll();
            }
        };

        trackWrap.addEventListener('click', (e) => {
            if (suppressNextClick) {
                e.preventDefault();
                e.stopPropagation();
                suppressNextClick = false;
            }
        }, true);

        window.addEventListener('pointerup', endDrag);
        window.addEventListener('pointercancel', endDrag);
    }

    // Keyboard navigation
    track.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            prevSlide();
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            nextSlide();
        }
    });

    // Resize sync
    const syncSlideGeometry = () => {
        if (!slideWidthWithGap) {
            measureSlideDimensions();
            applyTrackOffset(getSlideOffset(currentIndex));
            return;
        }
        const prevRatio = scrollOffsetPx / slideWidthWithGap;
        slideWidthWithGap = 0;
        measureSlideDimensions();
        if (slideWidthWithGap) {
            track.style.transition = 'none';
            applyTrackOffset(normalizeLoopOffset(prevRatio * slideWidthWithGap));
            syncIndicatorsFromOffset(scrollOffsetPx);
        }
    };
    window.addEventListener('resize', syncSlideGeometry, { passive: true });
    if ('ResizeObserver' in window && trackWrap) {
        new ResizeObserver(syncSlideGeometry).observe(trackWrap);
    }

    function focusSlide(realIdx) {
        finishFlyIn();
        clearTimeout(resumeTimer);
        clearTimeout(transitionTimeout);
        stopAutoScroll();
        isTransitioning = false;

        const normalizedIdx = ((realIdx % totalOriginals) + totalOriginals) % totalOriginals;
        slideWidthWithGap = 0;
        measureSlideDimensions();

        currentIndex = totalOriginals + normalizedIdx;
        track.style.transition = 'none';
        if (trackWrap && trackWrap.scrollLeft !== 0) {
            trackWrap.scrollLeft = 0;
        }
        applyTrackOffset(getSlideOffset(currentIndex));
        updateIndicators(normalizedIdx);
        scheduleAutoScrollAfterInteraction();
    }

    // Initialize position (will begin left-to-right auto-scroll once fly-in completes)
    measureSlideDimensions();
    track.style.transition = 'none';
    applyTrackOffset(getSlideOffset(currentIndex));
    updateIndicators(0);
    setTimeout(() => {
        if (rafId !== null || isTransitioning || isPointerDown) return;
        measureSlideDimensions();
        applyTrackOffset(getSlideOffset(currentIndex));
    }, 100);
    syncAutoScroll();

    return { focusSlide };
}


// ============================================================
// Floating Contact Button — hide when contact section is visible
// ============================================================
function initFabContact() {
    const fab     = document.querySelector('.fab-contact');
    const contact = document.getElementById('contact');
    if (!fab || !contact) return;

    const observer = new IntersectionObserver(([entry]) => {
        fab.classList.toggle('fab-hidden', entry.isIntersecting);
    }, {
        // Hide FAB once any part of the contact section enters the viewport
        threshold: 0.1,
    });

    observer.observe(contact);
}


// ============================================================
// Native <dialog> Photo Lightbox Controller (Slideshow Gallery)
// Opens on showcase slide click and lets visitors step through
// all slideshow photos with Prev/Next buttons or Arrow keys.
// ============================================================
function initPhotoLightbox(carousel) {
    const lightbox  = document.getElementById('photo-lightbox');
    const imgEl     = document.getElementById('lightbox-img');
    const titleEl   = document.getElementById('lightbox-title');
    const badgeEl   = document.getElementById('lightbox-badge');
    const captionEl = document.getElementById('lightbox-caption');
    const prevBtn   = document.getElementById('lightbox-prev');
    const nextBtn   = document.getElementById('lightbox-next');
    const counterEl = document.getElementById('lightbox-counter');
    if (!lightbox || !imgEl || !titleEl) return;

    const PLACEHOLDER_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    const track = document.getElementById('carousel-track');
    const originalTriggers = track
        ? Array.from(track.querySelectorAll('.carousel-slide:not(.carousel-slide-clone) .photo-zoom-btn'))
        : [];
    const allTrackTriggers = track
        ? Array.from(track.querySelectorAll('.carousel-slide .photo-zoom-btn'))
        : [];

    const slides = originalTriggers.map((trigger, slideIndex) => {
        const thumbImg = trigger.querySelector('img');
        return {
            trigger,
            slideIndex,
            src:     trigger.getAttribute('data-lightbox-src') || (thumbImg ? thumbImg.currentSrc || thumbImg.src : ''),
            alt:     thumbImg ? thumbImg.alt : '',
            title:   trigger.getAttribute('data-lightbox-title') || 'Part Photo Inspection',
            badge:   trigger.getAttribute('data-lightbox-badge') || '',
            caption: trigger.getAttribute('data-lightbox-caption') || '',
        };
    }).filter(item => item.src !== '');

    if (!slides.length) return;

    let activeIndex = 0;

    function renderSlide(idx) {
        activeIndex = ((idx % slides.length) + slides.length) % slides.length;
        const item = slides[activeIndex];

        imgEl.src = item.src;
        imgEl.alt = item.alt || item.title;
        titleEl.textContent = item.title;

        if (badgeEl) {
            badgeEl.textContent = item.badge;
            badgeEl.hidden = item.badge.trim() === '';
        }
        if (captionEl) {
            captionEl.textContent = item.caption;
        }
        if (counterEl) {
            counterEl.textContent = `${activeIndex + 1} of ${slides.length}`;
        }

        // Warm adjacent high-res slide images while lightbox is open for crisp Next/Prev stepping
        const nextSrc = slides[(activeIndex + 1) % slides.length].src;
        const prevSrc = slides[(activeIndex - 1 + slides.length) % slides.length].src;
        [nextSrc, prevSrc].forEach(src => {
            const pre = new Image();
            pre.src = src;
        });
    }

    document.addEventListener('click', (e) => {
        const trigger = e.target.closest('#carousel-track .photo-zoom-btn');
        if (!trigger) return;

        const origIdx = originalTriggers.indexOf(trigger);
        let slideIdx = origIdx;
        if (slideIdx === -1) {
            const trackIdx = allTrackTriggers.indexOf(trigger);
            slideIdx = trackIdx !== -1 ? trackIdx % slides.length : 0;
        }

        renderSlide(slideIdx);
        lightbox.showModal();
    });

    if (prevBtn) {
        prevBtn.addEventListener('click', () => renderSlide(activeIndex - 1));
    }
    if (nextBtn) {
        nextBtn.addEventListener('click', () => renderSlide(activeIndex + 1));
    }

    lightbox.addEventListener('keydown', (e) => {
        if (!lightbox.open) return;
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            renderSlide(activeIndex - 1);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            renderSlide(activeIndex + 1);
        }
    });

    // Clear returnValue & image state cleanly and sync carousel focus to the closed slide
    lightbox.addEventListener('close', () => {
        const closedSlide = slides[activeIndex];
        lightbox.returnValue = '';
        imgEl.src = PLACEHOLDER_GIF;
        imgEl.alt = '';

        if (closedSlide) {
            if (carousel && typeof carousel.focusSlide === 'function') {
                carousel.focusSlide(closedSlide.slideIndex);
            }
            if (closedSlide.trigger && document.activeElement !== closedSlide.trigger) {
                closedSlide.trigger.focus({ preventScroll: true });
            }
        }
    });

    // Progressive enhancement fallback for browsers without closedby="any" (e.g. Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
        const isOutside = (e) => {
            const r = lightbox.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        let pressedOutside = false;
        lightbox.addEventListener('pointerdown', (e) => {
            pressedOutside = isOutside(e);
        });
        lightbox.addEventListener('pointerup', (e) => {
            if (pressedOutside && isOutside(e)) lightbox.close();
        });
    }
}


// ============================================================
// Hero Motto Ring — Uniform circular spacing around the badge
// Computes exact equal gaps across all 6 words and 6 dots
// so every "VALUE · QUALITY" junction matches all others.
// ============================================================
function initHeroMottoRing() {
    const path = document.getElementById('hero-motto-circle');
    const words = Array.from(document.querySelectorAll('.hero-ring-word'));
    const dots = Array.from(document.querySelectorAll('.hero-ring-dots circle'));
    if (!path || !words.length || words.length !== dots.length) return;

    const layout = () => {
        const totalLen = path.getTotalLength();
        if (!totalLen) return;

        // Measure each word's visual span along the circle (stripping any trailing letter-spacing)
        const lengths = words.map(tp => {
            tp.setAttribute('startOffset', '30');
            const textStr = tp.textContent.trim();
            try {
                const textEl = tp.parentElement;
                const fontSize = parseFloat(textEl.getAttribute('font-size')) || 9.5;
                const letterSpacingEm = parseFloat(textEl.getAttribute('letter-spacing')) || 0.16;
                const trailingAdvance = fontSize * letterSpacingEm;

                const p0 = tp.getStartPositionOfChar(0);
                const p1 = tp.getEndPositionOfChar(textStr.length - 1);
                let angle0 = Math.atan2(p0.y - 100, p0.x - 100);
                let angle1 = Math.atan2(p1.y - 100, p1.x - 100);
                let delta = angle1 - angle0;
                if (delta < 0) delta += Math.PI * 2;
                const rawArc = (delta / (Math.PI * 2)) * totalLen;
                return Math.max(10, rawArc - trailingAdvance);
            } catch (_) {
                return tp.getComputedTextLength();
            }
        });

        const totalWordLen = lengths.reduce((sum, w) => sum + w, 0);
        const gap = Math.max(4, (totalLen - totalWordLen) / words.length);

        // Dot 0 sits at path origin (12 o'clock: s = 0); Word 0 starts half a gap later
        let cursor = gap / 2;
        words.forEach((tp, idx) => {
            tp.setAttribute('startOffset', cursor.toFixed(2));
            const nextDotArc = (cursor + lengths[idx] + gap / 2) % totalLen;
            const dotPt = path.getPointAtLength(nextDotArc);
            // Map dot index: after word i sits dot (i + 1) % dots.length so dot 0 sits between last word and word 0
            const dotEl = dots[(idx + 1) % dots.length];
            dotEl.setAttribute('cx', dotPt.x.toFixed(2));
            dotEl.setAttribute('cy', dotPt.y.toFixed(2));
            cursor += lengths[idx] + gap;
        });
    };

    layout();
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(layout);
    }
}
