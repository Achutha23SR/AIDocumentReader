'use client';
import { useCallback, useEffect, useRef, useState, FormEvent, DragEvent } from 'react';
import { Activity, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Check, ChevronDown, CircleHelp, Clock3, FileText, FileUp, Files, FileType2, Globe2, Layers3, LoaderCircle, LockKeyhole, LogOut, MessageSquareText, MoreHorizontal, Plus, Search, Send, ShieldCheck, Sparkles, Trash2, UploadCloud, X } from 'lucide-react';

type Doc = { id: string; name: string; mimeType: string; size: number; uploadedAt: string; chunkCount: number };
type Cite = { id: number; documentId: string; documentName: string; page: number; excerpt: string; relevance: number };
type Msg = { role: 'user' | 'assistant'; text: string; citations?: Cite[] };
type User = { id: string; email: string };
const tokenKey = 'virallens_token';
async function api<T>(url: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const r = await fetch(url, { ...init, headers });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || `Request failed (${r.status})`); }
  if (r.status === 204) return undefined as T;
  return r.json();
}
const suggestions = ['What are the key terms in my documents?', 'Summarize the most important points', 'What deadlines or dates should I know about?'];
function fileIcon(name: string) { return name.toLowerCase().endsWith('.pdf') ? 'PDF' : name.toLowerCase().endsWith('.docx') ? 'DOC' : 'TXT'; }
function formatSize(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`; }

export default function Home() {
  const [token, setToken] = useState<string | null>(null), [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'login'|'signup'>('signup');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [authBusy, setAuthBusy] = useState(false), [authError, setAuthError] = useState('');
  const [docs, setDocs] = useState<Doc[]>([]), [selected, setSelected] = useState<string[]>([]), [messages, setMessages] = useState<Msg[]>([]);
  const [question, setQuestion] = useState(''), [chatBusy, setChatBusy] = useState(false), [uploading, setUploading] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [dragging, setDragging] = useState(false), [search, setSearch] = useState(''), [activeTab, setActiveTab] = useState('My documents');
  const [deleteTarget, setDeleteTarget] = useState<Doc | null>(null), [mobileDocs, setMobileDocs] = useState(false);
  const [aiMode, setAiMode] = useState('checking');
  const fileInput = useRef<HTMLInputElement>(null), chatEnd = useRef<HTMLDivElement>(null), questionRef = useRef<HTMLTextAreaElement>(null);

  const loadDocs = useCallback(async (t: string) => { try { const data = await api<Doc[]>('/api/documents', t); setDocs(data); setSelected(prev => prev.length ? prev.filter(id => data.some(d => d.id === id)) : data.map(d => d.id)); } catch (e) { setError(e instanceof Error ? e.message : 'Could not load documents.'); } }, []);
  const loginToken = useCallback(async (t: string) => {
    const me = await api<User>('/api/auth/me', t); setToken(t); setUser(me); localStorage.setItem(tokenKey, t); await loadDocs(t);
  }, [loadDocs]);
  useEffect(() => { const t = localStorage.getItem(tokenKey); if (t) loginToken(t).catch(() => { localStorage.removeItem(tokenKey); }); }, [loginToken]);
  useEffect(() => { let alive = true; fetch('/api/health').then(r => r.json()).then(data => { if (alive) setAiMode(data.mode || 'unknown'); }).catch(() => { if (alive) setAiMode('unavailable'); }); return () => { alive = false; }; }, []);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, chatBusy]);

  async function submitAuth(e: FormEvent) {
    e.preventDefault(); setAuthBusy(true); setAuthError('');
    try { const data = await api<{token:string;user:User}>(`/api/auth/${authMode === 'signup' ? 'signup':'login'}`, null, { method:'POST', body:JSON.stringify({email,password}) }); await loginToken(data.token); }
    catch(e) { setAuthError(e instanceof Error ? e.message : 'Unable to sign in.'); }
    finally { setAuthBusy(false); }
  }
  async function handleFiles(files: FileList | File[]) {
    const file = Array.from(files)[0]; if (!file || !token) return;
    setError(''); setNotice(''); setUploading(true);
    const form = new FormData(); form.append('file', file);
    try { const added = await api<Doc>('/api/documents', token, { method:'POST', body:form }); setNotice(`“${added.name}” is ready. Any same-named older version was replaced.`); setDocs(prev => [added, ...prev.filter(d => d.name.toLowerCase() !== added.name.toLowerCase())]); setSelected(prev => [...new Set([...prev, added.id])]); setActiveTab('My documents'); }
    catch(e) { setError(e instanceof Error ? e.message : 'Upload failed.'); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ''; }
  }
  function onDrop(e: DragEvent) { e.preventDefault(); setDragging(false); if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files); }
  async function ask(q = question) {
    const clean = q.trim(); if (!clean || chatBusy || !token) return;
    if (!docs.length) { setError('Upload a document before asking a question.'); return; }
    setError(''); setNotice(''); setQuestion(''); setMessages(prev => [...prev, { role:'user', text:clean }]); setChatBusy(true);
    try { const result = await api<{answer:string;citations:Cite[]}>('/api/chat', token, { method:'POST', body:JSON.stringify({ question:clean, documentIds:selected }) }); setMessages(prev => [...prev, { role:'assistant', text:result.answer, citations:result.citations }]); }
    catch(e) { const msg = e instanceof Error ? e.message : 'Could not answer that.'; setMessages(prev => [...prev, {role:'assistant',text:`I couldn’t complete that request: ${msg}`}]); }
    finally { setChatBusy(false); }
  }
  async function deleteDoc() {
    if (!deleteTarget || !token) return;
    try { await api<void>(`/api/documents/${deleteTarget.id}`, token, { method:'DELETE' }); setDocs(prev => prev.filter(d => d.id !== deleteTarget.id)); setSelected(prev => prev.filter(id => id !== deleteTarget.id)); setNotice(`“${deleteTarget.name}” and its searchable text were deleted.`); setDeleteTarget(null); }
    catch(e) { setError(e instanceof Error ? e.message : 'Could not delete file.'); }
  }
  function logout() { localStorage.removeItem(tokenKey); setToken(null); setUser(null); setDocs([]); setMessages([]); setPassword(''); }
  const visibleDocs = docs.filter(d => d.name.toLowerCase().includes(search.toLowerCase()));
  const aiLabel = aiMode === 'gemini-assisted' ? 'Gemini semantic RAG' : aiMode === 'openai-assisted' ? 'OpenAI · lexical retrieval' : aiMode === 'extractive-demo' ? 'AI off · passage match only' : aiMode === 'unavailable' ? 'AI status unavailable' : 'Checking AI mode';

  if (!user) return <main className="auth-shell">
    <section className="auth-left"><div className="brand"><div className="brand-mark"><Sparkles size={20}/></div><span>Viral<span>Lens</span></span></div><div className="auth-copy"><div className="eyebrow"><span className="dot"/> PRIVATE BY DESIGN</div><h1>Answers hiding<br/>in plain sight.</h1><p>Ask questions across your documents. Get grounded answers, with the exact passages they came from.</p><div className="auth-points"><div><ShieldCheck/><span><b>Your documents, yours alone</b><small>Private workspace for every account</small></span></div><div><BookOpen/><span><b>Sources you can inspect</b><small>Every answer points back to evidence</small></span></div><div><Layers3/><span><b>Fresh versions, not stale facts</b><small>Replace a file and its old text is removed</small></span></div></div></div><div className="auth-foot">A careful way to work with the information you already have.</div></section>
    <section className="auth-right"><div className="auth-card"><div className="mobile-brand brand"><div className="brand-mark"><Sparkles size={20}/></div><span>Viral<span>Lens</span></span></div><div className="auth-label">YOUR DOCUMENT WORKSPACE</div><h2>{authMode === 'signup' ? 'Create your account' : 'Welcome back'}</h2><p className="sub">{authMode === 'signup' ? 'Start building a trusted library of answers.' : 'Sign in to pick up where you left off.'}</p><form onSubmit={submitAuth} className="auth-form"><label>Email address</label><div className="input-wrap"><Globe2 size={17}/><input type="email" placeholder="you@example.com" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></div><label>Password</label><div className="input-wrap"><LockKeyhole size={17}/><input type="password" placeholder="At least 10 characters" value={password} onChange={e=>setPassword(e.target.value)} required minLength={authMode==='signup'?10:1} autoComplete={authMode==='signup'?'new-password':'current-password'}/></div>{authError&&<div className="form-error">{authError}</div>}<button className="primary auth-submit" disabled={authBusy}>{authBusy?<LoaderCircle className="spin" size={17}/>:null}{authMode==='signup'?'Create account':'Sign in'}<ArrowRight size={17}/></button></form><div className="auth-switch">{authMode==='signup'?'Already have an account?':'New to ViralLens?'} <button onClick={()=>{setAuthMode(authMode==='signup'?'login':'signup');setAuthError('')}}>{authMode==='signup'?'Sign in':'Create an account'}</button></div><div className="auth-privacy"><LockKeyhole size={14}/> Your account is isolated from every other user.</div></div><div className="auth-bottom">By continuing, you agree to keep your account credentials secure.</div></section>
  </main>;

  return <main className="app-shell" onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={e=>{if(e.currentTarget===e.target)setDragging(false)}} onDrop={onDrop}>
    <aside className={`sidebar ${mobileDocs?'open':''}`}>
      <div className="side-brand"><div className="brand-mark"><Sparkles size={18}/></div><span>Viral<span>Lens</span></span><button className="sidebar-close" onClick={()=>setMobileDocs(false)}><X size={18}/></button></div>
      <button className="new-chat" onClick={()=>{setMessages([]);setError('');setNotice('');}}><Plus size={17}/> New conversation <span>⌘ K</span></button>
      <div className="side-group-label">WORKSPACE</div>
      <button className={`nav-link ${activeTab==='My documents'?'active':''}`} onClick={()=>setActiveTab('My documents')}><Files size={17}/><span>My documents</span><span className="nav-count">{docs.length}</span></button>
      <button className={`nav-link ${activeTab==='Recent activity'?'active':''}`} onClick={()=>setActiveTab('Recent activity')}><Clock3 size={17}/><span>Recent activity</span></button>
      <div className="side-doc-head"><span>YOUR LIBRARY</span><button onClick={()=>fileInput.current?.click()} title="Upload document"><Plus size={16}/></button></div>
      <div className="side-doc-list scrollbar">{docs.length===0?<div className="side-empty">Your library is empty.<br/>Add a document to begin.</div>:docs.slice(0,8).map(d=><button key={d.id} className="side-doc" onClick={()=>setActiveTab('My documents')}><span className="mini-file">{fileIcon(d.name)}</span><span className="side-doc-name">{d.name}</span></button>)}</div>
      <div className="side-bottom"><div className="privacy-note"><ShieldCheck size={17}/><span><b>Private workspace</b><small>Only you can access these files</small></span></div><button className="profile" onClick={logout}><div className="avatar">{user.email[0].toUpperCase()}</div><span className="profile-info"><b>{user.email}</b><small>Personal workspace</small></span><LogOut size={16} className="logout-icon"/></button></div>
    </aside>
    <section className="main-area">
      <header className="topbar"><div className="top-left"><button className="mobile-menu" onClick={()=>setMobileDocs(true)}><Files size={19}/></button><div className="breadcrumb">Workspace <span>/</span> <b>{activeTab}</b></div></div><div className="top-right"><div className={`ai-mode ${aiMode === 'extractive-demo' ? 'ai-mode-off' : ''}`} title="AI provider status from the API"><Sparkles size={13}/>{aiLabel}</div><div className="secure-indicator"><span className="green-dot"/> Secure session</div><button className="help-btn" title="About ViralLens"><CircleHelp size={18}/></button><div className="top-avatar">{user.email[0].toUpperCase()}</div></div></header>
      <div className="workspace-content scrollbar">
        {error&&<div className="alert alert-error"><CircleHelp size={17}/><span>{error}</span><button onClick={()=>setError('')}><X size={16}/></button></div>}{notice&&<div className="alert alert-success"><Check size={17}/><span>{notice}</span><button onClick={()=>setNotice('')}><X size={16}/></button></div>}
        {activeTab==='Recent activity'?<div className="library-page"><div className="page-heading"><div className="eyebrow">YOUR WORKSPACE</div><h1>Recent activity</h1><p>Your recent questions in this session</p></div>{messages.length?<div className="activity-card">{messages.filter(m=>m.role==='user').slice().reverse().map((m,i)=><button key={i} onClick={()=>{setActiveTab('My documents');setQuestion(m.text);questionRef.current?.focus()}}><MessageSquareText size={17}/><span>{m.text}</span><ArrowRight size={16}/></button>)}</div>:<div className="empty-library"><div className="empty-icon"><Activity/></div><h3>No activity just yet</h3><p>Questions you ask will show up here.</p><button className="primary" onClick={()=>setActiveTab('My documents')}>Go to your workspace <ArrowRight size={16}/></button></div>}</div>:<>
          <div className="welcome-row"><div><div className="eyebrow"><span className="dot"/> YOUR KNOWLEDGE, CONNECTED</div><h1>Good to have you here.</h1><p>Ask a question. We’ll find the relevant passages in your documents.</p></div><div className="date-chip"><Activity size={15}/> {docs.length} {docs.length===1?'document':'documents'} indexed</div></div>
          {docs.length===0?<div className={`upload-hero ${dragging?'drag-active':''}`} onClick={()=>fileInput.current?.click()}><div className="upload-art"><div className="art-sheet sheet-back"></div><div className="art-sheet sheet-front"><FileText size={27}/><i/><i/><i/></div><div className="upload-badge"><UploadCloud size={19}/></div></div><h2>{uploading?'Reading your document…':'Bring your documents into focus'}</h2><p>Drop a file here or <b>browse your computer</b></p><div className="format-tags"><span>PDF</span><span>DOCX</span><span>TXT</span><span>MD</span><i>·</i><small>Up to 20 MB per file</small></div><div className="privacy-caption"><LockKeyhole size={14}/> Your documents are private to your account</div></div>:<div className="chat-layout">
            <div className="chat-panel"><div className="chat-header"><div className="chat-title"><div className="chat-icon"><MessageSquareText size={18}/></div><div><b>Ask your documents</b><small>Answers grounded in your files</small></div></div><button className="more-btn" onClick={()=>setMessages([])} title="Clear conversation"><MoreHorizontal size={20}/></button></div>
              <div className="chat-body scrollbar">{messages.length===0?<div className="starter"><div className="starter-spark"><Sparkles size={20}/></div><h2>What would you like to know?</h2><p>Answers are retrieved from your selected documents and include source passages for you to verify.</p><div className="suggestion-list">{suggestions.map((s,i)=><button key={i} onClick={()=>ask(s)}><span className="suggestion-icon">{i===0?<Search size={16}/>:i===1?<FileText size={16}/>:<Clock3 size={16}/>}</span>{s}<ArrowRight size={15}/></button>)}</div></div>:messages.map((m,i)=><div key={i} className={`message-row ${m.role}`}><div className={`message-avatar ${m.role}`}>{m.role==='assistant'?<Sparkles size={15}/>:user.email[0].toUpperCase()}</div><div className="message-content"><div className="message-label">{m.role==='assistant'?'ViralLens':'You'}</div><div className={`bubble ${m.role}`}>{m.text.split(/(\[\d+\])/g).map((part,j)=>/^\[\d+\]$/.test(part)?<span className="cite-inline" key={j}>{part}</span>:<span key={j}>{part}</span>)}</div>{m.citations&&m.citations.length>0&&<div className="source-list"><div className="source-heading"><BookOpen size={14}/> SOURCES <span>{m.citations.length}</span></div>{m.citations.map(c=><div className="source-card" key={c.id}><div className="source-card-top"><span className="source-number">{c.id}</span><FileType2 size={15}/><b>{c.documentName}</b><span className="page-tag">Page {c.page}</span></div><p>“{c.excerpt}”</p></div>)}</div>}</div></div>)}{chatBusy&&<div className="message-row assistant"><div className="message-avatar assistant"><Sparkles size={15}/></div><div className="message-content"><div className="message-label">ViralLens</div><div className="thinking"><span/><span/><span/> Looking through your documents</div></div></div>}<div ref={chatEnd}/></div>
              <form className="composer" onSubmit={e=>{e.preventDefault();void ask()}}><textarea ref={questionRef} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask anything about your documents…" rows={1} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void ask()}}}/><div className="composer-bottom"><span><LockKeyhole size={13}/> Grounded in your sources</span><button className="send-btn" type="submit" disabled={!question.trim()||chatBusy} aria-label="Send question">{chatBusy?<LoaderCircle size={17} className="spin"/>:<ArrowUp size={18}/>}</button></div></form><div className="chat-disclaimer">AI can make mistakes. Verify important details in the original document.</div>
            </div>
            <aside className="library-panel"><div className="library-panel-head"><div><h3>Document library</h3><p>Select what to search</p></div><button className="add-file-btn" onClick={()=>fileInput.current?.click()} title="Upload document"><Plus size={18}/></button></div><div className="doc-search"><Search size={15}/><input placeholder="Find a document" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="select-all-row"><label><input type="checkbox" checked={docs.length>0&&selected.length===docs.length} onChange={e=>setSelected(e.target.checked?docs.map(d=>d.id):[])}/><span>Select all</span></label><span>{selected.length} of {docs.length}</span></div><div className="library-files scrollbar">{visibleDocs.map(d=><div className={`library-file ${selected.includes(d.id)?'checked':''}`} key={d.id}><label className="file-check"><input type="checkbox" checked={selected.includes(d.id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,d.id]:prev.filter(id=>id!==d.id))}/><span className="checkmark"><Check size={12}/></span></label><div className={`file-type ${fileIcon(d.name).toLowerCase()}`}>{fileIcon(d.name)}</div><div className="file-meta"><b title={d.name}>{d.name}</b><small>{formatSize(d.size)} <i>·</i> {d.chunkCount} passages</small></div><button className="delete-file" onClick={()=>setDeleteTarget(d)} title="Delete document"><Trash2 size={15}/></button></div>)}{visibleDocs.length===0&&<div className="no-files">No documents match your search.</div>}</div><button className="upload-another" onClick={()=>fileInput.current?.click()}><UploadCloud size={16}/> Add a document</button><div className="library-tip"><div><Sparkles size={15}/><b>Better answers start with context</b></div><p>Select one or more files to focus your question. Replace a file with a new version to remove old passages.</p></div></aside>
          </div>}
        </>}
      </div>
      <footer className="app-footer"><span><ShieldCheck size={14}/> Your workspace is private</span><span>Made for answers you can verify <span className="footer-star">✳</span></span></footer>
    </section>
    <input ref={fileInput} type="file" accept=".pdf,.docx,.txt,.md,.markdown" hidden onChange={e=>{if(e.target.files)void handleFiles(e.target.files)}}/>
    {uploading&&<div className="upload-toast"><LoaderCircle className="spin" size={17}/> Extracting text and indexing passages…</div>}
    {dragging&&<div className="drop-overlay"><div><UploadCloud size={38}/><b>Drop your document to add it</b><span>PDF, DOCX, TXT or Markdown</span></div></div>}
    {deleteTarget&&<div className="modal-backdrop" onClick={()=>setDeleteTarget(null)}><div className="confirm-modal" onClick={e=>e.stopPropagation()}><div className="modal-icon"><Trash2/></div><button className="modal-close" onClick={()=>setDeleteTarget(null)}><X size={18}/></button><h3>Delete this document?</h3><p><b>{deleteTarget.name}</b> and its searchable passages will be removed from your workspace. This can’t be undone.</p><div className="modal-actions"><button className="secondary-btn" onClick={()=>setDeleteTarget(null)}>Keep document</button><button className="danger-btn" onClick={()=>void deleteDoc()}>Delete permanently</button></div></div></div>}
  </main>;
}
