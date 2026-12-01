import { PANEL_TARGETS, normalizePanelBackground, buildPanelBackgroundCSS } from './panelBackground.js';
import { chooseCharacterImage } from '../design/imageLibraryPicker.js';
import { normalizeBannerUrl, cleanAvatar } from '../design/designUtils.js';
import { getAppearanceAvatar } from './chatScope.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const options = (values, active) => Object.entries(values).map(([value, label]) => `<option value="${value}"${value === active ? ' selected' : ''}>${label}</option>`).join('');

export function renderPanelBackgroundEditor(value) {
    const p = normalizePanelBackground(value);
    const imageField = (label, key, url) => `<label>${label}<input type="text" class="text_pole" data-panel-image="${key}" value="${esc(url)}" placeholder="Use shared image or paste an image URL"></label>
        <button type="button" class="menu_button" data-panel-browse="${key}">Choose image…</button>`;
    return `<div data-panel-editor class="wl-cdm-panel-background-editor">
        <label>Panel backgrounds <select data-panel-setting="mode">${options({ theme: 'Use theme', custom: 'Custom images' }, p.mode)}</select></label>
        <div data-panel-custom${p.mode === 'custom' ? '' : ' hidden'}>
            ${imageField('Shared image', 'shared', p.image)}
            <div class="wl-cdm-field-hint">Choose image shows libraries and assigned images only for characters checked for this style. Uploads go into the selected character’s library.</div>
            <label>Fit <select data-panel-setting="fit">${options({ cover: 'Cover panel', contain: 'Contain image', auto: 'Original size' }, p.fit)}</select></label>
            <label>Attachment <select data-panel-setting="attachment">${options({ scroll: 'Fit to panel', fixed: 'Fixed to screen' }, p.attachment)}</select></label>
            <label>Horizontal position <input data-panel-setting="positionX" type="range" min="0" max="100" value="${p.positionX}"><output>${p.positionX}%</output></label>
            <label>Vertical position <input data-panel-setting="positionY" type="range" min="0" max="100" value="${p.positionY}"><output>${p.positionY}%</output></label>
            <label>Tint <input data-panel-setting="tint" type="color" value="${p.tint}"></label>
            <label>Tint opacity <input data-panel-setting="tintOpacity" type="range" min="0" max="1" step="0.05" value="${p.tintOpacity}"><output>${p.tintOpacity}</output></label>
            <p class="wl-cdm-field-hint">Character Design can replace only the image on enabled panels, including panel-specific images. Tint, fit and position remain controlled here.</p>
            ${PANEL_TARGETS.map(({ key, label }) => `<details><summary><label><input type="checkbox" data-panel-enabled="${key}"${p.panels[key].enabled ? ' checked' : ''}> ${label}</label></summary>
                ${imageField('Panel-specific image (optional)', key, p.panels[key].image)}</details>`).join('')}
            <p>Preview the shared image or a panel-specific image:</p><select data-panel-preview-choice>${PANEL_TARGETS.map(({ key, label }) => `<option value="${key}">${label}</option>`).join('')}</select>
            <div data-panel-preview-host></div>
            <p class="wl-cdm-field-hint">Preview uses this style only. Theme colors below are illustrative. Image URLs in style packs are references; local image bytes are not included. Card exports also exclude sibling library files.</p>
        </div></div>`;
}

export function wirePanelBackgroundEditor(container, { getValue, getCharacters = () => [], save, refresh, isCurrent }) {
    const root = container.querySelector('[data-panel-editor]'); if (!root) return;
    let revision = 0;
    const alive = () => root.isConnected && isCurrent();
    const host = root.querySelector('[data-panel-preview-host]'), shadow = host.attachShadow({ mode: 'open' });
    const sheet = document.createElement('style'), sample = document.createElement('div'); sample.className = 'drawer-content';
    sample.innerHTML = '<strong>Native panel preview</strong><p>Text stays at full opacity.</p><button type="button">Example control</button><p>Scroll this sample to check image attachment.</p><div style="height:180px"></div><p>End of panel</p>';
    shadow.append(sheet, sample);
    function preview() {
        const key = root.querySelector('[data-panel-preview-choice]').value;
        const target = PANEL_TARGETS.find(t => t.key === key); sample.id = target.id;
        sheet.textContent = '.drawer-content{height:210px;overflow:auto;padding:16px;background-color:var(--SmartThemeBlurTintColor,#24242c);color:var(--SmartThemeBodyColor,#eee);border:1px solid currentColor;border-radius:8px;margin-top:8px}button{font:inherit}' + buildPanelBackgroundCSS(getValue());
    }
    function commit(next) { if (!alive()) return; revision++; save(next); refresh(); preview(); }
    root.querySelectorAll('[data-panel-setting]').forEach(input => input.addEventListener(input.type === 'range' || input.type === 'color' ? 'input' : 'change', () => {
        const p = normalizePanelBackground(getValue());
        p[input.dataset.panelSetting] = input.type === 'range' ? Number(input.value) : input.value;
        const output = input.parentElement.querySelector('output'); if (output) output.textContent = input.value + (input.max === '100' ? '%' : '');
        root.querySelector('[data-panel-custom]').hidden = p.mode !== 'custom'; commit(p);
    }));
    root.querySelectorAll('[data-panel-enabled]').forEach(input => input.addEventListener('change', () => {
        const p = normalizePanelBackground(getValue()); p.panels[input.dataset.panelEnabled].enabled = input.checked; commit(p);
    }));
    const applyImage = (key, url) => {
        const p = normalizePanelBackground(getValue());
        if (key === 'shared') p.image = url; else p.panels[key].image = url;
        commit(p); root.querySelector(`[data-panel-image="${key}"]`).value = url;
    };
    root.querySelectorAll('[data-panel-image]').forEach(input => input.addEventListener('change', () => {
        const url = normalizeBannerUrl(input.value);
        if (input.value.trim() && !url) { input.setCustomValidity('Use an http(s) or relative image URL.'); input.reportValidity(); return; }
        input.setCustomValidity(''); applyImage(input.dataset.panelImage, url);
    }));
    root.querySelectorAll('[data-panel-image]').forEach(input => input.addEventListener('input', () => { revision++; input.setCustomValidity(''); }));
    root.querySelectorAll('[data-panel-browse]').forEach(button => button.addEventListener('click', async () => {
        const characters = getCharacters(), appearance = getAppearanceAvatar();
        const avatar = characters.find(char => cleanAvatar(char.avatar) === appearance)?.avatar || characters[0]?.avatar || '';
        const membership = () => JSON.stringify(getCharacters().map(char => char.avatar).sort());
        const token = ++revision, snapshot = JSON.stringify(getValue()), scopeSnapshot = membership();
        const guard = () => alive() && token === revision && JSON.stringify(getValue()) === snapshot && membership() === scopeSnapshot;
        try {
            const url = await chooseCharacterImage({
                avatar, role: 'panel', characters, allowOwnerSelection: true, isCurrent: guard,
                emptyScopeMessage: 'No characters are checked for this style. Check a character in Assignments, then reopen this picker. Existing image settings are kept.',
            });
            if (url && guard()) applyImage(button.dataset.panelBrowse, url);
        }
        catch (error) { globalThis.toastr?.error(error.message, 'Panel images'); }
    }));
    root.querySelector('[data-panel-preview-choice]').addEventListener('change', preview); preview();
}
