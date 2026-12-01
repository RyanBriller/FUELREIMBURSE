
'use strict';
const $ = id => document.getElementById(id);
// Fixed-point arithmetic avoids rounding the per-gallon rate before calculating reimbursement.
function parseDecimal(raw, decimals) {
  const value=raw.trim();
  if (!new RegExp('^(?:\\d+(?:\\.\\d{0,'+decimals+'})?|\\.\\d{1,'+decimals+'})$').test(value)) return null;
  const [whole='0', fraction='']=value.split('.');
  if (whole.length>9) return null;
  return BigInt(whole||'0')*10n**BigInt(decimals)+BigInt(fraction.padEnd(decimals,'0'));
}
function money(cents) {return '$'+(cents/100n).toString()+'.'+(cents%100n).toString().padStart(2,'0');}
function rateMoney(micros) {
  const fraction=(micros%1000000n).toString().padStart(6,'0').replace(/0+$/,'').padEnd(3,'0');
  return '$'+(micros/1000000n).toString()+'.'+fraction;
}
const OTHER_MAX_CENTS=600n;
function effectiveOtherLimit(raw) {
  const cents=parseDecimal(raw,2);
  return cents===null?null:cents>OTHER_MAX_CENTS?OTHER_MAX_CENTS:cents;
}
function calculate(gallons,price,limit,location,fee='') {
  if(location!=='KBJC'&&location!=='OTHER') return null;
  const g=parseDecimal(gallons,3), p=parseDecimal(price,6), capCents=effectiveOtherLimit(limit);
  const feeCents=fee.trim()===''?0n:parseDecimal(fee,2);
  const cap=capCents===null?null:capCents*10000n;
  if(g===null||g<=0n||p===null||feeCents===null||(location!=='KBJC'&&cap===null)) return null;
  // All raw totals use 1/10,000,000 cent units; round only final currency amounts.
  const rawTotal=g*p+feeCents*10000000n;
  const capped=location!=='KBJC'&&rawTotal>g*cap;
  const rawPaid=capped?g*cap:rawTotal;
  const rate=capped?cap:(rawTotal+g/2n)/g;
  const total=(rawTotal+5000000n)/10000000n;
  const cents=(rawPaid+5000000n)/10000000n;
  const actual=p;
  const gallonsText=(g/1000n).toString()+'.'+(g%1000n).toString().padStart(3,'0');
  let comment=feeCents>0n
    ?gallonsText+' Gallons @ '+rateMoney(p)+' + '+money(feeCents)+' Card Processing Fee = '+money(total)+' Receipt Total\n'+money(cents)+' Reimbursed'+(capped?' (limited to '+rateMoney(cap)+' per gallon)':'')
    :gallonsText+' Gallons @ '+rateMoney(rate)+' = '+money(cents)+' Total';
  if(location==='KBJC') comment+='\nFull amount reimbursed because KBJC Self Serve';
  return {cents,total,rate,actual,capped,difference:total-cents,comment};
}
let result=null;
let manualCents=null;
let priceWholeDigits=1;
function formatPriceDigits(value) {
  if(!/^\d*\.?\d*$/.test(value)) return value;
  const digits=value.replace('.','');
  return digits.length>priceWholeDigits?digits.slice(0,priceWholeDigits)+'.'+digits.slice(priceWholeDigits):digits;
}
function adjustedResult(base,amount,gallons,price,fee,location) {
  const g=parseDecimal(gallons,3);
  const gallonsText=(g/1000n).toString()+'.'+(g%1000n).toString().padStart(3,'0');
  const feeCents=fee.trim()===''?0n:parseDecimal(fee,2);
  const comment=gallonsText+' Gallons @ '+rateMoney(parseDecimal(price,6))+(feeCents>0n?' + '+money(feeCents)+' Card Processing Fee':'')+' = '+money(base.total)+' Calculated Receipt Total\n'+money(amount)+' Total Reimbursed (manually adjusted)'+(location==='KBJC'?'\nKBJC Self Serve':'');
  return {...base,cents:amount,rate:(amount*10000000n+g/2n)/g,difference:base.total>amount?base.total-amount:0n,comment};
}
function clearManualTotal() {manualCents=null;$('total-editor').hidden=true;$('total-error').textContent='';}

const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const runningAnimations=new WeakMap();
function spring(element,frames,duration=420,delay=0) {
  runningAnimations.get(element)?.cancel();
  if(reducedMotion.matches||!element.animate) return;
  const animation=element.animate(frames,{duration,delay,easing:'cubic-bezier(.22,.68,.22,1)',fill:'none'});
  runningAnimations.set(element,animation);
  animation.finished.catch(()=>{});
}
function renderAmount(text) {
  const amount=$('amount');
  if(amount.textContent!==text) amount.textContent=text;
  amount.removeAttribute('aria-label');
}
function celebrate(button) {
  spring(button,[{transform:'scale(1)'},{transform:'scale(1.08)',offset:.3},{transform:'scale(.97)',offset:.6},{transform:'scale(1.02)',offset:.8},{transform:'none'}],480);
  if(reducedMotion.matches||!button.animate) return;
  const rect=button.getBoundingClientRect();
  for(let i=0;i<12;i++) {
    const spark=document.createElement('span');spark.className='copy-spark';spark.setAttribute('aria-hidden','true');
    spark.style.left=(rect.left+rect.width/2)+'px';spark.style.top=(rect.top+rect.height/2)+'px';spark.style.background=['#a8d930','#141714','#c3f53c'][i%3];document.body.append(spark);
    const angle=Math.PI*2*i/12, x=Math.cos(angle)*(42+Math.random()*36),y=Math.sin(angle)*45;
    const animation=spark.animate([{opacity:1,transform:'translate(0,0) scale(.3)'},{opacity:1,transform:`translate(${x}px,${y-20}px) rotate(${i*40}deg)`,offset:.55},{opacity:0,transform:`translate(${x*1.2}px,${y+28}px) rotate(${i*80}deg) scale(.3)`}],{duration:650,easing:'cubic-bezier(.2,.6,.3,1)'});
    animation.finished.then(()=>spark.remove(),()=>spark.remove());
  }
}
let feeSequence=0;
function collectFees() {
  const items=[{name:'Card Processing Fee',value:$('fee').value}];
  document.querySelectorAll('.extra-fee').forEach((row,index)=>items.push({name:'Additional Fee '+(index+1),value:row.querySelector('.fee-amount').value}));
  let cents=0n;const parts=[];
  for(const item of items){const amount=item.value.trim()===''?0n:parseDecimal(item.value,2);if(amount===null)return null;cents+=amount;if(amount>0n)parts.push(money(amount)+' '+item.name);}
  return {value:money(cents).slice(1),cents,description:parts.join(' + ')};
}
function advanceFeeOnTab(event) {
  const input=event.target;
  if(event.key!=='Tab'||event.shiftKey||event.ctrlKey||event.altKey||event.metaKey) return;
  if(input.id!=='fee'&&!input.classList.contains('fee-amount')) return;
  if(input.value.trim()===''||parseDecimal(input.value,2)===null) return;
  const fields=[$('fee'),...document.querySelectorAll('.fee-amount')];
  const next=fields[fields.indexOf(input)+1];
  event.preventDefault();
  if(next) next.focus();
  else $('add-fee').click();
}
$('receipt-inputs').addEventListener('keydown',advanceFeeOnTab);
$('add-fee').addEventListener('click',()=>{
  const id=++feeSequence,row=document.createElement('div');row.className='extra-fee';
  row.innerHTML=`<div class="fee-heading"><strong>Additional fee</strong><button type="button" aria-label="Remove additional fee ${id}">Remove</button></div><label for="fee-amount-${id}">Fee amount</label><div class="input-wrap"><span class="prefix">$</span><input class="fee-amount with-prefix" id="fee-amount-${id}" type="text" inputmode="decimal" placeholder="0.00" aria-describedby="error"></div>`;
  row.addEventListener('input',()=>{clearManualTotal();update();});
  row.querySelector('button').addEventListener('click',()=>{row.remove();clearManualTotal();update();$('add-fee').focus();});
  $('extra-fees').append(row);row.querySelector('.fee-amount').focus();
});
function update() {
  const location=document.querySelector('input[name="location"]:checked')?.value;
  $('location-result').textContent=location||'—';
  $('receipt-inputs').hidden=!location;
  $('limit').disabled=location!=='OTHER';
  $('limit-help').textContent=location==='KBJC'?'KBJC is reimbursed in full. This limit applies only to OTHER.':'OTHER is capped at $6.00 per gallon. Enter a lower limit if needed.';
  const fees=collectFees();
  result=fees?calculate($('gallons').value,$('price').value,$('limit').value,location,fees.value):null;
  const errors=[];
  for(const [id,decimals,label,positive] of [['gallons',3,'Gallons',true],['price',6,'Price per gallon',false],['fee',2,'Card-processing fee',false],['limit',2,'Per-gallon limit',false]]) {
    const field=$(id),value=parseDecimal(field.value,decimals);
    const invalid=!(id==='limit'&&location!=='OTHER')&&(field.value.trim()!==''||id==='limit')&&(value===null||(positive&&value===0n));
    field.setAttribute('aria-invalid',String(invalid));
    if(invalid) errors.push(label+': enter '+(positive?'a number greater than zero':'zero or a positive number')+' with up to '+decimals+' decimal places.');
  }
  document.querySelectorAll('.fee-amount').forEach((input,index)=>{const invalid=input.value.trim()!==''&&parseDecimal(input.value,2)===null;input.setAttribute('aria-invalid',String(invalid));if(invalid)errors.push('Additional fee '+(index+1)+': enter zero or a positive amount with up to two decimal places.');});
  $('error').textContent=errors.join(' ');
  if(result&&manualCents!==null) result=adjustedResult(result,manualCents,$('gallons').value,$('price').value,fees.value,location);
  if(result&&fees.cents>0n) result.comment=result.comment.split(money(fees.cents)+' Card Processing Fee').join(fees.description);
  $('edit-total').disabled=!result;
  const amountText=result?money(result.cents):'$—';
  renderAmount(amountText);
  $('receipt-total').textContent=result?money(result.total):'—';
  $('actual-rate').textContent=result?rateMoney(result.actual):'—';
  $('paid-rate').textContent=result?rateMoney(result.rate):'—';
  $('difference').textContent=result?money(result.difference):'—';
  $('comment').value=result?result.comment:'';
  $('status').textContent=result?(location==='KBJC'?'KBJC — full receipt amount reimbursed.':result.capped?'Per-gallon limit applied.':'Full receipt amount reimbursed.'):(!location?'Select KBJC or OTHER to calculate.':errors.length?'Check the receipt details to calculate.':'Enter gallons and price per gallon to calculate.');
  if(result&&manualCents!==null) $('status').textContent='Manually adjusted reimbursement.';
  for(const id of ['copy-amount','copy-comment','fill-fsp']) $(id).disabled=!result;
  $('feedback').textContent='';
}
$('edit-total').addEventListener('click',()=>{if(!result)return;$('manual-total').value=money(result.cents).slice(1);$('total-error').textContent='';$('total-editor').hidden=false;$('manual-total').focus();$('manual-total').select();});
$('cancel-total').addEventListener('click',()=>{$('total-editor').hidden=true;$('edit-total').focus();});
$('reset-total').addEventListener('click',()=>{clearManualTotal();update();$('edit-total').focus();});
$('save-total').addEventListener('click',()=>{
  const amount=parseDecimal($('manual-total').value,2);
  if(amount===null){$('total-error').textContent='Enter zero or a positive amount with up to two decimal places.';return;}
  const location=document.querySelector('input[name="location"]:checked')?.value;
  if(!result)return;
  if(location==='OTHER'){
    const maximum=(parseDecimal($('gallons').value,3)*effectiveOtherLimit($('limit').value)+500n)/1000n;
    if(amount>maximum){$('total-error').textContent='The maximum reimbursement is '+money(maximum)+' at the selected per-gallon limit.';return;}
  }
  manualCents=amount;$('total-editor').hidden=true;update();$('edit-total').focus();
});
$('manual-total').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$('save-total').click();}if(event.key==='Escape')$('cancel-total').click();});
async function copy(kind) {
  if(!result) return;
  const text=kind==='amount'?money(result.cents).slice(1):result.comment;
  try {
    try { if(!navigator.clipboard) throw new Error('Clipboard unavailable'); await navigator.clipboard.writeText(text); }
    catch {
      const helper=document.createElement('textarea');helper.value=text;helper.style.position='fixed';helper.style.left='-9999px';document.body.append(helper);helper.select();
      let copied=false;try {copied=document.execCommand('copy');}finally{helper.remove();}
      if(!copied) throw new Error('Copy unavailable');
    }
    $('feedback').textContent=kind==='amount'?'Amount copied.':'Comment copied.';
    celebrate($('copy-'+kind));
  } catch { $('feedback').textContent='Copy unavailable in this browser. Select and copy the amount or comment manually.'; }
}
function updatePriceMode() {
  $('price-decimal').setAttribute('aria-pressed',String(priceWholeDigits===2));
  $('price-decimal').textContent=priceWholeDigits===1?'Move decimal right · $10+':'Move decimal left · under $10';
  $('price-hint').textContent=priceWholeDigits===1?'Type digits only: 700 becomes 7.00.':'Two digits before the decimal: 1000 becomes 10.00.';
}
$('price-decimal').addEventListener('click',()=>{
  priceWholeDigits=priceWholeDigits===1?2:1;
  $('price').value=formatPriceDigits($('price').value);
  updatePriceMode();clearManualTotal();update();$('price').focus();
});
$('limit').addEventListener('change',()=>{
  const field=$('limit');
  const entered=parseDecimal(field.value,2);
  if(entered!==null&&entered>OTHER_MAX_CENTS){
    field.value=money(OTHER_MAX_CENTS).slice(1);
    update();
  }
});
for(const id of ['gallons','price','fee','limit']) $(id).addEventListener('input',event=>{
  if(id==='price') {
    const input=event.currentTarget,old=input.value,pos=input.selectionStart;
    const digitCount=old.slice(0,pos).replace(/\D/g,'').length;
    const formatted=formatPriceDigits(old);
    if(formatted!==old){input.value=formatted;const caret=digitCount+(digitCount>priceWholeDigits?1:0);input.setSelectionRange(caret,caret);}
  }
  clearManualTotal();update();
});
document.querySelectorAll('input[name="location"]').forEach(input=>input.addEventListener('change',()=>{clearManualTotal();update();spring(input.nextElementSibling,[{transform:'scale(.94)'},{transform:'scale(1.05)',offset:.55},{transform:'none'}],400);}));
for(const kind of ['amount','comment']) $('copy-'+kind).addEventListener('click',()=>copy(kind));
$('next').addEventListener('click',()=>{priceWholeDigits=1;updatePriceMode();clearManualTotal(); $('gallons').value='';$('price').value='';$('fee').value='';$('extra-fees').replaceChildren();document.querySelectorAll('input[name="location"]').forEach(input=>input.checked=false);update();$('feedback').textContent='New receipt. Select a location. Per-gallon limit kept.';document.querySelector('input[name="location"]').focus();spring(document.querySelector('.entry'),[{opacity:.5,transform:'translateY(10px)'},{opacity:1,transform:'translateY(-2px)',offset:.7},{transform:'none'}],460); });
for(const [from,to] of [['gallons','price'],['price','fee'],['fee','copy-amount']]) $(from).addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$(to).focus();}});
document.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{
  if(reducedMotion.matches||!button.animate||button.disabled) return;
  const wave=document.createElement('span');wave.className='click-wave';wave.setAttribute('aria-hidden','true');button.append(wave);
  const animation=wave.animate([{transform:'scale(0)',opacity:.8},{transform:'scale(2.5)',opacity:0}],{duration:500,easing:'ease-out'});
  animation.finished.then(()=>wave.remove(),()=>wave.remove());
}));
update();

function showFillStatus(message) { $('fill-status').hidden=false;$('fill-status').textContent=message;$('feedback').textContent=message; }
function requestFspFill(amount,comment) {
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const timer=setTimeout(()=>{channel.port1.close();reject(new Error('Panel connection timed out. Refresh FSP and reopen the extension.'));},6000);
    channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();resolve(event.data);};
    window.parent.postMessage({type:'fuel-fill-direct',amount,comment},'https://app.flightschedulepro.com',[channel.port2]);
  });
}
$('fill-fsp').addEventListener('click',async()=>{
  if(!result)return;
  if(result.comment.length>250){showFillStatus('Comment is '+result.comment.length+' characters; FSP allows 250. Nothing was filled. Shorten the comment manually.');return;}
  $('fill-fsp').disabled=true;showFillStatus('Finding the FSP reimbursement form…');
  try {
    const response=await requestFspFill(money(result.cents).slice(1),result.comment);
    showFillStatus(response?.message||'No response from FSP. Refresh FSP and reopen the calculator.');
  }catch(error){showFillStatus('Fill failed: '+error.message);}
  finally{$('fill-fsp').disabled=!result;}
});
