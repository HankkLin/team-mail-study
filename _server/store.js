import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {StudyError} from './results.js';

const empty = () => ({records:{},cleared:[]});
export const digest = value => createHash('sha256').update(value).digest('hex');

// Production and verification deployments always operate on separate paths.
function pathname() {
  if (process.env.VERCEL_ENV==='production') return 'team-mail/v1/production.json';
  const deployment = process.env.VERCEL_URL;
  if (!deployment) throw new Error('Missing deployment identity');
  return 'team-mail/v1/verification/'+deployment+'.json';
}
export async function readStore() {
  // Conditional writes require the strong tag of the uncompressed representation.
  const blob = await get(pathname(),{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}});
  if (!blob) return {data:empty(),etag:null};
  return {data:await new Response(blob.stream).json(),etag:blob.blob.etag};
}
export async function changeStore(apply) {
  for (let attempt=0;attempt<8;attempt++) {
    const {data,etag} = await readStore();
    const changed = apply(data);
    if (!changed) return;
    try {
      await put(pathname(),JSON.stringify(data),{access:'private',addRandomSuffix:false,
        contentType:'application/json',...(etag ? {ifMatch:etag} : {allowOverwrite:false})});
      return;
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError) && (etag || !/already exists/i.test(error.message))) throw error;
    }
  }
  throw new StudyError(503,'Collection is busy. Please retry.');
}
export function insert(data,result,proof) {
  const id = result.record_id;
  if (data.cleared.includes(digest(id))) throw new StudyError(410,'This study record was cleared.');
  const owner = digest(proof);
  if (data.records[id]) {
    const old = data.records[id];
    if (old.owner!==owner || !isDeepStrictEqual(old.result,result))
      throw new StudyError(409,'Conflicting submission.');
    return false;
  }
  data.records[id] = {owner,result};
  return true;
}
export function clear(data) {
  const ids = Object.keys(data.records);
  data.cleared.push(...ids.map(digest));
  data.records = {};
  return ids.length>0;
}
