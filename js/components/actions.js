// Action registries used with event delegation: data-act, data-form, data-input, data-change.
export const actions = {};
export const forms = {};
export const inputs = {};
export const changes = {};
export const act = (m) => Object.assign(actions, m);
export const onForm = (m) => Object.assign(forms, m);
export const onInput = (m) => Object.assign(inputs, m);
export const onChange = (m) => Object.assign(changes, m);
