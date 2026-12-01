import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {StudyError} from './results.js';

export const productionOrigin='https://team-mail-study-hankklin.vercel.app';
export const pages='https://hankklin.github.io/team-mail-study/';
export function serviceOrigin() {
  return process.env.VERCEL_ENV==='preview' ? 'https://'+process.env.VERCEL_URL : productionOrigin;
}
export function allowed(id) {
  return ['112351371',...(process.env.TEAM_MAIL_RESEARCHER_IDS||'').split(',').map(id=>id.trim()).filter(Boolean)].includes(String(id));
}
const secret = () => {
  if (!process.env.TEAM_MAIL_SESSION_KEY || process.env.TEAM_MAIL_SESSION_KEY.length<40) throw new StudyError(503,'Sign-in configuration is incomplete.');
  return process.env.TEAM_MAIL_SESSION_KEY;
};
export function seal(kind,value,seconds) {
  const text=Buffer.from(JSON.stringify({kind,value,until:Date.now()+seconds*1000})).toString('base64url');
  return text+'.'+createHmac('sha256',secret()).update(text).digest('base64url');
}
export function unseal(kind,ticket) {
  if (typeof ticket!=='string' || ticket.length>3000) return null;
  const [text,tag,...extra]=ticket.split('.');
  const expected=createHmac('sha256',secret()).update(text).digest('base64url');
  if (extra.length || !tag || !/^[a-zA-Z0-9_-]{43}$/.test(tag) || !timingSafeEqual(Buffer.from(expected),Buffer.from(tag))) return null;
  try {
    const data=JSON.parse(Buffer.from(text,'base64url'));
    return data.kind===kind && data.until>Date.now() ? data.value : null;
  } catch {return null;}
}
export function cookie(req,name) {
  return (req.headers.cookie||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(name+'='))?.slice(name.length+1);
}
export const sessionName='__Host-teammail-session';
const stateName='__Host-teammail-oauth';
export const setCookie=(name,value,age)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
export function identity(req) {
  const id=unseal('researcher',cookie(req,sessionName));
  return id && allowed(id) ? id : null;
}
function oauthConfig() {
  if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) throw new StudyError(503,'GitHub sign-in still needs to be configured for this dashboard.');
  return {client_id:process.env.GITHUB_CLIENT_ID,redirect_uri:serviceOrigin()+'/api/callback'};
}
export function login(res) {
  const config=oauthConfig();
  const state=randomBytes(32).toString('base64url'), verifier=randomBytes(48).toString('base64url');
  const query=new URLSearchParams({...config,state,scope:'',code_challenge_method:'S256',
    code_challenge:createHash('sha256').update(verifier).digest('base64url')});
  res.setHeader('Set-Cookie',setCookie(stateName,seal('login',{state,verifier},600),600));
  return redirect(res,'https://github.com/login/oauth/authorize?'+query);
}
export function redirect(res,url) {res.writeHead(303,{Location:url});res.end();}
export async function callback(req,res,url) {
  const flow=unseal('login',cookie(req,stateName));
  res.setHeader('Set-Cookie',setCookie(stateName,'',0));
  const code=url.searchParams.get('code');
  if (!code || !flow || flow.state!==url.searchParams.get('state')) throw new StudyError(403,'Sign-in expired or was declined.');
  const token=await fetch('https://github.com/login/oauth/access_token',{method:'POST',
    headers:{Accept:'application/json'},body:new URLSearchParams({...oauthConfig(),
      client_secret:process.env.GITHUB_CLIENT_SECRET,code,code_verifier:flow.verifier}),signal:AbortSignal.timeout(10000)});
  const grant=await token.json();
  if (!token.ok || !grant.access_token) throw new StudyError(403,'GitHub sign-in was unsuccessful.');
  const user=await fetch('https://api.github.com/user',{headers:{Authorization:'Bearer '+grant.access_token,
    Accept:'application/vnd.github+json','User-Agent':'Team-Mail-Study'},signal:AbortSignal.timeout(10000)});
  const {id}=await user.json();
  if (!user.ok || !id || !allowed(id)) throw new StudyError(403,'This GitHub account has no researcher access.');
  res.setHeader('Set-Cookie',[setCookie(stateName,'',0),setCookie(sessionName,seal('researcher',String(id),28800),28800)]);
  redirect(res,'/research');
}
