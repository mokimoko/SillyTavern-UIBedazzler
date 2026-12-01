import { getContext } from '../../../../../extensions.js';
import { cleanAvatar, normalizeBannerUrl } from './designUtils.js';
import { characterImageTarget, libraryImage, legacyImage } from './characterImages.js';

/** Only direct character checkboxes grant picker membership; defaults/verses do not broaden it. */
export function getStyleImageCharacters(style, characters) {
    const assigned = new Set((Array.isArray(style?.assignedCharacters) ? style.assignedCharacters : []).map(cleanAvatar));
    const seen = new Set();
    return (characters || []).filter(character => {
        if (!character?.avatar || seen.has(character.avatar) || !assigned.has(cleanAvatar(character.avatar))) return false;
        try { characterImageTarget(character.avatar, 'panel'); } catch { return false; }
        seen.add(character.avatar); return true;
    });
}

/** Old shared uploads have no ownership index; reuse only explicit card references. */
export function getAssignedCharacterImages(avatar) {
    const character = getContext().characters?.find(card => card.avatar === avatar);
    if (!character) return [];
    try {
        const target = characterImageTarget(avatar, 'panel');
        const card = character.json_data ? JSON.parse(character.json_data) : character;
        const design = card?.data?.extensions?.wl_design || {};
        const items = [design.bannerUrl, design.panelImageUrl].map(value => {
            const url = normalizeBannerUrl(value); if (!url) return null;
            const known = legacyImage(url) || libraryImage(url, target);
            if (known) return { ...known, reference: true };
            const parsed = new URL(url, globalThis.location?.href || 'http://localhost/');
            let name = 'Assigned image';
            try { name = decodeURIComponent(parsed.pathname.split('/').pop()) || name; } catch { /* Keep a safe display label. */ }
            return { url, name, folder: 'Assigned image', legacy: false, reference: true };
        }).filter(Boolean);
        return [...new Map(items.map(item => [item.url, item])).values()];
    } catch { return []; }
}
