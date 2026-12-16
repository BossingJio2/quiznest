const CONFIG='cliniq-cloud-config-v1';
export function validateCloudConfig(url,key){
 const u=new URL(url);
 if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)throw Error('Use your HTTPS Supabase project URL, e.g. https://project.supabase.co');
 let allowed=key.startsWith('sb_publishable_');
 if(!allowed){try{const payload=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));allowed=payload.role==='anon'}catch{}}
 if(!allowed)throw Error('Use only a Supabase publishable or legacy anon key, never a secret/service-role key.');
 return {url:u.origin,key};
}
export function createCloud(api){
 const {getState,replaceState,validateBackup,save,go,render,modal,close,btn,esc,field,select,toast}=api;
 let config=null,client=null,user=null,revision=null,busy=false,message='',chat=[];
 try{const stored=JSON.parse(localStorage.getItem(CONFIG)||'null');if(stored)config=validateCloudConfig(stored.url,stored.key)}catch{}
 const b=(action,label,id='',cls='secondary')=>btn('cloud-'+action,label,id,cls);
 const $=s=>document.querySelector(s);
 async function connection(){if(!config)throw Error('Configure Supabase first.');if(!client){const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');client=createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}})}return client}
 function requireUser(){if(!user)throw Error('Sign in to your cloud account first.')}
 function update(msg){message=msg;const el=$('#cloud-status');if(el)el.textContent=msg}
 async function task(fn){if(busy)return;busy=true;try{await fn()}catch(e){update(e.message||String(e));toast(e.message||String(e))}finally{busy=false}}
 function configModal(){modal('Cloud service configuration',field('url','Supabase project URL',config?.url||'','url')+field('key','Publishable / anon key',config?.key||'')+'<p class="muted">The project must first be provisioned with the SQL migration in the repository. Never enter a service-role key or OpenAI key here.</p>',async data=>{const next=validateCloudConfig(String(data.get('url')).trim(),String(data.get('key')).trim());if(client&&user)await client.auth.signOut();config=next;localStorage.setItem(CONFIG,JSON.stringify(config));client=null;user=null;revision=null;chat=[];message='Configuration saved. Sign in to continue.';close();render()})}
 function authModal(signup){modal(signup?'Create cloud account':'Sign in',field('email','Email address','','email')+field('password','Password (at least 8 characters)','','password'),async data=>{
  const email=String(data.get('email')).trim(),password=String(data.get('password'));if(password.length<8)throw Error('Enter a password of at least 8 characters.');
  const c=await connection(),result=signup?await c.auth.signUp({email,password}):await c.auth.signInWithPassword({email,password});if(result.error)throw result.error;
  user=result.data.session?result.data.user:null;revision=null;chat=[];message=user?'Signed in. Download the existing cloud workspace before uploading from a second device.':'Check your email to confirm your account, then sign in.';close();render();
 },signup?'Create account':'Sign in')}
 function cloudView(){return `<div class="eyebrow">Cross-device learning</div><h1>Cloud workspace</h1><p class="muted">Private account-based snapshot synchronization. Your browser remains the primary workspace.</p><section class="panel cloud-panel"><h2>Service configuration</h2><p>${config?esc(config.url):'Not configured'}</p><div class="actions">${b('config','Configure Supabase')}</div><div class="section-head"><h2>Account</h2></div><p>${user?esc(user.email||user.id):'Not signed in'}</p><div class="actions">${user?b('logout','Sign out'):b('signin','Sign in','','primary')+b('signup','Create account')}</div><div class="section-head"><h2>Synchronize workspace</h2></div><p class="muted">Uploads and downloads are explicit. A revision check prevents accidental overwrites from another device. Original PDF files stay on the device; extracted text, notes, questions, annotations, image cards and schedules are included.</p><div class="actions">${user?b('pull','Download cloud workspace','','primary')+b('push','Upload local workspace'):'<p class="muted">Sign in to synchronize.</p>'}</div><p id="cloud-status" class="notice" role="status">${esc(message||'Ready.')}</p><small>Only upload study materials you have permission to store. Do not upload patient-identifying records. Export a JSON backup before replacing local data.</small></section>`}
 async function remote(){requireUser();const c=await connection();const {data,error}=await c.from('cliniq_workspaces').select('revision,payload,updated_at').eq('user_id',user.id).maybeSingle();if(error)throw error;return data}
 async function pull(){
  const data=await remote();if(!data){revision=0;update('No cloud snapshot exists yet. You can upload this device.');return}
  if(!confirm('Replace local study data with cloud revision '+data.revision+'? Export a local backup first if needed.'))return;
  const next=validateBackup(data.payload);replaceState(next);revision=data.revision;message='Downloaded cloud revision '+revision+'. Original PDFs can be reattached.';go('cloud');
 }
 async function push(){
  const current=await remote(),remoteRev=current?.revision??0;
  if(remoteRev!==0&&revision!==remoteRev){update('Cloud revision '+remoteRev+' is newer or has not been downloaded on this device. Download it first to avoid overwriting another device.');return}
  if(!confirm('Upload your current local study workspace to your private cloud account?'))return;
  const payload={version:1,...getState()},body=JSON.stringify(payload);if(new Blob([body]).size>8000000)throw Error('Cloud snapshot exceeds 8 MB. Export a backup and reduce image or study data size.');
  const c=await connection(),{data,error}=await c.rpc('cliniq_save_workspace',{expected_revision:remoteRev,new_payload:payload});if(error)throw error;revision=Number(data);update('Uploaded cloud revision '+revision+'.');
 }
 function tutorView(){const state=getState(),materials=state.decks.map(d=>({id:'d:'+d.id,title:d.title})),notes=state.notes.map(n=>({id:'n:'+n.id,title:n.title}));return `<div class="eyebrow">AI-assisted learning</div><h1>Clinical study tutor</h1><p class="muted">Ask for explanations, study summaries, practice scenarios or concept comparisons. AI answers may be wrong; check them against your course references. Not for patient care.</p><section class="panel"><div class="row"><h2>AI tutor</h2>${user?'<span class="tag">Signed in</span>':btn('nav','Configure account','cloud')}</div><div class="tutor-history">${chat.length?chat.map(m=>`<article class="tutor-message ${m.role==='user'?'user':'assistant'}"><strong>${m.role==='user'?'You':'ClinIQ tutor'}</strong><p>${esc(m.content)}</p></article>`).join(''):'<p class="muted">Start a conversation below.</p>'}</div><div class="field"><label for="tutor-context">Optional source material (first 20,000 characters)</label><select id="tutor-context"><option value="">No source</option>${[...materials,...notes].map(x=>`<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</select></div><div class="field"><label for="tutor-question">Your question</label><textarea id="tutor-question" maxlength="2000" placeholder="Explain the difference between preload and afterload…"></textarea></div><label class="study-check"><input id="tutor-consent" type="checkbox"> I agree to send this question, selected source text and recent conversation to the configured AI service. No patient-identifying information.</label><div class="actions">${b('ask','Ask tutor','','primary')}${b('clear','Clear conversation')}</div><p id="cloud-status" class="muted" role="status">${esc(message)}</p></section>`}
 async function ask(){
  requireUser();const input=$('#tutor-question'),question=input?.value.trim();if(!question)throw Error('Enter a question.');if(!$('#tutor-consent')?.checked)throw Error('Confirm consent before sending study text.');
  const selected=$('#tutor-context')?.value||'',s=getState(),d=selected.startsWith('d:')?s.decks.find(x=>x.id===selected.slice(2)):null,n=selected.startsWith('n:')?s.notes.find(x=>x.id===selected.slice(2)):null;
  const source=d?d.pages.map(p=>'Page '+p.page+': '+p.text).join('\n').slice(0,20000):n?n.body.slice(0,20000):'';
  const c=await connection(),history=chat.slice(-8);update('Asking the tutor…');
  const {data,error}=await c.functions.invoke('cliniq-tutor',{body:{question,source,history}});
  if(error)throw Error('AI service request failed. Check the deployed Edge Function, account authorization and API billing.');
  if(typeof data?.answer!=='string')throw Error(data?.error||'No answer received.');
  chat.push({role:'user',content:question},{role:'assistant',content:data.answer});chat=chat.slice(-30);message='AI-generated study content — verify before use.';if($('#tutor-question'))render();
 }
 function handle(action){if(!action.startsWith('cloud-'))return false;switch(action.slice(6)){
  case 'config':configModal();break;case 'signin':authModal(false);break;case 'signup':authModal(true);break;
  case 'logout':task(async()=>{if(client)await client.auth.signOut();user=null;revision=null;chat=[];message='Signed out. Local data remains on this device.';render()});break;
  case 'pull':task(pull);break;case 'push':task(push);break;case 'ask':task(ask);break;case 'clear':chat=[];render();break;
 }return true}
 return {views:{cloud:cloudView,tutor:tutorView},handle,reset(){revision=null;chat=[]}};
}
