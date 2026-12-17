import {
    characterImageTarget, listCharacterImages,
    uploadCharacterImage, copyLegacyImage, imageStorageProtection,
} from './characterImages.js';
import { getAssignedCharacterImages } from './characterImageScope.js';
import { ensureSidecarLoaded } from '../sidecar.js';
import { characterImageRemovalTarget } from './imageLibraryTrash.js';
import { prepareImageDeletion, deleteLibraryImage } from './imageLibraryDelete.js';

let dismissActive = null;
const characterLibrary = {
    kind: 'character', label: 'Character library', validate: characterImageTarget,
    list: listCharacterImages, assigned: getAssignedCharacterImages,
    protection: imageStorageProtection, upload: uploadCharacterImage, copy: copyLegacyImage,
    removalTarget: characterImageRemovalTarget,
};

export function chooseCharacterImage(options = {}) { return chooseScopedImage(options, characterLibrary); }


/** Explicit selection only. Upload and copy retain files even when selection is cancelled. */
export function chooseScopedImage({ avatar = '', role = 'panel', isCurrent = () => true, characters = [], allowOwnerSelection = false, emptyScopeMessage = 'Choose a library character before uploading or copying.' }, library) {
    if (avatar) library.validate(avatar, role);
    else if (!allowOwnerSelection) throw Error('Choose a character before opening its image library.');
    dismissActive?.();
    return new Promise(resolve => {
        const dialog = document.createElement('dialog'); dialog.className = 'bd-image-library';
        dialog.setAttribute('aria-labelledby', 'bd-image-library-title');
        dialog.innerHTML = `<header class="bd-image-library-header">
            <h2 id="bd-image-library-title">Choose an image</h2>
            <button type="button" data-close class="bd-image-library-close" aria-label="Close image library" title="Close">×</button>
            </header><div class="bd-image-library-body">
            <p data-owner class="bd-image-library-owner"></p>
            <label data-owner-control class="bd-image-library-field" hidden><span>Library character</span><select class="text_pole" data-owner-select><option value="">Choose a character…</option></select></label>
            <div class="bd-image-library-toolbar"><nav aria-label="Image sources"><button type="button" data-library aria-pressed="true">${library.label}</button>
                <button type="button" data-legacy aria-pressed="false">Assigned images</button></nav>
                <button type="button" data-upload>Upload image</button></div>
            <input type="search" class="text_pole" data-search aria-label="Search images" placeholder="Search images…">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
            <p data-write-status class="bd-image-library-notice" role="status"></p><p data-status class="bd-image-library-status" role="status" aria-live="polite"></p><div data-grid></div>
            </div><footer class="bd-image-library-footer">
                <span data-selection>No image selected</span>
                <div class="bd-image-library-actions"><button type="button" data-remove disabled aria-label="Delete selected image file" title="Delete selected image file"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
                <button type="button" data-copy hidden disabled>Copy to this character</button>
                <button type="button" value="cancel">Cancel</button>
                <button type="button" data-use class="bd-image-library-primary" disabled>Use image</button></div>
            </footer>`;
        const previousFocus = document.activeElement;
        dialog.querySelector('[data-owner]').textContent = avatar || emptyScopeMessage;
        dialog.querySelector('[data-owner]').hidden = allowOwnerSelection;
        const ownerSelect = dialog.querySelector('[data-owner-select]');
        const owners = new Map();
        for (const character of allowOwnerSelection ? characters : []) {
            try { library.validate(character.avatar, role); owners.set(character.avatar, character); } catch { /* Unsupported identities remain unavailable. */ }
        }
        if (!allowOwnerSelection && avatar) owners.set(avatar, { avatar, name: avatar });
        if (!owners.has(avatar)) avatar = '';
        for (const character of owners.values()) {
            const option = document.createElement('option'); option.value = character.avatar;
            option.textContent = `${character.name || character.avatar} (${character.avatar})`; ownerSelect.append(option);
        }
        ownerSelect.value = avatar; dialog.querySelector('[data-owner-control]').hidden = !allowOwnerSelection;
        let ownerAvatar = avatar;
        const grid = dialog.querySelector('[data-grid]'), status = dialog.querySelector('[data-status]');
        const use = dialog.querySelector('[data-use]'), copy = dialog.querySelector('[data-copy]');
        const remove = dialog.querySelector('[data-remove]');
        const upload = dialog.querySelector('[data-upload]'), input = dialog.querySelector('input[type=file]'), search = dialog.querySelector('[data-search]');
        let selected = null, items = [], revision = 0, busy = false, loading = false, done = false, source = 'library';
        const current = () => !done && dialog.isConnected && isCurrent() && (!ownerAvatar || owners.has(ownerAvatar));
        const finish = value => {
            if (done) return; done = true; revision++;
            if (dismissActive === cancel) dismissActive = null;
            dialog.close(); dialog.remove();
            if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
            resolve(value);
        };
        const cancel = () => finish(null); dismissActive = cancel;
        dialog.addEventListener('close', () => finish(null));
        dialog.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
        function controls() {
            const reason = !owners.size ? emptyScopeMessage : ownerAvatar ? library.protection() : 'Choose a library character before uploading or copying.';
            use.disabled = busy || loading || !selected || !current();
            remove.disabled = busy || loading || !selected || !current();
            copy.disabled = busy || loading || !selected?.legacy || !!reason || !current();
            upload.disabled = busy || loading || !!reason || !current();
            dialog.querySelectorAll('nav button').forEach(button => { button.disabled = busy; });
            upload.title = reason; copy.title = reason; ownerSelect.disabled = busy || !owners.size;
            dialog.querySelector('[data-write-status]').textContent = reason;
            copy.hidden = !selected?.legacy; copy.textContent = `Copy to this ${library.kind}`;
            const selection = dialog.querySelector('[data-selection]');
            selection.textContent = selected?.name || 'No image selected'; selection.title = selected?.name || '';
        }
        function draw() {
            grid.replaceChildren();
            const query = search.value.trim().toLocaleLowerCase();
            const visible = items.filter(item => `${item.name} ${item.folder}`.toLocaleLowerCase().includes(query));
            for (const item of visible) {
                const button = document.createElement('button'); button.type = 'button';
                button.disabled = true;
                button.className = 'bd-image-library-item'; button.setAttribute('aria-pressed', String(item.url === selected?.url));
                const image = document.createElement('img'); image.src = item.url; image.alt = item.name; image.loading = 'lazy';
                image.addEventListener('load', () => { button.disabled = loading || busy; });
                image.addEventListener('error', () => {
                    button.disabled = true;
                    if (selected?.url === item.url) { selected = null; button.setAttribute('aria-pressed', 'false'); controls(); }
                    button.title = 'This image could not be loaded; its reference has been kept.';
                });
                const label = document.createElement('span'); label.className = 'bd-image-library-name'; label.textContent = item.name; label.title = item.name;
                const kind = document.createElement('small'); kind.textContent = item.reference ? `Assigned to this ${library.kind}` : library.kind === 'persona' ? 'Persona library' : item.folder === '_banners' ? 'Banner library' : 'Panel library';
                button.title = `${item.name} — ${kind.textContent}`; button.append(image, label, kind);
                button.addEventListener('click', () => {
                    selected = item;
                    grid.querySelectorAll('.bd-image-library-item').forEach(tile => tile.setAttribute('aria-pressed', String(tile === button)));
                    controls();
                }); grid.append(button);
            }
            if (!visible.length) { const empty = document.createElement('p'); empty.className = 'bd-image-library-empty'; empty.textContent = loading ? 'Loading images…' : query ? 'No images match this search.' : 'No images found here.'; grid.append(empty); }
            controls();
        }
        async function load(view = 'library') {
            if (busy) return;
            if (!current()) {
                items = []; selected = null; loading = false;
                status.textContent = 'The character or style assignments changed. Reopen the picker.'; draw(); return;
            }
            search.value = '';
            source = view;
            dialog.querySelector('[data-library]').setAttribute('aria-pressed', String(view === 'library'));
            dialog.querySelector('[data-legacy]').setAttribute('aria-pressed', String(view === 'assigned'));
            const token = ++revision; selected = null; loading = true; status.textContent = 'Loading images…'; draw();
            try {
                await ensureSidecarLoaded();
                if (!current() || token !== revision) return;
                const result = view === 'assigned' ? { items: ownerAvatar ? library.assigned(ownerAvatar) : [], warnings: [] }
                    : ownerAvatar ? await library.list(ownerAvatar) : { items: [], warnings: [] };
                if (!current() || token !== revision) {
                    if (dialog.isConnected && token === revision) { items = []; loading = false; status.textContent = 'The character or style assignments changed. Reopen the picker.'; draw(); }
                    return;
                }
                items = result.items; loading = false;
                status.textContent = result.warnings.join(' ') || (view === 'assigned'
                    ? `Only images explicitly referenced by this ${library.kind}'s settings are shown. Other shared uploads remain on disk.`
                    : ownerAvatar ? 'Upload adds an image here. Choose Use image to assign it.'
                        : owners.size ? 'Choose a character above to browse its images.' : emptyScopeMessage);
                draw();
            } catch (error) {
                if (current() && token === revision) { items = []; loading = false; status.textContent = error.message; draw(); }
            }
        }
        async function retain(action) {
            if (!current()) { items = []; selected = null; status.textContent = 'The character or style assignments changed. Reopen the picker.'; draw(); return; }
            if (busy || loading || !owners.has(ownerAvatar)) return;
            busy = true; const token = ++revision; controls(); status.textContent = 'Saving image to the library…';
            try {
                const item = await action(() => current() && token === revision);
                if (!current() || token !== revision) return;
                items = [item, ...items.filter(old => old.url !== item.url)]; selected = item;
                status.textContent = 'Image retained. Choose Use image to assign it.'; draw();
            } catch (error) {
                if (dialog.isConnected) {
                    if (!current()) { items = []; selected = null; }
                    status.textContent = error.message;
                }
            }
            finally { busy = false; input.value = ''; if (dialog.isConnected) draw(); }
        }
        remove.addEventListener('click', async () => {
            if (busy || loading || !selected || !current()) return;
            const item = selected, target = ownerAvatar, token = ++revision;
            busy = true; controls();
            status.textContent = 'Checking the current image and references…';
            try {
                const guard = () => current() && token === revision && ownerAvatar === target;
                const prepared = await prepareImageDeletion(item.url, target, guard, library), exact = prepared.item;
                const { Popup } = await import('../../../../../../scripts/popup.js');
                const content = document.createElement('div');
                content.textContent = `Permanently delete this exact file: ${exact.path}? This cannot be undone here. Known in-use references block deletion. Other saved chats, backups, custom CSS or tabs cannot all be checked; any undiscovered references to this URL may break. No other image or assignment will be changed.`;
                if (exact.kind === 'sprite') content.textContent += ' All-file snapshots found one matching stem across all file types. Keep other tools from editing this folder: the host cannot atomically lock changes made by other processes.';
                // The host interpolates an HTML string. Serialize the text node to keep file paths escaped.
                if (!await Popup.show.confirm('Permanently delete image file?', content.innerHTML)) { status.textContent = 'Deletion cancelled.'; return; }
                const result = await deleteLibraryImage(item.url, target, guard, library, prepared);
                if (!dialog.isConnected) return;
                if (guard()) items = items.filter(old => old.url !== item.url); else items = [];
                selected = null;
                status.textContent = result.warning || 'Image file deleted.';
            } catch (error) { if (dialog.isConnected) status.textContent = error.message; }
            finally { busy = false; if (dialog.isConnected) draw(); }
        });
        dialog.querySelector('[data-library]').addEventListener('click', () => { void load(); });
        dialog.querySelector('[data-legacy]').addEventListener('click', () => { void load('assigned'); });
        search.addEventListener('input', draw);
        dialog.querySelector('[data-close]').addEventListener('click', cancel);
        dialog.querySelector('[value=cancel]').addEventListener('click', cancel);
        ownerSelect.addEventListener('change', () => {
            revision++;
            ownerAvatar = owners.has(ownerSelect.value) ? ownerSelect.value : '';
            ownerSelect.value = ownerAvatar; dialog.querySelector('[data-owner]').textContent = ownerAvatar || emptyScopeMessage;
            void load();
        });
        upload.addEventListener('click', () => {
            if (!current()) { items = []; selected = null; status.textContent = 'The character or style assignments changed. Reopen the picker.'; draw(); return; }
            input.click();
        });
        input.addEventListener('change', () => {
            const file = input.files?.[0], targetAvatar = ownerAvatar;
            if (file && targetAvatar) void retain(guard => library.upload(file, targetAvatar, role, guard));
        });
        copy.addEventListener('click', () => {
            const item = selected, targetAvatar = ownerAvatar;
            if (item?.legacy && targetAvatar) void retain(guard => library.copy(item.url, targetAvatar, role, guard));
        });
        use.addEventListener('click', () => {
            if (!current()) { items = []; selected = null; status.textContent = 'The character or style assignments changed. Reopen the image library.'; draw(); return; }
            if (selected && !busy && !loading) finish(selected.url);
        });
        document.body.append(dialog); dialog.showModal();
        if (allowOwnerSelection && !ownerAvatar && owners.size) ownerSelect.focus(); else dialog.querySelector('[data-library]').focus();
        void load();
    });
}
