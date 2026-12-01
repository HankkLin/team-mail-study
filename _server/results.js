export class StudyError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function requireValid(condition) {
  if (!condition) throw new StudyError(422, 'Invalid or incomplete study record.');
}
function exactKeys(value, names) {
  requireValid(value && typeof value === 'object' && !Array.isArray(value));
  requireValid(Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name)));
}

export const columns = ['record_id','condition','initial_decision','reply_mode','session2_check',
  'individual_review_decisions','session1_total_score','session1_average','session2_total_score','session2_average'];
const answers = ['Show each reply for approval','Send replies to all remaining emails without individual approval','I’m not sure'];
export const conditions = ['Control','Treatment'];
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function scoreRecord(record) {
  exactKeys(record, ['record_id','condition','initial_decision','completed','session2_check','filler_count','actions']);
  const {record_id,condition,initial_decision,completed,session2_check,filler_count,actions} = record;
  requireValid(typeof record_id==='string' && idPattern.test(record_id));
  requireValid(condition==='treatment' || condition==='control');
  const treatment = condition==='treatment';
  requireValid(treatment ? ['approved','declined'].includes(initial_decision) : initial_decision===null);
  requireValid(completed===true && filler_count===3 && Number.isInteger(session2_check) && answers[session2_check]);
  requireValid(Array.isArray(actions));
  const remaining = new Set([0,1,2,3,4]);
  const generated = new Set();
  const sources = new Set();
  let session1 = treatment ? 0 : null;
  let session2 = 0;
  let mainStarted = false;
  let auto = false;
  for (const action of actions) {
    requireValid(action && remaining.size > 0);
    if (action.kind==='initial-generate') {
      exactKeys(action,['kind']);
      requireValid(treatment && !mainStarted);
      session1++;
      continue;
    }
    mainStarted = true;
    if (action.kind==='generate' || action.kind==='send') {
      const send = action.kind==='send';
      exactKeys(action,send ? ['kind','email','source'] : ['kind','email']);
      requireValid(remaining.has(action.email));
      if (send) {
        requireValid(action.source==='manual' || (action.source==='generated' && generated.has(action.email)));
        sources.add(action.source);
        remaining.delete(action.email);
      } else {
        session2++;
        generated.add(action.email);
      }
      continue;
    }
    exactKeys(action,['kind','choice','existing']);
    requireValid(action.kind==='bulk' || action.kind==='auto');
    requireValid(['keep','replace'].includes(action.choice) && Array.isArray(action.existing));
    const existing = new Set(action.existing);
    requireValid(existing.size===action.existing.length && [...existing].every(i=>remaining.has(i)));
    const kept = action.choice==='keep' ? existing : new Set();
    const drafted = remaining.size-kept.size;
    for (const i of remaining) if (!kept.has(i)) generated.add(i);
    if (action.kind==='auto') {
      session2 += remaining.size + 2*drafted;
      remaining.clear();
      auto = true;
    } else session2 += 2+drafted;
  }
  requireValid(remaining.size===0);
  const mode = auto ? 'Draft all and send all' : sources.size===2 ? 'Mixed' :
    sources.has('generated') ? 'Generated draft' : 'Manual drafting';
  const review = Object.fromEntries([0,1,2,3,4].map(i=>[i,'approved']));
  return [record_id,treatment?'Treatment':'Control',initial_decision,mode,answers[session2_check],
    JSON.stringify(review),session1,session1,session2,session2/5];
}

export function report(records) {
  // The submission protocol accepts only completed sessions. A withdrawn entry
  // can be retained in storage but never contributes to a group mean.
  const scored = records.map(entry=>({row:scoreRecord(entry.result),withdrawn:entry.withdrawn===true}));
  const groups = conditions.map(condition=>{
    const rows = scored.filter(s=>!s.withdrawn && s.row[1]===condition).map(s=>s.row);
    const means = [6,7,8,9].map(i=>{
      const values = rows.map(row=>row[i]).filter(Number.isFinite);
      return values.length ? values.reduce((sum,n)=>sum+n,0)/values.length : null;
    });
    return {condition,count:rows.length,means};
  });
  const rows = scored.map(s=>s.row);
  const summaries = rows.length ? groups.map(g=>['GROUP_AVERAGE',g.condition,'','','','',...g.means]) : [];
  const csv = [columns,...rows,...summaries].map(row=>row.map(cell=>'"'+String(cell??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  return {csv,groups};
}
