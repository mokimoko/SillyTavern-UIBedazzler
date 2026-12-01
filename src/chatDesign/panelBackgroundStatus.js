import { getAllStyles, isChatDesignEnabled } from './storage.js';
import { resolveGeneralUiStyle } from './generalUi.js';
import { PANEL_TARGETS, normalizePanelBackground } from './panelBackground.js';
import { cleanAvatar } from '../design/designUtils.js';
import { getAppearanceAvatar } from './chatScope.js';
import { isEasthavenChatDesignPaused } from './easthavenCompat.js';

/** Explain dormant image-only overrides without changing style assignments or enablement. */
export function getPanelOverrideStatus(avatar) {
    if (!isChatDesignEnabled()) return { ready: false, text: 'The image override is inactive because Chat Design is off. Enable Chat Design, then enable Custom images in the General UI style assigned to this character.' };
    if (isEasthavenChatDesignPaused()) return { ready: false, text: 'The image override is inactive because Chat Design is paused while Easthaven native VN mode owns the layout.' };
    const identity = cleanAvatar(avatar), style = resolveGeneralUiStyle(getAllStyles(), identity);
    if (!style) return { ready: false, text: 'The image override is inactive because no enabled General UI style applies to this character. Assign a General UI style or choose a default, then enable Panel Backgrounds → Custom images.' };
    const p = normalizePanelBackground(style.properties?.panelBackground);
    if (p.mode !== 'custom') return { ready: false, text: `The image override is inactive because General UI style “${style.name}” uses the theme for panel backgrounds. Open Chat Design → General UI → ${style.name} → Panel Backgrounds and choose Custom images. No shared image is required when using a character override.` };
    const enabled = PANEL_TARGETS.filter(target => p.panels[target.key].enabled);
    if (!enabled.length) return { ready: false, text: `The image override is inactive because all panels are disabled in General UI style “${style.name}”. Enable at least one panel under Panel Backgrounds.` };
    if (getAppearanceAvatar() !== identity) return { ready: true, text: `Ready for ${enabled.length} enabled native panels under “${style.name}”. Open this character’s chat to see the override; groups use their stable appearance character.` };
    return { ready: true, text: `Ready for ${enabled.length} enabled native panels under “${style.name}”. Open a native drawer to see the image. Fit, tint and position remain controlled by that style.` };
}
