const endpoint = 'https://script.google.com/macros/s/AKfycbxal1DifNIv_YxpCRvkjl8E8cC0kd5p4EuR8e6hItOlrYtmmasJJvrMunuIRgs_OjcIMg/exec';
const senses = ['Sight', 'Taste', 'Smell', 'Sound', 'Touch'];

async function request(entry) {
    const response = await fetch(endpoint, {
        method: entry ? 'POST' : 'GET',
        body: entry ? JSON.stringify(entry) : undefined,
        credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw Error('Archive unavailable');
    const result = await response.json();
    if (!result.ok) throw Error(result.error);
    return result;
}

function draw(canvas, strokes) {
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = '#2538b6';
    ctx.lineWidth = width / 90;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const stroke of strokes) {
        ctx.beginPath();
        for (const [x, y] of stroke) ctx.lineTo(x * width, y * height);
        if (stroke.length === 1) ctx.lineTo(stroke[0][0] * width + .1, stroke[0][1] * height);
        ctx.stroke();
    }
}

function signature(canvas, clear) {
    const editor = canvas.closest('form');
    const strokes = [];
    let active = null, count = 0;
    function point(e) {
        if (active !== e.pointerId || count >= 2000) return;
        const r = canvas.getBoundingClientRect();
        const clamp = n => Math.max(0, Math.min(1, n));
        strokes.at(-1).push([clamp((e.clientX-r.left)/r.width), clamp((e.clientY-r.top)/r.height)]);
        count++;
        draw(canvas, strokes);
    }
    function endStroke(e) {
        if (e && e.pointerId !== active) return;
        active = null;
        editor.classList.remove('signing');
    }
    // Prevent native panning on touch browsers even when a stroke leaves the pad.
    canvas.addEventListener('touchmove', e => {
        if (e.cancelable) e.preventDefault();
    }, { passive: false });
    canvas.onpointerdown = e => {
        if (!e.isPrimary || e.button !== 0 || strokes.length >= 100 || count >= 2000) return;
        if (active !== null) return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        active = e.pointerId;
        editor.classList.add('signing');
        strokes.push([]);
        clear.hidden = false;
        point(e);
    };
    canvas.onpointermove = point;
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = endStroke;
    window.addEventListener('blur', () => endStroke());
    clear.onclick = () => {
        strokes.length = count = 0;
        endStroke();
        draw(canvas, strokes);
        clear.hidden = true;
    };
    return strokes;
}

function receipt(template, entry) {
    const card = template.content.firstElementChild.cloneNode(true);
    for (const field of card.querySelectorAll('[data-value]')) {
        const key = field.dataset.value;
        if (key === 'id') field.textContent = entry.id.slice(0, 11).toUpperCase();
        else if (key === 'other' && entry.type && entry.type !== 'Other') field.remove();
        else field.textContent = String(entry[key] ?? '').trim() || 'unknown';
    }
    const [year, month, day] = entry.localDate.split('-');
    const [hour, minute] = entry.localTime.split(':');
    const two = value => value.padStart(2, '0');
    const digits = year + two(month) + two(day);
    const time = two(hour) + ':' + two(minute);
    for (const number of [...digits, time]) {
        const cell = document.createElement('span');
        cell.textContent = number;
        card.querySelector('.digits').append(cell);
    }
    for (const type of card.querySelectorAll('.types span'))
        type.classList.toggle('marked', type.textContent === entry.type);
    for (const name of senses) {
        const item = document.createElement('span');
        item.textContent = name;
        item.classList.toggle('marked', entry.sensoryClassification.includes(name));
        card.querySelector('.card-senses div').append(item);
    }
    const canvas = card.querySelector('canvas');
    if (entry.signature?.some(stroke => stroke.length)) draw(canvas, entry.signature);
    else {
        const blank = document.createElement('b');
        blank.textContent = 'unknown';
        canvas.replaceWith(blank);
    }
    return card;
}

function fitCards(records) {
    for (const block of records.querySelectorAll('.receipt b:not([data-value=id])')) {
        block.style.fontSize = '';
        for (let size = 2.1; size >= 1.2 && block.scrollHeight > block.clientHeight + 1; size -= .15)
            block.style.fontSize = size + 'cqw';
    }
}

// Move each printed section independently, crossfading the type instead of rotating it sideways.
async function fold(form, card) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !form.animate) return;
    // Keep the outgoing blocks invisible while the other receipts arrive.
    const options = {duration:1200, delay:400, easing:'cubic-bezier(.65,0,.35,1)', fill:'both'};
    const animations = [];
    for (const source of form.querySelectorAll('[data-block]')) {
        const target = card.querySelector('[data-block="' + source.dataset.block + '"]');
        const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
        const x = a.left+a.width/2-b.left-b.width/2, y = a.top+a.height/2-b.top-b.height/2;
        const shift = (dx,dy,k) => 'translate('+dx+'px,'+dy+'px) scale('+k+')';
        animations.push(source.animate([{opacity:1},{transform:shift(-x,-y,b.width/a.width),opacity:0}],options));
        animations.push(target.animate([{transform:shift(x,y,a.width/b.width),opacity:0},{opacity:1}],options));
    }
    for (const el of form.children) {
        if (!el.dataset.block) animations.push(el.animate([{opacity:1},{opacity:0}],{duration:400,fill:'forwards'}));
    }
    animations.push(form.animate([{backgroundColor:'#e7dace'},{backgroundColor:'transparent'}],{duration:400,fill:'forwards'}));
    animations.push(card.animate([{backgroundColor:'transparent'},{backgroundColor:'#f6f6f6'}],options));
    animations.push(card.querySelector('.postmark').animate([{opacity:0},{opacity:1}],{delay:1200,duration:400,fill:'backwards'}));
    for (const item of Array.from(card.parentNode.children).slice(1,5))
        animations.push(item.animate([{opacity:0,transform:'translateY(45px)'},{opacity:1,transform:'none'}],
            {delay:1600,duration:800,fill:'backwards',easing:'ease-out'}));
    await Promise.all(animations.map(a => a.finished));
    form.hidden = true;
    animations.forEach(a => a.cancel());
}

export function initArchive($, closeMenu) {
    const form = $('editor'), list = $('archive-all'), records = $('records');
    const fields = form.elements;
    const strokes = signature($('drawing'), $('clear-sign'));
    let version = 0, submitting = false;
    for (const name of senses) {
        const label = document.createElement('label'), box = document.createElement('input');
        box.type = 'checkbox';
        box.name = 'sensoryClassification';
        box.value = name;
        label.append(box, name);
        $('choices').append(label);
    }
    form.oninput = () => {
        fields.other.disabled = fields.type.value !== 'Other';
        $('counter').textContent = fields.memoryDescription.value.length + ' / 300';
        $('save-error').hidden = true;
    };
    function show(view) {
        ++version;
        closeMenu();
        $('you').hidden = true;
        $('work').querySelector('header').inert = false;
        $('stage').inert = !!view;
        $('archive').hidden = !view;
        form.hidden = view !== form;
        list.hidden = view !== list;
    }
    function clear() {
        form.reset();
        $('clear-sign').click();
        form.oninput();
        form.scrollTop = 0;
    }
    function display(entries) {
        records.replaceChildren(...entries.map(entry => receipt($('label-card'),entry)));
        $('list-status').textContent = entries.length ? '' : 'No memories yet.';
        $('retry').hidden = true;
        list.scrollTop = 0;
        fitCards(records);
        document.fonts.ready.then(() => { if (!list.hidden) fitCards(records); });
    }
    new ResizeObserver(() => { if (!list.hidden) fitCards(records); }).observe(records);
    async function load() {
        show(list);
        const id = version;
        records.replaceChildren();
        $('list-status').textContent = 'Loading memories…';
        $('retry').hidden = true;
        try {
            const { entries } = await request();
            if (version === id) display(entries);
        } catch {
            if (version !== id) return;
            $('list-status').textContent = 'Could not load the archive.';
            $('retry').hidden = false;
        }
    }
    $('open-all').onclick = $('retry').onclick = load;
    $('open-editor').onclick = $('write').onclick = () => show(form);
    form.onsubmit = async event => {
        event.preventDefault();
        if (submitting || event.submitter !== $('submit-entry')) return;
        const data = new FormData(form);
        const entry = Object.fromEntries(data);
        entry.sensoryClassification = data.getAll('sensoryClassification');
        entry.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        entry.signature = strokes;
        entry.publicConsent = event.submitter.value === 'true';
        function warn(message) {
            $('save-error').textContent = message;
            $('save-error').hidden = false;
        }
        if (!entry.memoryDescription.trim()) return warn('Please describe your memory.');
        if (!entry.sensoryClassification.length) return warn('Select at least one sense.');
        submitting = form.inert = $('menu').disabled = true;
        $('submit-label').textContent = 'Sending…';
        const history = request().catch(() => null);
        let saved;
        try {
            saved = await request(entry);
            const previous = await history;
            show(list);
            display([{...entry,...saved}, ...(previous?.entries || []).filter(item => item.id !== saved.id)]);
            if (!previous) {
                $('list-status').textContent = 'Saved. Reload to see earlier memories.';
                $('retry').hidden = false;
            }
            form.hidden = false;
            list.inert = true;
            await fold(form, records.firstElementChild);
        } catch {
            if (!saved) warn('Could not confirm submission. Check Archive All before trying again.');
            else load();
        } finally {
            if (saved) { form.hidden = true; clear(); }
            submitting = form.inert = list.inert = $('menu').disabled = false;
            $('submit-label').textContent = 'Submit';
        }
    };
    return function resetArchive() {
        show(null);
        clear();
        records.replaceChildren();
    };
}
