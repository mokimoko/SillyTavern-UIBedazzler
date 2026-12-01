// Inspect the live page without closing, saving, or rebuilding a Design editor.
let releaseActive = null;

export function attachDesignVisibility(pane, { label, isCurrent = () => true }) {
    releaseActive?.();
    const root = pane.closest('#wl-xd-root, #character_popup, #PersonaManagement');
    const home = pane.querySelector('.wl-cd-design-section-title');
    if (!root || !home || !isCurrent()) return;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'bd-design-visibility bd-design-visibility-floating';
    const oldHidden = root.getAttribute('aria-hidden'), oldInert = root.inert;
    let inspecting = false, released = false;
    function show(focus = true) {
        inspecting = false;
        root.classList.remove('bd-design-inspecting');
        root.inert = oldInert;
        if (oldHidden === null) root.removeAttribute('aria-hidden'); else root.setAttribute('aria-hidden', oldHidden);
        sync();
        if (focus && button.isConnected) button.focus({ preventScroll: true });
    }
    function sync() {
        // Expanded's native close button occupies the far-right corner.
        button.style.right = root.id === 'wl-xd-root' && !inspecting ? '56px' : '';
        button.title = inspecting ? `Show ${label} Design` : `Hide ${label} Design and inspect the page`;
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', String(inspecting));
        button.innerHTML = `<i class="fa-solid ${inspecting ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>`;
    }
    function release() {
        if (released) return; released = true;
        observer.disconnect(); parentObserver.disconnect();
        document.removeEventListener('keydown', keydown, true);
        if (inspecting) show(false);
        button.remove();
        if (releaseActive === release) releaseActive = null;
    }
    function reconcile() {
        if (!pane.isConnected || !home.isConnected || !isCurrent() || !pane.getClientRects().length) release();
    }
    function keydown(event) {
        if (!inspecting || event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
        event.preventDefault(); event.stopImmediatePropagation(); show();
    }
    button.addEventListener('click', () => {
        if (!isCurrent()) { release(); return; }
        if (inspecting) { show(); return; }
        inspecting = true;
        document.body.append(button);
        button.classList.add('bd-design-visibility-floating');
        root.classList.add('bd-design-inspecting');
        root.inert = true; root.setAttribute('aria-hidden', 'true');
        sync(); button.focus({ preventScroll: true });
    });
    const observer = new MutationObserver(reconcile), parentObserver = new MutationObserver(reconcile);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    if (root.parentNode) parentObserver.observe(root.parentNode, { childList: true });
    document.addEventListener('keydown', keydown, true);
    releaseActive = release;
    document.body.append(button); sync();
}
