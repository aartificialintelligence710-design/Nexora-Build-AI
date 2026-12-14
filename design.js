// Display rules are local constants. No user or model content becomes CSS.
export function direction(brief,kind){
 if(kind==='Desk')return 'Workflow board'
 if(['Tasks','Records'].includes(kind))return 'Operations'
 if(/coffee|caf[eé]|bakery|clay|pottery|food|florist|artis|restaurant/i.test(brief))return 'Atelier'
 if(/garden|green|farm|plant|nature|outdoors|yoga|health/i.test(brief))return 'Garden'
 return 'Studio'
}
export function designSheet(brief,kind,accent){
 const style=direction(brief,kind)
 const common=[
  ':root{--ink:'+accent+';--shade:color-mix(in srgb,var(--ink) 8%,white);--rule:color-mix(in srgb,var(--ink) 22%,transparent)}',
  'body{width:min(90%,1140px);font:17px/1.6 system-ui,sans-serif}header{border-color:var(--rule);gap:18px}header b{font-size:21px;letter-spacing:-.045em}header a{font-size:15px;font-weight:650;text-decoration:none;flex:none}header a:hover{text-decoration:underline}',
  'h1{font-size:clamp(42px,6.5vw,92px);line-height:1.04;letter-spacing:-.054em;text-wrap:balance}main>p{font-size:clamp(16px,1.6vw,20px);text-wrap:pretty}summary,button,input,a{touch-action:manipulation}summary{font-weight:600}details{border-color:var(--rule)}details[open] p{margin:16px 0 0}details[open] summary,summary:hover{text-decoration:underline;text-underline-offset:5px}',
  ':focus-visible{outline:3px solid currentColor;outline-offset:5px}button:focus-visible{outline-color:var(--ink)}@media(max-width:500px){header b{font-size:17px}header a{font-size:14px}}'
 ]
 if(style==='Operations')return common.concat([
  'body{background:#f5f7fa}h1{font:700 clamp(33px,4vw,56px)/1.1 system-ui;letter-spacing:-.055em;margin-top:48px}section{padding:clamp(14px,3vw,32px);margin-top:28px;background:white;border-radius:20px;border:1px solid var(--rule);box-shadow:0 12px 36px #17283a0b}',
  'form{padding:0 0 22px;flex-wrap:wrap}input,button{max-width:100%;border:1px solid var(--rule);border-radius:9px;font-size:16px}input{width:100%;color:#152238;background:white}form>input{flex:1 1 200px}button{font-weight:650;cursor:pointer;padding-inline:18px}button:hover{filter:brightness(1.16)}button[type=reset],td button{background:var(--shade);color:var(--ink)}label{font-weight:600;gap:5px}ul{list-style:none;margin:0;padding:0}li{border-color:var(--rule);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}li button{margin:0}#count{font-size:14px}output:not(:empty){display:block;margin:12px 0}td,th{font-size:15px}th{background:var(--shade)}tr:hover{background:#f6f8fa}'
 ]).join('\n')
 const motifs={
 Atelier:'border-radius:50% 50% 12px 12px;background:radial-gradient(ellipse at 50% 70%,var(--ink) 0 17%,transparent 17.5%),repeating-radial-gradient(ellipse at 50% 90%,transparent 0 12px,var(--ink) 13px 15px),var(--shade)',
 Garden:'border-radius:100% 4% 100% 4%;transform:rotate(-8deg);background:linear-gradient(135deg,transparent 49%,var(--ink) 49% 51%,transparent 51%),repeating-linear-gradient(40deg,transparent 0 17px,var(--ink) 18px 21px),var(--shade)',
 Studio:'border-radius:24px;background:radial-gradient(circle at 74% 28%,var(--ink) 0 14%,transparent 14.5%),repeating-radial-gradient(circle at 0% 100%,transparent 0 16px,var(--ink) 17px 25px,transparent 26px 38px),var(--shade)'
 }
 return common.concat([
  style==='Studio'?'body{background:#f6f8fc}h1{font-family:system-ui;font-weight:720}':'body{background:color-mix(in srgb,var(--ink) 4%,#fffefa)}',
  'main{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);column-gap:7%;padding-top:clamp(38px,7vw,98px)}main>h1{margin:0;align-self:end}main>p{margin:20px 0 0}main::before{content:"";grid-area:1/2/3/3;align-self:center;aspect-ratio:1.22;'+motifs[style]+'}',
  'section{grid-column:1/-1;margin-top:clamp(36px,6vw,80px)}details{font-size:clamp(16px,1.4vw,20px);padding:22px 8px}details p{font-size:17px}summary::marker{color:currentColor}',
  '@media(max-width:660px){main{grid-template-columns:minmax(0,1fr)}main::before{grid-area:3/1;aspect-ratio:3.4;margin-top:30px;transform:none;border-radius:14px}main>h1{grid-area:1/1}main>p{grid-area:2/1}}'
 ]).join('\n')
}
