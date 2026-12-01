// Three-way merge used only by reviewed imports; disjoint sidecar edits survive.
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const canonical = value => Array.isArray(value) ? value.map(canonical) : object(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const stable = value => JSON.stringify(canonical(value));
export function mergeReviewedSidecar(base, live, saved, path = '') {
    if (stable(live) === stable(saved) || stable(saved) === stable(base)) return structuredClone(live);
    if (stable(live) === stable(base)) return structuredClone(saved);
    if (object(live) && object(saved) && (object(base) || base === undefined)) {
        const result = Object.create(null);
        for (const key of new Set([...Object.keys(base || {}), ...Object.keys(live), ...Object.keys(saved)])) {
            const value = key === 'lastModified' && !path ? live[key] : mergeReviewedSidecar(base?.[key], live[key], saved[key], `${path}/${key}`);
            if (value !== undefined) result[key] = value;
        }
        return { ...result };
    }
    throw new Error(`Saved sidecar data changed concurrently at ${path || '/'}. Reopen and review the current library.`);
}

export function reconcileSidecar(target, value) {
    for (const key of Object.keys(target)) if (!(key in value)) delete target[key];
    for (const [key, child] of Object.entries(value)) {
        if (Object.hasOwn(target, key) && object(target[key]) && object(child)) reconcileSidecar(target[key], child);
        else Object.defineProperty(target, key, { value: structuredClone(child), writable: true, enumerable: true, configurable: true });
    }
}
