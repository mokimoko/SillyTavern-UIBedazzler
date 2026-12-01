// Persona identity is an explicit index, never a character-folder guess.
import { getContext } from '../../../../../extensions.js';
import { ensureSidecarLoaded, flushSidecar, getSection, scheduleSave } from '../sidecar.js';
import { legacyImage, prepareLibraryRaster, safeImageSegment } from './characterImages.js';
import { normalizeBannerUrl } from './designUtils.js';
import { chooseScopedImage } from './imageLibraryPicker.js';

function validate(avatar) {
    if (!safeImageSegment(avatar) || !/\.[^.]+$/.test(avatar)) throw Error('Choose a persona before opening its image library.');
}
function indexed(avatar) {
    const images = getSection('personaImageLibrary').images?.[avatar];
    return (Array.isArray(images) ? images : []).map(legacyImage).filter(Boolean).map(item => ({ ...item, legacy: false, folder: 'Persona library' }));
}
function assigned(avatar) {
    const design = getContext().extensionSettings?.UIBedazzler?.personaDesigns?.[avatar];
    const url = normalizeBannerUrl(design?.bannerUrl);
    if (!url) return [];
    const known = legacyImage(url);
    if (known) return [{ ...known, reference: true }];
    return [{ url, name: 'Assigned persona image', folder: 'Assigned image', legacy: false, reference: true }];
}
async function upload(file, avatar, role, isCurrent = () => true) {
    validate(avatar);
    if (!isCurrent()) throw Error('The persona changed. No image was uploaded.');
    const blob = await prepareLibraryRaster(file);
    if (!isCurrent()) throw Error('The persona changed. No image was uploaded.');
    const bytes = new Uint8Array(await blob.arrayBuffer()); let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    const filename = 'uibd-persona-' + crypto.randomUUID();
    if (!isCurrent()) throw Error('The persona changed. No image was uploaded.');
    const response = await fetch('/api/images/upload', {
        method: 'POST', headers: getContext().getRequestHeaders(),
        body: JSON.stringify({ image: btoa(binary), format: 'png', filename, ch_name: 'banners' }),
    });
    if (!response.ok) throw Error(`Persona image upload failed (${response.status}). The previous assignment is unchanged.`);
    const item = legacyImage((await response.json()).path);
    if (!item || item.name !== filename + '.png') throw Error('The host returned an unexpected image path. The previous assignment is unchanged.');
    await ensureSidecarLoaded();
    const store = getSection('personaImageLibrary'); store.images ??= {};
    store.images[avatar] = [...new Set([...indexed(avatar).map(image => image.url), item.url])];
    scheduleSave();
    try { await flushSidecar({ strict: true }); }
    catch { throw Error(`Image retained at ${item.url}, but its persona-library entry could not be saved. No assignment was made.`); }
    if (!isCurrent()) throw Error(`Image retained for the original persona at ${item.url}. The persona changed; no assignment was made.`);
    return { ...item, legacy: false, folder: 'Persona library' };
}
const personaLibrary = {
    kind: 'persona', label: 'Persona library', validate, protection: () => '', assigned,
    list: async avatar => { validate(avatar); await ensureSidecarLoaded(); return { items: indexed(avatar), warnings: [] }; },
    upload,
    copy: async (value, avatar, role, current) => {
        const item = legacyImage(value);
        if (!item) throw Error('Only an explicitly assigned local banner can be copied.');
        const response = await fetch(item.url);
        if (!response.ok) throw Error('Could not read the assigned banner.');
        return upload(await response.blob(), avatar, role, current);
    },
    removalTarget: (value, avatar) => {
        validate(avatar);
        const item = legacyImage(value), owned = item && indexed(avatar).find(entry => entry.url === item.url);
        if (!owned) throw Error('This image has no explicit entry in this persona library. Shared legacy files and external images are protected.');
        const others = Object.entries(getSection('personaImageLibrary').images || {}).filter(([owner, urls]) => owner !== avatar
            && Array.isArray(urls) && urls.some(url => legacyImage(url)?.url.toLowerCase() === item.url.toLowerCase()));
        if (others.length) throw Error('This file is shared by another persona library. It cannot be deleted here.');
        return owned;
    },
    afterDelete: async (value, avatar) => {
        const store = getSection('personaImageLibrary');
        if (!Array.isArray(store.images?.[avatar])) return;
        store.images[avatar] = store.images[avatar].filter(url => legacyImage(url)?.url !== value);
        scheduleSave(); await flushSidecar({ strict: true });
    },
};

export function choosePersonaImage({ avatar, isCurrent }) {
    return chooseScopedImage({ avatar, role: 'banner', isCurrent }, personaLibrary);
}
