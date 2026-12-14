const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const select=(key,options)=>`<select name="${key}">${options.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`
export function modelPicker(h){
 const p=h.vault&&h.profile
 if(!h.model&&!p)return '<p class="muted">Template mode · <a href="#account">Connect a model</a> for copy and fields.</p>'
 return `<label>Generation mode<select id="modelChoice" name="mode"><option value="">Template · no AI request</option>
 ${h.model?`<option value="local">Local · ${esc(h.model)}${h.fallback?' → Ollama fallback · '+esc(h.fallback.model):''}</option>`:''}
 ${p?`<option value="cloud">${esc(p.provider)} · ${esc(p.model)} · may incur charges</option>`:''}</select></label>
 <small>Choosing AI sends only this brief to that model. Cloud requests use your own API billing.</small>`
}
export function accountTools(h){
 const p=h.profile,limit=h.tiers.find(t=>t.plan===h.user.plan)
 return `<article><h3>Monthly usage</h3><p>Reviews · ${h.usage.scans} of ${limit.scans}</p><progress value="${h.usage.scans}" max="${limit.scans}"></progress><p>Cloud attempts · ${h.usage.requests} of ${p?.budget||0}</p><p>Resets each calendar month in UTC. Limits include failed attempts.</p></article>
 <article><h3>Cloud provider</h3>
 ${p?`<p>${esc(p.provider)} · ${esc(p.model)}</p>${h.vault?'<button data-do="cloudTest">Test · uses one API request</button>':''}<button data-do="forget" class="warn">Remove key</button><output id="cloudResult"></output>`:''}
 ${h.vault?`<p>Saving a key replaces the previous one. Set a billing cap with the provider. This limit counts requests, not dollars.</p>
 <form id="provider" autocomplete="off"><label>Provider${select('provider',h.providers)}</label><label>Model ID<input required name="model" maxlength="120"></label>
 <label>API key<input required name="key" type="password" autocomplete="off" minlength="12" maxlength="512"></label>
 <label>Monthly cloud request limit<input name="budget" type="number" required value="0" min="0" max="100"></label><button>Encrypt and save</button></form>`:'<p>Cloud access is off. The local operator can enable the encrypted key vault using the setup guide.</p>'}</article>`
}
export function billingPanel(h,data){
 const sandbox=data.sandbox
 return `<article><h3>${sandbox?'Sandbox checkout':'Plan simulator'}</h3>
 <p>${sandbox?'Test mode only. Use synthetic test details on Stripe. Verify the order here after checkout to start 30 days. No renewals.':'Try different project and review limits locally. No payments.'}</p>
 <label>Plan<select id="plan">${h.tiers.filter(t=>!sandbox||t.plan!=='Free').map(t=>`<option ${h.user.plan===t.plan?'selected':''} value="${t.plan}">${t.plan} · $${t.price} · ${t.projects} projects</option>`).join('')}</select></label>
 ${sandbox?'<button data-do="checkout">Start test checkout ↗</button> <button data-do="cancelPlan">End test plan</button>':'<button data-do="plan">Apply</button>'}
 ${data.orders.map(o=>`<div class="line">${esc(o.plan)} · $${(o.cents/100).toFixed(2)} USD · ${o.expires&&o.expires<Date.now()?'expired':esc(o.state)}
 ${sandbox&&o.state==='pending'?`<button data-do="redeem:${o.id}">Verify payment</button>`:''}
 ${o.expires?`<button data-do="invoice:${o.id}">Test receipt</button>`:''}</div>`).join('')}
 <h3 class="section">Plan history</h3>${h.ledger.map(x=>esc(x.created.slice(0,10))+' · '+esc(x.plan)).join('<br>')||'No changes yet.'}</article>`
}
export function operations(h,data){
 const metrics=[['Users',data.users.length],['Projects',data.projects.total],['Snapshots',data.reports.total],['Server memory',data.memory+' MiB'],['Uptime',data.uptime+'s']]
 return `<div class="row between"><h1>Operations</h1><button data-do="maintenance">${h.maintenance?'End maintenance':'Pause user writes'}</button></div>
 <div class="metrics">${metrics.map(([name,n])=>`<article>${name}<h2>${n}</h2></article>`).join('')}</div>
 <article><h2>Accounts</h2><div class="scroll"><table><thead><tr><th>User</th><th>Plan</th><th>Reviews this month</th><th>Cloud attempts</th><th>Reported tokens</th></tr></thead><tbody>
 ${data.users.map(u=>`<tr><td>#${u.id} · ${esc(u.email)}</td><td>${esc(u.plan)}</td><td>${u.scans}</td><td>${u.requests}</td><td>${u.tokens}</td></tr>`).join('')}</tbody></table></div></article>
 <h2 class="section">Plan settings</h2><p>Local test plans. No real charges, revenue or merchant connection.</p>
 <div class="grid">${h.tiers.map(t=>`<article><form class="pricing"><h3>${t.plan}</h3><input type="hidden" name="plan" value="${t.plan}">${['price','projects','scans'].map((k,i)=>`<label>${['Monthly price in USD','Project cap','Reviews per month'][i]}<input name="${k}" value="${t[k]}" type="number" min="${i?1:0}" max="${i===1?100:10000}" required ${i===0&&t.plan==='Free'?'readonly':''}></label>`).join('')}<button>Save ${t.plan}</button></form></article>`).join('')}</div>
 <div class="grid"><article><h2>Support</h2>${data.tickets.map(t=>`<div class="line">#${t.id} · User ${t.owner}<p>${esc(t.message)}</p>${t.closed?'Closed '+t.closed:`<button data-do="resolve:${t.id}">Close ticket</button>`}</div>`).join('')||'No tickets yet.'}</article>
 <article><h2>Activity · UTC</h2>${data.events.map(x=>`<div class="line">${x.created} · #${x.owner} · ${esc(x.action)}</div>`).join('')}</article></div>`
}
