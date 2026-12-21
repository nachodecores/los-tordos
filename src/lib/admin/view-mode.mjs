import {ROLES} from '../auth/permissions.mjs';
export const VIEW_COOKIE = 'lt-panel-view';

export function panelViews(profile) {
 return [...new Set(profile.assignedRoles??profile.roles)].filter(role=>Object.hasOwn(ROLES,role));
}

// Cada vista corresponde exclusivamente a un rol asignado, incluso para admin.
export function resolvePanelView(profile, preference) {
 const roles=panelViews(profile);
 const selected=roles.find(role=>preference===`${profile.id}:${role}`);
 return selected??(roles.includes('admin')?'admin':roles.includes('reparto')?'reparto':roles[0]);
}

export function profileForView(profile, preference) {
 const role=resolvePanelView(profile,preference);
 return {...profile,assignedRoles:panelViews(profile),roles:role?[role]:[]};
}
