// Optional fixed tint; absence keeps the icon tied to the host/theme color.
export function normalizeCustomIconColor(value) {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : '';
}

export function customIconRendering(entry) {
    if (entry?.render === 'original') return { render: 'original' };
    const color = normalizeCustomIconColor(entry?.color);
    return color ? { render: 'tint', color } : { render: 'tint' };
}

export function packedCustomIconRendering(entry) {
    if (entry.color != null && !normalizeCustomIconColor(entry.color)) {
        throw new Error('Invalid custom icon color. Use a six-digit hex color.');
    }
    return customIconRendering(entry);
}
