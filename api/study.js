import {readStore,changeStore,insert,clear} from '../_server/store.js';
import {StudyError,scoreRecord,report} from '../_server/results.js';
import {pages,serviceOrigin,allowed,identity,login,callback,redirect,unseal,sessionName,setCookie} from '../_server/access.js';
import {dashboard} from '../_server/dashboard.js';

function json(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json'});
  res.end(JSON.stringify(data));
}
function body(req) {
  if (req.headers['content-type']?.split(';')[0]!=='application/json') throw new StudyError(415,'JSON required.');
  if (Number(req.headers['content-length'])>1000000) throw new StudyError(413,'Submission too large.');
  try {return typeof req.body==='string' ? JSON.parse(req.body) : req.body;}
  catch {throw new StudyError(400,'Invalid JSON.');}
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const url=new URL(req.url,serviceOrigin());
    const route=req.query?.route || url.searchParams.get('route') || url.pathname.split('/').pop();
    const publicApi=['submit','legacy'].includes(route);
    if (publicApi) {
      const origin=req.headers.origin;
      if (origin && origin!==new URL(pages).origin) throw new StudyError(403,'Origin not allowed.');
      res.setHeader('Access-Control-Allow-Origin',new URL(pages).origin);
      res.setHeader('Vary','Origin');
      if (req.method==='OPTIONS') {
        res.writeHead(204,{'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type, Authorization'});return res.end();
      }
      if (req.method!=='POST') throw new StudyError(405,'Use POST.');
      const payload=body(req);
      if (route==='legacy') {
        const id=unseal('legacy',payload?.ticket);
        if (!id || !allowed(id)) throw new StudyError(403,'Researcher sign-in required.');
        return json(res,200,{authorized:true});
      }
      const proof=req.headers.authorization?.match(/^Bearer ([a-f0-9-]{72})$/)?.[1];
      if (!proof) throw new StudyError(401,'Submission proof required.');
      scoreRecord(payload);
      await changeStore(data=>insert(data,payload,proof));
      return json(res,200,{persisted:true,record_id:payload.record_id});
    }
    if (req.method==='GET' && route==='login') return login(res);
    if (req.method==='GET' && route==='callback') return await callback(req,res,url);
    if (!['research','export','clear','logout'].includes(route)) throw new StudyError(404,'Unknown endpoint.');
    const id=identity(req);
    if (!id) {
      if (route==='research' && req.method==='GET') {
        res.writeHead(401,{'Content-Type':'text/html; charset=utf-8'});
        return res.end('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Team Mail sign-in</title><link rel="stylesheet" href="/study.css"><main class="narrow card"><h1>Researcher sign-in</h1><p>Sign in with your authorized GitHub account.</p><a href="/api/login">Sign in with GitHub</a></main></html>');
      }
      throw new StudyError(401,'Researcher sign-in required.');
    }
    if (['clear','logout'].includes(route)) {
      if (req.method!=='POST' || req.headers.origin!==serviceOrigin()) throw new StudyError(403,'Same-origin POST required.');
      if (route==='logout') {res.setHeader('Set-Cookie',setCookie(sessionName,'',0));return redirect(res,'/research');}
      if (body(req)?.confirm!=='clear-team-mail') throw new StudyError(400,'Confirmation required.');
      await changeStore(clear);
      return json(res,200,{cleared:true});
    }
    if (req.method!=='GET') throw new StudyError(405,'Use GET.');
    const {data}=await readStore();
    const {groups,csv}=report(Object.values(data.records));
    if (route==='export') {
      res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="team-mail-results.csv"'});
      return res.end(csv);
    }
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(dashboard(groups,id));
  } catch (error) {
    if (!(error instanceof StudyError)) console.error('Team Mail request failed:', error.name);
    json(res,error instanceof StudyError ? error.status : 503,{error:error instanceof StudyError ? error.message : 'Service temporarily unavailable.'});
  }
}
