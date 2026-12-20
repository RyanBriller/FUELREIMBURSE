async function fillFspFields(message) {
  const fail=message=>({ok:false,message});
  if(location.origin!=='https://app.flightschedulepro.com')return fail('Fill FSP only works on app.flightschedulepro.com.');
  if(typeof message.amount!=='string'||!/^\d{1,12}\.\d{2}$/.test(message.amount)||typeof message.comment!=='string')return fail('Invalid reimbursement values. Nothing was filled.');
  // FSP can mount its form inside a same-origin application frame.
  const documents=[];
  function visit(doc){documents.push(doc);for(const frame of doc.querySelectorAll('iframe')){try{if(frame.getClientRects().length&&frame.contentDocument)visit(frame.contentDocument);}catch{}}}
  visit(document);
  const visible=element=>element.getClientRects().length>0&&element.ownerDocument.defaultView.getComputedStyle(element).visibility!=='hidden';
  const notes=documents.flatMap(doc=>[...doc.querySelectorAll('textarea[data-cy="fuel-reimbursement-note-textarea"]')].filter(visible));
  if(notes.length!==1)return fail('Found '+notes.length+' visible reimbursement comment fields. Open one fuel reimbursement form, then try again.');
  const note=notes[0];
  let scope=note.closest('form,[role="dialog"],mat-dialog-container')||note.ownerDocument;
  const amounts=[...scope.querySelectorAll('input[data-cy="amount"][formcontrolname="amount"]')].filter(visible);
  if(amounts.length!==1)return fail('Found '+amounts.length+' visible amount fields beside the comment. Keep only one reimbursement form open.');
  const amount=amounts[0];
  if(amount.disabled||amount.readOnly||note.disabled||note.readOnly)return fail('The FSP fields are not editable. Nothing was filled.');
  if(amount.form&&note.form&&amount.form!==note.form)return fail('The amount and comment belong to different forms. Nothing was filled.');
  const limit=note.maxLength>=0?Math.min(250,note.maxLength):250;
  if(message.comment.length>limit)return fail('Comment exceeds FSP’s '+limit+'-character limit. Nothing was filled.');
  const setAmount=Object.getOwnPropertyDescriptor(amount.ownerDocument.defaultView.HTMLInputElement.prototype,'value').set;
  const setNote=Object.getOwnPropertyDescriptor(note.ownerDocument.defaultView.HTMLTextAreaElement.prototype,'value').set;
  const previous=[amount.value,note.value];
  const notify=element=>{const EventClass=element.ownerDocument.defaultView.Event;for(const type of ['input','change','blur'])element.dispatchEvent(new EventClass(type,{bubbles:true}));};
  try {
    setAmount.call(amount,message.amount);setNote.call(note,message.comment);notify(amount);notify(note);
    if(amount.value!==message.amount||note.value!==message.comment)throw new Error('Values were changed by the form');
    const aircraftStatus=await fillFspAircraft(note,scope,visible);
    return {ok:true,message:'Amount and comment filled in FSP. '+aircraftStatus+' Review before submitting.'};
  } catch {
    setAmount.call(amount,previous[0]);setNote.call(note,previous[1]);notify(amount);notify(note);
    return fail('FSP did not accept the values. Previous field values restored; please fill manually.');
  }
}
// Select an actual autocomplete option so Angular receives the aircraft object.
async function fillFspAircraft(note,scope,visible) {
  const manual='Select the aircraft manually.';
  const pickers=[...scope.querySelectorAll('input[data-cy="fuel-reimbursement-aircraft-picker"]')].filter(visible);
  if(pickers.length!==1)return manual;
  const input=pickers[0];
  if(input.disabled||input.readOnly)return manual;
  // Keep any choice or text the user has already entered.
  if(input.value.trim())return 'Aircraft left unchanged; confirm its selection.';
  const card=note.closest('section.fsp-detail-card');
  if(!card)return manual;
  const tails=[...new Set([...card.querySelectorAll('td.cdk-column-item strong')]
    .filter(visible).map(element=>element.textContent.trim().match(/^(N[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2})\s+Rental\b/i)?.[1]?.toUpperCase()).filter(Boolean))];
  if(tails.length!==1)return 'Could not identify one invoice aircraft. '+manual;
  const tail=tails[0];
  const doc=input.ownerDocument;
  const view=doc.defaultView;
  const setter=Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype,'value').set;
  const matchesTail=text=>text.toUpperCase().split(/[^A-Z0-9]+/).includes(tail);
  let clicked=false;
  try {
    input.focus();input.click();
    setter.call(input,tail);input.dispatchEvent(new view.Event('input',{bubbles:true}));
    const deadline=Date.now()+2500;
    while(Date.now()<deadline){
      if(!input.isConnected||input.value!==tail)return 'Aircraft entry changed; '+manual;
      const panelId=input.getAttribute('aria-controls')||input.getAttribute('aria-owns');
      const panel=panelId&&doc.getElementById(panelId);
      const options=panel?[...panel.querySelectorAll('[role="option"]')].filter(option=>visible(option)&&option.getAttribute('aria-disabled')!=='true'&&matchesTail(option.textContent)):[];
      if(options.length>1)return 'More than one aircraft matches '+tail+'. '+manual;
      if(options.length===1){
        options[0].click();clicked=true;
        await new Promise(resolve=>setTimeout(resolve,150));
        const picker=input.closest('fsp-aircraft-picker');
        if(input.isConnected&&matchesTail(input.value)&&input.getAttribute('aria-expanded')!=='true'&&picker&&!picker.classList.contains('ng-invalid'))return 'Aircraft '+tail+' selected.';
        return 'Aircraft '+tail+' needs confirmation in FSP. '+manual;
      }
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    return 'No matching aircraft option appeared for '+tail+'. '+manual;
  } catch {
    return 'Could not select the aircraft. '+manual;
  } finally {
    // Remove an unsuccessful search, but never erase a choice or user edit.
    if(!clicked&&input.isConnected&&input.value===tail){
      setter.call(input,'');input.dispatchEvent(new view.Event('input',{bubbles:true}));
      input.dispatchEvent(new view.KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));
      input.blur();
    }
  }
}

(() => {
  const key='__fuelReimbursementOverlayV1';
  if(globalThis[key]?.host.isConnected){globalThis[key].toggle();return;}
  const host=document.createElement('div');
  host.style.cssText='all:initial!important;position:fixed!important;inset:16px 16px auto auto!important;width:min(460px,calc(100vw - 32px))!important;height:calc(100vh - 32px)!important;z-index:2147483647!important;display:block!important;';
  const shadow=host.attachShadow({mode:'closed'});
  const style=document.createElement('style');
  style.textContent=':host{color-scheme:light}.panel{height:100%;display:flex;flex-direction:column;background:white;border:1px solid #d4dbcd;border-radius:14px;overflow:hidden;box-shadow:0 12px 48px #0003}header{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#141714;color:white;font:600 14px system-ui}header strong{margin-right:auto}button{font:inherit;cursor:pointer;background:transparent;color:white;border:1px solid #6c7766;border-radius:7px;padding:7px 10px}button:focus-visible{outline:3px solid #c3f53c;outline-offset:2px}iframe{width:100%;flex:1;border:0;min-height:0;background:white}';
  const panel=document.createElement('section');panel.className='panel';panel.setAttribute('aria-label','Fuel reimbursement calculator');
  const header=document.createElement('header');
  const title=document.createElement('strong');title.textContent='Fuel reimbursement';
  const minimize=document.createElement('button');minimize.textContent='Minimize';minimize.setAttribute('aria-expanded','true');
  const close=document.createElement('button');close.textContent='Close';
  const frame=document.createElement('iframe');frame.title='Fuel reimbursement calculator';frame.src=chrome.runtime.getURL('calculator.html');frame.allow='clipboard-write';
  header.append(title,minimize,close);panel.append(header,frame);shadow.append(style,panel);document.documentElement.append(host);
  let collapsed=false;
  function toggle(){collapsed=!collapsed;frame.hidden=collapsed;frame.style.display=collapsed?'none':'';host.style.setProperty('height',collapsed?'58px':'calc(100vh - 32px)','important');minimize.textContent=collapsed?'Expand':'Minimize';minimize.setAttribute('aria-expanded',String(!collapsed));}
  minimize.addEventListener('click',toggle);
  close.addEventListener('click',()=>{window.removeEventListener('message',onFill);host.remove();delete globalThis[key];});
  async function onFill(event){
    if(event.source!==frame.contentWindow||event.origin!=='chrome-extension://'+chrome.runtime.id||event.data?.type!=='fuel-fill-direct'||event.ports.length!==1)return;
    const port=event.ports[0];
    try{port.postMessage(await fillFspFields(event.data));}catch(error){port.postMessage({ok:false,message:'Could not fill FSP: '+error.message});}
    finally{port.close();}
  }
  window.addEventListener('message',onFill);
  globalThis[key]={host,toggle};
})();
