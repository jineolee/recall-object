import { playParcelIntro } from './intro.js';
import { initBox } from './box.js';

const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let ready;

async function fragment(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(path + ': ' + response.status);
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    return template.content;
}

async function mountWork() {
    const [box, archive] = await Promise.all([fragment('box.html'), fragment('archive.html')]);
    const work = box.querySelector('#work');
    for (const slot of work.querySelectorAll('template[data-archive]')) {
        const source = archive.querySelector('#archive-' + slot.dataset.archive);
        slot.replaceWith(source.content.cloneNode(true));
    }
    $('app').append(work);
    const menu = $('menu'), navigation = $('navigation');
    function setMenu(open) {
        navigation.hidden = $('menu-backdrop').hidden = !open;
        menu.setAttribute('aria-expanded', String(open));
    }
    const closeMenu = () => setMenu(false);
    const resetBox = initBox($, closeMenu);
    menu.onclick = () => setMenu(navigation.hidden);
    $('menu-backdrop').onclick = closeMenu;
    work.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !navigation.hidden) {
            closeMenu();
            menu.focus({preventScroll: true});
        }
    });
    $('restart').onclick = () => {
        resetBox();
        work.hidden = true;
        $('intro').hidden = false;
        $('enter').focus();
    };
    return resetBox;
}

function preloadWork() {
    return ready ??= mountWork().catch(error => {
        console.error('Could not load the memory screens:', error);
        ready = null;
        return null;
    });
}

$('enter').onclick = () => {
    $('intro').hidden = true;
    $('gallery').hidden = false;
    $('gallery').focus();
    preloadWork();
    playParcelIntro($('gallery'), showFirstMemory);
};

async function showFirstMemory() {
    const gallery = $('gallery');
    const resetBox = await preloadWork();
    if (!resetBox) {
        gallery.hidden = true;
        $('intro').hidden = false;
        $('enter').textContent = 'Loading failed. Retry →';
        $('enter').focus();
        return;
    }
    $('enter').textContent = 'Enter →';
    const work = $('work');
    const slide = !reduceMotion.matches && work.animate && gallery.dataset.step === 'opening';
    work.inert = gallery.inert = true;
    work.hidden = false;
    resetBox();
    if (slide) {
        // The logo and white header travel with the sheet; only the UI fades in.
        const controls = [work.querySelector('.brand'), $('menu')];
        controls.forEach(el => el.style.opacity = '0');
        const rise = work.animate([
            { transform: 'translateY(100vh)' },
            { transform: 'translateY(0)' }
        ], { duration: 2000, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' });
        await rise.finished.catch(() => {});
        controls.forEach(el => {
            el.style.removeProperty('opacity');
            el.animate([{opacity:0}, {opacity:1}], {duration:1500, easing:'ease-in-out'});
        });
    }
    gallery.hidden = true;
    work.inert = gallery.inert = false;
    $('stage').focus({preventScroll:true});
}
const url = new URL(location.href); url.search = ''; url.hash = ''; $('address').textContent = url.href;
if (['localhost', '127.0.0.1', ''].includes(location.hostname) || location.protocol === 'file:') { $('local-note').textContent = 'Local preview: use a network-accessible address to open this on your phone.'; }
if (typeof QRCode !== 'undefined') new QRCode($('qr'), { text: url.href, width: 176, height: 176, colorDark: '#2538b6', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
