'use server';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {requireActor} from '@/lib/auth/access';
import {VIEW_COOKIE,panelViews} from '@/lib/admin/view-mode.mjs';

export async function switchPanelView(view) {
 const {profile}=await requireActor();
 if (!panelViews(profile).includes(view)) redirect('/admin/dashboard');
 (await cookies()).set(VIEW_COOKIE,`${profile.id}:${view}`,{
  httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',
  path:'/',maxAge:60*60*24*90,
 });
 redirect('/admin/dashboard');
}
