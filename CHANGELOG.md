# Changelog

Earlier releases were not recorded here.

## Unreleased

## 0.1.17 — 2026-12-17

- Customize TauriTavern’s App Assistant button with built-in and custom top bar icon sets. Existing AI response formatting icons apply to the same button.
- Choose a TauriTavern Model Only connection in the preset drawer’s Test tab.

## 0.1.16 — 2026-12-17

- Choose which Side Buttons appear and whether their wand-menu links stay visible. Turning off a shortcut restores its link when available. These settings are shared by Chat Design and the extension settings.
- Restore the chosen wand links when the Extensions menu reloads.

- The White Lotus side button follows the active preset flower and keeps the lotus for older versions of White Lotus.
- Fixed the image-library delete confirmation displaying `[object HTMLDivElement]` instead of the file path and warning for banners and panel backgrounds.

## 0.1.14 — 2026-12-15

- Raised the maximum font size for Dialogue and Message Text in Chat Design from 1.5em to 3em. Existing font sizes stay the same.

## 0.1.13 — 2026-12-01

- Fixed hover flashes on Porcelain, Keycaps, and Enamel Side Buttons. Default, Keycaps, Enamel, and Ribbon Tabs now keep a steady hover target at the button edges.
- Added Enamel, Cut Crystal, Ribbon Tabs, Porcelain, Keycaps, and Filmstrip Side Button styles. All six follow the active ST theme, support vertical and horizontal strips, and work with global and per-character style choices. Finishes use CSS with reduced-motion support and no additional background processing.
- Enabled practical character/group image deletion through the existing sprite endpoint only after repeated native all-file inventories report a single matching stem. Added directory/link/account and shared-avatar-folder checks, confirmation-time byte/metadata fingerprints, fresh rechecks, cooperating-tab locks, and post-delete verification. Existing filenames can qualify without migration; new imports already use UUIDs. Image-only listings, collisions, changed files and unavailable reads block deletion. No host delete permission or backend change is needed; external-process races remain explicitly disclosed.
- Persona image deletion retains the exact full-filename endpoint and now rechecks confirmed bytes. Known references, shared/unowned/external files remain protected; failed or uncertain deletion is reported without extension retries, and no image hiding is used.
- Added the Styles-style eye control to character (classic/expanded) and persona Design editing. It hides/shows the mounted editor without rebuilding fields, preserves drafts and scroll, and restores keyboard focus; Escape returns to the editor while inspecting.
- Matched persona Design's image chooser to the character popup using explicit persona indexing and its existing flat user/images/banners storage. Existing assigned images remain available; secure uploads use unique filenames and captured-persona guards, without character-folder ownership assumptions or automatic migration.
- Simplified character panel-image controls by removing persistent helper/readiness copy; inactive overrides show actionable feedback only when an image is assigned. Compacted the image-library header to a single title and smaller spacing, preserving error feedback and selection behavior.
- Added current-set bulk Theme color and Custom color actions to custom icon management, alongside individual custom tint selection. Original image/SVG sources and other sets are preserved; fixed tints persist in the sidecar and portable icon packs. API connection status keeps its host color indicator.
- Scoped character Design image pickers to that card and Chat Design pickers to explicitly checked characters on the style. Default and verse assignments no longer broaden the library browser. External uploads stay bound to an eligible selected card.
- Replaced the unowned shared-upload browser with Assigned images, showing only explicit banner/panel references for the selected character. Existing files and saved image URLs are preserved; changes to style membership invalidate stale picker selections and uploads.
- Matched the image picker to UIBedazzler’s modal surfaces, header/close controls, scrolling body and persistent action footer. Added compact image tiles, source links, search, readable selection labels, keyboard focus restoration and responsive layout.
- Fixed General UI’s Choose image button silently returning when no library character was selected. It now opens the picker directly, with the active appearance character preselected and character selection inside the picker; Existing uploads can be reused without choosing a library owner.
- Added clear Character Design feedback when a panel-image override is inactive because Chat Design is off, the winning General UI style uses theme backgrounds, or all panels are disabled. No assignments or enable settings are changed automatically.
- Connected guarded image uploads/copies to the Sprite Variations bridge’s read-only active capability. Unavailable protection or missing library ownership is explained beside the controls.
- Added native drawer background images under General UI, with shared and per-panel images, fit, position, tint, attachment and an isolated preview. Use theme leaves panel backgrounds unchanged; character Design can replace only the image on enabled panels.
- Added a reusable character banner/panel image picker with combined libraries and explicit Existing uploads selection/copy. Legacy URLs remain valid and clearing an assignment retains files. New library uploads remain gated pending verification of active Sprite Variations protection; persona banners are unchanged.
- Added icon-only portable pack export and explicit Import as new / Update existing icon-set destinations. Update review shows additions, changes, Return to base removals, base/hover changes and destination identity; updates keep the existing name, ID and global/character assignments.
- Added optimistic local/durable target checks, strict sidecar save reporting, rollback/recovery, and disjoint sidecar-change merging for reviewed icon imports. Cancellation during image preparation leaves metadata unchanged; unused uploads are reported. Icon-only imports never replace unrelated style categories.
- Validate archived raster decoding before uploads. Original-color API icons retain a theme-colored status underline; reduced motion suppresses custom hover movement.


## 0.1.12 — 2026-11-15

- Added horizontal Side Buttons with sideways scrolling and drag grips at each end. Choose the orientation in extension settings or Chat Design.
- Preserved browser zoom gestures over horizontal Side Buttons instead of treating them as sideways scrolling.
- Added saved Side Button ordering with drag handles, arrow controls, and a reset option. Orientation and order apply to all characters; unavailable extensions keep their place in saved orders.
- Kept Side Buttons in place through browser zoom and window resizing. Strips near an edge keep their gap, freely placed strips keep their relative position, and temporary screen constraints no longer overwrite the preferred placement. Existing saved positions migrate automatically.
- Kept Side Buttons visible and clickable when placed over chat messages. Weather Cycle and Super Agents panels now adapt to the strip's orientation and available screen space.
- Kept open Weather Cycle and Super Agents panels attached to their buttons while scrolling the strip or resizing the window.
- Added an Illustration Studio side button when its extension is available, initially before Sprite Variations in the button order. Its duplicate Extensions-menu entry is hidden while Side Buttons is enabled and restored when disabled.
- Added a Sprite Variations side button when the Character Expressions Local Classifier Bridge provides it.
- Fixed ST-CoPilot's floating icon reappearing when opening or minimizing its window while the replacement side button is active.
- Added clear-all controls for topic tags and condition words in expanded worldbook entries.
- Made “Read for this chat” in the expanded worldbook drawer remember whether it is collapsed after reopening the drawer or reloading the app.
- Added separate Grab and Grabbing custom-cursor support, including open/closed-hand filename recognition, without confusing them with the pointing Hand cursor.
- Expanded custom-cursor targets and manual overrides for Help, Wait, Progress, Crosshair, Zoom In/Out, and Alias. Improved coverage for cropper tools, sliders, resize handles, drag handles, sortable rows, and scrollbar thumbs.
- Added t-shirt, floppy disk, mountain/sun, home, mouse pointer, square, icons, heart, and theatre-mask mappings across all six general UI icon sets, including their Font Awesome aliases.

## 0.1.11 — 2026-11-04

- Added a Notebook side button that toggles the installed Notebook extension's editor. The original trigger is restored when Side Buttons is turned off.

## 0.1.10 — 2026-10-21

- Kept the Groups gallery visible when creating a group from Groups in the expanded character browser. Cancel restores the selected group's details and preserves the gallery's search, sorting, and page.
- Kept the Add Members list on its current page after adding a group member when Character Browser is enabled, including in the native group panel. If the last page becomes empty, the picker moves to the nearest remaining page.
- Closed the restored character drawer on startup when no chat is active and Character Browser plus Open on top-bar click are enabled. The top-bar button still opens the browser on request.
- Made group creation clearer in the expanded character browser: settings toggles come first, followed by text buttons for Add to Favorites and Create. Hid the redundant Back button in this view.
- Fixed dialogue gradients turning black or disappearing inside animated spans added by regex scripts. Spans retain their animations and can still provide their own colors or gradients.

## 0.1.9 — 2026-10-13

- Fixed theme text shadows darkening custom gradient Text Tags in message text and dialogue. Explicit shadows and glows in the tag's CSS are preserved.
- Added an “Ignore surrounding text colors” checkbox for each Text Tag. Effects can bypass message/dialogue colors and gradients, using their own CSS color or the theme's text color.
- Fixed animated Text Tags disappearing inside character and persona dialogue gradients. Tags retain the gradient during Pulse, Shake, and other CSS animations, and can still supply their own colors or gradients.

## 0.1.8 — 2026-10-09

- Added Fonts Text Tags with custom wrappers, scoped CSS/keyframe animations, copyable markup, starter effects, and live previews. Tags affect display only and follow Fonts style assignments.
- Fixed clicks in expanded text editors closing Advanced Definitions underneath them and preventing editor focus.
- Resolved the active persona name in shared narrator lore prompts instead of leaving `{{user}}` literal.
- Added an MIT license and started tracking project changes in this changelog.
