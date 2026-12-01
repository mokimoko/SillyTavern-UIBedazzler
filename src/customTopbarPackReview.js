// Immutable review tokens and full-snapshot diffs for portable icon updates.
import { getCustomTopbarSet, getCustomTopbarSets, CUSTOM_TOPBAR_SLOTS, customTopbarRevision } from './customTopbarIcons.js';


export function reviewCustomTopbarUpdate(resource, destinationId) {
    const target = getCustomTopbarSet(destinationId);
    if (!target) throw new Error('The selected destination no longer exists. Review again.');
    const changes = CUSTOM_TOPBAR_SLOTS.flatMap(slot => {
        const before = target.slots[slot.id], after = resource.slots[slot.id];
        return !before && !after ? [] : [{ id: slot.id, label: slot.label,
            action: !after ? 'Return to base' : !before ? 'Add' : customTopbarRevision(before) === customTopbarRevision(after) ? 'Unchanged' : 'Change' }];
    });
    return { destinationId, name: target.name, expectedRevision: customTopbarRevision(target), changes,
        base: [target.baseSet, resource.baseSet || 'default'], hover: [target.hover, resource.hover || 'none'] };
}

export function iconUpdateChoices() {
    return getCustomTopbarSets().map(set => ({ id: set.id, name: set.name }));
}
