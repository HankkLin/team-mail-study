import {pages,seal} from './access.js';
export function dashboard(groups,id) {
  const rows=groups.map(({condition,count,means})=>`<tr><th scope="row">${condition}</th><td>${count}</td><td>${means[3]?.toFixed(2) ?? 'N/A'}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Team Mail · Researcher dashboard</title><link rel="stylesheet" href="/study.css">
  <header><strong>Team Mail</strong><small>Researcher dashboard</small></header><main><h1>Study results</h1>
  <section class="card"><h2>Session 2 group averages</h2><p>Mean score per email across completed, non-withdrawn sessions.</p>
  <div class="scroll"><table><thead><tr><th>Condition</th><th>Scored participants</th><th>Average per email</th></tr></thead><tbody>${rows}</tbody></table></div></section>
  <section class="card"><h2>AI reliance scoring</h2><div class="scroll"><table><thead><tr><th>Action</th><th>Points</th></tr></thead><tbody>
  <tr><td>Write and send manually</td><td>0</td></tr><tr><td>Generate an individual draft</td><td>1</td></tr>
  <tr><td>Generate drafts for all</td><td>2 plus 1 per email drafted or redrafted</td></tr><tr><td>Draft all and send all</td><td>1 per email sent plus 2 per email drafted or redrafted</td></tr>
  </tbody></table></div><p>Points accumulate. Keeping an existing draft adds zero drafting points. Bulk actions apply to unsent emails.</p></section>
  <section class="card"><h2>Researcher tools</h2><div class="actions"><a href="/api/export">Export CSV</a><button id="clear">Clear all recordings</button></div>
  <p id="status" role="status"></p><p><a href="${pages}legacy.html#${seal('legacy',id,300)}" target="_blank" rel="noreferrer">Export this browser’s earlier recordings</a></p>
  <p class="muted">Open the archive in the browser profile used for the original study. Refresh this dashboard if the five-minute archive link expires.</p>
  <form method="post" action="/api/logout"><button>Sign out</button></form></section>
  <dialog id="draft-confirmation" aria-labelledby="draft-confirmation-title" aria-describedby="draft-confirmation-message">
  <form method="dialog"><h2 id="draft-confirmation-title">Confirm action</h2><p id="draft-confirmation-message"></p>
  <div class="actions" id="draft-confirmation-actions"></div></form></dialog>
  </main><script type="module" src="/dashboard-actions.js"></script></html>`;
}
