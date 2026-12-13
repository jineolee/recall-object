import { memories } from './content.js';
import { initArchive } from './archive.js';

export function initBox($) {
    const resetArchive = initArchive($, render);
    let index = 0,
        peeled = false,
        drag = null,
        swipe = null;
    const rotations = [
        [-90, 0],
        [0, 0],
        [0, -90],
        [0, -180],
        [0, -270],
        [90, -360],
    ];
    let peelEffect = null,
        peelClips = [],
        peelFrame = 0,
        peelSettling = false;
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    function disposePeel() {
        cancelAnimationFrame(peelFrame);
        peelSettling = false;
        drag = null;
        peelEffect?.removeEvents();
        peelEffect = null;
        peelClips.forEach((el) => el.remove());
        peelClips = [];
        const top = $('long');
        top.removeAttribute('style');
        $('sticker').replaceChildren(top);
        $('sticker').classList.remove('peel', 'peel-ready');
    }
    function resetPeel() {
        disposePeel();
        peeled = false;
        $('sticker').hidden = false;
        $('peel').hidden = false;
    }
    function buildPeel() {
        if (peelEffect) return true;
        if (!window.Peel?.supported || reduceMotion.matches) return false;
        const before = new Set(document.querySelectorAll('.peel-svg-clip-element clipPath'));
        try {
            peelEffect = new Peel($('sticker'), {
                corner: Peel.Corners.TOP_RIGHT,
                topShadow: true,
                topShadowAlpha: 0.16,
                topShadowBlur: 4,
                backShadow: true,
                backShadowAlpha: 0.12,
                bottomShadow: true,
                bottomShadowDarkAlpha: 0.22,
                backReflection: false,
            });
            peelEffect.setFadeThreshold(0.88);
            peelEffect.setPeelPosition($('paper').clientWidth, 0);
            return true;
        } finally {
            peelClips = [...document.querySelectorAll('.peel-svg-clip-element clipPath')].filter(
                (el) => !before.has(el),
            );
        }
    }
    function settlePeel(from, to, complete) {
        const start = performance.now();
        peelSettling = true;
        function tick(now) {
            if (!peelEffect) return;
            const t = Math.min(1, (now - start) / 320),
                e = 1 - (1 - t) ** 3;
            peelEffect.setPeelPosition(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
            if (t < 1) peelFrame = requestAnimationFrame(tick);
            else {
                peelSettling = false;
                if (complete) finishPeel();
            }
        }
        peelFrame = requestAnimationFrame(tick);
    }
    function render() {
        resetArchive();
        resetPeel();
        const m = memories[index],
            guest = index === 5;
        $('paper').classList.toggle('has-memory', !guest);
        $('caption').value = m?.title || '';
        $('from-place').value = m?.from || '';
        $('to-place').value = m?.to || '';
        $('metadata').textContent = guest ? '' : 'Object details to be confirmed';
        $('metadata').hidden = guest;
        $('long').textContent = m?.long || '';
        $('short').textContent =
            m?.short ||
            'Think of a sense or an object that takes you back to a particular place or moment.\nDeclare the memory as if it were a parcel and complete the form below.';
        $('sticker').hidden = guest;
        $('peel').hidden = guest;
        $('long').scrollTop = 0;
        $('short').scrollTop = 0;
        $('long').inert = guest;
        $('short').inert = !guest;
        const [x, y] = rotations[index];
        $('cube').style.transform = `translateZ(calc(-1 * var(--half))) rotateX(${x}deg) rotateY(${y}deg)`;
        $('announcement').textContent = `${index + 1} of 6: ${m?.title || 'Your memory'}`;
        // Only the visible face's interactive content is available to assistive technology.
        document.querySelectorAll('.face').forEach((face, i) => {
            face.inert = i !== index;
            face.setAttribute('aria-hidden', String(i !== index));
        });
    }
    function move(delta) {
        index = (index + delta + 6) % 6;
        render();
    }
    function finishPeel() {
        disposePeel();
        peeled = true;
        $('sticker').hidden = true;
        $('peel').hidden = true;
        $('short').inert = false;
        $('long').inert = true;
        $('short').focus();
        $('announcement').textContent = 'The simple memory is revealed.';
    }
    $('peel').addEventListener('pointerdown', (e) => {
        if (!e.isPrimary || e.button !== 0 || peelSettling) return;
        if (!buildPeel()) return;
        e.preventDefault();
        drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: $('paper').clientWidth, y: 0 };
        $('peel').setPointerCapture(e.pointerId);
    });
    $('peel').addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        drag.x = Math.min($('paper').clientWidth, $('paper').clientWidth + e.clientX - drag.startX);
        drag.y = Math.max(0, e.clientY - drag.startY);
        peelEffect.setPeelPosition(drag.x, drag.y);
    });
    function releasePeel(e, cancelled = false) {
        if (!drag || e.pointerId !== drag.id) return;
        const from = { x: drag.x, y: drag.y };
        const complete = !cancelled && peelEffect.getAmountClipped() >= 0.2;
        drag = null;
        if ($('peel').hasPointerCapture(e.pointerId)) $('peel').releasePointerCapture(e.pointerId);
        const d = 2 * Math.max($('paper').clientWidth, $('paper').clientHeight);
        settlePeel(from, complete ? { x: -d, y: d } : { x: $('paper').clientWidth, y: 0 }, complete);
    }
    $('peel').addEventListener('pointerup', (e) => releasePeel(e));
    $('peel').addEventListener('pointercancel', (e) => releasePeel(e, true));
    $('peel').addEventListener('lostpointercapture', (e) => releasePeel(e, true));
    $('peel').onclick = (e) => {
        if (e.detail === 0 || !window.Peel?.supported || reduceMotion.matches) finishPeel();
    };
    new ResizeObserver(() => {
        if (peelEffect && !peeled) disposePeel();
    }).observe($('paper'));
    function swipeStart(e) {
        if (!e.isPrimary || e.target.closest('button,input,textarea')) return;
        swipe = { x: e.clientX, y: e.clientY };
    }
    function swipeEnd(e) {
        if (!swipe) return;
        const dx = e.clientX - swipe.x,
            dy = e.clientY - swipe.y;
        swipe = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) move(dx < 0 ? 1 : -1);
    }
    $('stage').addEventListener('pointerdown', (e) => {
        swipeStart(e);
        if (swipe) $('stage').setPointerCapture(e.pointerId);
    });
    $('stage').addEventListener('pointerup', swipeEnd);
    $('stage').addEventListener('pointercancel', () => (swipe = null));
    // Header remains a navigation gesture surface while the writing area occupies the cube.
    $('work').querySelector('header').addEventListener('pointerdown', swipeStart);
    $('work').querySelector('header').addEventListener('pointerup', swipeEnd);
    $('work').addEventListener('keydown', (e) => {
        if (e.target.matches('input,textarea')) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            move(e.key === 'ArrowRight' ? 1 : -1);
        }
    });

    return function resetBox() {
        index = 0;
        render();
    };
}
