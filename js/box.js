import { memories } from './content.js';
import { initArchive } from './archive.js';

export function initBox($, closeMenu) {
    const resetArchive = initArchive($, closeMenu);
    for (const field of $('memory-form').elements) {
        if (field.tagName === 'INPUT') field.disabled = true;
    }
    const sheet = $('memory-form');
    const track = $('track');
    const parcel = $('parcel');
    let index = 0, drag = null, motion = null, previous = null;
    const photos = memories.map((memory, i) => {
        const image = new Image();
        image.src = 'assets/box_' + (i + 1) + '.png';
        image.alt = memory.title;
        return image;
    });
    for (const sense of ['Sight', 'Taste', 'Smell', 'Sound', 'Touch']) {
        const item = document.createElement('li');
        item.textContent = sense;
        item.setAttribute('role', 'checkbox');
        item.setAttribute('aria-readonly', 'true');
        $('senses').append(item);
    }
    let peelEffect = null,
        peelClips = [],
        peelFrame = 0,
        peelSettling = false;
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    function disposePeel() {
        cancelAnimationFrame(peelFrame);
        $('peel').classList.remove('is-peeling');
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
                else $('peel').classList.remove('is-peeling');
            }
        }
        peelFrame = requestAnimationFrame(tick);
    }
    function render() {
        resetPeel();
        const m = memories[index];
        $('caption').value = m.title;
        $('from-name').value = m.sender;
        $('from-name').classList.toggle('long-name', m.sender.length > 10);
        $('from-place').value = m.from;
        $('to-name').value = 'Eojin';
        $('to-place').value = m.to;
        $('long').textContent = m.description;
        $('long').scrollTop = 0;
        $('stage').scrollTop = 0;
        for (const item of $('senses').children)
            item.setAttribute('aria-checked', String(m.senses.includes(item.textContent)));
        track.style.transform = 'translateY(100%)';
        parcel.replaceChildren(photos[index]);
        parcel.disabled = true;
        parcel.setAttribute('aria-label', 'Send ' + m.title + ' onward');
        $('announcement').textContent = (index + 1) + ' of ' + memories.length + ': ' + m.title;
    }

    // Commit the end position first so the track stays still between gestures.
    async function rise(element, from, to, duration, easing) {
        const transform = y => 'translateY(' + y + '%)';
        element.style.transform = transform(to);
        if (reduceMotion.matches || !element.animate) return true;
        motion = element.animate([{transform: transform(from)}, {transform: transform(to)}], {duration, easing});
        try {
            await motion.finished;
            motion = null;
            return true;
        } catch (error) {
            if (error.name !== 'AbortError') throw error;
            return false;
        }
    }

    async function finishPeel(keyboard = false) {
        if ($('peel').hidden || sheet.inert) return;
        disposePeel();
        $('sticker').hidden = $('peel').hidden = true;
        if (!await rise(track, 100, 0, 1500, 'ease-out')) return;
        parcel.disabled = false;
        if (keyboard) parcel.focus({preventScroll: true});
        $('announcement').textContent = 'Tap the parcel to continue.';
    }

    async function showInvitation(keyboard = false) {
        if (!$('archive').hidden) return;
        $('work').querySelector('header').inert = $('stage').inert = true;
        closeMenu();
        const screen = $('you'), button = $('write');
        screen.hidden = false;
        if (!reduceMotion.matches && screen.animate) {
            button.inert = true;
            // The track has stopped. Hold the empty belt before covering the whole sheet.
            const pause = 1500, slide = 2000, fade = 1500;
            const timing = { easing: 'ease-in-out', fill: 'backwards' };
            const reveal = (element, delay) => element.animate(
                [{ opacity: 0 }, { opacity: 1 }], { ...timing, duration: fade, delay }
            );
            screen.animate(
                [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }],
                { ...timing, delay: pause, duration: slide }
            );
            reveal(screen.querySelector('h1'), pause + slide);
            motion = reveal(button, pause + slide + 500);
            try {
                await motion.finished;
            } catch (error) {
                if (error.name === 'AbortError') return;
                throw error;
            }
            motion = null;
        }
        button.inert = false;
        $('announcement').textContent = 'You’ve got a parcel';
        if (keyboard) button.focus({preventScroll: true});
    }

    parcel.onclick = async (event) => {
        if (parcel.disabled) return;
        parcel.disabled = true;
        if (!await rise(track, 0, -100, 1500, 'ease-in')) return;
        if (++index === memories.length) {
            showInvitation(event.detail === 0);
            return;
        }

        // Keep the outgoing label beneath the new one, without copying its IDs.
        previous = sheet.cloneNode(true);
        // The parcel has already left. Keep only the stopped belt under the next sheet.
        previous.querySelector('#parcel').remove();
        previous.removeAttribute('id');
        previous.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
        previous.inert = sheet.inert = true;
        sheet.before(previous);
        render();
        if (!await rise(sheet, 100, 0, 2000, 'ease-in-out')) return;
        previous.remove();
        previous = null;
        sheet.inert = false;
        if ($('archive').hidden) $('stage').focus({preventScroll: true});
    };

    $('peel').addEventListener('pointerdown', (e) => {
        if (!e.isPrimary || e.button !== 0 || peelSettling) return;
        if (!buildPeel()) return;
        e.preventDefault();
        drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: $('paper').clientWidth, y: 0 };
        $('peel').setPointerCapture(e.pointerId);
        $('peel').classList.add('is-peeling');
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
        if (e.detail === 0 || !window.Peel?.supported || reduceMotion.matches) finishPeel(e.detail === 0);
    };
    new ResizeObserver(() => {
        if (peelEffect) disposePeel();
    }).observe($('paper'));

    return function resetBox() {
        motion?.cancel();
        motion = null;
        previous?.remove();
        previous = null;
        sheet.style.removeProperty('transform');
        $('you').getAnimations?.({ subtree: true }).forEach(animation => animation.cancel());
        $('write').inert = false;
        $('you').hidden = true;
        $('work').querySelector('header').inert = $('stage').inert = sheet.inert = false;
        index = 0;
        resetArchive();
        render();
    };
}
