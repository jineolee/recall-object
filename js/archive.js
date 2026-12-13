// The archive shares the shipping fields with the memory viewer.
export function initArchive($, render) {
    let editing = false;
    $('write').onclick = () => {
        editing = true;
        $('work').classList.add('editing');
        $('sticker').hidden = true;
        $('short').hidden = true;
        $('writing').hidden = false;
        $('writing').disabled = false;
        $('complete').hidden = false;
        $('leave-writing').hidden = false;
        for (const id of ['from-name', 'from-place', 'to-name', 'to-place', 'caption'])
            $(id).disabled = false;
        $('caption').focus();
    };
    $('leave-writing').onclick = () => {
        $('short').hidden = false;
        render();
    };
    $('memory-form').onsubmit = (e) => {
        e.preventDefault();
        if (!editing) return;
        for (const id of ['caption', 'writing']) {
            if (!$(id).value.trim()) {
                $(id).setCustomValidity('Please complete this field.');
                $(id).reportValidity();
                return;
            }
        }
        $('feedback').hidden = false;
        $('feedback').textContent = 'Google Docs is not connected yet. This memory has not been saved.';
    };
    for (const id of ['caption', 'writing']) $(id).oninput = () => $(id).setCustomValidity('');

    return function resetArchive() {
        editing = false;
        $('short').hidden = false;
        for (const id of ['caption', 'writing']) $(id).setCustomValidity('');
        $('work').classList.remove('editing');
        $('memory-form').reset();
        $('writing').hidden = true;
        $('writing').disabled = true;
        $('complete').hidden = true;
        $('feedback').hidden = true;
        $('leave-writing').hidden = true;
        for (const id of ['from-name', 'from-place', 'to-name', 'to-place', 'caption']) $(id).disabled = true;
    };
}
