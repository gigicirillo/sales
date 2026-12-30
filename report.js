const endpoint=window.SALES_APP_CONFIG?.GOOGLE_SCRIPT_URL?.trim();
const els={dateFrom:document.getElementById('dateFrom'),dateTo:document.getElementById('dateTo'),seller:document.getElementById('sellerFilter'),center:document.getElementById('centerFilter'),apply:document.getElementById('applyFilters'),toggles:[...document.querySelectorAll('.metric-toggle')],kpis:document.getElementById('kpiGrid'),actions:document.getElementById('actionsChart'),conversion:document.getElementById('conversionChart'),sales:document.getElementById('salesChart'),sellerChart:document.getElementById('sellerChart'),hours:document.getElementById('hoursChart'),messages:document.getElementById('messagesChart'),subscriptions:document.getElementById('subscriptionsChart'),sources:document.getElementById('sourcesChart'),birthdayDetails:document.getElementById('birthdayDetails'),subscriptionDetails:document.getElementById('subscriptionDetails'),period:document.getElementById('periodLabel'),sellerLabel:document.getElementById('sellerLabel'),centerLabel:document.getElementById('centerLabel'),rows:document.getElementById('rowsLabel'),message:document.getElementById('reportMessage')};
let currentRows=[];const sellers=['Donatella','Edy','Elena','Erika','Francesco','Paola','Ramses'];const now=new Date(),first=new Date(now.getFullYear(),now.getMonth(),1),localIso=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);els.dateFrom.value=localIso(first);els.dateTo.value=localIso(now);const n=v=>Number(v)||0,euro=v=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n(v));
function effectiveWorkedHours(row){const direct=n(row.workedHours);if(direct>0)return direct;if(!row.entryTime||!row.exitTime)return 0;const parse=t=>{const m=String(t).match(/(\d{1,2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):null},start=parse(row.entryTime),end=parse(row.exitTime);if(start===null||end===null)return 0;let minutes=end-start;if(minutes<0)minutes+=1440;return minutes/60}
function aggregate(rows){const a={workedHours:0,messagesSent:0,birthdayMessagesSent:0,callsMade:0,callsAnswered:0,appointmentsFromCalls:0,toursDone:0,passesVouchersDelivered:0,passesVouchersActivated:0,revenue:0,futuraAmount:0,totalCollected:0,collectedPos:0,collectedCash:0,collectedBank:0,collectedFinance:0,quotesTotal:0,soldSubscriptionsTotal:0,installmentsTotal:0};for(const r of rows){for(const k in a){if(k==='workedHours')a[k]+=effectiveWorkedHours(r);else a[k]+=n(r[k])}}return a}
function conversion(part,total){return total?part/total*100:0}function visible(){return new Set(els.toggles.filter(t=>t.checked).map(t=>t.value))}
function renderKpis(rows){const a=aggregate(rows),v=visible(),defs=[];if(v.has('operator'))defs.push(['Ore lavorate',a.workedHours.toFixed(2),'ore totali']);if(v.has('messages'))defs.push(['Messaggi',a.messagesSent,'inviati'],['Mess. compleanno',a.birthdayMessagesSent,'inviati']);if(v.has('calls'))defs.push(['Telefonate',a.callsMade,'totali'],['Appuntamenti',a.appointmentsFromCalls,`${conversion(a.appointmentsFromCalls,a.callsAnswered).toFixed(1)}% su risposte`],['Tour',a.toursDone,'effettuati']);if(v.has('other'))defs.push(['Pass/Voucher attivati',a.passesVouchersActivated,'totali'],['Pass/Voucher consegnati',a.passesVouchersDelivered,'totali']);if(v.has('quotes'))defs.push(['Preventivi',a.quotesTotal,'totali']);if(v.has('sales'))defs.push(['Fatturato',euro(a.revenue),'totale'],['Incassato Futura',euro(a.futuraAmount),'totale']);if(v.has('payments'))defs.push(['Totale incassato',euro(a.totalCollected),'registrato']);if(v.has('subscriptions'))defs.push(['Abbonamenti venduti',a.soldSubscriptionsTotal,'totali']);els.kpis.innerHTML=defs.map(([l,val,s])=>`<div class="kpi"><span>${l}</span><strong>${val}</strong><small>${s}</small></div>`).join('')}
function setupCanvas(canvas){const dpr=window.devicePixelRatio||1,rect=canvas.getBoundingClientRect();const cssW=Math.max(rect.width,500),cssH=Math.max(rect.height,250);canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);return{ctx,w:cssW,h:cssH}}
function drawEmpty(canvas,msg='Nessun dato'){const{ctx,w,h}=setupCanvas(canvas);ctx.clearRect(0,0,w,h);ctx.fillStyle='#9ca3af';ctx.font='14px Arial';ctx.textAlign='center';ctx.fillText(msg,w/2,h/2)}
function wrapChartLabel(ctx,label,maxWidth){
  const words=String(label??'').trim().split(/\s+/).filter(Boolean),lines=[];
  let line='';
  for(const word of words){
    const candidate=line?line+' '+word:word;
    if(ctx.measureText(candidate).width<=maxWidth){line=candidate;continue}
    if(line){lines.push(line);line=''}
    // Split only words which cannot fit in a single column.
    for(const char of word){
      if(line&&ctx.measureText(line+char).width>maxWidth){lines.push(line);line=''}
      line+=char;
    }
  }
  if(line)lines.push(line);
  return lines.length?lines:[''];
}
function barChart(canvas,items,formatter=v=>String(Math.round(v)),maxOverride=null){
  const clean=items.filter(i=>i[1]!=null);
  if(!clean.length||clean.every(i=>!n(i[1])))return drawEmpty(canvas);
  const{ctx,w,h}=setupCanvas(canvas);
  ctx.clearRect(0,0,w,h);
  const pad={l:16,r:16,t:16,b:50},cw=w-pad.l-pad.r,slot=cw/clean.length;
  const labelWidth=Math.max(1,slot-6),lineHeight=13;
  ctx.font='11px Arial';
  const labels=clean.map(i=>wrapChartLabel(ctx,i[0],labelWidth));
  // Keep the plotting area visible even for unexpectedly long historical descriptions.
  const limit=Math.max(1,Math.floor((h-pad.t-80-24)/lineHeight));
  for(const lines of labels){
    if(lines.length<=limit)continue;
    lines.length=limit;
    let last=lines[limit-1];
    while(last&&ctx.measureText(last+'…').width>labelWidth)last=last.slice(0,-1);
    lines[limit-1]=last+'…';
  }
  pad.b=Math.max(50,22+Math.max(...labels.map(lines=>lines.length))*lineHeight);
  const ch=h-pad.t-pad.b,max=maxOverride||Math.max(...clean.map(i=>n(i[1])),1),bw=Math.min(64,slot*.56);
  ctx.strokeStyle='#e5e7eb';
  for(let i=0;i<4;i++){const y=pad.t+ch*i/3;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke()}
  clean.forEach((it,i)=>{
    const val=n(it[1]),bh=ch*Math.min(val,max)/max,x=pad.l+i*slot+(slot-bw)/2,y=pad.t+ch-bh;
    ctx.fillStyle=['#6d28d9','#0891b2','#059669','#ea580c','#dc2626','#2563eb','#9333ea'][i%7];
    ctx.fillRect(x,y,bw,bh);
    ctx.fillStyle='#111827';ctx.font='700 11px Arial';ctx.textAlign='center';
    ctx.fillText(formatter(val),x+bw/2,Math.max(12,y-5));
    ctx.fillStyle='#6b7280';ctx.font='11px Arial';
    labels[i].forEach((line,j)=>ctx.fillText(line,x+bw/2,pad.t+ch+16+j*lineHeight,labelWidth));
  });
  ctx.textAlign='left';
}
const subscriptionCustomerTypes = ['Rinnovo','ExCliente-Tmk','ExCliente-Spont.','Tour/Spont.','Cliente-Ups','Prova'];
const unknownCustomerType = 'Non specificato';
function countSubscriptionsByCustomerType(rows, seller) {
  const counts = new Map(subscriptionCustomerTypes.map(type => [type, 0]));
  const knownTypes = new Map(subscriptionCustomerTypes.map(type => [type.toLowerCase(), type]));
  let total = 0;
  let missing = 0;
  for (const row of rows) {
    if (seller !== 'all' && row.seller !== seller) continue;
    const rawCount = Number(row.soldSubscriptionsTotal);
    const count = Number.isFinite(rawCount) ? Math.max(0, Math.trunc(rawCount)) : 0;
    const details = Array.isArray(row.soldSubscriptions) ? row.soldSubscriptions : [];
    total += count;
    // Use the recorded total, consistently with the subscription detail page.
    for (let i = 0; i < Math.min(count, details.length); i++) {
      const rawType = String(details[i]?.customerType || '').trim();
      if (!rawType || rawType.toLowerCase() === unknownCustomerType.toLowerCase()) {
        missing++;
        continue;
      }
      const type = knownTypes.get(rawType.toLowerCase()) || rawType;
      counts.set(type, (counts.get(type) || 0) + 1);
    }
    missing += Math.max(0, count - details.length);
  }
  if (missing) counts.set(unknownCustomerType, missing);
  return {total, missing, items: [...counts].map(([type,count]) => ({type,count,share:total ? count/total*100 : 0}))};
}

function renderDashboardCustomerTypes(rows){
  const canvas=document.getElementById('dashboardCustomerTypesChart');
  const totalLabel=document.getElementById('dashboardCustomerTypesTotal');
  if(!canvas||!totalLabel)return;
  // Dashboard rows are already filtered by the report API (date, centre and consultant).
  const result=countSubscriptionsByCustomerType(rows,'all');
  const integer=new Intl.NumberFormat('it-IT');
  const percentage=new Intl.NumberFormat('it-IT',{maximumFractionDigits:1});
  totalLabel.textContent=integer.format(result.total)+' abbonamenti totali';
  canvas.setAttribute('aria-label',result.total+' abbonamenti venduti: '+result.items.map(item=>item.type+': '+integer.format(item.count)+' ('+percentage.format(item.share)+'%)').join('; '));
  barChart(canvas,result.items.map(item=>[item.type+' ('+percentage.format(item.share)+'%)',item.count]),value=>integer.format(value));
}

function countSources(rows){const map={};for(const r of rows)for(const item of(Array.isArray(r.soldSubscriptions)?r.soldSubscriptions:[])){const key=(item.customerSource||'Non indicata').trim()||'Non indicata';map[key]=(map[key]||0)+1}return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,8)}
function escapeHtml(s){return String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
function renderDetails(rows){const v=visible(),birthday=[];for(const r of rows)(Array.isArray(r.birthdayOutcomes)?r.birthdayOutcomes:[]).forEach((outcome,i)=>birthday.push({date:r.date,seller:r.seller,n:i+1,outcome:outcome||'—'}));els.birthdayDetails.innerHTML=v.has('messages')?(birthday.length?birthday.map(x=>`<div class="detail-row"><span>${formatDate(x.date)} · ${x.seller} · Mes. ${x.n}</span><strong>${escapeHtml(x.outcome)}</strong></div>`).join(''):'<p class="empty-detail">Nessun esito nel periodo.</p>'):'';document.getElementById('birthdayDetailCard').hidden=!v.has('messages');const subs=[];for(const r of rows)(Array.isArray(r.soldSubscriptions)?r.soldSubscriptions:[]).forEach(s=>subs.push({date:r.date,seller:r.seller,...s}));els.subscriptionDetails.innerHTML=v.has('subscriptions')?(subs.length?subs.map(x=>`<div class="detail-row"><span>${formatDate(x.date)} · ${x.seller}</span><strong>${escapeHtml(x.subscriptionType||'—')} · ${escapeHtml(x.customerType||'—')} · ${escapeHtml(x.customerSource||'—')}</strong></div>`).join(''):'<p class="empty-detail">Nessun abbonamento dettagliato nel periodo.</p>'):'';document.getElementById('subscriptionsDetailCard').hidden=!v.has('subscriptions')}
function renderCharts(rows){const a=aggregate(rows),v=visible();document.querySelectorAll('[data-chart-group="operator"]').forEach(x=>x.hidden=!v.has('operator'));document.querySelectorAll('[data-chart-group="messages"]').forEach(x=>x.hidden=!v.has('messages'));document.querySelectorAll('[data-chart-group="subscriptions"]').forEach(x=>x.hidden=!v.has('subscriptions'));if(v.has('operator'))barChart(els.hours,sellers.map(s=>[s,aggregate(rows.filter(r=>r.seller===s)).workedHours]),x=>x.toFixed(1)+'h');if(v.has('messages'))barChart(els.messages,[['Messaggi',a.messagesSent],['Compleanno',a.birthdayMessagesSent]]);const actionItems=[];if(v.has('calls'))actionItems.push(['Telefonate',a.callsMade],['Appuntamenti',a.appointmentsFromCalls],['Tour',a.toursDone]);if(v.has('other'))actionItems.push(['Pass attivati',a.passesVouchersActivated],['Pass consegnati',a.passesVouchersDelivered]);if(v.has('quotes'))actionItems.push(['Preventivi',a.quotesTotal]);barChart(els.actions,actionItems);const conv=[];if(v.has('calls'))conv.push(['Risposta tel.',conversion(a.callsAnswered,a.callsMade)]);if(v.has('quotes')&&v.has('subscriptions'))conv.push(['Preventivo → Abb.',conversion(a.soldSubscriptionsTotal,a.quotesTotal)]);barChart(els.conversion,conv,x=>x.toFixed(1)+'%');const sales=[];if(v.has('sales'))sales.push(['Fatturato',a.revenue],['Inc. Futura',a.futuraAmount]);if(v.has('payments'))sales.push(['Incassato',a.totalCollected],['POS',a.collectedPos],['Contanti',a.collectedCash],['Bonifico',a.collectedBank],['Finanziamento',a.collectedFinance]);barChart(els.sales,sales,euro);barChart(els.sellerChart,sellers.map(s=>[s,rows.filter(r=>r.seller===s).reduce((sum,r)=>sum+n(r.revenue),0)]),euro);if(v.has('subscriptions')){barChart(els.subscriptions,sellers.map(s=>[s,rows.filter(r=>r.seller===s).reduce((sum,r)=>sum+n(r.soldSubscriptionsTotal),0)]));barChart(els.sources,countSources(rows));renderDashboardCustomerTypes(rows)}}
function render(rows){els.period.textContent=`${formatDate(els.dateFrom.value)} → ${formatDate(els.dateTo.value)}`;els.sellerLabel.textContent=els.seller.value==='all'?'Tutti':els.seller.value;els.centerLabel.textContent=els.center.value==='all'?'Tutti':els.center.value;els.rows.textContent=rows.length;renderKpis(rows);renderDetails(rows);requestAnimationFrame(()=>renderCharts(rows))}
function formatDate(iso){if(!iso)return'—';const[y,m,d]=iso.split('-');return`${d}/${m}/${y}`}
async function load(){if(!endpoint){els.message.textContent='Collegamento Google Sheet non configurato.';return}els.apply.disabled=true;els.apply.textContent='Caricamento…';els.message.textContent='';try{const q=new URLSearchParams({action:'report',from:els.dateFrom.value,to:els.dateTo.value,seller:els.seller.value,center:els.center.value});const res=await fetch(`${endpoint}?${q}`),data=await res.json();if(!data.ok)throw new Error(data.error||'Errore lettura dati');currentRows=data.rows||[];render(currentRows);els.message.textContent=`Aggiornato: ${currentRows.length} record.`}catch(e){els.message.textContent=`Impossibile caricare il report: ${e.message}`;currentRows=[];render([])}finally{els.apply.disabled=false;els.apply.textContent='Aggiorna report'}}
els.apply.addEventListener('click',load);els.toggles.forEach(t=>t.addEventListener('change',()=>render(currentRows)));window.addEventListener('resize',()=>requestAnimationFrame(()=>renderCharts(currentRows)));load();