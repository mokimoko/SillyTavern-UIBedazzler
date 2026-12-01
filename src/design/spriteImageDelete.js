// Use basename deletion only after a complete all-file inventory proves that
// its match set contains the selected file alone. No native delete permission.
import { characterImageTarget, libraryImage, safeImageSegment } from './characterImages.js';

const MAX_BYTES = 20 * 1024 * 1024;
const fold = value => value.toLowerCase();
const stem = name => { const dot = name.lastIndexOf('.'); return dot > 0 ? name.slice(0, dot) : name; };
const linked = info => info?.isSymlink !== false || (Number(info.fileAttributes || 0) & 0x400) !== 0;

export function spriteImageDeleteTarget(value, avatar) {
    const target = characterImageTarget(avatar, 'panel'), item = libraryImage(value, target);
    if (!item) throw Error('The selected image is not in this character library.');
    return { ...item, kind: 'sprite', path: decodeURIComponent(item.url), set: `${target.stem}/${item.folder}`,
        avatar, character: target.stem, spriteName: stem(item.name) };
}

export async function fingerprintImageUrl(url) {
    const address = new URL(url, location.origin); address.searchParams.set('bd-delete-check', crypto.randomUUID());
    const response = await fetch(address.href, { cache: 'no-store' });
    if (!response.ok) throw Error(`Could not read the current image (${response.status}). No delete request was sent.`);
    const declared = Number(response.headers.get('content-length'));
    if (declared > MAX_BYTES) throw Error('Image deletion checks support files below 20 MB.');
    const reader = response.body?.getReader();
    if (!reader) throw Error('This host cannot provide a bounded current-image read. No delete request was sent.');
    const chunks = []; let size = 0;
    try {
        while (true) {
            const { done, value } = await reader.read(); if (done) break;
            size += value.byteLength;
            if (size > MAX_BYTES) { await reader.cancel(); throw Error('Image deletion checks support files below 20 MB.'); }
            chunks.push(value);
        }
    } finally { reader.releaseLock(); }
    if (!size) throw Error('The selected image is empty. No delete request was sent.');
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return { size, sha: await digest(bytes) };
}

async function digest(bytes) {
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
}
function version(info) {
    return JSON.stringify([info.size, info.mtime, info.birthtime, info.ino, info.dev, info.fileAttributes, info.readonly]);
}
function regular(info, directory = false) {
    if (!info || linked(info) || info.isDirectory !== directory || info.isFile !== !directory) {
        throw Error('Linked, reparse, or non-regular library paths cannot be deleted here.');
    }
}
function absolute(value) {
    if (typeof value !== 'string') throw Error('The host did not return its character directory.');
    const path = value.replace(/\\/g, '/').replace(/\/$/, '');
    if (!/^(?:[a-z]:\/|\/)/i.test(path) || path.split('/').some(p => p === '..' || p === '.') || /[\x00-\x1f]/.test(path)) {
        throw Error('The host returned an unsupported character directory.');
    }
    return path;
}
async function directory(item) {
    const api = globalThis.window?.__TAURI_INTERNALS__;
    if (typeof api?.invoke !== 'function') throw Error('A complete all-file folder listing is unavailable. The sprite listing omits non-image basename matches.');
    const invoke = api.invoke.bind(api);
    try {
        // Tauri's sprite repository uses DataDirectory.characters(), the
        // default-user directory, rather than a chat speaker or persona path.
        const directories = await invoke('get_user_directory', { handle: 'default-user' });
        if (directories?.handle !== 'default-user') throw Error('Account identity could not be verified.');
        const root = absolute(directories.root), characters = absolute(directories.characters);
        if (characters !== `${root}/characters`) throw Error('The character directory does not match the host account.');
        const paths = [root, characters, `${characters}/${item.character}`, `${characters}/${item.set}`];
        const identity = [];
        for (const path of paths) {
            const info = await invoke('plugin:fs|lstat', { path }); regular(info, true);
            if (!Number.isFinite(info.birthtime) && !Number.isSafeInteger(info.ino)) throw Error('Directory identity metadata is unavailable.');
            identity.push([path, info.birthtime, info.dev, info.ino, info.fileAttributes]);
        }
        return { invoke, path: paths[3], root, identity: JSON.stringify(identity) };
    } catch (error) {
        throw Error(`The host could not authorize a complete, link-free library listing. ${error.message || error}`);
    }
}
async function inventory(handle) {
    let rows;
    try { rows = await handle.invoke('plugin:fs|read_dir', { path: handle.path }); }
    catch { throw Error('The host did not authorize a complete all-file folder listing.'); }
    if (!Array.isArray(rows) || rows.some(row => !safeImageSegment(row?.name)
        || row.name.includes('\uFFFD') || typeof row.isFile !== 'boolean' || typeof row.isDirectory !== 'boolean' || typeof row.isSymlink !== 'boolean'
        || Number(row.isFile) + Number(row.isDirectory) + Number(row.isSymlink) !== 1)) {
        throw Error('The host did not return a complete supported folder inventory.');
    }
    return rows;
}
function signature(rows) {
    return JSON.stringify(rows.map(row => [row.name, row.isFile, row.isDirectory, row.isSymlink]).sort((a, b) => a[0].localeCompare(b[0])));
}
function onlySelected(rows, item) {
    // Count every entry and type, including non-images, directories and links.
    const matches = rows.filter(row => fold(stem(row.name)) === fold(item.spriteName));
    if (matches.length !== 1 || matches[0].name !== item.name || !matches[0].isFile || matches[0].isDirectory || matches[0].isSymlink) {
        throw Error('More than one basename match exists, or the exact selected file is missing. No file was deleted.');
    }
}

export async function snapshotSpriteImage(item, isCurrent) {
    const handle = await directory(item);
    if (!isCurrent()) throw Error('The image owner changed. No delete request was sent.');
    const rows = await inventory(handle); onlySelected(rows, item);
    const path = `${handle.path}/${item.name}`;
    const before = await handle.invoke('plugin:fs|lstat', { path }); regular(before);
    if (!Number.isSafeInteger(before.size) || before.size <= 0 || before.size > MAX_BYTES || !Number.isFinite(before.mtime)) {
        throw Error('A bounded, versioned image snapshot could not be obtained.');
    }
    const raw = await handle.invoke('plugin:fs|read_file', { path });
    const bytes = raw instanceof ArrayBuffer ? new Uint8Array(raw) : Uint8Array.from(raw);
    if (bytes.byteLength !== before.size) throw Error('The image changed while it was read. Review it again.');
    const sha = await digest(bytes), served = await fingerprintImageUrl(item.url);
    const after = await handle.invoke('plugin:fs|lstat', { path }); regular(after);
    if (version(before) !== version(after) || served.size !== before.size || served.sha !== sha) {
        throw Error('The image or served account changed during verification. Review it again.');
    }
    const latestDirectory = await directory(item);
    if (latestDirectory.identity !== handle.identity) throw Error('The library directory changed during verification.');
    const finalRows = await inventory(handle); onlySelected(finalRows, item);
    if (signature(rows) !== signature(finalRows)) throw Error('The library folder changed during verification. Review it again.');
    if (!isCurrent()) throw Error('The image owner changed. No delete request was sent.');
    return { path: handle.path, identity: handle.identity, inventory: signature(rows), version: version(after), size: before.size, sha };
}

export function sameSpriteSnapshot(before, after) {
    return !!before && before.path === after.path && before.identity === after.identity && before.inventory === after.inventory
        && before.version === after.version && before.size === after.size && before.sha === after.sha;
}

export async function verifySpriteImageDeleted(item, before) {
    const handle = await directory(item), rows = await inventory(handle);
    if (handle.path !== before.path || handle.identity !== before.identity || rows.some(row => fold(stem(row.name)) === fold(item.spriteName))) {
        throw Error('The host still lists a basename match, or the account changed.');
    }
    const expected = JSON.parse(before.inventory).filter(row => row[0] !== item.name);
    if (JSON.stringify(expected) !== signature(rows)) throw Error('Other folder entries changed during deletion. Check the library before continuing.');
}
