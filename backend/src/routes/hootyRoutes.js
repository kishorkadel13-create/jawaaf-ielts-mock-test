import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { supabaseAdmin } from '../config/supabase.js';
import { createNotifications, notifyRoles } from '../services/notificationService.js';

const router = Router();
const publicLimit = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });
const privateLimit = rateLimit({ windowMs: 60_000, limit: 50, standardHeaders: true, legacyHeaders: false });
const clean = (v, max = 5000) => String(v || '').replace(/<[^>]*>/g, '').trim().slice(0, max);
const staff = req => ['teacher','admin','super_admin'].includes(req.user?.role);
const admin = req => ['admin','super_admin'].includes(req.user?.role);
const fail = (res, error, status=400) => res.status(status).json({ error, message: error });
const conversationAccess = async (req, id) => {
  const { data } = await supabaseAdmin.from('support_conversations').select('*').eq('id',id).maybeSingle();
  if (!data) return { error: 'Conversation not found', status:404 };
  if (req.user.role === 'student' && data.student_id !== req.user.id) return { error:'Forbidden',status:403 };
  if (req.user.role === 'teacher' && data.assigned_to !== req.user.id && !(data.assigned_to === null && data.status === 'open')) return { error:'Forbidden',status:403 };
  if (!['student','teacher','admin','super_admin'].includes(req.user.role)) return {error:'Forbidden',status:403};
  return { data };
};

// Public FAQ answers are curated database content; no generative model is called.
router.get('/faqs', publicLimit, async (req,res) => {
  const {data:setting}=await supabaseAdmin.from('hooty_settings').select('value').eq('key','enabled').maybeSingle();
  if(setting?.value===false)return res.json({data:[]});
  const { data,error } = await supabaseAdmin.from('hooty_faqs').select('id,question,answer,category,keywords,sort_order').eq('is_published',true).order('sort_order').limit(100);
  if(error) return fail(res,'Could not load help articles',503);
  res.json({data:data||[]});
});
router.post('/unanswered', publicLimit, async (req,res) => {
  const query=clean(req.body?.query,500); if(query.length<2) return fail(res,'Please enter a longer question.');
  const { error }=await supabaseAdmin.from('hooty_unanswered_queries').insert({query,page_path:clean(req.body?.page_path,300)||null});
  if(error) return fail(res,'Could not save your question',503); res.status(201).json({ok:true});
});

router.use(authMiddleware, privateLimit);
router.get('/conversations', async(req,res)=>{
  let q=supabaseAdmin.from('support_conversations').select('*,student:profiles!support_conversations_student_id_fkey(id,full_name,email),assignee:profiles!support_conversations_assigned_to_fkey(id,full_name)').order('last_message_at',{ascending:false}).limit(Math.min(50,Math.max(1,Number(req.query.limit)||25)));
  if(req.user.role==='student') q=q.eq('student_id',req.user.id);
  else if(req.user.role==='teacher') q=q.or(`assigned_to.eq.${req.user.id},and(assigned_to.is.null,status.eq.open)`);
  else if(!admin(req)) return fail(res,'Forbidden',403);
  const {data,error}=await q; if(error) return fail(res,'Could not load conversations',503);
  res.json({data:data||[]});
});
router.post('/conversations', async(req,res)=>{
  if(req.user.role!=='student') return fail(res,'Only students can start a support conversation',403);
  const subject=clean(req.body?.subject,180), body=clean(req.body?.message,5000), category=clean(req.body?.category,32);
  if(subject.length<3||body.length<1) return fail(res,'Add a subject and message.');
  if(!['Reading','Listening','Writing','Speaking','Account','Technical','General'].includes(category)) return fail(res,'Choose a valid category.');
  const {data:conv,error}=await supabaseAdmin.from('support_conversations').insert({student_id:req.user.id,subject,category}).select('*').single();
  if(error) return fail(res,'Could not create conversation',503);
  const {data:msg,error:msgError}=await supabaseAdmin.from('support_messages').insert({conversation_id:conv.id,sender_id:req.user.id,sender_role:'student',body,client_message_id:req.body?.client_message_id||null}).select('*').single();
  if(msgError){await supabaseAdmin.from('support_conversations').delete().eq('id',conv.id);return fail(res,'Could not send initial message',503);}
  await notifyRoles({roles:['teacher','admin','super_admin'],actorId:req.user.id,type:'support_message',title:'New student question',body:`${subject} · ${category}`,link:'/teacher/messages',metadata:{conversation_id:conv.id}});
  res.status(201).json({data:{...conv,messages:[msg]}});
});
router.get('/conversations/:id/messages',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id); if(access.error)return fail(res,access.error,access.status);
  const limit=Math.min(100,Math.max(1,Number(req.query.limit)||50));
  const {data,error}=await supabaseAdmin.from('support_messages').select('*,attachments:support_message_attachments(*)').eq('conversation_id',req.params.id).order('created_at',{ascending:true}).limit(limit);
  if(error)return fail(res,'Could not load messages',503);
  await supabaseAdmin.from('support_conversation_reads').upsert({conversation_id:req.params.id,user_id:req.user.id,last_read_at:new Date().toISOString()},{onConflict:'conversation_id,user_id'});
  res.json({data:data||[]});
});
router.post('/conversations/:id/messages',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id); if(access.error)return fail(res,access.error,access.status);
  const body=clean(req.body?.body,5000), clientId=clean(req.body?.client_message_id,36);
  if(!body)return fail(res,'Write a message before sending.');
  const role=req.user.role;
  const {data,error}=await supabaseAdmin.from('support_messages').insert({conversation_id:req.params.id,sender_id:req.user.id,sender_role:role,body,client_message_id:clientId||null}).select('*').single();
  if(error){if(error.code==='23505'){const {data:existing}=await supabaseAdmin.from('support_messages').select('*').eq('sender_id',req.user.id).eq('client_message_id',clientId).maybeSingle();if(existing)return res.json({data:existing});} return fail(res,'Message could not be saved',503);}
  await supabaseAdmin.from('support_conversations').update({last_message_at:data.created_at,updated_at:data.created_at,status:role==='student'&&['resolved','closed'].includes(access.data.status)?'open':access.data.status}).eq('id',req.params.id);
  if(role==='student'){
    if(access.data.assigned_to) await createNotifications([{user_id:access.data.assigned_to,actor_id:req.user.id,type:'support_message',title:'Student replied',body:access.data.subject,link:'/teacher/messages',metadata:{conversation_id:req.params.id}}]);
    else await notifyRoles({roles:['teacher','admin','super_admin'],actorId:req.user.id,type:'support_message',title:'Student replied',body:access.data.subject,link:'/teacher/messages',metadata:{conversation_id:req.params.id}});
  } else await createNotifications([{user_id:access.data.student_id,actor_id:req.user.id,type:'support_message',title:'Instructor replied',body:access.data.subject,link:'/dashboard',metadata:{conversation_id:req.params.id}}]);
  res.status(201).json({data});
});
router.post('/conversations/:id/claim',async(req,res)=>{
  if(!staff(req))return fail(res,'Forbidden',403);
  const {data,error}=await supabaseAdmin.rpc('claim_support_conversation',{p_conversation_id:req.params.id,p_user_id:req.user.id});
  if(error)return fail(res,error.message||'Could not claim conversation',409);
  res.json({data});
});
router.patch('/conversations/:id',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id);if(access.error)return fail(res,access.error,access.status);
  if(!staff(req))return fail(res,'Forbidden',403);
  const update={};
  if(['resolved','open','closed'].includes(req.body?.status)) update.status=req.body.status;
  if(req.body?.assigned_to!==undefined){if(!admin(req))return fail(res,'Only administrators can reassign conversations',403);update.assigned_to=req.body.assigned_to||null;update.status=update.assigned_to?'assigned':'open';}
  if(!Object.keys(update).length)return fail(res,'No valid update supplied');
  const {data,error}=await supabaseAdmin.from('support_conversations').update({...update,updated_at:new Date().toISOString()}).eq('id',req.params.id).select('*').single();
  if(error)return fail(res,'Could not update conversation',503);
  if(update.assigned_to!==undefined){
    await supabaseAdmin.from('support_assignment_history').insert({conversation_id:data.id,changed_by:req.user.id,assigned_to:data.assigned_to});
    if(data.assigned_to)await createNotifications([{user_id:data.assigned_to,actor_id:req.user.id,type:'support_message',title:'Conversation assigned to you',body:data.subject,link:'/teacher/messages',metadata:{conversation_id:data.id}}]);
  }
  res.json({data});
});
router.post('/conversations/:id/attachments/upload',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id);if(access.error)return fail(res,access.error,access.status);
  const {file_name,mime_type,size_bytes}=req.body||{};
  if(!['image/png','image/jpeg','image/webp'].includes(mime_type)||Number(size_bytes)>5242880||Number(size_bytes)<1)return fail(res,'Use a PNG, JPEG or WebP image up to 5 MB.');
  const path=`${req.params.id}/${req.user.id}/${randomUUID()}`;
  const {data,error}=await supabaseAdmin.storage.from('support-attachments').createSignedUploadUrl(path,{upsert:false});
  if(error)return fail(res,'Could not prepare secure upload',503);
  res.json({data:{path,token:data.token,signedUrl:data.signedUrl,file_name:clean(file_name,180),mime_type,size_bytes:Number(size_bytes)}});
});
router.get('/attachments/:id/url',async(req,res)=>{
  const {data:row,error}=await supabaseAdmin.from('support_message_attachments').select('storage_path,message:support_messages(conversation_id)').eq('id',req.params.id).maybeSingle();
  if(error||!row)return fail(res,'Attachment not found',404);
  const access=await conversationAccess(req,row.message.conversation_id);if(access.error)return fail(res,access.error,access.status);
  const {data}=await supabaseAdmin.storage.from('support-attachments').createSignedUrl(row.storage_path,60);
  if(!data?.signedUrl)return fail(res,'Could not access attachment',503);res.json({url:data.signedUrl});
});
router.post('/messages/:id/attachments',async(req,res)=>{
  const {data:message}=await supabaseAdmin.from('support_messages').select('id,conversation_id').eq('id',req.params.id).maybeSingle();
  if(!message)return fail(res,'Message not found',404);const access=await conversationAccess(req,message.conversation_id);if(access.error)return fail(res,access.error,access.status);
  const {path,file_name,mime_type,size_bytes}=req.body||{};
  if(!String(path||'').startsWith(`${message.conversation_id}/${req.user.id}/`)||!['image/png','image/jpeg','image/webp'].includes(mime_type)||Number(size_bytes)>5242880)return fail(res,'Invalid attachment',400);
  const {data,error}=await supabaseAdmin.from('support_message_attachments').insert({message_id:message.id,storage_path:path,file_name:clean(file_name,180),mime_type,size_bytes:Number(size_bytes)}).select('*').single();
  if(error)return fail(res,'Could not attach uploaded image',503);res.status(201).json({data});
});

router.get('/admin/faqs',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const {data,error}=await supabaseAdmin.from('hooty_faqs').select('*').order('updated_at',{ascending:false});if(error)return fail(res,'Could not load FAQs',503);res.json({data:data||[]});});
router.post('/admin/faqs',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const row={question:clean(req.body?.question,240),answer:clean(req.body?.answer,5000),category:clean(req.body?.category,40)||'General',keywords:Array.isArray(req.body?.keywords)?req.body.keywords.map(x=>clean(x,50)).slice(0,20):[],is_published:Boolean(req.body?.is_published),sort_order:Number(req.body?.sort_order)||0,created_by:req.user.id};if(row.question.length<3||!row.answer)return fail(res,'Question and answer are required.');const {data,error}=await supabaseAdmin.from('hooty_faqs').insert(row).select('*').single();if(error)return fail(res,'Could not save FAQ',503);res.status(201).json({data});});
router.patch('/admin/faqs/:id',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const row={updated_at:new Date().toISOString()};for(const key of ['question','answer','category'])if(req.body?.[key]!==undefined)row[key]=clean(req.body[key],key==='answer'?5000:240);if(req.body?.keywords)row.keywords=req.body.keywords.map(x=>clean(x,50)).slice(0,20);if(typeof req.body?.is_published==='boolean')row.is_published=req.body.is_published;if(req.body?.sort_order!==undefined)row.sort_order=Number(req.body.sort_order)||0;const {data,error}=await supabaseAdmin.from('hooty_faqs').update(row).eq('id',req.params.id).select('*').single();if(error)return fail(res,'Could not update FAQ',503);res.json({data});});
router.delete('/admin/faqs/:id',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const {error}=await supabaseAdmin.from('hooty_faqs').delete().eq('id',req.params.id);if(error)return fail(res,'Could not delete FAQ',503);res.status(204).end();});
router.get('/admin/overview',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const [conversations,openCount,faqs,unanswered,teachers]=await Promise.all([supabaseAdmin.from('support_conversations').select('id,status,assigned_to,last_message_at,subject,category,student:profiles!support_conversations_student_id_fkey(id,full_name,email)',{count:'exact'}).order('last_message_at',{ascending:false}).limit(100),supabaseAdmin.from('support_conversations').select('id',{count:'exact',head:true}).eq('status','open'),supabaseAdmin.from('hooty_faqs').select('*').order('updated_at',{ascending:false}),supabaseAdmin.from('hooty_unanswered_queries').select('*').is('reviewed_at',null).order('created_at',{ascending:false}).limit(100),supabaseAdmin.from('profiles').select('id,full_name,email').eq('role','teacher')]);if(conversations.error||openCount.error||faqs.error||unanswered.error||teachers.error)return fail(res,'Could not load Hooty management data',503);res.json({conversations:conversations.data||[],faqs:faqs.data||[],unanswered:unanswered.data||[],teachers:teachers.data||[],counts:{total:conversations.count||0,open:openCount.count||0}});});
router.patch('/admin/unanswered/:id',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const {error}=await supabaseAdmin.from('hooty_unanswered_queries').update({reviewed_at:new Date().toISOString(),resolved_faq_id:req.body?.resolved_faq_id||null}).eq('id',req.params.id);if(error)return fail(res,'Could not update query',503);res.json({ok:true});});
router.get('/admin/settings',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const {data,error}=await supabaseAdmin.from('hooty_settings').select('*');if(error)return fail(res,'Could not load settings',503);res.json({data:data||[]});});
router.put('/admin/settings/:key',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const key=clean(req.params.key,60);if(!['enabled','welcome_message','attachment_limit_mb'].includes(key))return fail(res,'Unsupported setting');const {data,error}=await supabaseAdmin.from('hooty_settings').upsert({key,value:req.body?.value,updated_by:req.user.id,updated_at:new Date().toISOString()}).select('*').single();if(error)return fail(res,'Could not save setting',503);res.json({data});});

export default router;
