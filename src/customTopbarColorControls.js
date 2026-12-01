// Color controls shared by the individual editors and the current-set actions.
import { customIconRendering, normalizeCustomIconColor } from './customIconColors.js';
import { CUSTOM_TOPBAR_SLOTS, getCustomTopbarSet, setCustomTopbarColors } from './customTopbarIcons.js';

export function renderIconColorControls(entry) {
    const { render, color } = customIconRendering(entry);
    const mode = render === 'original' ? 'original' : color ? 'custom' : 'tint';
    return `<label>
        <span>Rendering</span>
        <select class="text_pole bd-ci-render">
            <option value="tint" ${mode === 'tint' ? 'selected' : ''}>Theme color</option>
            <option value="custom" ${mode === 'custom' ? 'selected' : ''}>Custom color</option>
            <option value="original" ${mode === 'original' ? 'selected' : ''}>Original colors</option>
        </select>
    </label>
    <label class="bd-ci-color-field" ${mode !== 'custom' ? 'hidden' : ''}>
        <span>Color</span>
        <input type="color" class="bd-ci-color" value="${color || '#ffffff'}">
    </label>`;
}

export function readIconRendering(card) {
    const mode = card.querySelector('.bd-ci-render')?.value;
    return customIconRendering({
        render: mode === 'original' ? 'original' : 'tint',
        color: mode === 'custom' ? card.querySelector('.bd-ci-color')?.value : undefined,
    });
}

export function syncIconColorControls(card, entry) {
    const { render, color } = customIconRendering(entry);
    card.querySelector('.bd-ci-render').value = render === 'original' ? 'original' : color ? 'custom' : 'tint';
    if (color) card.querySelector('.bd-ci-color').value = color;
    updateIconColorVisibility(card);
}

export function updateIconColorVisibility(card) {
    card.querySelector('.bd-ci-color-field').hidden = card.querySelector('.bd-ci-render').value !== 'custom';
}

export function renderBulkIconColors(set) {
    const color = Object.values(set.slots).map(entry => normalizeCustomIconColor(entry?.color)).find(Boolean) || '#ffffff';
    return `<div class="bd-ci-bulk-colors" role="group" aria-label="Color all customized icons in this set">
        <div class="bd-ci-bulk-copy"><strong>All customized icons in this set</strong><small>Applies to saved icons, including search results hidden below.</small></div>
        <div class="bd-ci-bulk-actions">
            <button type="button" class="menu_button bd-ci-theme-all"><i class="fa-solid fa-palette"></i> Use theme color</button>
            <label class="bd-ci-bulk-swatch"><span class="bd-ci-color-label">Custom color</span><input type="color" class="bd-ci-bulk-color" value="${color}" aria-label="Custom color for this set's icons"></label>
            <button type="button" class="menu_button bd-ci-custom-all">Apply custom color</button>
        </div>
        <div class="bd-ci-bulk-status" role="status" aria-live="polite"></div>
    </div>`;
}

export function refreshBulkIconColors(container, setId) {
    const set = getCustomTopbarSet(setId);
    const hasIcons = CUSTOM_TOPBAR_SLOTS.some(slot => set?.slots?.[slot.id]);
    container.querySelectorAll('.bd-ci-theme-all, .bd-ci-custom-all').forEach(button => { button.disabled = !hasIcons; });
}

export function wireBulkIconColors(container, setId, updateCardState) {
    const apply = color => {
        const count = setCustomTopbarColors(setId, color);
        const status = container.querySelector('.bd-ci-bulk-status');
        if (count === false) {
            status.textContent = 'Could not apply that color. Select a valid color and try again.';
            return;
        }
        const set = getCustomTopbarSet(setId);
        container.querySelectorAll('.bd-ci-card').forEach(card => {
            const entry = set?.slots?.[card.dataset.slot];
            if (!entry) return;
            // Keep source text drafts, search, and expanded cards intact.
            syncIconColorControls(card, entry);
            updateCardState(card, entry);
        });
        status.textContent = count ? `${count} icon${count === 1 ? '' : 's'} changed to ${color ? 'custom' : 'theme'} color.` : 'Saved icons already use this color.';
    };
    container.querySelector('.bd-ci-theme-all')?.addEventListener('click', () => apply(''));
    container.querySelector('.bd-ci-custom-all')?.addEventListener('click', () => apply(container.querySelector('.bd-ci-bulk-color').value));
    refreshBulkIconColors(container, setId);
}
