const PREFIX = 'model-target:';

export function isModelOnlyRef(ref) {
    return typeof ref === 'string' && ref.startsWith(PREFIX);
}

export function modelOnlyProfiles(context) {
    const settings = context?.extensionSettings;
    const service = context?.ConnectionManagerRequestService;
    const targets = settings?.connectionManager?.modelTargets;
    if (!service?.sendRequest || settings?.disabledExtensions?.includes('connection-manager') || !Array.isArray(targets)) return [];
    return targets.filter(target => target?.kind === 'tauritavern.modelTarget' && target.mode === 'cc'
        && target.id && target.model && (service.isProfileSupported?.(target) ?? true))
        .map(target => ({
            id: PREFIX + target.id,
            name: (target.name || target.model) + ' (Model Only)',
            api: target.api,
            model: target.model,
            proxy: target.proxy,
            'api-url': target['api-url'],
            'custom-api-format': target['custom-api-format'],
            'secret-id': target.secretRef?.id,
        }));
}

export function modelOnlyRequestService(context, ref) {
    const profile = modelOnlyProfiles(context).find(item => item.id === ref);
    if (!profile) throw new Error('The saved Model Only connection is unavailable.');
    // Give this request its own profile lookup while retaining host routing,
    // credential handling, and response processing.
    return Object.create(context.ConnectionManagerRequestService, {
        getProfile: { value: () => profile },
    });
}

export function appendModelOnlyOptions(select, context, current = '') {
    const profiles = modelOnlyProfiles(context);
    if (profiles.length) {
        const group = document.createElement('optgroup');
        group.label = 'Model Only';
        for (const profile of profiles) group.append(new Option(profile.name, profile.id));
        select.append(group);
    }
    if (isModelOnlyRef(current)) {
        if (!profiles.some(profile => profile.id === current)) {
            select.add(new Option('Saved Model Only connection unavailable', current));
        }
        select.value = current;
    }
}
