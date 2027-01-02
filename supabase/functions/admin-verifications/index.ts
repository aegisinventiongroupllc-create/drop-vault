import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";
import { recordSecurityDenial } from "../_shared/securityAccessEvents.ts";
import { purgeCustomerAge } from "../_shared/purgeCustomerAge.ts";
import { emailSafeReason } from "./emailSafeReason.ts";
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type":"application/json", "Cache-Control":"no-store", "Pragma":"no-cache", "Referrer-Policy":"no-referrer" } });
const schema = z.discriminatedUnion("action", [
 z.object({ action:z.literal("list"), audience:z.enum(["creator","customer"]).default("creator"), filter:z.enum(["pending","flagged","approved","rejected","all"]).default("pending"), offset:z.number().int().min(0).max(100000).default(0), country:z.string().regex(/^[A-Z]{2}$/).optional(), query:z.string().trim().max(100).default("") }),
 z.object({ action:z.literal("export"), audience:z.enum(["creator","customer"]).default("creator"), filter:z.enum(["pending","flagged","approved","rejected","all"]).default("pending"), offset:z.number().int().min(0).max(100000).default(0), country:z.string().regex(/^[A-Z]{2}$/).optional(), query:z.string().trim().max(100).default("") }),
 z.object({ action:z.literal("signed_urls"), audience:z.enum(["creator","customer"]).default("creator"), id:z.string().uuid() }),
 z.object({ action:z.literal("persona_list"), filter:z.enum(["waiting","approved","rejected","all"]).default("waiting"), offset:z.number().int().min(0).max(100000).default(0) }),
 z.object({ action:z.literal("persona_decide"), user_id:z.string().uuid(), status:z.enum(["approved","rejected"]), notes:z.string().trim().max(1000).default("") }),
 z.object({ action:z.literal("decide"), audience:z.enum(["creator","customer"]).default("creator"), id:z.string().uuid(), status:z.enum(["approved","rejected","flagged"]), notes:z.string().trim().max(1000).default(""), confirmed:z.boolean().default(false), face_confirmed:z.boolean().default(false), residence_country:z.string().regex(/^[A-Z]{2}$/).nullable().default(null), residence_confirmed:z.boolean().default(false) })
]);
Deno.serve(async req => {
 if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST") return json({error:"Method not allowed"},405);
 try {
 const url=Deno.env.get("SUPABASE_URL"),anonKey=Deno.env.get("SUPABASE_ANON_KEY"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anonKey||!serviceKey) return json({error:"Review service configuration unavailable"},503);
 const authorization=req.headers.get("authorization")??"";
 const client=createClient(url,anonKey,{global:{headers:{Authorization:authorization}}});
 const {data:{user},error:authError}=await client.auth.getUser();
 if(authError||!user) { await recordSecurityDenial("identity_access_denied","admin-verifications"); return json({error:"Administrator account sign-in required"},401); }
 const {data:admin,error:roleError}=await client.rpc("has_role",{_user_id:user.id,_role:"admin"});
 if(roleError||admin!==true) { await recordSecurityDenial("identity_access_denied","admin-verifications",user.id); return json({error:"Administrator privileges required"},403); }
 const parsed=schema.safeParse(await req.json());
 if(!parsed.success) return json({error:"Invalid review request"},400);
 const body=parsed.data;
 const service=createClient(url,serviceKey);
 // Persona checks: DTT sees only who was checked and Persona's result; the documents stay with Persona. Approval is the administrator's own decision.
 if(body.action==="persona_list") {
 let query=service.from("persona_inquiries").select("user_id,status,checked_at,dtt_decision,dtt_reviewed_at,dtt_notes",{count:"exact"}).eq("environment","live").order("checked_at",{ascending:true}).order("user_id");
 if(body.filter==="waiting") query=query.in("status",["approved","needs_review","declined"]).is("dtt_decision",null);
 else if(body.filter!=="all") query=query.eq("dtt_decision",body.filter);
 const {data,error,count}=await query.range(body.offset,body.offset+24);
 if(error) return json({error:"Unable to load Persona checks"},500);
 const ids=(data??[]).map(row=>row.user_id);
 const {data:profiles,error:profilesError}=ids.length?await service.from("profiles").select("user_id,email,display_name,country").in("user_id",ids):{data:[],error:null};
 if(profilesError)return json({error:"Account details unavailable"},500);
 const accessLog=await service.from("activity_logs").insert({user_id:user.id,user_role:"admin",action_type:"persona_queue_access",action_detail:"Read Persona check results",metadata:{accounts:ids,offset:body.offset},activity_date:new Date().toISOString().slice(0,10)});
 if(accessLog.error)return json({error:"Could not record review access"},500);
 const byId=new Map((profiles??[]).map(p=>[p.user_id,p]));
 return json({rows:(data??[]).map(row=>({...row,email:byId.get(row.user_id)?.email,display_name:byId.get(row.user_id)?.display_name,country:byId.get(row.user_id)?.country})),total:count??0});
 }
 if(body.action==="persona_decide") {
 const {error}=await client.rpc("review_persona_check",{_user:body.user_id,_status:body.status,_notes:body.notes});
 if(error) return json({error:error.message},400);
 return json({ok:true});
 }
 if(body.action==="list" || body.action==="export") {
 const columns="id,user_id,legal_first_name,legal_last_name,date_of_birth,id_front_path,id_back_path,selfie_path,status,reviewer_notes,reviewed_at,submitted_at,country,creator_username,document_expires_on,document_type,issuing_country,residence_country,residence_id_confirmed";
 if(body.action === "export" && body.audience === "customer") return json({error:"Customer identity exports are disabled. Use the private waiting list for contact details."},403);
 const customerColumns="id,user_id,legal_first_name,legal_last_name,date_of_birth,id_front_path,id_back_path,selfie_path,face_video_path,status,reviewer_notes,reviewed_at,submitted_at,country,creator_username,document_expires_on,document_type,issuing_country";
 let query=service.from(body.audience === "customer" ? "dtt_identity_reviews" : "creator_verifications").select(body.audience === "customer" ? customerColumns : body.action==="export"?`${columns},document_number,reviewer_id,identity_confirmed`:columns,{count:"exact"}).order("country").order("submitted_at",{ascending:true}).order("id");
 if(body.audience === "customer") query=query.eq("audience","customer");
 if(body.filter!=="all") query=query.eq("status",body.filter);
 if(body.country) query=query.eq("country",body.country);
 if(body.query) { const search=body.query.replace(/[^\p{L}\p{N}@ _-]/gu,""); if(search) query=query.or(`legal_first_name.ilike.%${search}%,legal_last_name.ilike.%${search}%,creator_username.ilike.%${search}%`); }
 const {data,error,count}=await query.range(body.offset,body.offset+24);
 if(error) return json({error:"Unable to load records"},500);
 const accessLog=await service.from("activity_logs").insert({user_id:user.id,user_role:"admin",action_type:"identity_queue_access",action_detail:"Read private human review queue",metadata:{audience:body.audience,record_ids:(data??[]).map(row=>row.id),offset:body.offset},activity_date:new Date().toISOString().slice(0,10)});
 if(accessLog.error)return json({error:"Could not record review access"},500);
 if(body.action==="export") {
 const recordIds=(data??[]).map(row=>row.id);
 const creatorIds=[...new Set((data??[]).map(row=>row.user_id))];
 const {data:events,error:eventError}=await service.from("creator_identity_events").select("*").in("verification_id",recordIds).order("created_at").limit(1000);
 const {data:manifests,error:manifestError}=await service.from("content_manifests").select("id,creator_id,title,recorded_on,participant_ids,status,created_at").in("creator_id",creatorIds).limit(1000);
 if(eventError||manifestError)return json({error:"Audit records unavailable"},500);
 const logged=await service.from("activity_logs").insert({user_id:user.id,user_role:"admin",action_type:"identity_audit_export",action_detail:"Exported private identity review page",metadata:{verification_ids:recordIds,offset:body.offset},activity_date:new Date().toISOString().slice(0,10)});
 if(logged.error)return json({error:"Could not record export access"},500);
 return json({exported_at:new Date().toISOString(),records:data??[],events:events??[],content_references:manifests??[],total:count??0,offset:body.offset,reference_limit:1000,notice:"Private records; not a certificate of legal compliance. Content and event references are capped at 1000 each."});
 }
 const ids=[...new Set((data??[]).map(row=>row.user_id))];
 const {data:profiles,error:profilesError}=ids.length?await service.from("profiles").select("user_id,email,display_name,country").in("user_id",ids):{data:[],error:null};
 if(profilesError)return json({error:"Account details unavailable"},500);
 const byId=new Map((profiles??[]).map(p=>[p.user_id,p]));
 const {data:faceRows,error:faceError}=body.audience === "creator" && data?.length ? await service.from("dtt_identity_reviews").select("id,creator_verification_id,face_video_path,real_person_confirmed_at").in("creator_verification_id",data.map(row=>row.id)) : {data:[],error:null};
 if(faceError)return json({error:"Face-review records unavailable"},500);
 const faceMap=new Map((faceRows??[]).map(row=>[row.creator_verification_id,row]));
 return json({rows:(data??[]).map(row=>({...row,face_video_path:body.audience === "customer" ? row.face_video_path : faceMap.get(row.id)?.face_video_path,real_person_confirmed_at:body.audience === "customer" ? null : faceMap.get(row.id)?.real_person_confirmed_at ?? null,email:byId.get(row.user_id)?.email,display_name:row.creator_username??byId.get(row.user_id)?.display_name,country:row.country??byId.get(row.user_id)?.country})),total:count??0});
 }
 if(body.action==="signed_urls") {
 const {data:row,error}=await service.from(body.audience === "customer" ? "dtt_identity_reviews" : "creator_verifications").select(body.audience === "customer" ? "user_id,document_bucket,id_front_path,id_back_path,selfie_path,face_video_path,audience" : "user_id,document_bucket,id_front_path,id_back_path,selfie_path").eq("id",body.id).single();
 if(error||!row) return json({error:"Record not found"},404);
 if(body.audience === "customer" && row.audience !== "customer")return json({error:"Record not found"},404);
 if(!["identity-documents","id-verifications","creator-2257-records","dtt-identity-review"].includes(row.document_bucket)) return json({error:"Invalid evidence bucket"},400);
 const paths=[row.id_front_path,row.id_back_path,row.selfie_path].filter(Boolean);
 if(paths.some(path=>!path.startsWith(`${row.user_id}/`)||path.includes("..")))return json({error:"Invalid evidence ownership"},400);
 const logged=await service.from("activity_logs").insert({user_id:user.id,user_role:"admin",action_type:"identity_document_view",action_detail:"Opened private human review evidence",metadata:{verification_id:body.id,audience:body.audience},activity_date:new Date().toISOString().slice(0,10)});
 if(logged.error)return json({error:"Could not record private document access"},500);
 const {data,error:signError}=await service.storage.from(row.document_bucket).createSignedUrls(paths,60);
 if(signError) return json({error:"Unable to open private images"},500);
 const {data:face,error:faceError}=body.audience === "creator" ? await service.from("dtt_identity_reviews").select("face_video_path").eq("creator_verification_id",body.id).maybeSingle() : {data:{face_video_path:row.face_video_path},error:null};
 if(faceError)return json({error:"Face-review unavailable"},500);
 let faceUrl: string | undefined;
 if(face?.face_video_path && (!face.face_video_path.startsWith(`${row.user_id}/`) || face.face_video_path.includes("..")))return json({error:"Invalid face evidence ownership"},400);
 if(face?.face_video_path) { const signed=await service.storage.from("dtt-identity-review").createSignedUrl(face.face_video_path,60); if(signed.error)return json({error:"Cannot open face video"},500);faceUrl=signed.data?.signedUrl; }
 return json({urls:{...Object.fromEntries((data??[]).filter(item=>item.signedUrl).map(item=>[item.path,item.signedUrl])),...(faceUrl && face?.face_video_path ? {[face.face_video_path]:faceUrl} : {})}});
 }
 const {data:faceRecord,error:faceLookupError}=body.audience === "customer" ? await service.from("dtt_identity_reviews").select("id").eq("id",body.id).eq("audience","customer").maybeSingle() : await service.from("dtt_identity_reviews").select("id").eq("creator_verification_id",body.id).maybeSingle();
 if(faceLookupError || (body.audience === "customer" && !faceRecord))return json({error:"Review unavailable"},400);
 const {data:creatorId,error}=faceRecord ? await client.rpc("review_dtt_identity",{_id:faceRecord.id,_status:body.status,_notes:body.notes,_confirmed:body.confirmed,_face_confirmed:body.face_confirmed,_residence_country:body.residence_country,_residence_confirmed:body.residence_confirmed}) : await client.rpc("review_creator_identity_with_residence",{_id:body.id,_status:body.status,_notes:body.notes,_confirmed:body.confirmed,_residence_country:body.residence_country,_residence_confirmed:body.residence_confirmed});
 if(error) return json({error:error.message},400);
 if(body.audience === "customer" && body.status !== "flagged") {
   const secret=Deno.env.get("DTT_CUSTOMER_AUDIT_KEY");
   if(!secret)return json({ok:true,cleanup:"pending",notification:"unavailable"});
   try {const cleanup=await purgeCustomerAge(service,body.id,secret);return json({ok:true,cleanup,notification:"unavailable"});}
   catch{return json({ok:true,cleanup:"pending",notification:"unavailable"});}
 }
 const {data:profile}=await service.from("profiles").select("email,display_name").eq("user_id",creatorId).maybeSingle();
 let notification="unavailable";
 if(body.audience === "creator" && body.status!=="flagged" && profile?.email) {
 try { const result=await sendTemplateEmail(body.status==="approved"?"creator-approved":"creator-declined",profile.email,{templateData:{name:profile.display_name??undefined,reason:emailSafeReason(body.notes)},idempotencyKey:`creator-review-${body.id}-${body.status}`}); notification=result.sent?"sent":"suppressed"; }
 catch {notification="failed";}
 }
 return json({ok:true,notification});
 } catch {return json({error:"Unable to process verification request"},500);}
});
