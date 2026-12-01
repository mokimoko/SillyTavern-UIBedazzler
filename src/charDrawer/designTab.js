// src/charDrawer/designTab.js
// Design tab UI and logic — per-character color styling, banner images, avatar color extraction
//
// Colors stored in character card extensions (Marinara-compatible paths):
//   data.extensions.nameColor, dialogueColor, boxColor
// Banner config namespaced under:
//   data.extensions.wl_design.bannerMode, bannerUrl, bannerPosition
//
// CSS injected via <style id="wl-char-design-styles"> targeting avatar IDs.
// Live preview updates CSS on every picker change.

import { panelImageControls, wireCharacterPanelImage } from './panelImageControls.js';
import { attachDesignVisibility } from '../design/designVisibility.js';
import { chooseCharacterImage } from '../design/imageLibraryPicker.js';
import { refreshChatDesignCSSDebounced } from '../chatDesign/index.js';
import { getContext } from '../../../../../extensions.js';
import { getDesignData, updateCharExtensions } from './storage.js';
import {
    hexToRgb, rgbToHex, parseRgba,
    extractColorsFromImage,
    cleanAvatar, escapeCSSName, injectStyleElement, clearStyleElement,
    normalizeBannerUrl, serializeCssUrl,
} from '../design/designUtils.js';
import { getCharacterAvatarUrl } from '../hostAdapter.js';
import { startAvatarStamping, stopAvatarStamping } from '../chatDesign/avatarStamp.js';
import {
    buildDesignEffectsCSS, buildSolidTextDeclarations, dialogueColorCSS, hasDesignEffects, normalizeDesignEffects,
    migrateSharedGradientBases, renderNameColorCard, renderSharedGradientCard, wireDesignEffects,
} from '../design/designEffects.js';

const log = () => {};

const STYLE_ELEMENT_ID = 'wl-char-design-styles';
let liveCssFrame = null;
let queuedLiveDesign = null;
let queuedLiveAvatar = null;

function clamp(value, min, max, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function normalizeHexColor(value) {
    const raw = String(value || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(raw)) {
        return `#${raw.slice(1).split('').map(char => char + char).join('')}`.toLowerCase();
    }
    return null;
}

function normalizeBoxColor(value) {
    const hex = normalizeHexColor(value);
    if (hex) {
        const rgb = hexToRgb(hex);
        return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.5)`;
    }
    const parsed = parseRgba(String(value || ''));
    if (!parsed || ![parsed.r, parsed.g, parsed.b, parsed.a].every(Number.isFinite)) return null;
    const r = Math.round(clamp(parsed.r, 0, 255, 0));
    const g = Math.round(clamp(parsed.g, 0, 255, 0));
    const b = Math.round(clamp(parsed.b, 0, 255, 0));
    const a = clamp(parsed.a, 0, 1, 1);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function normalizeDesign(design) {
    const bannerMode = design?.bannerMode === 'avatar' || design?.bannerMode === 'custom'
        ? design.bannerMode
        : null;
    return {
        nameColor: normalizeHexColor(design?.nameColor),
        dialogueColor: normalizeHexColor(design?.dialogueColor),
        boxColor: normalizeBoxColor(design?.boxColor),
        ...normalizeDesignEffects(design),
        bannerMode,
        panelImageUrl: normalizeBannerUrl(design?.panelImageUrl),
        bannerUrl: normalizeBannerUrl(design?.bannerUrl),
        bannerPosition: Math.round(clamp(design?.bannerPosition, 0, 100, 25)),
    };
}

function scheduleLiveCSSRebuild(design, avatar) {
    queuedLiveDesign = design;
    queuedLiveAvatar = avatar;
    if (liveCssFrame != null) return;
    liveCssFrame = requestAnimationFrame(() => {
        liveCssFrame = null;
        const nextDesign = queuedLiveDesign;
        const nextAvatar = queuedLiveAvatar;
        queuedLiveDesign = null;
        queuedLiveAvatar = null;
        rebuildLiveCSS(nextDesign, nextAvatar);
    });
}

/** Update one character's cached Design CSS without reparsing every card. */
export function updateCharacterDesignPreview(design, avatar) {
    scheduleLiveCSSRebuild(normalizeDesign(design), avatar);
}

// ============================================================
// Design Data Cache
// ============================================================

/**
 * Cache of extracted design data from character cards.
 * Map<avatar, { name: string, design: object }>
 *
 * Populated once by buildDesignCache() on CHAT_CHANGED / feature enable.
 * Updated for individual characters during live editing (rebuildLiveCSS).
 * Avoids JSON.parse on every character for every CSS rebuild — the parse
 * loop was the #2 performance issue, firing on every slider tick.
 */
let designCache = null;

/**
 * Rebuild the design cache from all loaded characters.
 * Parses json_data once per character — the expensive operation
 * that we cache to avoid repeating on every rebuildLiveCSS() call.
 */
function buildDesignCache() {
    const context = getContext();
    const chars = context.characters || [];
    designCache = new Map();

    for (const char of chars) {
        if (!char?.json_data) continue;

        const raw = char.json_data;
        // Quick substring check before expensive parse
        if (!raw.includes('nameColor') && !raw.includes('dialogueColor') &&
            !raw.includes('boxColor') && !raw.includes('bannerMode') && !raw.includes('panelImageUrl') &&
            !raw.includes('nameGradient') && !raw.includes('dialogueGradient') &&
            !raw.includes('boxGradient') &&
            !raw.includes('nameOutlineWidth') && !raw.includes('dialogueOutlineWidth')) {
            continue;
        }

        try {
            const cardData = JSON.parse(raw);
            const ext = cardData?.data?.extensions || {};
            const wld = ext.wl_design || {};
            const design = {
                nameColor: ext.nameColor || null,
                dialogueColor: ext.dialogueColor || null,
                boxColor: ext.boxColor || null,
                nameGradient: wld.nameGradient || null,
                dialogueGradient: wld.dialogueGradient || null,
                boxGradient: wld.boxGradient || null,
                nameOutlineColor: wld.nameOutlineColor || null,
                nameOutlineWidth: wld.nameOutlineWidth ?? null,
                dialogueOutlineColor: wld.dialogueOutlineColor || null,
                dialogueOutlineWidth: wld.dialogueOutlineWidth ?? null,
                panelImageUrl: normalizeBannerUrl(wld.panelImageUrl),
                bannerMode: wld.bannerMode || null,
                bannerUrl: wld.bannerUrl || null,
                bannerPosition: wld.bannerPosition ?? 25,
            };

            if (design.nameColor || design.dialogueColor || design.boxColor ||
                design.bannerMode || design.panelImageUrl || hasDesignEffects(design)) {
                designCache.set(char.avatar, { name: char.name, design });
            }
        } catch (e) {
            // Skip unparseable characters
        }
    }

    log(`Design cache built: ${designCache.size} styled character(s)`);
    return designCache;
}

/**
 * Invalidate the design cache.
 * Call when the character list may have changed outside of the normal
 * CHAT_CHANGED → injectDesignCSS flow.
 */
export function invalidateDesignCache() {
    designCache = null;
}

// ============================================================
// Design Tab UI
// ============================================================

/**
 * Render the Design tab content into the given pane element.
 * @param {HTMLElement} pane
 */
export function renderDesignTab(pane) {
    if (!pane) return;

    const storedDesign = getDesignData();
    const migration = migrateSharedGradientBases(storedDesign);
    if (Object.keys(migration.updates).length) {
        const updates = {};
        for (const [key, value] of Object.entries(migration.updates)) {
            updates[key.endsWith('Gradient') ? `wl_design.${key}` : key] = value;
        }
        updateCharExtensions(updates);
    }
    const design = normalizeDesign(migration.design);
    const liveDesign = { ...design };
    const renderContext = getContext();
    const editAvatar = renderContext.characters?.[renderContext.characterId]?.avatar || null;
    const renderToken = {}; pane._bdDesignRender = renderToken;
    let bannerRevision = 0;
    const isStillCurrent = () => {
        const context = getContext();
        return pane.isConnected && pane._bdDesignRender === renderToken && context.characters?.[context.characterId]?.avatar === editAvatar;
    };
    const schedulePreview = () => scheduleLiveCSSRebuild(liveDesign, editAvatar);
    // Box color is stored as rgba; extract hex + alpha for the two controls
    const boxParsed = parseRgba(design.boxColor);
    const boxHex = boxParsed ? rgbToHex(boxParsed.r, boxParsed.g, boxParsed.b) : '#4a4441';
    const boxOpacity = boxParsed ? boxParsed.a : 0.5;
    const bannerPos = design.bannerPosition ?? 25;
    const effects = normalizeDesignEffects(design);

    pane.innerHTML = `
        <div class="wl-cd-design">
            <div class="wl-cd-design-section">
                <div class="wl-cd-design-section-title">
                    <i class="fa-solid fa-droplet"></i> Colors
                </div>

                <div class="wl-cd-color-grid">
                    ${renderNameColorCard({
                        baseId: 'wl-cd-name-color', baseColor: design.nameColor || '#cccccc',
                        enabled: !!design.nameGradient,
                        end: effects.nameGradient?.end || '#b48ead',
                        angle: effects.nameGradient?.angle ?? 90,
                        outlineColor: effects.nameOutlineColor,
                        outlineWidth: effects.nameOutlineWidth,
                    })}

                    ${renderSharedGradientCard({
                        key: 'dialogueGradient', title: 'Dialogue', enabled: !!design.dialogueGradient,
                        baseId: 'wl-cd-dialogue-color', baseColor: design.dialogueColor || '#cccccc',
                        end: effects.dialogueGradient?.end || '#b48ead',
                        angle: effects.dialogueGradient?.angle ?? 90,
                        outline: {
                            target: 'dialogue', color: effects.dialogueOutlineColor,
                            width: effects.dialogueOutlineWidth, max: 2,
                        },
                    })}

                    ${renderSharedGradientCard({
                        key: 'boxGradient', title: 'Message Background', enabled: !!design.boxGradient,
                        baseId: 'wl-cd-box-color', baseColor: boxHex,
                        end: effects.boxGradient?.end || '#252035',
                        angle: effects.boxGradient?.angle ?? 135,
                        footer: `<div class="wl-cd-card-detail wl-cd-effect-field wl-cd-effect-field-range"><label>Opacity</label><div class="wl-cd-color-input-wrap"><input type="range" id="wl-cd-box-opacity" min="0" max="1" step="0.05" value="${boxOpacity}"><span class="wl-cd-opacity-label">${Math.round(boxOpacity * 100)}%</span></div></div>`,
                    })}
                </div>

                <div class="wl-cd-color-actions">
                    <button id="wl-cd-extract-colors" class="menu_button" title="Extract dominant colors from the character's avatar">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> Extract from Avatar
                    </button>
                </div>
            </div>

            <div class="wl-cd-design-section">
                <div class="wl-cd-design-section-title">
                    <i class="fa-solid fa-panorama"></i> Banner
                </div>

                <div class="wl-cd-banner-mode">
                    <label>
                        <input type="radio" name="wl-cd-banner-mode" value="" />
                        None
                    </label>
                    <label>
                        <input type="radio" name="wl-cd-banner-mode" value="avatar" />
                        Use Avatar
                    </label>
                    <label>
                        <input type="radio" name="wl-cd-banner-mode" value="custom" />
                        Custom Image
                    </label>
                </div>

                <div id="wl-cd-banner-custom-row" style="display:none">
                    <div class="wl-cd-banner-custom-controls">
                        <button id="wl-cd-banner-upload" class="menu_button">
                            <i class="fa-solid fa-images"></i> Choose / upload image…
                        </button>
                        <span class="wl-cd-banner-or">or</span>
                        <input type="text" id="wl-cd-banner-url" class="text_pole" placeholder="Paste image URL" />
                    </div>
                </div>

                <div id="wl-cd-banner-position-row" style="display:none">
                    <label>Vertical Position</label>
                    <div class="wl-cd-position-wrap">
                        <span class="wl-cd-pos-label-edge">Top</span>
                        <input type="range" id="wl-cd-banner-position" min="0" max="100" step="1" value="25" />
                        <span class="wl-cd-pos-label-edge">Bottom</span>
                        <span class="wl-cd-pos-value">25%</span>
                    </div>
                </div>
            </div>

            ${panelImageControls}
            <div class="wl-cd-design-footer">
                <button id="wl-cd-reset-design" class="menu_button wl-cd-reset-btn" title="Clear all design settings and revert to theme defaults">
                    <i class="fa-solid fa-rotate-left"></i> Reset to Default
                </button>
            </div>
        </div>
    `;

    attachDesignVisibility(pane, { label: 'character', isCurrent: isStillCurrent });
    wireCharacterPanelImage(pane, {
        avatar: editAvatar, value: design.panelImageUrl, isCurrent: isStillCurrent,
        save: value => {
            liveDesign.panelImageUrl = value;
            updateCharExtensions({ 'wl_design.panelImageUrl': value });
            schedulePreview(); refreshChatDesignCSSDebounced();
        },
    });
    // --- Wire up event handlers ---

    const nameColorInput = pane.querySelector('#wl-cd-name-color');
    const dialogueColorInput = pane.querySelector('#wl-cd-dialogue-color');
    const boxColorInput = pane.querySelector('#wl-cd-box-color');
    const boxOpacityInput = pane.querySelector('#wl-cd-box-opacity');

    nameColorInput.value = design.nameColor || '#cccccc';
    dialogueColorInput.value = design.dialogueColor || '#cccccc';
    boxColorInput.value = boxHex;
    boxOpacityInput.value = String(boxOpacity);
    pane.querySelector('.wl-cd-opacity-label').textContent = `${Math.round(boxOpacity * 100)}%`;

    wireDesignEffects(pane, updates => {
        Object.assign(liveDesign, updates);
        const stored = {};
        for (const [key, value] of Object.entries(updates)) stored[`wl_design.${key}`] = value;
        updateCharExtensions(stored);
        schedulePreview();
    }, isStillCurrent);

    const selectedMode = design.bannerMode || '';
    const selectedRadio = pane.querySelector(`input[name="wl-cd-banner-mode"][value="${selectedMode}"]`);
    if (selectedRadio) {
        selectedRadio.checked = true;
        selectedRadio.closest('label')?.classList.add('wl-cd-radio-active');
    }
    pane.querySelector('#wl-cd-banner-custom-row').style.display = selectedMode === 'custom' ? '' : 'none';
    pane.querySelector('#wl-cd-banner-position-row').style.display = selectedMode ? '' : 'none';
    pane.querySelector('#wl-cd-banner-url').value = design.bannerUrl;
    pane.querySelector('#wl-cd-banner-position').value = String(bannerPos);
    pane.querySelector('.wl-cd-pos-value').textContent = `${bannerPos}%`;

    // Name color
    nameColorInput?.addEventListener('input', () => {
        const val = nameColorInput.value;
        liveDesign.nameColor = val;
        updateCharExtensions({ nameColor: val });
        schedulePreview();
    });

    // Dialogue color
    dialogueColorInput?.addEventListener('input', () => {
        const val = dialogueColorInput.value;
        liveDesign.dialogueColor = val;
        updateCharExtensions({ dialogueColor: val });
        schedulePreview();
    });

    // Box color + opacity
    const syncBoxColor = () => {
        const hex = boxColorInput.value;
        const opacity = parseFloat(boxOpacityInput.value);
        const rgb = hexToRgb(hex);
        pane.querySelector('.wl-cd-opacity-label').textContent = `${Math.round(opacity * 100)}%`;
        liveDesign.boxColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${opacity})`;
        updateCharExtensions({ boxColor: liveDesign.boxColor });
        schedulePreview();
    };
    boxColorInput?.addEventListener('input', syncBoxColor);
    boxOpacityInput?.addEventListener('input', syncBoxColor);

    // Extract from Avatar
    pane.querySelector('#wl-cd-extract-colors')?.addEventListener('click', async () => {
        const avatar = $('#avatar_url_pole').val();
        if (!avatar) {
            toastr.warning('No avatar set for this character.', 'Design');
            return;
        }

        const btn = pane.querySelector('#wl-cd-extract-colors');
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Extracting...';

        try {
            const imgSrc = getCharacterAvatarUrl(avatar, getContext());
            const [nameColor, dialogueColor, boxColor] = await extractColorsFromImage(imgSrc);
            if (!isStillCurrent()) return;

            updateCharExtensions({ nameColor, dialogueColor, boxColor });
            Object.assign(liveDesign, normalizeDesign({ ...liveDesign, nameColor, dialogueColor, boxColor }));

            // Update UI
            nameColorInput.value = nameColor;
            nameColorInput.parentElement.querySelector('[data-wl-color-hex]').value = nameColor;
            dialogueColorInput.value = dialogueColor;
            dialogueColorInput.parentElement.querySelector('[data-wl-color-hex]').value = dialogueColor;
            const bparsed = parseRgba(boxColor);
            boxColorInput.value = bparsed ? rgbToHex(bparsed.r, bparsed.g, bparsed.b) : '#4a4441';
            boxColorInput.parentElement.querySelector('[data-wl-color-hex]').value = boxColorInput.value;
            if (boxOpacityInput) {
                boxOpacityInput.value = bparsed ? bparsed.a : 0.5;
                pane.querySelector('.wl-cd-opacity-label').textContent = `${Math.round((bparsed?.a ?? 0.5) * 100)}%`;
            }

            schedulePreview();
            toastr.success('Colors extracted from avatar.', 'Design');
        } catch (err) {
            log('Color extraction failed:', err);
            toastr.error('Could not extract colors from avatar.', 'Design');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Extract from Avatar';
        }
    });

    // Banner mode radio
    pane.querySelectorAll('input[name="wl-cd-banner-mode"]').forEach(radio => {
        radio.addEventListener('change', () => {
            bannerRevision++;
            const mode = radio.value || null;
            liveDesign.bannerMode = mode;
            pane.querySelector('#wl-cd-banner-custom-row').style.display = mode === 'custom' ? '' : 'none';
            pane.querySelector('#wl-cd-banner-position-row').style.display = mode ? '' : 'none';

            pane.querySelectorAll('.wl-cd-banner-mode label').forEach(l => l.classList.remove('wl-cd-radio-active'));
            radio.closest('label')?.classList.add('wl-cd-radio-active');

            updateCharExtensions({ 'wl_design.bannerMode': mode });
            schedulePreview();
        });
    });

    // Banner custom URL
    pane.querySelector('#wl-cd-banner-url')?.addEventListener('change', function () {
        bannerRevision++;
        const raw = this.value.trim();
        const safeUrl = normalizeBannerUrl(raw);
        if (raw && !safeUrl) {
            toastr.warning('Use an http(s) or relative image URL.', 'Design');
        }
        this.value = safeUrl;
        liveDesign.bannerUrl = safeUrl;
        updateCharExtensions({ 'wl_design.bannerUrl': safeUrl || null });
        schedulePreview();
    });

    // Library operations never assign until the user explicitly selects an image.
    pane.querySelector('#wl-cd-banner-url')?.addEventListener('input', () => { bannerRevision++; });
    pane.querySelector('#wl-cd-banner-upload')?.addEventListener('click', async () => {
        const token = ++bannerRevision;
        const guard = () => isStillCurrent() && bannerRevision === token && liveDesign.bannerMode === 'custom';
        try {
            const url = await chooseCharacterImage({ avatar: editAvatar, role: 'banner', isCurrent: guard });
            if (!url || !guard()) return;
            bannerRevision++;
            updateCharExtensions({ 'wl_design.bannerUrl': url });
            liveDesign.bannerUrl = url;
            pane.querySelector('#wl-cd-banner-url').value = url;
            schedulePreview();
        } catch (error) { toastr.error(error.message, 'Banner images'); }
    });

    // Banner position slider
    const posSlider = pane.querySelector('#wl-cd-banner-position');
    posSlider?.addEventListener('input', () => {
        const val = Math.round(clamp(posSlider.value, 0, 100, 25));
        pane.querySelector('.wl-cd-pos-value').textContent = `${val}%`;
        liveDesign.bannerPosition = val;
        updateCharExtensions({ 'wl_design.bannerPosition': val });
        schedulePreview();
    });

    // Reset
    pane.querySelector('#wl-cd-reset-design')?.addEventListener('click', () => {
        updateCharExtensions({
            nameColor: null,
            dialogueColor: null,
            boxColor: null,
            'wl_design.panelImageUrl': null,
            'wl_design.bannerMode': null,
            'wl_design.bannerUrl': null,
            'wl_design.bannerPosition': null,
            'wl_design.nameGradient': null,
            'wl_design.dialogueGradient': null,
            'wl_design.boxGradient': null,
            'wl_design.nameOutlineColor': null,
            'wl_design.nameOutlineWidth': null,
            'wl_design.dialogueOutlineColor': null,
            'wl_design.dialogueOutlineWidth': null,
        });
        Object.assign(liveDesign, normalizeDesign({}));
        schedulePreview();
        refreshChatDesignCSSDebounced();
        renderDesignTab(pane);
        toastr.info('Design reset to theme defaults.', 'Design');
    });
}

// ============================================================
// CSS Generation & Injection
// ============================================================

/**
 * Rebuild and inject CSS for live preview (all styled characters).
 * Updates only the currently-edited character in the cache —
 * avoids re-parsing all characters' JSON on every slider tick.
 */
function rebuildLiveCSS(designOverride = null, avatarOverride = null) {
    // Update cache for the currently-edited character only.
    // getDesignData() reads from the hidden form field which
    // updateCharExtensions() has already updated.
    const context = getContext();
    const chid = context.characterId;
    const char = avatarOverride
        ? context.characters?.find(candidate => candidate?.avatar === avatarOverride)
        : context.characters?.[chid];
    if (char) {
        const design = normalizeDesign(designOverride || getDesignData());
        if (!designCache) designCache = new Map();

        const hasDesign = design.nameColor || design.dialogueColor ||
                          design.boxColor || design.bannerMode || design.panelImageUrl || hasDesignEffects(design);
        if (hasDesign) {
            designCache.set(char.avatar, { name: char.name, design });
        } else {
            designCache.delete(char.avatar);
        }
    }

    applyDesignCSS(buildAllCharacterCSS());
}

/**
 * Build CSS rules for a single character's design data.
 * @param {object} design
 * @param {string} avatarFile
 * @returns {string}
 */
function buildCharacterCSS(design, avatarFile) {
    if (!avatarFile) return '';

    const safeDesign = normalizeDesign(design);
    const { nameColor, dialogueColor, boxColor, bannerMode, bannerUrl, bannerPosition } = safeDesign;
    const boxRgba = boxColor;
    const hasAnyColor = nameColor || dialogueColor || boxRgba;
    const hasEffects = hasDesignEffects(safeDesign);
    const hasBanner = bannerMode != null;

    if (!hasAnyColor && !hasBanner && !hasEffects) return '';

    const escapedAvatar = escapeCSSName(cleanAvatar(avatarFile));
    // Match Persona Design's role-qualified specificity. Without this,
    // Character Design's banner padding ties with a direct Chat Design rule
    // and loses by source order, while the equivalent persona rule wins.
    const selector = `.mes[data-wl-avatar="${escapedAvatar}"][is_user="false"]`;
    const pos = bannerPosition;
    const rules = [];

    if (dialogueColor) {
        rules.push(`${selector} q { color: ${dialogueColorCSS(dialogueColor)}; }`);
    }
    if (nameColor) {
        rules.push(`#chat ${selector} .name_text {\n    ${buildSolidTextDeclarations(nameColor).join(';\n    ')};\n}`);
    }
    if (boxRgba) {
        rules.push(`#chat ${selector} {\n    background-color: ${boxRgba} !important;\n}`);
    }
    const effectsCSS = buildDesignEffectsCSS(selector, safeDesign);
    if (effectsCSS) rules.push(effectsCSS);

    if (hasBanner) {
        let bannerImageUrl = '';
        if (bannerMode === 'avatar' && avatarFile) {
            bannerImageUrl = getCharacterAvatarUrl(avatarFile, getContext());
        } else if (bannerMode === 'custom' && bannerUrl) {
            bannerImageUrl = bannerUrl;
        }

        if (bannerImageUrl) {
            rules.push(`#chat ${selector} {
    --wl-cdm-banner-image: ${serializeCssUrl(bannerImageUrl)};
    --wl-cdm-banner-position: ${pos}%;
    position: relative !important;
    padding-top: 140px !important;
    overflow: visible !important;
    box-shadow: 0 5px 15px rgba(0,0,0,0.5);
}`);
            rules.push(`#chat ${selector}::before {
    content: "";
    position: absolute;
    top: 0; left: 0;
    width: 100%; height: 140px;
    background: ${serializeCssUrl(bannerImageUrl)} center ${pos}% / cover no-repeat;
    z-index: 1;
    pointer-events: none;
    -webkit-mask-image: linear-gradient(to bottom, rgba(0,0,0,0.8) 30%, transparent 100%);
    mask-image: linear-gradient(to bottom, rgba(0,0,0,0.8) 30%, transparent 100%);
}`);
            rules.push(`${selector} .mes_block,
${selector} .mes_text,
${selector} .ch_name,
${selector} .mesAvatarWrapper {
    position: relative;
    z-index: 3;
}`);
        }
    }

    return rules.join('\n');
}

/**
 * Build CSS for ALL characters that have design data.
 * Reads from the design cache instead of re-parsing every
 * character's json_data string.
 * @returns {string}
 */
function buildAllCharacterCSS() {
    if (!designCache) buildDesignCache();

    const allRules = ['/* WL Character Design */'];

    for (const [avatar, entry] of designCache) {
        const css = buildCharacterCSS(entry.design, avatar);
        if (css) allRules.push(css);
    }

    return allRules.length > 1 ? allRules.join('\n\n') : '';
}

/**
 * Inject design CSS for ALL characters with design data.
 * Called on CHAT_CHANGED and feature enable.
 * Rebuilds the design cache from scratch (character list may have changed).
 */
export function injectDesignCSS() {
    buildDesignCache();
    applyDesignCSS(buildAllCharacterCSS());
}

function applyDesignCSS(css) {
    if (css) {
        startAvatarStamping(null, 'charDesign');
        if (document.getElementById(STYLE_ELEMENT_ID)?.textContent !== css) {
            injectStyleElement(STYLE_ELEMENT_ID, css);
        }
        log('Design CSS injected for all styled characters');
    } else {
        stopAvatarStamping('charDesign');
        clearStyleElement(STYLE_ELEMENT_ID);
    }
}

/**
 * Remove all injected design CSS.
 */
export function removeDesignCSS() {
    if (liveCssFrame != null) cancelAnimationFrame(liveCssFrame);
    liveCssFrame = null;
    queuedLiveDesign = null;
    queuedLiveAvatar = null;
    stopAvatarStamping('charDesign');
    clearStyleElement(STYLE_ELEMENT_ID);
}
