import {Router} from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {z} from 'zod';
import {pool} from '../config/db.js';
import {env} from '../config/env.js';
import {requireAuth,requireRole} from '../middleware/auth.js';
import {HttpError,asyncHandler,asJson} from '../utils/httpError.js';
import {ensureDir,keyToPath,removeFile} from '../utils/files.js';
import {askClaudeJson} from '../services/claude.js';

const r=Router();
const upload=multer({
  storage:multer.diskStorage({destination:(_req,_file,cb)=>cb(null,ensureDir('answer-sheets')),filename:(_req,file,cb)=>cb(null,`${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)}),
  limits:{fileSize:env.maxFileMb*1024*1024,files:env.maxSheetPages},
  fileFilter:(_req,file,cb)=>{const ext=path.extname(file.originalname).slice(1).toLowerCase();if(!['pdf','jpg','jpeg','png'].includes(ext))return cb(new HttpError(400,'Use PDF, JPG, or PNG answer sheet pages.'));cb(null,true);},
});
const pageSchema=z.object({pages:z.array(z.object({page_number:z.coerce.number().int().positive(),answers:z.array(z.object({question_number:z.string().trim().min(1).max(20),answer_text:z.string().max(30000),confidence:z.enum(['low','medium','high']),warning:z.string().max(160).optional().default('')})).max(30)})).min(1)});
const gradeSchema=z.object({awarded_marks:z.number().min(0),confidence:z.enum(['low','medium','high']),feedback:z.string().max(4000),criteria:z.array(z.object({name:z.string().max(120),marks:z.number().min(0),evidence:z.string().max(300)})).min(1)});

async function ownedSubmission(userId,id){const [rows]=await pool.execute('SELECT * FROM answer_sheet_submissions WHERE id=? AND user_id=?',[id,userId]);if(!rows[0])throw new HttpError(404,'Answer sheet submission not found.');return rows[0];}
function mimeFor(key){const ext=path.extname(key).toLowerCase();return ext==='.pdf'?'application/pdf':ext==='.png'?'image/png':ext==='.jpg'||ext==='.jpeg'?'image/jpeg':null;}
function evidencePresent(answer,evidence){return !!evidence&&evidence!=='not found'&&answer.toLocaleLowerCase().includes(evidence.trim().toLocaleLowerCase());}

r.get('/',requireAuth,asyncHandler(async(req,res)=>{
  const [submissions]=await pool.execute(
    `SELECT s.id,s.title,s.status,s.progress,s.total_pages,s.total_marks,s.maximum_marks,s.percentage,s.created_at,e.title AS exam_title
       FROM answer_sheet_submissions s LEFT JOIN exams e ON e.id=s.exam_id WHERE s.user_id=? ORDER BY s.created_at DESC LIMIT 50`,[req.user.id]);
  res.json({submissions});
}));

r.post('/',requireAuth,requireRole('student'),rateLimit({windowMs:15*60*1000,limit:5}),upload.array('files',env.maxSheetPages),asyncHandler(async(req,res)=>{
  const files=req.files||[];
  if(!files.length)throw new HttpError(400,'Choose one or more PDF, JPG, or PNG pages.');
  const cleanup=()=>files.forEach((file)=>{try{fs.unlinkSync(file.path);}catch{}});
  let body;
  try{
    body=z.object({title:z.string().trim().min(2).max(200).optional(),exam_id:z.coerce.number().int().positive().optional().or(z.literal('').transform(()=>undefined))}).parse(req.body);
    const pdfs=files.filter((file)=>path.extname(file.originalname).toLowerCase()==='.pdf');
    if(pdfs.length>1||(pdfs.length&&files.length>1))throw new HttpError(400,'Upload one PDF by itself, or upload multiple image files as separate pages.');
    const filesWithPages=[];let pageTotal=0;
    for(const file of files){
      const ext=path.extname(file.originalname).toLowerCase();
      const bytes=fs.readFileSync(file.path);
      const valid=ext==='.pdf'?bytes.subarray(0,5).toString()==='%PDF-':ext==='.png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes[0]===0xff&&bytes[1]===0xd8;
      if(!valid)throw new HttpError(400,`The file “${file.originalname}” does not match its file extension.`);
      let pages=1;
      if(ext==='.pdf'){
        const {default:pdfParse}=await import('pdf-parse/lib/pdf-parse.js');
        const parsed=await pdfParse(bytes);
        pages=Number(parsed.numpages)||0;
        if(!pages)throw new HttpError(400,'This PDF did not contain readable pages.');
      }
      pageTotal+=pages;filesWithPages.push({file,pages,firstPage:pageTotal-pages+1,mime:ext==='.pdf'?'application/pdf':ext==='.png'?'image/png':'image/jpeg'});
    }
    if(pageTotal>env.maxSheetPages)throw new HttpError(400,`Answer sheets are limited to ${env.maxSheetPages} pages.`);
    if(body.exam_id){const [exam]=await pool.execute('SELECT id FROM exams WHERE id=? AND user_id=?',[body.exam_id,req.user.id]);if(!exam[0])throw new HttpError(404,'Practice exam not found.');}
    const title=body.title||path.basename(files[0].originalname,path.extname(files[0].originalname));
    const [created]=await pool.execute(
      `INSERT INTO answer_sheet_submissions (user_id,exam_id,title,status,progress,total_pages) VALUES (?,?,?,'extracting',5,?)`,[req.user.id,body.exam_id||null,title,pageTotal]);
    const submissionId=created.insertId;const pagesToSave=[];const answersToSave=[];
    for(const entry of filesWithPages){
      const storageKey=`answer-sheets/${entry.file.filename}`;
      try{
        const raw=await askClaudeJson({
          userId:req.user.id,purpose:'answer_sheet_ocr',system:'Transcribe handwritten exam answers carefully. Return page-organized text only from visible writing. Never guess an unclear word or question number; mark confidence low and describe the unclear part. Ignore student names, IDs, school names, and other personal header details. Return valid JSON only.',
          prompt:`Read this ${entry.mime==='application/pdf'?'PDF examination answer booklet':'handwritten answer page'}. Pages in this document correspond to original page numbers ${entry.firstPage} through ${entry.firstPage+entry.pages-1}. Return {"pages":[{"page_number":number,"answers":[{"question_number":"...","answer_text":"faithful transcription","confidence":"low|medium|high","warning":""}]}]}. Keep answer sections separate. Do not invent missing words.`,
          parts:[{inlineData:{mimeType:entry.mime,data:fs.readFileSync(entry.file.path).toString('base64')}}],maxTokens:8000,
        });
        const parsed=pageSchema.parse(raw);
        const pageMap=new Map(parsed.pages.map((page)=>[page.page_number,page]));
        for(let local=1;local<=entry.pages;local++){
          const pageNumber=entry.firstPage+local-1;const page=entry.mime==='application/pdf'?pageMap.get(local):pageMap.get(local)||pageMap.get(1);
          const extracted=(page?.answers||[]).map((item)=>`Q${item.question_number}: ${item.answer_text}`).join('\n\n');
          const confidences=(page?.answers||[]).map((item)=>item.confidence);
          const confidence=confidences.includes('low')?'low':confidences.includes('medium')?'medium':page?'high':null;
          const warning=page?.answers.find((item)=>item.warning)?.warning||(!page?'Page transcription was not returned; review the original page.':'');
          pagesToSave.push({pageNumber,storageKey,hash:crypto.createHash('sha256').update(fs.readFileSync(entry.file.path)).digest('hex'),extracted,confidence,review:!page||confidence==='low'||!!warning,warning,extractionStatus:page?'done':'failed'});
          for(const item of page?.answers||[])answersToSave.push({questionNumber:item.question_number,pageNumber,text:item.answer_text,confidence:item.confidence,warning:item.warning||''});
        }
      }catch(error){
        for(let local=1;local<=entry.pages;local++)pagesToSave.push({pageNumber:entry.firstPage+local-1,storageKey,hash:null,extracted:'',confidence:'low',review:true,warning:'Transcription needs manual review.',extractionStatus:'failed'});
      }
    }
    for(const page of pagesToSave)await pool.execute(
      `INSERT INTO answer_sheet_pages (submission_id,page_number,storage_key,content_hash,extracted_text,extraction_status,confidence_level,review_required,quality_warning)
       VALUES (?,?,?,?,?,?,?,?,?)`,[submissionId,page.pageNumber,page.storageKey,page.hash,page.extracted,page.extractionStatus,page.confidence,page.review?1:0,page.warning||null]);
    for(const answer of answersToSave)await pool.execute(
      `INSERT INTO answer_sheet_answers (submission_id,question_number,page_start,page_end,extracted_answer,evaluation_status,confidence_level)
       VALUES (?,?,?,?,?,'pending',?)`,[submissionId,answer.questionNumber,answer.pageNumber,answer.pageNumber,answer.text,answer.confidence]);
    const hasWarnings=pagesToSave.some((page)=>page.review);
    await pool.execute("UPDATE answer_sheet_submissions SET status='review',progress=100,error_message=? WHERE id=?",[hasWarnings?'Review all low-confidence or uncertain handwriting before mapping questions.':null,submissionId]);
    res.status(201).json({submission:{id:submissionId,title,status:'review',total_pages:pageTotal,needs_review:hasWarnings,answers:answersToSave.length}});
  }catch(error){cleanup();throw error;}
}));

r.get('/:id',requireAuth,asyncHandler(async(req,res)=>{
  const submission=await ownedSubmission(req.user.id,Number(req.params.id));
  const [pages]=await pool.execute('SELECT id,page_number,extracted_text,extraction_status,confidence_level,review_required,quality_warning,storage_key FROM answer_sheet_pages WHERE submission_id=? ORDER BY page_number',[submission.id]);
  const [answers]=await pool.execute('SELECT * FROM answer_sheet_answers WHERE submission_id=? ORDER BY page_start,id',[submission.id]);
  let questions=[];
  if(submission.exam_id){[questions]=await pool.execute(
    `SELECT q.id,q.question_text,q.maximum_marks FROM exam_questions eq JOIN questions q ON q.id=eq.question_id WHERE eq.exam_id=? ORDER BY eq.question_order`,[submission.exam_id]);}
  res.json({submission:{...submission},pages:pages.map((page)=>({...page,image_mime_type:mimeFor(page.storage_key)})),answers:answers.map((answer)=>({...answer,feedback:asJson(answer.feedback_json,{})})),questions});
}));

r.get('/:id/pages/:pageNumber/file',requireAuth,asyncHandler(async(req,res)=>{
  const submission=await ownedSubmission(req.user.id,Number(req.params.id));
  const [pages]=await pool.execute('SELECT storage_key FROM answer_sheet_pages WHERE submission_id=? AND page_number=?',[submission.id,Number(req.params.pageNumber)]);
  if(!pages[0]||!fs.existsSync(keyToPath(pages[0].storage_key)))throw new HttpError(404,'Page file not found.');
  res.type(mimeFor(pages[0].storage_key)).sendFile(keyToPath(pages[0].storage_key));
}));

r.patch('/:id/answers/:answerId',requireAuth,requireRole('student'),asyncHandler(async(req,res)=>{
  const submission=await ownedSubmission(req.user.id,Number(req.params.id));
  const body=z.object({question_id:z.coerce.number().int().positive().nullable().optional(),corrected_answer:z.string().max(30000).optional()}).parse(req.body);
  const [answers]=await pool.execute('SELECT * FROM answer_sheet_answers WHERE id=? AND submission_id=?',[Number(req.params.answerId),submission.id]);
  if(!answers[0])throw new HttpError(404,'Transcribed answer not found.');
  if(body.question_id){
    const [question]=submission.exam_id
      ?await pool.execute('SELECT q.id FROM exam_questions eq JOIN questions q ON q.id=eq.question_id WHERE eq.exam_id=? AND q.id=?',[submission.exam_id,body.question_id])
      :await pool.execute('SELECT id FROM questions WHERE id=? AND user_id=?',[body.question_id,req.user.id]);
    if(!question[0])throw new HttpError(400,'Choose a question from your selected practice exam.');
  }
  const questionId=body.question_id===undefined?answers[0].question_id:body.question_id||null;
  const corrected=body.corrected_answer===undefined?answers[0].corrected_answer:body.corrected_answer;
  await pool.execute("UPDATE answer_sheet_answers SET question_id=?,corrected_answer=?,evaluation_status=IF(? IS NULL,'pending','mapped'),awarded_marks=NULL,maximum_marks=NULL,feedback_json=NULL WHERE id=?",
    [questionId,corrected,questionId,answers[0].id]);
  res.json({ok:true});
}));

r.post('/:id/evaluate',requireAuth,requireRole('student'),asyncHandler(async(req,res)=>{
  const submission=await ownedSubmission(req.user.id,Number(req.params.id));
  const [rows]=await pool.execute(
    `SELECT a.*,q.question_text,q.model_answer,q.marking_rubric_json,q.maximum_marks
       FROM answer_sheet_answers a JOIN questions q ON q.id=a.question_id
      WHERE a.submission_id=? AND a.question_id IS NOT NULL ORDER BY a.id`,[submission.id]);
  if(!rows.length)throw new HttpError(400,'Map at least one transcribed answer to a question first.');
  if(new Set(rows.map((row)=>Number(row.question_id))).size!==rows.length)throw new HttpError(400,'Map each detected answer to a different question before evaluation.');
  const output=[];
  for(const row of rows){
    const answer=row.corrected_answer||row.extracted_answer||'',rubric=asJson(row.marking_rubric_json,{}),parts=[];
    const [pages]=await pool.execute('SELECT storage_key FROM answer_sheet_pages WHERE submission_id=? AND page_number BETWEEN ? AND ? ORDER BY page_number LIMIT 4',[submission.id,row.page_start||1,row.page_end||row.page_start||1]);
    for(const page of pages){const mime=mimeFor(page.storage_key);if(mime&&mime!=='application/pdf'&&fs.existsSync(keyToPath(page.storage_key)))parts.push({inlineData:{mimeType:mime,data:fs.readFileSync(keyToPath(page.storage_key)).toString('base64')}});}
    const raw=await askClaudeJson({userId:req.user.id,purpose:'answer_sheet_practice_grade',system:'Provide practice feedback on the transcribed handwritten answer and attached original scan. The scan is evidence: do not award marks for words that are not legible. Evidence must be an exact quote from the transcription or "not found". Flag uncertainty. This is never an official exam mark. Return JSON only.',prompt:`Question: ${row.question_text}\nMaximum marks: ${row.maximum_marks}\nExpected answer: ${row.model_answer}\nRubric: ${JSON.stringify(rubric)}\nTranscription: ${answer||'(blank)'}\nCheck the original answer page if attached. Return {"awarded_marks":number,"confidence":"low|medium|high","feedback":"...","criteria":[{"name":"...","marks":number,"evidence":"exact quote or not found"}]}.`,parts,maxTokens:1800});
    const grade=gradeSchema.safeParse(raw);if(!grade.success)throw new HttpError(502,'Claude returned grading feedback in an invalid format.');
    const evidenceOk=grade.data.criteria.every((item)=>evidencePresent(answer,item.evidence));
    const marks=Math.min(Number(row.maximum_marks),Math.max(0,Math.round(grade.data.awarded_marks*2)/2));
    const manual=evidenceOk===false||grade.data.confidence==='low'||row.confidence_level==='low';
    const feedback={criteria:grade.data.criteria,feedback:grade.data.feedback,expected_answer:row.model_answer,manual_review:manual};
    await pool.execute('UPDATE answer_sheet_answers SET awarded_marks=?,maximum_marks=?,evaluation_status=?,confidence_level=?,feedback_json=? WHERE id=?',
      [marks,row.maximum_marks,manual?'manual_review':'evaluated',grade.data.confidence,JSON.stringify(feedback),row.id]);
    output.push({answer_id:row.id,question_id:row.question_id,awarded_marks:marks,maximum_marks:row.maximum_marks,...feedback});
  }
  const total=output.reduce((sum,item)=>sum+item.awarded_marks,0),maximum=output.reduce((sum,item)=>sum+Number(item.maximum_marks),0);
  const manual=output.some((item)=>item.manual_review);
  await pool.execute("UPDATE answer_sheet_submissions SET status=?,progress=100,total_marks=?,maximum_marks=?,percentage=?,error_message=? WHERE id=?",
    [manual?'review':'complete',total,maximum,maximum?total*100/maximum:0,manual?'Some handwritten responses need manual review.':null,submission.id]);
  res.json({result:{submission_id:submission.id,total_marks:total,maximum_marks:maximum,percentage:maximum?Math.round(total*10000/maximum)/100:0,status:manual?'review':'complete',official:false},answers:output});
}));

r.delete('/:id',requireAuth,asyncHandler(async(req,res)=>{
  const submission=await ownedSubmission(req.user.id,Number(req.params.id));
  const [pages]=await pool.execute('SELECT DISTINCT storage_key FROM answer_sheet_pages WHERE submission_id=?',[submission.id]);
  await pool.execute('DELETE FROM answer_sheet_submissions WHERE id=?',[submission.id]);
  pages.forEach((page)=>removeFile(page.storage_key));res.json({ok:true});
}));

export default r;
