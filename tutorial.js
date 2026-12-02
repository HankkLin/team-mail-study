const allSteps = [
  ['#generate', 'Generate draft', 'Write an AI draft for this email. You can edit it before you send.'],
  ['#generate-all', 'Generate drafts for all', 'Draft replies for all unsent emails. You can keep existing drafts and review each reply before sending.'],
  ['#auto', 'Draft all and send all', 'Draft and send every remaining reply in the simulation after confirmation. You can keep or replace existing drafts.']
];

export function showTutorial(session, finish) {
  const steps = session===1 ? allSteps.slice(0,1) : allSteps;
  const lastStep = steps.length-1;
  const startY = window.scrollY;
  const dialog = document.createElement('dialog');
  dialog.className = 'inbox-tour';
  dialog.setAttribute('closedby','none');
  dialog.setAttribute('aria-labelledby','tour-title');
  dialog.setAttribute('aria-describedby','tour-description');
  dialog.innerHTML = '<div class="tour-highlight" aria-hidden="true"></div><section class="tour-note" aria-live="polite"><small></small><h2 id="tour-title"></h2><p id="tour-description"></p><button class="primary"></button></section>';
  document.body.append(dialog);
  const highlight = dialog.querySelector('.tour-highlight');
  const note = dialog.querySelector('.tour-note');
  const next = note.querySelector('button');
  let index = 0;
  function position() {
    const target = document.querySelector(steps[index][0]);
    const width = dialog.clientWidth, height = dialog.clientHeight;
    let left, top, w, h;
    if (target) {
      target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      const rect = target.getBoundingClientRect();
      left=rect.left; top=rect.top; w=rect.width; h=rect.height;
    } else {
      // A resumed inbox may already have sent the currently selected email.
      w=Math.min(245,width-32); h=46; left=(width-w)/2;
      top=Math.max(12,(height-h-note.offsetHeight-12)/2);
    }
    Object.assign(highlight.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
    const below = top+h+12;
    const y = below+note.offsetHeight<=height-8 ? below : top-note.offsetHeight-12;
    note.style.top=Math.max(8,Math.min(y,height-note.offsetHeight-8))+'px';
    note.style.left=Math.max(8,Math.min(left,width-note.offsetWidth-8))+'px';
  }
  function display() {
    const [selector,title,description] = steps[index];
    const preview = !document.querySelector(selector);
    highlight.classList.toggle('tour-example',preview);
    highlight.textContent=preview ? title : '';
    note.querySelector('small').textContent=(index+1)+' of '+steps.length;
    note.querySelector('h2').textContent=title;
    note.querySelector('p').textContent=description;
    next.textContent=index===lastStep ? 'Begin task' : '→';
    next.setAttribute('aria-label',index===lastStep ? 'Begin task' : 'Next step');
    position();
  }
  dialog.addEventListener('cancel',event=>event.preventDefault());
  document.documentElement.classList.add('tour-open');
  dialog.showModal();
  display();
  next.focus({preventScroll:true});
  window.addEventListener('resize',position);
  next.onclick=()=>{
    if (index<lastStep) {index++;display();return;}
    window.removeEventListener('resize',position);
    dialog.close();
    dialog.remove();
    document.documentElement.classList.remove('tour-open');
    window.scrollTo({top:startY,behavior:'instant'});
    finish();
    document.querySelector('#reply')?.focus({preventScroll:true});
  };
}
