// Legacy Trash helpers are retained for compatibility. The picker no longer
// reads/writes hide flags; actual deletion uses only the reference helpers here.
import { getContext } from '../../../../../extensions.js';
import { ensureSidecarLoaded, flushSidecar, getSection, scheduleSave } from '../sidecar.js';
import { characterImageTarget, libraryImage } from './characterImages.js';

const pending = new Set();
const section = () => getSection('imageLibraryTrash');
function key(value) {
    try {
        const url = new URL(value, location.origin);
        if (url.origin !== location.origin) return '';
        return decodeURIComponent(url.pathname).toLowerCase();
    } catch { return ''; }
}

export function isImageTrashed(value) {
    return !!section().items?.[key(value)];
}

export function characterImageRemovalTarget(value, avatar) {
    const target = characterImageTarget(avatar, 'panel'), item = libraryImage(value, target);
    if (!item) throw Error('Shared uploads and external images cannot be removed here. Their files may belong to other characters or personas.');
    const cards = getContext().characters || [];
    if (!cards.some(card => card.avatar === avatar)) throw Error('The library character changed. Reopen the image picker.');
    if (cards.some(card => {
        if (card.avatar === avatar) return false;
        try { return characterImageTarget(card.avatar, 'panel').stem.toLowerCase() === target.stem.toLowerCase(); }
        catch { return false; }
    })) throw Error('This library folder is shared by multiple character avatars. Deletion is blocked to preserve their shared files.');
    return item;
}

/** Reference checks used by explicit file deletion; incomplete scans fail closed. */
export function imageUses(value) {
    const wanted = key(value), uses = new Set(), ctx = getContext();
    if (!wanted) return [];
    if (!Array.isArray(ctx.characters) || !ctx.extensionSettings || typeof ctx.extensionSettings !== 'object') {
        throw Error('Character/settings references are not loaded. Reopen the picker after loading them; no file was deleted.');
    }
    function contains(root) {
        const seen = new WeakSet(); let remaining = 100_000;
        function visit(node, depth = 0) {
            if (--remaining < 0 || depth > 30) throw Error('The reference scan exceeded its safe limit. No file was deleted.');
            if (typeof node === 'string') {
                let text = node.replace(/\\\//g, '/');
                try { text = decodeURIComponent(text); } catch { /* Compare literal paths too. */ }
                // Older Design fields retain served relative URLs. Compare
                // their resolved path too, rather than requiring a leading /.
                if (/^(?:(?:\.\.?\/)*\/?(?:characters|user\/images)\/|https?:\/\/|\/\/)/i.test(node.trim()) && key(node.trim()) === wanted) return true;
                for (const match of text.matchAll(/url\(\s*['"]?([^'"\)]+)['"]?\s*\)/gi)) {
                    if (key(match[1].trim()) === wanted) return true;
                }
                return text.toLowerCase().includes(wanted);
            }
            if (!node || typeof node !== 'object' || seen.has(node)) return false;
            seen.add(node);
            return Object.values(node).some(child => visit(child, depth + 1));
        }
        return visit(root);
    }
    for (const card of ctx.characters || []) {
        let parsed = null;
        if (card.json_data) {
            try { parsed = JSON.parse(card.json_data); }
            catch { throw Error(`Could not inspect references for ${card.name || card.avatar}. No file was deleted.`); }
        }
        if (contains(parsed) || contains(card)) uses.add(`character ${card.name || card.avatar}`);
    }
    for (const group of ctx.groups || []) {
        if (contains(group)) uses.add(`group ${group.name || group.id}`);
    }
    const settings = ctx.extensionSettings || {};
    const bedazzler = settings.UIBedazzler || {};
    for (const style of bedazzler.chatDesign?.styles || []) {
        if (contains(style)) uses.add(`style ${style.name || style.id}`);
    }
    for (const [persona, design] of Object.entries(bedazzler.personaDesigns || {})) {
        if (contains(design)) uses.add(`persona ${design.personaName || persona}`);
    }
    if (!uses.size && contains(settings)) uses.add('saved extension settings');
    if (contains(ctx.chatMetadata) || contains(ctx.chat)) uses.add('the current chat');
    for (const input of document.querySelectorAll('input, textarea')) {
        if (contains(input.value)) { uses.add('an open editor field'); break; }
    }
    return [...uses];
}

export async function setImageTrashed(value, avatar, trashed, isCurrent = () => true, resolveTarget = characterImageRemovalTarget) {
    await ensureSidecarLoaded();
    const item = resolveTarget(value, avatar), id = key(item.url);
    if (!isCurrent()) throw Error('The character or style changed. Reopen the image picker.');
    if (pending.has(id)) throw Error('This image already has a pending change.');
    if (trashed) {
        const uses = imageUses(item.url);
        if (uses.length) throw Error(`This image is in use by ${uses.slice(0, 4).join(', ')}${uses.length > 4 ? ' and more' : ''}. Change those references before moving it to Trash.`);
    }
    const store = section(); store.items ??= {};
    const previous = store.items[id];
    const next = trashed ? { avatar, url: item.url, at: new Date().toISOString(), token: crypto.randomUUID() } : undefined;
    pending.add(id);
    if (next) store.items[id] = next; else delete store.items[id];
    scheduleSave();
    try {
        await flushSidecar({ strict: true });
    } catch (error) {
        const latest = section(); latest.items ??= {};
        if (JSON.stringify(latest.items[id]) === JSON.stringify(next)) {
            if (previous) latest.items[id] = previous; else delete latest.items[id];
            scheduleSave();
        }
        throw Error(`Could not save the Trash change. The image file and assignments are unchanged. ${error.message || error}`);
    } finally { pending.delete(id); }
    return item;
}
