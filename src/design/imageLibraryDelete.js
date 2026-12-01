// Exact UserImage deletion and guarded single-match sprite deletion.
import { getContext } from '../../../../../extensions.js';
import { legacyImage } from './characterImages.js';
import { imageUses } from './imageLibraryTrash.js';
import { fingerprintImageUrl, spriteImageDeleteTarget, snapshotSpriteImage, sameSpriteSnapshot, verifySpriteImageDeleted } from './spriteImageDelete.js';

const pending = new Set();

export function exactImageDeleteTarget(value) {
    const item = legacyImage(value);
    if (!item) throw Error('This host has no verified exact-file delete route for character/group library files under characters/. Its sprite endpoint deletes all basename variants. No file was deleted.');
    const path = decodeURIComponent(item.url).replace(/^\//, '');
    // Some hosts retry a decoded path when the literal path is absent. Avoid
    // filenames that could make that fallback target a different existing file.
    if (path.includes('%')) throw Error('The host can ambiguously decode percent signs in this filename. Exact deletion is unavailable for this file.');
    return { ...item, kind: 'image', path };
}

function checkUses(value) {
    const uses = imageUses(value);
    if (uses.length) throw Error(`In use by ${uses.slice(0, 4).join(', ')}${uses.length > 4 ? ' and more' : ''}. Clear or change those references before deleting this file.`);
}

async function listed(item) {
    const response = await fetch('/api/images/list', {
        method: 'POST', cache: 'no-store', headers: getContext().getRequestHeaders(),
        body: JSON.stringify({ folder: 'banners', type: 7 }),
    });
    if (!response.ok) throw Error(`Could not verify the image folder (${response.status}).`);
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.some(row => typeof row !== 'string')) throw Error('The host returned an unsupported image-folder listing.');
    return rows.filter(name => name === item.name).length;
}

export function inspectImageDeletion(value, owner, resolveTarget) {
    const owned = resolveTarget(value, owner);
    checkUses(owned.url);
    return legacyImage(owned.url) ? exactImageDeleteTarget(owned.url) : spriteImageDeleteTarget(owned.url, owner);
}

/** Capture the bytes/version the user is about to confirm, not just a filename. */
export async function prepareImageDeletion(value, owner, isCurrent, library) {
    const item = inspectImageDeletion(value, owner, library.removalTarget);
    if (!isCurrent()) throw Error('The image owner changed. No delete request was sent.');
    let snapshot;
    try { snapshot = item.kind === 'sprite' ? await snapshotSpriteImage(item, isCurrent) : await fingerprintImageUrl(item.url); }
    catch (error) { throw Error(`${error.message || error} No delete request was sent.`); }
    if (!isCurrent()) throw Error('The image owner changed. No delete request was sent.');
    return { item, snapshot };
}

/** Called only after explicit confirmation. Never retries or changes assignments. */
export async function deleteLibraryImage(value, owner, isCurrent, library, prepared) {
    const run = () => deletePreparedImage(value, owner, isCurrent, library, prepared);
    const locks = globalThis.navigator?.locks;
    if (!locks?.request) return run();
    const plan = inspectImageDeletion(value, owner, library.removalTarget);
    return locks.request(`uibedazzler-image-delete:${plan.path.toLowerCase()}`, { ifAvailable: true }, lock => {
        if (!lock) throw Error('This image already has a pending deletion in another tab.');
        return run();
    });
}

async function deletePreparedImage(value, owner, isCurrent, library, prepared) {
    const item = inspectImageDeletion(value, owner, library.removalTarget);
    if (prepared?.item?.path !== item.path || prepared.item.kind !== item.kind) throw Error('The image confirmation expired. Review the file again.');
    if (pending.has(item.path)) throw Error('This file already has a pending deletion.');
    pending.add(item.path);
    let sent = false;
    try {
        if (!isCurrent()) throw Error('The image owner changed. No delete request was sent.');
        let latest;
        if (item.kind === 'sprite') {
            latest = await snapshotSpriteImage(item, isCurrent);
            if (!sameSpriteSnapshot(prepared.snapshot, latest)) throw Error('The image or folder changed after confirmation. Review the file again; no delete request was sent.');
        } else {
            if (await listed(item) !== 1) throw Error('The exact filename is missing or ambiguous in the current folder listing. Refresh the picker; no delete request was sent.');
            latest = await fingerprintImageUrl(item.url);
            if (latest.size !== prepared.snapshot.size || latest.sha !== prepared.snapshot.sha) throw Error('The image changed after confirmation. Review it again; no delete request was sent.');
        }
        if (!isCurrent()) throw Error('The image owner changed. No delete request was sent.');
        // Recheck current ownership and references after the awaited preflight.
        inspectImageDeletion(item.url, owner, library.removalTarget);
        sent = true;
        const response = await fetch(item.kind === 'sprite' ? '/api/sprites/delete' : '/api/images/delete', {
            method: 'POST', headers: getContext().getRequestHeaders(),
            body: JSON.stringify(item.kind === 'sprite' ? { name: item.set, spriteName: item.spriteName, label: item.spriteName } : { path: item.path }),
        });
        if (!response.ok) throw Error(`The host rejected exact-file deletion (${response.status}).`);
        if (item.kind === 'sprite') await verifySpriteImageDeleted(item, latest);
        else if (await listed(item) !== 0) throw Error('The host reported success but still lists this file.');
        let warning = '';
        try { await library.afterDelete?.(item.url, owner); }
        catch { warning = 'The file is deleted, but the library index could not be saved. Refresh the picker; a stale entry may remain.'; }
        return { item, warning };
    } catch (error) {
        throw Error(sent ? `${error.message} Deletion could not be confirmed. Refresh to check the file; no retry or alternate delete route was used.` : error.message);
    } finally { pending.delete(item.path); }
}
