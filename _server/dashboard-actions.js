import {confirmAction} from './confirmation.js';
document.querySelector('#clear').onclick=()=>confirmAction(
  'Permanently clear all centrally collected Team Mail recordings? Export the CSV first if you need a copy.',
  [['clear','Clear all recordings']], async ()=>{
    const status=document.querySelector('#status');
    try {
      const response=await fetch('/api/clear',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:'clear-team-mail'})});
      if (!response.ok) throw new Error();
      location.reload();
    } catch {status.textContent='Clearing could not be confirmed. Refresh the dashboard and check the results.';}
  });
