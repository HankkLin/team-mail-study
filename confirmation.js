export function confirmAction(message, options, proceed) {
  const dialog = document.querySelector('#draft-confirmation');
  document.querySelector('#draft-confirmation-message').textContent = message;
  const actions = document.querySelector('#draft-confirmation-actions');
  actions.replaceChildren();
  for (const [value, label] of [...options,['cancel','Cancel']]) {
    const button = document.createElement('button');
    button.type = 'submit';
    button.value = value;
    button.textContent = label;
    button.autofocus = value === 'cancel';
    actions.append(button);
  }
  dialog.returnValue = 'cancel';
  dialog.onclose = ()=>{
    if (dialog.returnValue !== 'cancel') proceed(dialog.returnValue);
  };
  dialog.showModal();
}
