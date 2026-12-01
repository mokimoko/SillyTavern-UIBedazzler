import { getContext } from '../../../../../extensions.js';

export const IMAGE_FOLDERS = Object.freeze({ banner: '_banners', panel: '_panel-images' });
// A version string alone cannot distinguish a stale, already-running bridge.
export const REQUIRED_DECORATION_POLICY_VERSION = 1;
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_PIXELS = 32 * 1024 * 1024;
const raster = /\.(png|jpe?g|webp|gif)$/i;
export const safeImageSegment = value => typeof value === 'string' && !!value
    && value !== '.' && value !== '..' && !/[\\/:*?"<>|\x00-\x1f\x7f]/.test(value)
    && !/[. ]$/.test(value) && !/^[ ]/.test(value);
const encode = value => encodeURIComponent(value).replace(/'/g, '%27');

export function characterImageTarget(avatar, role) {
    if (!safeImageSegment(avatar) || !/\.[^.]+$/.test(avatar) || !IMAGE_FOLDERS[role]) {
        throw Error('This character has no supported image-library identity.');
    }
    const stem = avatar.replace(/\.[^.]+$/, '');
    if (!safeImageSegment(stem)) throw Error('Invalid character image folder.');
    return Object.freeze({ avatar, stem, role, folder: IMAGE_FOLDERS[role], name: `${stem}/${IMAGE_FOLDERS[role]}` });
}

export function imageStorageProtection() {
    const bridge = globalThis.window?.CELocalClassifierBridge;
    if (bridge?.decorationFolderPolicyVersion !== REQUIRED_DECORATION_POLICY_VERSION
        || typeof bridge.isDecorationFolderBlocked !== 'function') {
        return 'Library uploads are waiting for verified Sprite Variations folder protection.';
    }
    try {
        if (!Object.values(IMAGE_FOLDERS).every(folder => bridge.isDecorationFolderBlocked(folder) === true)) {
            return 'Block _banners and _panel-images in Sprite Variations folder settings before uploading library images.';
        }
    } catch { return 'Sprite Variations could not confirm protection for the image-library folders.'; }
    const allowed = getContext().extensionSettings?.ceSpriteVariations?.folderPolicy?.allowedDefaults;
    if (Array.isArray(allowed) && allowed.some(name => Object.values(IMAGE_FOLDERS).includes(String(name).toLowerCase()))) {
        return 'Block _banners and _panel-images in Sprite Variations folder settings before uploading library images.';
    }
    return '';
}

function localParts(value) {
    if (typeof value !== 'string' || /[\\\x00-\x1f\x7f]/.test(value)) return null;
    if (/(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/i.test(value.split(/[?#]/)[0])) return null;
    try {
        const origin = globalThis.location?.origin || 'http://localhost';
        const url = new URL(value, origin);
        if (url.origin !== origin || url.hash || url.username || url.password) return null;
        const parts = url.pathname.split('/').slice(1).map(decodeURIComponent);
        return parts.every(safeImageSegment) ? parts : null;
    } catch { return null; }
}

export function libraryImage(value, target) {
    const parts = localParts(value);
    if (!parts || parts.length !== 4 || parts[0] !== 'characters' || parts[1] !== target.stem
        || !Object.values(IMAGE_FOLDERS).includes(parts[2]) || !raster.test(parts[3])) return null;
    return { url: '/' + parts.map(encode).join('/'), name: parts[3], folder: parts[2], legacy: false };
}

export function legacyImage(value) {
    const parts = safeImageSegment(value) ? ['user', 'images', 'banners', value] : localParts(value);
    if (!parts || parts.length !== 4 || parts.slice(0, 3).join('/') !== 'user/images/banners' || !raster.test(parts[3])) return null;
    return { url: '/' + parts.map(encode).join('/'), name: parts[3], folder: 'Existing uploads', legacy: true };
}

export async function listCharacterImages(avatar) {
    const warnings = [], items = [];
    const results = await Promise.allSettled(Object.keys(IMAGE_FOLDERS).map(async role => {
        const target = characterImageTarget(avatar, role);
        const response = await fetch('/api/sprites/get?name=' + encodeURIComponent(target.name), { cache: 'no-store' });
        if (!response.ok) throw Error(`Could not read ${target.folder} (${response.status}).`);
        const rows = await response.json();
        if (!Array.isArray(rows)) throw Error(`Unexpected ${target.folder} response.`);
        return rows.map(row => libraryImage(row?.path, target)).filter(Boolean);
    }));
    for (const result of results) {
        if (result.status === 'fulfilled') items.push(...result.value);
        else warnings.push(result.reason.message);
    }
    return { items: [...new Map(items.map(item => [item.url, item])).values()], warnings };
}

export async function listLegacyImages() {
    const response = await fetch('/api/images/list', {
        method: 'POST', headers: getContext().getRequestHeaders(), body: JSON.stringify({ folder: 'banners' }),
    });
    if (!response.ok) throw Error(`Could not read existing uploads (${response.status}).`);
    const rows = await response.json();
    if (!Array.isArray(rows)) throw Error('Unexpected existing-upload response.');
    return rows.map(legacyImage).filter(Boolean);
}

/** Decode bounded rasters and re-encode PNG; never store active SVG/HTML or arbitrary bytes. */
export async function prepareLibraryRaster(file) {
    if (!file || !file.size || file.size > MAX_BYTES) throw Error('Choose a raster image smaller than 20 MB.');
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const ascii = (start, end) => String.fromCharCode(...bytes.slice(start, end));
    const png = bytes[0] === 137 && ascii(1, 4) === 'PNG' && bytes[4] === 13 && bytes[5] === 10;
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!(png || jpeg || ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a'
        || (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP'))) throw Error('Choose a PNG, JPEG, WebP or GIF image.');
    const bitmap = await createImageBitmap(file);
    try {
        if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > MAX_PIXELS) throw Error('Choose an image below 32 megapixels.');
        const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!blob || blob.size > MAX_BYTES) throw Error('The decoded image is too large to store.');
        return blob;
    } finally { bitmap.close(); }
}

export async function uploadCharacterImage(file, avatar, role, isCurrent = () => true) {
    const target = characterImageTarget(avatar, role);
    const check = () => {
        if (!isCurrent()) throw Error('The image target changed. No assignment was made.');
        const reason = imageStorageProtection();
        if (reason) throw Error(reason);
    };
    check();
    const blob = await prepareLibraryRaster(file);
    check();
    const label = 'uibd-' + crypto.randomUUID();
    const form = new FormData();
    form.append('name', target.name); form.append('label', label); form.append('spriteName', label);
    form.append('avatar', new File([blob], label + '.png', { type: 'image/png' }));
    const headers = { ...getContext().getRequestHeaders() }; delete headers['Content-Type']; delete headers['content-type'];
    const response = await fetch('/api/sprites/upload', { method: 'POST', headers, body: form });
    if (!response.ok) throw Error(`Upload failed (${response.status}); the previous assignment is unchanged.`);
    const receipt = await response.json();
    if (receipt?.ok !== true) throw Error('The host did not confirm the upload. The previous assignment is unchanged.');
    // A late completion retains the uploaded file, with no metadata assignment.
    const item = libraryImage(`/characters/${encode(target.stem)}/${target.folder}/${label}.png`, target);
    if (!isCurrent()) throw Error(`Image retained at ${item.url}; the target changed and no assignment was made.`);
    const protection = imageStorageProtection();
    if (protection) throw Error(`Image retained at ${item.url}; ${protection} No assignment was made.`);
    const listed = await fetch('/api/sprites/get?name=' + encodeURIComponent(target.name), { cache: 'no-store' });
    const rows = listed.ok ? await listed.json() : null;
    const saved = Array.isArray(rows) && rows.map(row => libraryImage(row?.path, target)).find(row => row?.url === item.url);
    if (!saved) throw Error(`The host confirmed an upload, but its library path could not be verified. No assignment was made. Expected ${item.url}`);
    if (!isCurrent()) throw Error(`Image retained at ${item.url}; the target changed and no assignment was made.`);
    const latestProtection = imageStorageProtection();
    if (latestProtection) throw Error(`Image retained at ${item.url}; ${latestProtection} No assignment was made.`);
    return saved;
}

export async function copyLegacyImage(value, avatar, role, isCurrent) {
    const item = legacyImage(value);
    if (!item) throw Error('Choose an image from Existing uploads.');
    const reason = imageStorageProtection(); if (reason) throw Error(reason);
    const response = await fetch(item.url);
    if (!response.ok) throw Error('Could not read the existing image.');
    return uploadCharacterImage(await response.blob(), avatar, role, isCurrent);
}
