import { normalizeBannerUrl } from '../design/designUtils.js';
import { chooseCharacterImage } from '../design/imageLibraryPicker.js';
import { getPanelOverrideStatus } from '../chatDesign/panelBackgroundStatus.js';

export const panelImageControls = `<div class="wl-cd-design-section" data-character-panel-image>
    <div class="wl-cd-design-section-title">Panel background image</div>
    <label><input type="radio" name="wl-cd-panel-image-mode" value="theme"> Use General UI image</label>
    <label><input type="radio" name="wl-cd-panel-image-mode" value="custom"> Custom image</label>
    <div data-custom hidden><input type="text" class="text_pole" placeholder="Paste image URL" aria-label="Panel background image URL">
        <button type="button" class="menu_button" data-choose>Choose / upload image…</button></div>
    <button type="button" class="menu_button" data-remove>Remove override</button>
</div>`;

export function wireCharacterPanelImage(pane, { avatar, value, save, isCurrent }) {
    const root = pane.querySelector('[data-character-panel-image]'), input = root.querySelector('input[type=text]');
    let revision = 0;
    const current = () => root.isConnected && isCurrent();
    input.value = normalizeBannerUrl(value);
    function mode(custom) {
        root.querySelector(`[value="${custom ? 'custom' : 'theme'}"]`).checked = true;
        root.querySelector('[data-custom]').hidden = !custom;
    }
    function set(url) {
        if (!current()) return;
        revision++; input.value = url; save(url || null); mode(!!url);
        if (url) {
            const status = getPanelOverrideStatus(avatar);
            if (!status.ready) globalThis.toastr?.warning(status.text, 'Panel image inactive');
        }
    }
    mode(!!input.value);
    root.querySelectorAll('input[type=radio]').forEach(radio => radio.addEventListener('change', () => {
        revision++; mode(radio.value === 'custom');
        if (radio.value === 'theme') set('');
    }));
    input.addEventListener('input', () => { revision++; input.setCustomValidity(''); });
    input.addEventListener('change', () => {
        const url = normalizeBannerUrl(input.value);
        if (input.value.trim() && !url) { input.setCustomValidity('Use an http(s) or relative image URL.'); input.reportValidity(); return; }
        set(url);
    });
    root.querySelector('[data-remove]').addEventListener('click', () => set(''));
    root.querySelector('[data-choose]').addEventListener('click', async () => {
        const token = ++revision, guard = () => current() && token === revision;
        try { const url = await chooseCharacterImage({ avatar, role: 'panel', isCurrent: guard }); if (url && guard()) set(url); }
        catch (error) { globalThis.toastr?.error(error.message, 'Panel images'); }
    });
}
