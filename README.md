# UI Bedazzler
### Design image libraries and preview

Character and persona Design both use **Choose / upload image**. Character libraries use the exact character's reserved folders (also used by a group's stable appearance character); persona uploads stay in `user/images/banners`, with an explicit per-persona index. **Assigned images** retains access to that character/persona's existing references. Old shared files are never automatically attributed or moved.

Select an unused owned image and click the delete icon. The confirmation names the exact file and warns that deletion is permanent. Known card/style/persona/chat, shared-library and open-editor references block deletion. Clear or change those references first. Folders shared by multiple character-avatar identities, old unindexed shared uploads and external URLs are protected. References in other tabs, unloaded chats, backups or custom CSS cannot all be inspected; undiscovered references may break if you confirm deletion.

Character/group library images can use the existing sprite delete route after Tauri's **read-only all-file folder snapshots** report the selected file as the only same-stem entry across all extensions, non-images, directories and links. Bedazzler captures and rechecks the directory identity, file size/timestamps and SHA-256 bytes around confirmation; the native file must also match the image served at its URL. Existing dotted/Unicode filenames can qualify without renaming. New imports already use unique UUID names. If complete native reads are unavailable, the listing is ambiguous, paths are linked, or anything changes, deletion is blocked; the image-only sprite listing is insufficient.

The host cannot atomically lock edits from other applications between the final check and deletion. Keep other tools from editing that library while confirming. Web Locks serialize cooperating tabs where available, and the extension never retries a delete or silently switches routes. Persona uploads retain their exact-file `/api/images/delete` route, now also checked against confirmation-time byte fingerprints. No host permissions, backend changes, new local server, migration or automatic renaming are required.

The former Trash/hide controls are removed. Previously hidden files are visible again; their old metadata is retained without migration. Deletion checks the current folder before sending one request and confirms disappearance afterward. Failed, rejected or uncertain outcomes are reported; the extension does not retry the delete request. Assignments are never silently cleared.

The eye at the top right of a character or persona Design editor temporarily hides the editor to inspect live results. Click it again, or press Escape while inspecting, to return to the same mounted fields and scroll position. It does not submit or reset edits.

### Custom icon colors

In custom icon management, **All customized icons in this set** offers **Use theme color** or a color swatch plus **Apply custom color**. These actions recolor saved custom icons in the set being edited, including icons hidden by search. Base icons and other named sets stay unchanged. Each icon also offers **Theme color**, **Custom color**, and **Original colors** under Rendering; click **Apply icon** to save an individual choice. Tint uses the image's shape without editing the source file. Colors persist with the set and travel in icon packs; older versions without custom-color support fall back to theme tint.

### Cursor Studio icon collections

Cursor Studio's Icons tab exports partial named collections as `.uibedazzler-pack` files. Import them through Style Packs. **Import as new** creates an inactive, unassigned set. **Update existing** requires an explicit destination and a review of additions, changes, removals (Return to base), base and hover differences. The destination's existing name and ID stay attached to global and character selections. Applying an active set's reviewed update changes its appearance after saving.

Each pack is a full composition snapshot: omitted custom slots return to the selected base. A changed, renamed or deleted destination requires fresh review. Failed uploads/saves are reported; uploaded images can remain unused because the image API has no asset transaction. Icon-only imports and exports leave style categories and themes alone. Supported rendering targets remain TauriTavern and SillyTavern with the relevant host plugin; this feature does not enable vanilla SillyTavern icon switching.



Tired of the default look? UI Bedazzler is a [SillyTavern](https://github.com/SillyTavern/SillyTavern) extension that redesigns some UI elements and adds some new ones.

> **Note:** May conflict with other extensions that restyle the same parts of SillyTavern.

Enjoy! ;) - Moki

## Compatibility

- **TauriTavern** — Recent Chats keeps exact avatar identities for characters that share the same display name.
- **[Guided Generations](https://github.com/Samueras/GuidedGenerations-Extension)** — Chat Design integration.
- **[TopInfoBar](https://github.com/SillyTavern/Extension-TopInfoBar)** — Chat Design integration.
- **[MemoryBooks](https://github.com/aikohanasaki/SillyTavern-MemoryBooks)** — Side button support.
- **[Notebook](https://github.com/SillyTavern/Extension-Notebook)** — Side button support. Install Notebook and enable **Side Buttons** to show its book icon.
- **[Weather Cycle](https://github.com/nullara/st-weather-cycle)** — Side button support and a few tweaks.
- **[Aspect: Evolutia](https://github.com/Vectricity/st-aspect-evolutia)** — Character and persona drawer integration.

---

## Persona Lore

Adds a tab to personas so you can attach information that the narrator or specific characters should know, but that *isn't* known by other characters. This gets injected into the prompt automatically — great for secrets, backstory details, or character-specific context that shouldn't bleed across the cast.

## Design

Tabs in the persona drawer and in the character drawer's Advanced section let you assign colors to dialogue, character name, and message container, plus set a banner image. Make each character's messages visually distinct at a glance.

## Chat Design

Open Chat Design from the extension settings or context menu. Create reusable looks for chat text, containers, banners, avatars, backgrounds, cursors, and the surrounding UI, then assign them to characters or personas. Start with a built-in Style Pack, or import and export your own. Local fonts must be installed on every device and need a reload; themes and icon sets are character-only.

Top Bar styling includes a desktop Left Rail layout that moves the native controls to the left edge while keeping chat, native drawers, and Chat Top Bar aligned beside it. Smaller screens retain the horizontal layout.

**Fonts → Text Tags** lets you style selected words or passages. Add a custom tag such as `my-effect`, paste CSS, and copy `<my-effect>Your text here</my-effect>` for your own prompts or messages. Complete CSS effect snippets and `@keyframes` are supported; their style blocks are applied to that tag instead of their original selectors. Tags follow the Fonts style's assignments. Conversion affects display only, and animations respect reduced-motion preferences. Turn off **Show `<tags>` in responses** in SillyTavern to render the markup.

Check **Ignore surrounding text colors** on a Text Tag to bypass message and dialogue colors and gradients. The tag uses its own CSS color, or the theme's text color when its CSS does not specify one.

Custom cursors support separate Grab and Grabbing artwork, along with Help, Wait, Progress, Crosshair, Zoom In/Out, and Alias overrides. Cursor sets recognize open- and closed-hand filenames separately from the pointing Hand.

## Side Buttons

Under **Interface → Side Buttons** in UI Bedazzler's settings, choose a vertical or horizontal strip and open **Button order** to rearrange buttons with drag handles or arrows. The same controls are available in **Chat Design → Side Buttons**. These choices apply to all characters and are saved automatically.

Choose **Enamel**, **Cut Crystal**, **Ribbon Tabs**, **Porcelain**, **Keycaps**, or **Filmstrip** for glazed, faceted, stitched, ceramic, keyboard, or perforated-film finishes. All follow the active ST theme's colors. Set a global style in extension settings, or assign styles per character under **Chat Design → Side Buttons**.

When Illustration Studio is installed, its image icon opens the scene dialog from the strip, initially before Sprite Variations in the button order. Its Extensions-menu entry is hidden while Side Buttons is enabled and restored when disabled. Sprite Variations appears when the Character Expressions Local Classifier Bridge provides it. You can reorder both buttons normally.

Use the grips at either end of the live strip to move it. If a horizontal strip is wider than the screen, scroll through it with the mouse wheel or trackpad. **Reset button order** restores the default sequence without changing its position or style.

The strip adjusts automatically when you zoom the browser or resize its window. Near an edge, it keeps its gap from that edge; elsewhere, it keeps its relative position. The strip and its grips stay within the usable screen area.

## Light Theme Compatibility

Enable **Light Theme Compatibility** under **Interface** to automatically adapt SillyTavern's native drawer headers, form fields, dropdowns, and text shadows when the active UI tint is light. Dark themes are left unchanged.

## Weather Cycle Compatibility

Enable **Protect Weather Cycle Background** under **Interface** to prevent
`st-weather-cycle`'s Heat Haze / Background Blur canvas from replacing detailed
backgrounds with stretched horizontal bands. Rain, snow, fog, lightning, tint,
controls, and the weather badge continue to work.

## Variable Viewer

Run `/variables` to open a compact viewer for local and global SillyTavern variables. Search and unfold nested values, copy paths or values, edit data inline, and import or export either scope. Batch flushing follows the active tab and removes only the variables shown by the current search. The viewer is built into UI Bedazzler and does not require another extension.

## Expanded Drawers

Full-screen workspaces that replace SillyTavern's cramped native drawers. Each one adds an expand button to its native drawer, and can optionally hijack the top-bar button so a normal click opens it directly (**Open on top-bar click**). Enable them under **Drawer redesigns** in the extension settings.

- **Character** — a 3-column editor for the loaded character, plus a **Character Browser** hub for browsing and managing characters when none is loaded. Also opens via `/bdz-charbrowser`.
- **World Info** — a lorebook workspace with a library rail, grouped note list, inline editor, presets, global scan/budget controls, and a simulator for inspecting activation. Also opens via `/bdz-widrawer`.
- **Presets** — a 3-column Chat Completion workspace (Overview | Sections | Editor).

## Screenshots

*World Info Drawer*
![World Info Drawer](https://files.catbox.moe/d219u1.png)

*Character Browser*
![Character Browser](https://files.catbox.moe/5cl4vo.png)

*Character Drawer*
![Character Drawer](https://files.catbox.moe/qdyoa1.png)

*Expanded Preset Drawer*
![Expanded Preset Drawer](https://files.catbox.moe/bjjfsk.png)

## Alternate Icons and Loading Screen

Change SillyTavern's general and top-bar icon sets independently. Custom loading screens are available with [Nebula Loader](https://github.com/mokimoko/SillyTavern-NebulaLoader).

## Installation

Use SillyTavern's built-in extension installer:

1. Open **Extensions** → **Install Extension**
2. Paste this URL:
   ```
   https://github.com/mokimoko/SillyTavern-UIBedazzler
   ```
3. Click **Install** and reload if prompted

## Credits

This was inspired by features I've liked in other extensions, like [WorldInfoPresets](https://github.com/LenAnderson/SillyTavern-WorldInfoPresets) and [AvatarBanners](https://github.com/city-unit/SillyTavern-AvatarBanners) (which was itself inspired by banner CSS by the creator of [MoonlitEchoes](https://www.chub.ai/users/MoonlitEchoes)).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT. See [LICENSE](LICENSE).

## Panel background images and reusable character images

In **Chat Design → General UI → Panel Backgrounds**, choose **Custom images** and assign the style to characters as usual. Set a shared image, optionally choose a different image for each native drawer, and disable any drawers you want the theme to control. Fit, crop position, tint and panel/screen attachment belong to the style. **Use theme** produces no panel-background override. Expanded editor columns and unrelated extension windows are outside this feature.

In a character's **Design** tab, **Panel background image → Custom image** replaces only the image on panels enabled by General UI, including their panel-specific images. **Use General UI image** or **Remove override** restores the style's image. Group appearance follows the existing stable character anchor; persona changes do not select panel styles.

The character override needs an enabled General UI style with **Panel Backgrounds → Custom images** selected and at least one panel enabled. A shared style image can remain empty when you use character overrides. Character Design now names the winning style and explains any missing prerequisite; assigning an override does not enable or reassign styles automatically.

In Chat Design, **Choose image** shows libraries only for characters explicitly checked in that style's Characters assignments. An eligible active character is preselected; otherwise the first eligible character is shown. Default and verse assignments do not add other libraries. With no checked characters, the picker explains how to add one and keeps the saved image URL unchanged.

In a character's Design tab, the picker stays on that character. Both banner and panel pickers browse the card's `_banners` and `_panel-images` folders together. **Assigned images** additionally shows image URLs explicitly referenced by that card's banner/panel settings, including its old shared-banner references. It does not enumerate the shared `user/images/banners` folder or infer ownership from filenames. Older unassigned shared uploads remain on disk but are hidden in these scoped pickers.

External file upload is available for the current character in Design, or the selected checked character in Chat Design, subject to Sprite Variations protection. Uploads use unique PNG filenames; animated inputs become a still image. Choose **Use image** to assign it. Shared legacy references can be explicitly copied into the selected character's library. No files are automatically moved, migrated or deleted. Removing a character from a style hides its library but does not clear an existing style image URL. Existing URLs can still be edited directly. Renamed/duplicated cards retain their explicit references.

New library uploads and copies require the active Sprite Variations bridge to confirm protection for both reserved folders. Until that capability is loaded, those writes remain disabled; assigned-image selection and URL assignment remain available. If either folder is explicitly allowed in Sprite Variations, restore its block before writing library images.

Explicitly allowing a reserved folder after images have been stored can make those existing images discoverable by Sprite Variations. The write guard prevents further uploads while allowed; it does not remove stored files or override your bridge settings.

Local image paths in style packs are references; their image bytes are not packaged. Character card exports also exclude sibling image-library files. Keep the referenced files when backing up or moving your setup. An unavailable image retains its URL and falls back to the panel's existing background color beneath the tint.

