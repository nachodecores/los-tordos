import "server-only";
import {cache} from 'react';
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAuthConfigured } from "@/lib/supabase/config";
import { hasPermission } from "./permissions.mjs";
import {getViewProfile} from '../admin/view-mode';

const authenticatedActor=cache(async()=>{
  if (!isAuthConfigured()) redirect("/auth/login");
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth/login");
  const [sessionResult,profileResult]=await Promise.all([
    supabase.rpc("staff_session_is_valid"),
    supabase.from("staff_profiles").select("*").eq("id",user.id).maybeSingle(),
  ]);
  const { data: validSession, error: sessionError } = sessionResult;
  if (sessionError || !validSession) redirect("/auth/denied");
  const { data: profile, error: profileError } = profileResult;
  if (profileError || !profile || !profile.active) redirect("/auth/denied");
  const viewProfile=await getViewProfile(profile);
  return { supabase, user, profile:viewProfile };
});
export async function requireActor({permission,allowSetup=false}={}){
  const actor=await authenticatedActor();
  if(!allowSetup&&actor.profile.onboarding_required)redirect('/auth/password');
  if(permission&&!hasPermission(actor.profile.roles,permission))redirect('/auth/denied');
  return actor;
}
