import { normalizeBannerUrl, serializeCssUrl, cleanAvatar } from '../design/designUtils.js';
import { getContext } from '../../../../../extensions.js';

// Only native drawer shells; expanded editor columns and extension popups stay theme-owned.
export const PANEL_TARGETS = Object.freeze([
    ['presets', 'Presets', 'left-nav-panel'],
    ['api', 'API connections', 'rm_api_block'],
    ['formatting', 'Advanced formatting', 'AdvancedFormatting'],
    ['worldInfo', 'World Info', 'WorldInfo'],
    ['settings', 'User settings', 'user-settings-block'],
    ['backgrounds', 'Backgrounds', 'Backgrounds'],
    ['extensions', 'Extensions', 'rm_extensions_block'],
    ['personas', 'Persona management', 'PersonaManagement'],
    ['characters', 'Characters', 'right-nav-panel'],
].map(([key, label, id]) => Object.freeze({ key, label, id })));

export const PANEL_BACKGROUND_DEFAULTS = Object.freeze({
    mode: 'theme', image: '', fit: 'cover', positionX: 50, positionY: 50,
    tint: '#000000', tintOpacity: 0.35, attachment: 'scroll', panels: {},
});
const number = (value, min, max, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
};
let cachedAvatar = null, cachedRaw = null, cachedImage = '';

export function normalizePanelBackground(value) {
    const p = value && typeof value === 'object' ? value : {};
    return {
        mode: p.mode === 'custom' ? 'custom' : 'theme',
        image: normalizeBannerUrl(p.image),
        fit: ['cover', 'contain', 'auto'].includes(p.fit) ? p.fit : 'cover',
        positionX: number(p.positionX, 0, 100, 50), positionY: number(p.positionY, 0, 100, 50),
        tint: /^#[0-9a-f]{6}$/i.test(p.tint || '') ? p.tint : '#000000',
        tintOpacity: number(p.tintOpacity, 0, 1, 0.35),
        attachment: p.attachment === 'fixed' ? 'fixed' : 'scroll',
        panels: Object.fromEntries(PANEL_TARGETS.map(({ key }) => [key, {
            enabled: p.panels?.[key]?.enabled !== false,
            image: normalizeBannerUrl(p.panels?.[key]?.image),
        }])),
    };
}

/** Read by the stable appearance anchor, never by the drawer selection or persona. */
export function getCharacterPanelImage(avatar) {
    if (!avatar) return '';
    const character = getContext().characters?.find(c => cleanAvatar(c.avatar) === avatar);
    const raw = character?.json_data;
    if (typeof raw === 'string' && avatar === cachedAvatar && raw === cachedRaw) return cachedImage;
    try {
        const card = raw ? JSON.parse(raw) : character;
        const image = normalizeBannerUrl(card?.data?.extensions?.wl_design?.panelImageUrl);
        if (typeof raw === 'string') { cachedAvatar = avatar; cachedRaw = raw; cachedImage = image; }
        return image;
    } catch { return ''; }
}

export function buildPanelBackgroundCSS(value, characterImage = '') {
    const p = normalizePanelBackground(value);
    if (p.mode !== 'custom') return '';
    const override = normalizeBannerUrl(characterImage);
    const rgb = [1, 3, 5].map(i => parseInt(p.tint.slice(i, i + 2), 16));
    const tint = `rgba(${rgb.join(', ')}, ${p.tintOpacity})`;
    return PANEL_TARGETS.flatMap(({ key, id }) => {
        const panel = p.panels[key];
        const image = override || panel.image || p.image;
        if (!panel.enabled || !image) return [];
        // Keep the existing background-color underneath, and leave content opacity,
        // blur, borders, sizing, layout and all child surfaces untouched.
        return [`#${id}.drawer-content {
    background-image: linear-gradient(${tint}, ${tint}), ${serializeCssUrl(image)} !important;
    background-size: auto, ${p.fit} !important;
    background-position: center, ${p.positionX}% ${p.positionY}% !important;
    background-repeat: no-repeat !important;
    background-attachment: ${p.attachment} !important;
}`];
    }).join('\n\n');
}
