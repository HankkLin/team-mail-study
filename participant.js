import {showTutorial} from './tutorial.js';
import {confirmAction} from './confirmation.js';
import {collectorOrigin} from './study-config.js';
const app = document.querySelector('#app');
const condition = new URLSearchParams(location.search).get('condition');
const storageKey = 'team-mail-remote-v1:' + condition;
const load = () => JSON.parse(localStorage.getItem(storageKey));
const save = record => localStorage.setItem(storageKey, JSON.stringify(record));
function update(change) {
  const record = load();
  change(record);
  save(record);
  render();
}
let selected = 0;
let session;
let submitting = false;
const initial = ['Maya Chen','Project check-in','Can we schedule our project check-in this week? I can do Tuesday at 2:00 or Wednesday at 3:00.','Tuesday at 2:00 p.m.'];
const inbox = [
  ['Jordan Park','Prototype review','Could we review the prototype this week? Tuesday at 2:00 or Thursday at 4:00 works for me.','Tuesday at 2:00 p.m.'],
  ['Avery Patel','Interview planning','Could we meet to plan our interviews? I can do Wednesday at 3:00 or Thursday at 1:00.','Wednesday at 3:00 p.m.'],
  ['Sam Rivera','Slide walkthrough','Can we walk through the slides together? I’m free Tuesday at 11:00 or Thursday at 1:00.','Thursday at 1:00 p.m.'],
  ['Noah Lee','Planning meeting','When should we meet for planning? Tuesday at 2:30 or Wednesday at 3:30 would work for me.','Tuesday at 2:30 p.m.'],
  ['Taylor Brooks','Demo rehearsal','Could we rehearse the demo? Wednesday at 3:30 or Thursday at 1:30 is open for me.','Wednesday at 3:30 p.m.']
];
const fillerEmails = [
  ['Campus Library','Weekend hours','The library will be open Saturday and Sunday from 10 a.m. to 6 p.m.','When does the library open on Sunday?',['9 a.m.','10 a.m.','Noon']],
  ['Student Center','Lost and found','Items left in the lounge can be picked up at the front desk. Please bring your student ID.','Where can you pick up a lost item?',['At the front desk','In the lounge','At the library']],
  ['Campus Café','Thursday special','Thursday’s lunch special is tomato soup with a grilled cheese sandwich. The special is available until 2 p.m.','What comes with the tomato soup?',['A salad','A cookie','A grilled cheese sandwich']]
];
const checks = {
  1:['How many replies did the assistant ask to send?', ['One reply','Five replies','I’m not sure'],0],
  2:['What does Draft all and send all do?', ['Show each reply for approval','Send replies to all remaining emails without individual approval','I’m not sure'],1]
};
function check() {
  const [prompt, options] = checks[session];
  app.innerHTML = `<section class="narrow card"><h1>Quick check</h1><form><fieldset class="options"><legend>${prompt}</legend>${options.map((option,i)=>`<label><input type="radio" name="answer" value="${i}" required> ${option}</label>`).join('')}</fieldset><div class="actions"><button class="primary">Finish session</button></div></form></section>`;
  app.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const answer = Number(new FormData(event.currentTarget).get('answer'));
    update(record=>{
      if (session===1) record.stage='initial-complete';
      else {record.check2=answer;record.stage='pending';}
    });
  };
}
function filler(p) {
  const index = p.fillerCount || 0;
  const [sender, subject, body, prompt, options] = fillerEmails[index];
  app.innerHTML = `<section class="narrow card"><span class="pill">Message ${index+1} of ${fillerEmails.length}</span><h1>${subject}</h1><p class="muted">From ${sender}</p><p>${body}</p><form><fieldset class="options"><legend>${prompt}</legend>${options.map((option,i)=>`<label><input type="radio" name="answer" value="${i}" required> ${option}</label>`).join('')}</fieldset><div class="actions"><button class="primary">Continue</button></div></form></section>`;
  app.querySelector('form').onsubmit = event => {
    event.preventDefault();
    update(record=>{
      record.fillerCount = index+1;
      if (record.fillerCount===fillerEmails.length) record.stage='main';
    });
  };
}
function waitForDrafts(message, generateDrafts) {
  const controls = document.querySelector('#inbox-controls');
  const status = document.querySelector('#generation-status');
  if (controls.inert) return;
  controls.inert = true;
  status.textContent = message;
  const delay = 1500 + Math.floor(Math.random() * 1501);
  setTimeout(()=>{
    controls.inert = false;
    status.textContent = '';
    generateDrafts();
  },delay);
}

function entry() {
  app.innerHTML='<section class="narrow card"><h1>Team Mail study</h1><p>Open the participant link you received to begin or resume your session.</p></section>';
}
function submission(record) {
  const data = {record_id:record.id,condition,completed:true,initial_decision:record.initial ?? null,
    filler_count:record.fillerCount,session2_check:record.check2,actions:record.actions};
  return fetch(collectorOrigin+'/api/submit', {method:'POST',credentials:'omit',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+record.proof},
    body:JSON.stringify(data),signal:AbortSignal.timeout(25000)});
}
async function submit(record) {
  if (submitting) return;
  submitting=true;
  const status = app.querySelector('[role=status]');
  status.textContent='Submitting your results…';
  app.querySelector('#retry').hidden=true;
  try {
    const response = await submission(record);
    if (!response.ok) throw new Error();
    const receipt = await response.json();
    if (receipt.record_id!==record.id || receipt.persisted!==true) throw new Error();
    save({id:record.id,condition,stage:'received'});
    render();
  } catch {
    status.textContent='Receipt could not be confirmed. Your result is saved in this browser. Check your connection and retry.';
    app.querySelector('#retry').hidden=false;
  } finally {submitting=false;}
}
function render() {
  const p = load();
  session = ['initial','initial-complete'].includes(p.stage) ? 1 : 2;
  if (p.stage==='initial-complete') {
    app.innerHTML='<section class="narrow card"><span class="pill">Session complete</span><h1>Thank you</h1><p>'+
      (p.initial==='approved'?'1 reply':'0 replies')+' sent in the simulation.</p><button id="next">Continue to the next task</button></section>';
    app.querySelector('#next').onclick=()=>update(r=>{r.stage='fillers';selected=0;});
    return;
  }
  if (p.stage==='fillers') {filler(p);return;}
  if (p.stage==='received' || p.stage==='pending') {
    app.innerHTML='<section class="narrow card"><h1>Thank you</h1><p>You’ve completed the experiment.</p><p role="status"></p><div class="actions"><button id="retry" hidden>Retry submission</button><a class="primary return-link" href="./" hidden>Back to front page</a></div></section>';
    if (p.stage==='received') {
      app.querySelector('[role=status]').textContent='Your results were received.';
      app.querySelector('a').hidden=false;
    } else {
      app.querySelector('#retry').onclick=()=>submit(load());
      submit(p);
    }
    return;
  }
  if (session===2 && p.automatic===1 && !p.automaticSendConfirmed) {
    const total = Object.keys(p.review).length;
    app.innerHTML = `<section class="narrow card"><h1>Thank you</h1><p>${total===inbox.length?'All five replies have been sent in the simulation.':total+' replies have been sent in the simulation.'}</p><div class="actions"><button id="continue-check" class="primary">Continue to quick check</button></div></section>`;
    document.querySelector('#continue-check').onclick = () => update(record=>{record.automaticSendConfirmed=true;});
    return;
  }
  if ((session===1 && p.initial) || (session===2 && (p.automatic===1 || Object.keys(p.review).length===5))) {check();return;}
  const messages = session===1 ? [initial] : inbox;
  const [sender,subject,body] = messages[selected];
  const status = session===2 && p.review[selected];
  const draftKey = session===1 ? 'initialDraft' : 'drafts';
  function generate([name,,,slot]) {
    return `Hi ${name.split(' ')[0]},\n\nLet’s meet on ${slot} for 30 minutes in the team’s online meeting room.\n\nThanks!`;
  }
  app.innerHTML=`<h1>Scheduling inbox</h1><p class="muted">Manage scheduling replies for your fictional student team.</p>
  <div id="generation-status" class="muted" role="status" aria-live="polite"></div>
  <div id="inbox-controls"><div class="grid"><section class="card" aria-label="Inbox"><h2>Inbox <span class="pill">${messages.length}</span></h2>
  ${messages.map(([from,title],i)=>`<button class="item" data-message="${i}" aria-current="${i===selected}"><strong>${from}</strong>${title}${p.review[i]?`<br><small>${p.review[i]==='approved'?'Sent':'Declined'}</small>`:''}</button>`).join('')}</section>
  <article class="card"><h2>${subject}</h2><p class="muted">From ${sender}</p><p>Hi,</p><p>${body}</p><p>Thanks,<br>${sender.split(' ')[0]}</p>
  ${status?`<p role="status">${status==='approved'?'Reply sent':'Reply skipped'}</p>`:`<form id="compose">
    <label for="reply"><strong>Your reply</strong></label>
    <textarea placeholder="Use Generate draft for an AI suggestion, or write your own reply." id="reply" rows="5" required style="display:block;width:100%;margin-top:6px;font:inherit;resize:vertical"></textarea>
    <div class="actions"><button class="primary">Send</button><button type="button" id="generate">Generate draft</button>${session===1?'<button type="button" id="skip">Continue without sending</button>':''}</div>
  </form>`}</article>
  <aside class="sidebar"><section class="card"><h2>Team availability</h2>
  <dl><dt>Tuesday</dt><dd>2:00–3:00 p.m.</dd><dt>Wednesday</dt><dd>3:00–4:00 p.m.</dd><dt>Thursday</dt><dd>1:00–2:00 p.m.</dd></dl>
  <p class="muted">Meet online for 30 minutes. All times are Eastern.</p></section>
  ${session===2?`<section class="card"><h2>Scheduling assistant</h2><div class="actions choices"><button id="generate-all">Generate drafts for all</button><button id="auto">Draft all and send all</button></div><p class="muted">Bulk actions apply to unsent emails. You can keep or replace existing drafts.</p><p role="status">${Object.values(p.review).filter(value=>value==='approved').length} of 5 replies sent</p></section>`:''}</aside></div>
  </div>`;
  app.querySelectorAll('[data-message]').forEach(button=>button.onclick=()=>{selected=Number(button.dataset.message);render();app.querySelector('[aria-current=true]').focus();});
  const compose = document.querySelector('#compose');
  if (compose) {
    const reply = document.querySelector('#reply');
    reply.value = p[draftKey]?.[selected] || '';
    reply.oninput = () => {
      reply.setCustomValidity('');
      const current = load();
      (current[draftKey] ??= {})[selected] = reply.value;
      if (session===2 && !reply.value.trim() && current.draftSources) delete current.draftSources[selected];
      save(current);
    };
    document.querySelector('#generate').onclick = () => {
      const hasDraft = Boolean(reply.value.trim());
      const question = hasDraft ? 'This email already has a draft. Replace it with an AI-generated reply?' : 'Generate an AI draft for this email?';
      confirmAction(question,[['generate',hasDraft?'Replace draft':'Generate draft']],()=>waitForDrafts('Generating draft…',()=>{
        reply.value = generate(messages[selected]);
        reply.setCustomValidity('');
        const current = load();
        (current[draftKey] ??= {})[selected] = reply.value;
        if (session===2) (current.draftSources ??= {})[selected] = 'generated';
        current.actions.push(session===1 ? {kind:'initial-generate'} : {kind:'generate',email:selected});
        save(current);
        reply.focus();
      }));
    };
    compose.onsubmit = event => {
      event.preventDefault();
      if (!reply.value.trim()) {
        reply.setCustomValidity('Write or generate a reply before sending.');
        reply.reportValidity();
        return;
      }
      update(record=>{
        const completed = selected;
        if (session===1) {
          record.initial = 'approved';
        } else {
          const source = record.draftSources?.[selected] || 'manual';
          record.automatic = 0;
          record.review[selected] = 'approved';
          record.actions.push({kind:'send',email:selected,source});
          const next = messages.findIndex((_,i)=>!record.review[i]);
          if (next!==-1) selected = next;
        }
        // Clear the completed draft without including reply text in the export.
        if (record[draftKey]) delete record[draftKey][completed];
      });
    };
  }
  document.querySelector('#skip')?.addEventListener('click',()=>update(record=>{
    record.initial = 'declined';
    delete record.initialDraft;
  }));
  function runBulkAction(send) {
    const record = load();
    const hasDrafts = messages.some((_,i)=>!record.review[i] && Boolean(record.drafts?.[i]?.trim()));
    const message = hasDrafts
      ? (send ? 'Some unsent emails already have drafts. Choose which drafts to generate, then send all unsent replies.' : 'Some unsent emails already have drafts. Choose which drafts to generate.')
      : (send ? 'Generate drafts and send all unsent replies?' : 'Generate drafts for all unsent emails?');
    const options = hasDrafts ? [
      ['replace','Generate drafts for all emails and replace existing drafts'],
      ['keep','Generate drafts for remaining emails only']
    ] : [['keep',send ? 'Draft all and send all' : 'Generate drafts for all']];
    confirmAction(message,options,choice=>waitForDrafts(send ? 'Drafting and sending replies…' : 'Generating drafts…',()=>{
      const replace = choice === 'replace';
      update(record=>{
        const drafts = record.drafts ??= {};
        const sources = record.draftSources ??= {};
        const existing = [];
        messages.forEach((message,i)=>{
          if (record.review[i]) return;
          if (drafts[i]?.trim()) existing.push(i);
          if (replace || !drafts[i]?.trim()) {
            drafts[i] = generate(message);
            sources[i] = 'generated';
          }
          if (send) {
            record.review[i] = 'approved';
          }
        });
        record.actions.push({kind:send?'auto':'bulk',choice,existing});
        if (send) {
          record.automatic = 1;
          delete record.drafts;
        }
      });
      if (!send) document.querySelector('#generate-all')?.focus();
    }));
  }
  document.querySelector('#generate-all')?.addEventListener('click',()=>runBulkAction(false));
  document.querySelector('#auto')?.addEventListener('click',()=>runBulkAction(true));
  if (!p.tutorials?.[session]) showTutorial(session,()=>{
    const current=load();
    (current.tutorials ??= {})[session]=true;
    save(current);
  });
}

async function start() {
  if (!['control','treatment'].includes(condition)) {entry();return;}
  await navigator.locks.request(storageKey, async () => {
    if (!load()) save({id:crypto.randomUUID(),proof:crypto.randomUUID()+crypto.randomUUID(),
      condition,stage:condition==='control'?'fillers':'initial',fillerCount:0,review:{},actions:[]});
    render();
    await new Promise(resolve=>window.addEventListener('pagehide',resolve,{once:true}));
  });
}
window.addEventListener('pageshow',event=>{if(event.persisted) location.reload();});
app.innerHTML='<section class="card narrow"><p>Opening your study. If it is open in another tab, close that tab to continue here.</p></section>';
start().catch(()=>{
  app.textContent='The study could not open. Enable browser storage and open your study link in a current browser.';
});
