import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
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
const ATTACHMENT_BUCKET='support-attachments';
const MAX_ATTACHMENT_BYTES=Math.min(10*1024*1024,Math.max(1,Number(process.env.HOOTY_MAX_ATTACHMENT_BYTES)||10*1024*1024));
const MAX_ATTACHMENTS_PER_MESSAGE=Math.min(10,Math.max(1,Number(process.env.HOOTY_MAX_ATTACHMENTS_PER_MESSAGE)||5));
const ATTACHMENT_TYPES={
  pdf:{mime:'application/pdf',aliases:['application/x-pdf']},doc:{mime:'application/msword'},docx:{mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'},
  xls:{mime:'application/vnd.ms-excel'},xlsx:{mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},ppt:{mime:'application/vnd.ms-powerpoint'},pptx:{mime:'application/vnd.openxmlformats-officedocument.presentationml.presentation'},
  txt:{mime:'text/plain'},png:{mime:'image/png'},jpg:{mime:'image/jpeg'},jpeg:{mime:'image/jpeg'},webp:{mime:'image/webp'},mp3:{mime:'audio/mpeg',aliases:['audio/mp3']},wav:{mime:'audio/wav',aliases:['audio/x-wav','audio/wave']},m4a:{mime:'audio/mp4',aliases:['audio/x-m4a']}
};
const cleanFilename=value=>basename(String(value||'').replace(/\\/g,'/')).replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,180);
const attachmentMime=(filename,claimed)=>{const ext=filename.split('.').pop()?.toLowerCase();const rule=ATTACHMENT_TYPES[ext];if(!rule)return null;const mime=String(claimed||'').toLowerCase();return (!mime||mime===rule.mime||(rule.aliases||[]).includes(mime))?rule.mime:null;};
const sniffAttachment=(ext,buffer)=>{
  if(!buffer?.length)return false;
  if(ext==='pdf')return buffer.subarray(0,5).toString('ascii')==='%PDF-';
  if(ext==='png')return buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if(['jpg','jpeg'].includes(ext))return buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff;
  if(ext==='webp')return buffer.subarray(0,4).toString('ascii')==='RIFF'&&buffer.subarray(8,12).toString('ascii')==='WEBP';
  if(['doc','xls','ppt'].includes(ext))return buffer.subarray(0,8).equals(Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1]));
  if(['docx','xlsx','pptx'].includes(ext))return buffer.subarray(0,4).equals(Buffer.from([0x50,0x4b,0x03,0x04]));
  if(ext==='mp3')return buffer.subarray(0,3).toString('ascii')==='ID3'||(buffer[0]===0xff&&(buffer[1]&0xe0)===0xe0);
  if(ext==='wav')return buffer.subarray(0,4).toString('ascii')==='RIFF'&&buffer.subarray(8,12).toString('ascii')==='WAVE';
  if(ext==='m4a')return buffer.subarray(4,8).toString('ascii')==='ftyp';
  if(ext==='txt'){if(buffer.includes(0))return false;try{new TextDecoder('utf-8',{fatal:true}).decode(buffer);return true;}catch{return false;}}
  return false;
};
const validateUploadedAttachment=async({path,conversationId,userId,fileName,mimeType,sizeBytes})=>{
  const safeName=cleanFilename(fileName),normalizedMime=attachmentMime(safeName,mimeType),ext=safeName.split('.').pop()?.toLowerCase();
  const declaredSize=Number(sizeBytes);
  if(!safeName||!normalizedMime||!Number.isSafeInteger(declaredSize)||declaredSize<1||declaredSize>MAX_ATTACHMENT_BYTES||!String(path||'').startsWith(`${conversationId}/${userId}/`))return {error:'Invalid file name, type, size or upload path.'};
  const {data,error}=await supabaseAdmin.storage.from(ATTACHMENT_BUCKET).download(path);
  if(error||!data)return {error:'Uploaded file could not be verified.'};
  const buffer=Buffer.from(await data.arrayBuffer());
  if(buffer.length!==declaredSize||buffer.length>MAX_ATTACHMENT_BYTES||!sniffAttachment(ext,buffer))return {error:'File content does not match its declared type or size.'};
  return {data:{storage_path:path,file_name:safeName,mime_type:normalizedMime,size_bytes:buffer.length}};
};
const attachmentOnlyMessage=(attachments)=>{
  if(attachments.length>1)return `Sent ${attachments.length} attachments.`;
  const mime=attachments[0]?.mime_type||'';
  if(mime==='application/pdf')return 'Sent a PDF document.';
  if(mime.startsWith('image/'))return 'Sent an image.';
  if(mime.startsWith('audio/'))return 'Sent an audio file.';
  return 'Sent a document.';
};
const removeUnattachedUploads=async(conversationId,userId,paths)=>{
  const owned=[...new Set((paths||[]).filter(path=>typeof path==='string'&&path.startsWith(`${conversationId}/${userId}/`)))];
  if(!owned.length)return;
  const {data}=await supabaseAdmin.from('support_message_attachments').select('storage_path').in('storage_path',owned);
  const attached=new Set((data||[]).map(row=>row.storage_path));
  const orphaned=owned.filter(path=>!attached.has(path));
  if(orphaned.length)await supabaseAdmin.storage.from(ATTACHMENT_BUCKET).remove(orphaned);
};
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
  if(!['student','teacher','admin','super_admin'].includes(req.user.role)) return fail(res,'Forbidden',403);
  const limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit,10)||25));
  const offset=Math.max(0,Number.parseInt(req.query.offset,10)||0);
  const search=clean(req.query.search,100)||null;
  const filter=clean(req.query.filter,32)||'all';
  const sort=clean(req.query.sort,32)||'latest';
  const allowedFilters=['all','unread','awaiting_reply','replied','resolved','assigned_to_me','unassigned'];
  if(!allowedFilters.includes(filter)||!['latest','oldest_pending'].includes(sort)) return fail(res,'Invalid inbox filter or sort order.');
  const {data,error}=await supabaseAdmin.rpc('get_support_conversation_inbox',{p_user_id:req.user.id,p_role:req.user.role,p_filter:filter,p_search:search,p_sort:sort,p_limit:limit,p_offset:offset});
  if(error) return fail(res,'Could not load conversations',503);
  res.json({data:data||[],limit,offset});
});
router.get('/unread-count',async(req,res)=>{
  if(!['student','teacher','admin','super_admin'].includes(req.user.role)) return fail(res,'Forbidden',403);
  const {data,error}=await supabaseAdmin.rpc('get_support_unread_counts',{p_user_id:req.user.id,p_role:req.user.role});
  if(error) return fail(res,'Could not load unread message counts',503);
  res.json({data:data||{unread_messages:0,unread_conversations:0,awaiting_reply:0,total:0,resolved:0,unassigned:0}});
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
  await notifyRoles({roles:['teacher','admin','super_admin'],actorId:req.user.id,type:'support_message',title:'New student question',body:`${subject} · ${category}`,link:`/teacher/messages?conversationId=${conv.id}`,metadata:{conversation_id:conv.id}});
  res.status(201).json({data:{...conv,messages:[msg]}});
});
router.get('/conversations/:id/messages',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id); if(access.error)return fail(res,access.error,access.status);
  const limit=Math.min(100,Math.max(1,Number(req.query.limit)||50));
  let q=supabaseAdmin.from('support_messages').select('*,attachments:support_message_attachments(*)').eq('conversation_id',req.params.id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(limit);
  if(req.query.before) q=q.lt('created_at',String(req.query.before));
  const {data,error}=await q;
  if(error)return fail(res,'Could not load messages',503);
  res.json({data:(data||[]).reverse(),has_older:(data||[]).length===limit});
});
router.post('/conversations/:id/read',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id); if(access.error)return fail(res,access.error,access.status);
  const messageId=clean(req.body?.through_message_id,36);
  if(!messageId)return fail(res,'Choose the latest displayed message.');
  const {data,error}=await supabaseAdmin.rpc('mark_support_conversation_read',{p_user_id:req.user.id,p_conversation_id:req.params.id,p_message_id:messageId});
  if(error)return fail(res,'Could not update message read status',503);
  res.json({data:{last_read_at:data}});
});
router.post('/conversations/:id/messages',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id); if(access.error)return fail(res,access.error,access.status);
  const supplied=Array.isArray(req.body?.attachments)?req.body.attachments:[];
  if(supplied.length>MAX_ATTACHMENTS_PER_MESSAGE)return fail(res,`Attach no more than ${MAX_ATTACHMENTS_PER_MESSAGE} files per message.`);
  const attachments=[];
  for(const item of supplied){const checked=await validateUploadedAttachment({path:item?.path,conversationId:req.params.id,userId:req.user.id,fileName:item?.file_name,mimeType:item?.mime_type,sizeBytes:item?.size_bytes});if(checked.error){await removeUnattachedUploads(req.params.id,req.user.id,supplied.map(x=>x?.path));return fail(res,checked.error);}attachments.push(checked.data);}
  const body=clean(req.body?.body,5000)|| (attachments.length?attachmentOnlyMessage(attachments):''), clientId=clean(req.body?.client_message_id,36);
  if(!body)return fail(res,'Write a message or attach a file.');
  const role=req.user.role;
  const {data,error}=await supabaseAdmin.from('support_messages').insert({conversation_id:req.params.id,sender_id:req.user.id,sender_role:role,body,client_message_id:clientId||null}).select('*').single();
  if(error){await removeUnattachedUploads(req.params.id,req.user.id,attachments.map(a=>a.storage_path));if(error.code==='23505'){const {data:existing}=await supabaseAdmin.from('support_messages').select('*,attachments:support_message_attachments(*)').eq('sender_id',req.user.id).eq('client_message_id',clientId).maybeSingle();if(existing)return res.json({data:existing});} return fail(res,'Message could not be saved',503);}
  let savedAttachments=[];
  if(attachments.length){const rows=attachments.map(a=>({...a,message_id:data.id,conversation_id:req.params.id,uploader_id:req.user.id}));const {data:inserted,error:attachmentError}=await supabaseAdmin.from('support_message_attachments').insert(rows).select('*');if(attachmentError){await supabaseAdmin.from('support_messages').delete().eq('id',data.id);await removeUnattachedUploads(req.params.id,req.user.id,attachments.map(a=>a.storage_path));return fail(res,'Files could not be attached to the message',503);}savedAttachments=inserted||[];}
  // The database trigger keeps activity and reply lifecycle timestamps in sync with the saved message.
  if(role==='student'){
    if(access.data.assigned_to) await createNotifications([{user_id:access.data.assigned_to,actor_id:req.user.id,type:'support_message',title:'Student replied',body:access.data.subject,link:`/teacher/messages?conversationId=${req.params.id}`,metadata:{conversation_id:req.params.id}}]);
    else await notifyRoles({roles:['teacher','admin','super_admin'],actorId:req.user.id,type:'support_message',title:'Student replied',body:access.data.subject,link:`/teacher/messages?conversationId=${req.params.id}`,metadata:{conversation_id:req.params.id}});
  } else await createNotifications([{user_id:access.data.student_id,actor_id:req.user.id,type:'support_message',title:'Instructor replied',body:access.data.subject,link:`/dashboard?supportConversation=${req.params.id}`,metadata:{conversation_id:req.params.id}}]);
  res.status(201).json({data:{...data,attachments:savedAttachments}});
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
  if(update.status==='resolved'||update.status==='closed') update.resolved_at=new Date().toISOString();
  if(update.status==='open'||update.status==='assigned') update.resolved_at=null;
  const {data,error}=await supabaseAdmin.from('support_conversations').update({...update,updated_at:new Date().toISOString()}).eq('id',req.params.id).select('*').single();
  if(error)return fail(res,'Could not update conversation',503);
  if(update.assigned_to!==undefined){
    await supabaseAdmin.from('support_assignment_history').insert({conversation_id:data.id,changed_by:req.user.id,assigned_to:data.assigned_to});
    if(data.assigned_to)await createNotifications([{user_id:data.assigned_to,actor_id:req.user.id,type:'support_message',title:'Conversation assigned to you',body:data.subject,link:`/teacher/messages?conversationId=${data.id}`,metadata:{conversation_id:data.id}}]);
  }
  res.json({data});
});
router.post('/conversations/:id/attachments/upload',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id);if(access.error)return fail(res,access.error,access.status);
  const {file_name,mime_type,size_bytes}=req.body||{};
  const safeName=cleanFilename(file_name),normalizedMime=attachmentMime(safeName,mime_type),size=Number(size_bytes);
  if(!normalizedMime||!Number.isSafeInteger(size)||size<1||size>MAX_ATTACHMENT_BYTES)return fail(res,`Use a supported PDF, Office, text, image or audio file up to ${Math.round(MAX_ATTACHMENT_BYTES/1024/1024)} MB.`);
  const path=`${req.params.id}/${req.user.id}/${randomUUID()}`;
  const {data,error}=await supabaseAdmin.storage.from(ATTACHMENT_BUCKET).createSignedUploadUrl(path,{upsert:false});
  if(error)return fail(res,'Could not prepare secure upload',503);
  res.json({data:{path,token:data.token,signedUrl:data.signedUrl,file_name:safeName,mime_type:normalizedMime,size_bytes:size}});
});
router.post('/conversations/:id/attachments/cleanup',async(req,res)=>{
  const access=await conversationAccess(req,req.params.id);if(access.error)return fail(res,access.error,access.status);
  const paths=Array.isArray(req.body?.paths)?req.body.paths.slice(0,MAX_ATTACHMENTS_PER_MESSAGE):[];
  await removeUnattachedUploads(req.params.id,req.user.id,paths);
  res.json({ok:true});
});
router.get('/attachments/:id/url',async(req,res)=>{
  const {data:row,error}=await supabaseAdmin.from('support_message_attachments').select('storage_path,message:support_messages(conversation_id)').eq('id',req.params.id).maybeSingle();
  if(error||!row)return fail(res,'Attachment not found',404);
  const access=await conversationAccess(req,row.message.conversation_id);if(access.error)return fail(res,access.error,access.status);
  const {data}=await supabaseAdmin.storage.from(ATTACHMENT_BUCKET).createSignedUrl(row.storage_path,60,req.query.download==='1'?{download:cleanFilename(row.file_name)||true}:undefined);
  if(!data?.signedUrl)return fail(res,'Could not access attachment',503);res.json({url:data.signedUrl});
});
router.post('/messages/:id/attachments',async(req,res)=>{
  const {data:message}=await supabaseAdmin.from('support_messages').select('id,conversation_id').eq('id',req.params.id).maybeSingle();
  if(!message)return fail(res,'Message not found',404);const access=await conversationAccess(req,message.conversation_id);if(access.error)return fail(res,access.error,access.status);
  const {path,file_name,mime_type,size_bytes}=req.body||{};const {data:existing}=await supabaseAdmin.from('support_message_attachments').select('id').eq('message_id',message.id);
  if((existing?.length||0)>=MAX_ATTACHMENTS_PER_MESSAGE)return fail(res,`A message can include up to ${MAX_ATTACHMENTS_PER_MESSAGE} files.`);
  const checked=await validateUploadedAttachment({path,conversationId:message.conversation_id,userId:req.user.id,fileName:file_name,mimeType:mime_type,sizeBytes:size_bytes});if(checked.error){await removeUnattachedUploads(message.conversation_id,req.user.id,[path]);return fail(res,checked.error);}
  const {data,error}=await supabaseAdmin.from('support_message_attachments').insert({...checked.data,message_id:message.id,conversation_id:message.conversation_id,uploader_id:req.user.id}).select('*').single();
  if(error)return fail(res,'Could not attach the uploaded file',503);res.status(201).json({data});
});

router.get('/admin/faqs',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const {data,error}=await supabaseAdmin.from('hooty_faqs').select('*').order('updated_at',{ascending:false});if(error)return fail(res,'Could not load FAQs',503);res.json({data:data||[]});});
router.post('/admin/faqs',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const row={question:clean(req.body?.question,240),answer:clean(req.body?.answer,5000),category:clean(req.body?.category,40)||'General',keywords:Array.isArray(req.body?.keywords)?req.body.keywords.map(x=>clean(x,50)).slice(0,20):[],is_published:Boolean(req.body?.is_published),sort_order:Number(req.body?.sort_order)||0,created_by:req.user.id};if(row.question.length<3||!row.answer)return fail(res,'Question and answer are required.');const {data,error}=await supabaseAdmin.from('hooty_faqs').insert(row).select('*').single();if(error)return fail(res,'Could not save FAQ',503);res.status(201).json({data});});
router.patch('/admin/faqs/:id',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const row={updated_at:new Date().toISOString()};for(const key of ['question','answer','category'])if(req.body?.[key]!==undefined)row[key]=clean(req.body[key],key==='answer'?5000:240);if(req.body?.keywords)row.keywords=req.body.keywords.map(x=>clean(x,50)).slice(0,20);if(typeof req.body?.is_published==='boolean')row.is_published=req.body.is_published;if(req.body?.sort_order!==undefined)row.sort_order=Number(req.body.sort_order)||0;const {data,error}=await supabaseAdmin.from('hooty_faqs').update(row).eq('id',req.params.id).select('*').single();if(error)return fail(res,'Could not update FAQ',503);res.json({data});});
router.delete('/admin/faqs/:id',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const {error}=await supabaseAdmin.from('hooty_faqs').delete().eq('id',req.params.id);if(error)return fail(res,'Could not delete FAQ',503);res.status(204).end();});
router.get('/admin/overview',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const dayStart=new Date();dayStart.setUTCHours(0,0,0,0);const [conversations,openCount,faqs,unanswered,teachers,supportCounts,questionsToday,repliesToday,resolvedCount,unassignedCount,metrics]=await Promise.all([supabaseAdmin.from('support_conversations').select('id,status,assigned_to,last_message_at,subject,category,student:profiles!support_conversations_student_id_fkey(id,full_name,email)',{count:'exact'}).order('last_message_at',{ascending:false}).limit(100),supabaseAdmin.from('support_conversations').select('id',{count:'exact',head:true}).eq('status','open'),supabaseAdmin.from('hooty_faqs').select('*').order('updated_at',{ascending:false}),supabaseAdmin.from('hooty_unanswered_queries').select('*').is('reviewed_at',null).order('created_at',{ascending:false}).limit(100),supabaseAdmin.from('profiles').select('id,full_name,email').eq('role','teacher'),supabaseAdmin.rpc('get_support_unread_counts',{p_user_id:req.user.id,p_role:req.user.role}),supabaseAdmin.from('support_messages').select('id',{count:'exact',head:true}).eq('sender_role','student').gte('created_at',dayStart.toISOString()),supabaseAdmin.from('support_messages').select('id',{count:'exact',head:true}).in('sender_role',['teacher','admin','super_admin']).gte('created_at',dayStart.toISOString()),supabaseAdmin.from('support_conversations').select('id',{count:'exact',head:true}).in('status',['resolved','closed']),supabaseAdmin.from('support_conversations').select('id',{count:'exact',head:true}).is('assigned_to',null).eq('status','open'),supabaseAdmin.rpc('get_support_admin_metrics')]);if(conversations.error||openCount.error||faqs.error||unanswered.error||teachers.error||supportCounts.error||questionsToday.error||repliesToday.error||resolvedCount.error||unassignedCount.error||metrics.error)return fail(res,'Could not load Hooty management data',503);const support=supportCounts.data||{};res.json({conversations:conversations.data||[],faqs:faqs.data||[],unanswered:unanswered.data||[],teachers:teachers.data||[],metrics:metrics.data||{},counts:{total:conversations.count||0,open:openCount.count||0,unreadMessages:support.unread_messages||0,awaitingReply:support.awaiting_reply||0,unassigned:unassignedCount.count||0,resolved:resolvedCount.count||0,questionsToday:questionsToday.count||0,repliesToday:repliesToday.count||0}});});
router.patch('/admin/unanswered/:id',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const {error}=await supabaseAdmin.from('hooty_unanswered_queries').update({reviewed_at:new Date().toISOString(),resolved_faq_id:req.body?.resolved_faq_id||null}).eq('id',req.params.id);if(error)return fail(res,'Could not update query',503);res.json({ok:true});});
router.get('/admin/settings',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const {data,error}=await supabaseAdmin.from('hooty_settings').select('*');if(error)return fail(res,'Could not load settings',503);res.json({data:data||[]});});
router.put('/admin/settings/:key',async(req,res)=>{if(!admin(req))return fail(res,'Forbidden',403);const key=clean(req.params.key,60);if(!['enabled','welcome_message','attachment_limit_mb'].includes(key))return fail(res,'Unsupported setting');const {data,error}=await supabaseAdmin.from('hooty_settings').upsert({key,value:req.body?.value,updated_by:req.user.id,updated_at:new Date().toISOString()}).select('*').single();if(error)return fail(res,'Could not save setting',503);res.json({data});});

export default router;
