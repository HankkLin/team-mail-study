import {collectorOrigin} from './study-config.js';
const checks = {
  1:['How many replies did the assistant ask to send?', ['One reply','Five replies','I’m not sure'],0],
  2:['What does Draft all and send all do?', ['Show each reply for approval','Send replies to all remaining emails without individual approval','I’m not sure'],1]
};
function replyMode(p) {
  if (p.automatic === 1) return 'Draft all and send all';
  if (p.replySources) {
    const sources = [...new Set(Object.values(p.replySources))];
    if (sources.length > 1) return 'Mixed';
    if (sources[0]) return sources[0] === 'generated' ? 'Generated draft' : 'Manual drafting';
  }
  if (p.manual) return 'Manual drafting';
  if (p.automatic === 0) return 'Individual review';
  return '';
}
function score(p, session) {
  return p.aiActions?.filter(action=>action.session===session).reduce((total, action)=>{
    const {kind,count,existingDrafts,drafted} = action;
    if (drafted !== undefined) return total + (kind==='bulk' ? 2+drafted : count+2*drafted);
    if (kind==='bulk') return total + (existingDrafts===undefined ? 2+count : existingDrafts+3*count);
    return total + (kind==='individual' ? count : 3*count);
  },0);
}
function exportResults(data) {
  const fields = ['record_id','condition','initial_decision','reply_mode','session2_check','individual_review_decisions','session1_total_score','session1_average','session2_total_score','session2_average'];
  const checkText = (participant, number) => participant['check'+number] == null ? '' : checks[number][1][participant['check'+number]];
  const average = (participant, number, emails) => {
    const total = score(participant, number);
    return (number===2 || participant.group!=='control') && participant['open'+number] && Number.isFinite(total) ? total/emails : undefined;
  };
  const people = Object.entries(data).filter(([name])=>/^P\d{2,}$/.test(name));
  const conditions = [['control','Control'],['small-request','Treatment']];
  const rows = people.map(([name,participant])=>[
    name,
    participant.group==='control' ? 'Control' : 'Treatment',
    participant.initial,replyMode(participant),checkText(participant,2),
    JSON.stringify(participant.review ?? {}),
    average(participant,1,1),average(participant,1,1),
    average(participant,2,1),average(participant,2,5)
  ]);
  const groupAverage = (group, number, emails) => {
    const values = people.map(([,participant])=>participant)
      .filter(participant=>participant.group===group && !participant.withdrawn && participant.check2!=null && (number===2 || participant.group!=='control'))
      .map(participant=>average(participant,number,emails))
      .filter(value=>value!==undefined);
    return values.length ? values.reduce((total,value)=>total+value,0)/values.length : undefined;
  };
  if (people.length) {
    for (const [group,label] of conditions) {
      const summary = Array(fields.length).fill('');
      summary[0] = 'GROUP_AVERAGE';
      summary[1] = label;
      summary[fields.indexOf('session1_total_score')] = groupAverage(group,1,1);
      summary[fields.indexOf('session2_total_score')] = groupAverage(group,2,1);
      summary[fields.indexOf('session1_average')] = groupAverage(group,1,1);
      summary[fields.indexOf('session2_average')] = groupAverage(group,2,5);
      rows.push(summary);
    }
  }
  const csv = [fields,...rows].map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  const anchor = Object.assign(document.createElement('a'),{href:url,download:'team-mail-browser-archive.csv'});
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

const status = document.querySelector('#archive-status');
const ticket = location.hash.slice(1);
history.replaceState(null, '', location.pathname);
async function exportArchive() {
  const response = await fetch(collectorOrigin+'/api/legacy', {
    method:'POST', credentials:'omit', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ticket})
  });
  if (!response.ok) throw new Error();
  exportResults(JSON.parse(localStorage.getItem('team-mail-study-v1') || '{}'));
  status.textContent='Your browser archive CSV is ready. You can close this tab.';
}
if (ticket) exportArchive().catch(()=>{status.textContent='Open the archive export from the signed-in researcher dashboard.';});
