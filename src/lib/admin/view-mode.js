import 'server-only';
import {cookies} from 'next/headers';
import {resolvePanelView,profileForView,VIEW_COOKIE} from './view-mode.mjs';

export async function getPanelView(profile) {
 return resolvePanelView(profile,(await cookies()).get(VIEW_COOKIE)?.value);
}

export async function getViewProfile(profile) {
 return profileForView(profile,(await cookies()).get(VIEW_COOKIE)?.value);
}
