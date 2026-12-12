/* DebtJet: core.js
 * Settings, app state, screens, sign-in, start-up and data loading.
 * Loaded by index.html in a fixed order; see js/README.md. Everything here shares one global scope.
 */

  var SUPABASE_URL = 'https://tuvfdqnuqglldpesweye.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR1dmZkcW51cWdsbGRwZXN3ZXllIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzMTE2OTAsImV4cCI6MjEwOTg4NzY5MH0.3MU_ai1ig_DFLB-CdQD4q6RfAVyLy-Y-N7sYdgnuaio';
  var sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  var session = null, currentOrg = null, cases = [], letterTemplates = [];
  var stmtInvoices = [], stmtDebtors = [], stmtSelectedDebtors = {}, stmtInvoiceOverride = {}, savedStatements = [], integrationRows = [], xeroConnected = false, stmtShowAll = false, stmtShowMode = 'none', stmtGroups = [], stmtGroupsOf = {}, stmtNotesByInvoice = {}, stmtFilter = 'open', stmtSearch = '';
  var orgPayment = null, orgCharges = null, paymentChanges = [], stmtTemplates = [], stmtTplKey = null, stmtTplSettings = null, stmtTplDirty = false, stmtLineNotes = {}, stmtPayLinks = {}, stmtPayLinksAsked = {}, lastLineNoteKey = '';
  // Case statuses follow the case journey. Keys are stored in cases.status; awaiting_response and escalated are retired (old rows only).
  var STATUS_LABEL = {new:'Overdue',reminder_sent:'Reminder sent',statement_sent:'Statement sent',letter_sent:'Letter of demand sent',final_demand_sent:'Final demand sent',
    promise_to_pay:'Promise to pay',payment_plan:'Payment plan',disputed:'Disputed',on_hold:'On hold',
    debt_recovery:'Debt recovery',tribunal:'Lodged with tribunal/court',resolved:'Paid in full',closed:'Closed / written off',
    awaiting_response:'Awaiting response',escalated:'Escalated'};
  var STATUS_GROUPS = [
    { key:'active', label:'Active', items:['new','reminder_sent','statement_sent','letter_sent','final_demand_sent'] },
    { key:'responded', label:'Customer responded', items:['promise_to_pay','payment_plan','disputed','on_hold'] },
    { key:'recovery', label:'Recovery', items:['debt_recovery','tribunal'] },
    { key:'finished', label:'Finished', items:['resolved','closed'] }
  ];
  var STATUS_HINT = {new:'Not contacted yet',reminder_sent:'A reminder has gone out',statement_sent:'An account statement has gone out',letter_sent:'First letter of demand sent',final_demand_sent:'Final letter of demand sent',
    promise_to_pay:'The customer said they will pay',payment_plan:'Paying by instalments',disputed:'The customer disputes some or all of it',on_hold:'Paused for now',
    debt_recovery:'Preparing a tribunal or court claim',tribunal:'Claim lodged',resolved:'Everything has been paid',closed:'No further action'};
  function statusGroup(s){ for(var i = 0; i < STATUS_GROUPS.length; i++) if(STATUS_GROUPS[i].items.indexOf(s) >= 0) return STATUS_GROUPS[i].key; return s === 'escalated' ? 'recovery' : 'active'; }
  function caseDone(s){ return s === 'resolved' || s === 'closed'; }
  // Moving a case forward on its own (statement or letter sent): only from an earlier "Active" step, never over a status set by a response, recovery or finish.
  var STATUS_AUTO_ORDER = ['new','reminder_sent','statement_sent','awaiting_response','letter_sent','final_demand_sent'];
  async function caseAdvance(caseId, to, why){
    var c = (typeof cases !== 'undefined' ? cases : []).filter(function(x){ return x.id === caseId; })[0];
    if(!c) return false;
    var from = STATUS_AUTO_ORDER.indexOf(c.status), target = STATUS_AUTO_ORDER.indexOf(to);
    if(from < 0 || target <= from) return false;
    var r = await sb.from('cases').update({ status: to }).eq('id', caseId);
    if(r.error) return false;
    await sb.from('case_events').insert({ org_id: currentOrg.id, case_id: caseId, event_type: 'status_changed', title: 'Status: ' + STATUS_LABEL[to], body: why || null, created_by: session.user.id });
    c.status = to; return true;
  }
  var NOTE_CATEGORY_LABEL = {promise_to_pay:'Promise to pay',dispute:'Dispute raised',payment_plan_request:'Payment plan request',payment_made:'Says payment made',hardship:'Hardship',reminder_ack:'Acknowledged reminder',contact_change:'Contact details changed',other:'Note'};
  var NOTE_TONE = {dispute:'crit',hardship:'warn',payment_made:'warn',promise_to_pay:'ok',payment_plan_request:'ok'};
  function escapeHtml(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  var PIPELINE_STAGES = [{key:'statement',label:'Account Statement'},{key:'letter',label:'Letter of Demand'},{key:'debt_recovery',label:'Debt Recovery'},{key:'tribunal',label:'Tribunal'},{key:'resolved',label:'Resolved'}];
  var TRIBUNAL_OPTIONS = ['VCAT (Victoria)','QCAT (Queensland)','NCAT (New South Wales)','SAT (Western Australia)','SACAT (South Australia)','TASCAT (Tasmania)','ACAT (ACT)','NTCAT (Northern Territory)','Magistrates/Local Court','Other'];
  var currentCaseFilter = 'all';
  function pipelineIndex(status){
    if(status==='tribunal') return 3;
    if(status==='debt_recovery'||status==='escalated') return 2;
    if(caseDone(status)) return 4;
    if(['new','reminder_sent','statement_sent'].indexOf(status) >= 0) return 0;
    return 1;
  }

  function money(n){ n = Number(n)||0; return '$'+n.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function fmt(d){ if(!d) return '—'; return new Date(d).toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric'}); }
  function fmtDateTime(d){ if(!d) return '—'; return new Date(d).toLocaleString('en-AU',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}); }
  function pill(status){ return '<span class="pill '+status+'">'+(STATUS_LABEL[status]||status)+'</span>'; }

  var toastEl = document.getElementById('toast'), toastTimer;
  function toast(msg){ toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(function(){toastEl.classList.remove('show');},3200); }

  /* ---------- screen switching ---------- */
  function showTopLevel(which){
    document.getElementById('authScreen').hidden = which !== 'auth';
    document.getElementById('onboardingScreen').hidden = which !== 'onboarding';
    document.getElementById('mainApp').hidden = which !== 'app';
  }

  /* ---------- auth ---------- */
  var authMode = 'signin';
  function updateAuthModeUI(){
    document.getElementById('authTitle').textContent = authMode === 'signin' ? 'Sign in to DebtJet' : 'Create your account';
    document.getElementById('authSubmitBtn').textContent = authMode === 'signin' ? 'Sign in' : 'Sign up';
    document.getElementById('authToggleBtn').textContent = authMode === 'signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in';
  }
  document.getElementById('authToggleBtn').addEventListener('click', function(){
    authMode = authMode === 'signin' ? 'signup' : 'signin';
    updateAuthModeUI();
  });
  function setAuthMessage(msg, isError){
    var el = document.getElementById('authMessage');
    if(!msg){ el.hidden = true; return; }
    el.hidden = false; el.textContent = msg; el.className = 'auth-message' + (isError ? ' error' : '');
  }
  document.getElementById('authForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var email = document.getElementById('authEmail').value.trim();
    var password = document.getElementById('authPassword').value;
    setAuthMessage(null);
    var btn = document.getElementById('authSubmitBtn'); btn.disabled = true;
    try{
      if(authMode === 'signup'){
        var r = await sb.auth.signUp({ email: email, password: password });
        if(r.error){ setAuthMessage(r.error.message, true); return; }
        if(!r.data.session){
          setAuthMessage('Account created. If email confirmation is required, check your inbox, then sign in.', false);
          authMode = 'signin'; updateAuthModeUI();
          return;
        }
        session = r.data.session;
      } else {
        var r2 = await sb.auth.signInWithPassword({ email: email, password: password });
        if(r2.error){ setAuthMessage(r2.error.message, true); return; }
        session = r2.data.session;
      }
      await boot();
    } finally { btn.disabled = false; }
  });

  document.getElementById('createOrgForm').addEventListener('submit', async function(e){
    e.preventDefault();
    var name = document.getElementById('orgNameInput').value.trim();
    if(!name) return;
    var r = await sb.rpc('create_organization', { org_name: name, org_abn: null });
    if(r.error){ toast('Could not create organization: ' + r.error.message); return; }
    await boot();
  });

  var XERO_CLIENT_ID = '8531C25BD29F406E840BA5BDD3524D27';
  var XERO_REDIRECT_URI = 'https://tuvfdqnuqglldpesweye.supabase.co/functions/v1/xero-oauth-callback';
  async function signOut(){ await sb.auth.signOut(); session = null; currentOrg = null; toast('Signed out.'); showTopLevel('auth'); }
  document.getElementById('onboardingSignOutBtn').addEventListener('click', signOut);
  document.getElementById('signOutBtn').addEventListener('click', signOut);

  /* ---------- boot / org resolution ---------- */
  var orgMemberships = [];
  function renderOrgSwitch(){
    var sel = document.getElementById('orgSwitch'); if(!sel) return;
    sel.hidden = orgMemberships.length < 2;
    sel.innerHTML = orgMemberships.map(function(o){ return '<option value="' + escapeHtml(o.id) + '"' + (currentOrg && o.id === currentOrg.id ? ' selected' : '') + '>' + escapeHtml(o.name) + '</option>'; }).join('');
  }
  document.getElementById('orgSwitch').addEventListener('change', function(){
    try { localStorage.setItem('dj.org', this.value); } catch(e){}
    window.location.reload();
  });
  async function boot(){
    // A person can belong to more than one organisation (for example a test organisation). The last one used is remembered.
    var r = await sb.from('org_members').select('org_id, role, organizations(name)').eq('user_id', session.user.id).order('created_at', { ascending: true });
    var mems = (r.data || []).filter(function(m){ return m.org_id; });
    if(r.error || !mems.length){
      document.getElementById('onboardingEmail').textContent = session.user.email;
      showTopLevel('onboarding');
      return;
    }
    var want = null; try { want = localStorage.getItem('dj.org'); } catch(e){}
    var m = mems.filter(function(x){ return x.org_id === want; })[0] || mems[0];
    orgMemberships = mems.map(function(x){ return { id: x.org_id, role: x.role, name: x.organizations ? x.organizations.name : 'Your organization' }; });
    currentOrg = { id: m.org_id, role: m.role, name: m.organizations ? m.organizations.name : 'Your organization' };
    renderOrgSwitch();
    document.getElementById('sidebarEmail').textContent = session.user.email;
    document.getElementById('sidebarOrg').textContent = currentOrg.name + ' · ' + currentOrg.role;
    document.getElementById('sidebarAvatar').textContent = (session.user.email || '?').slice(0,2).toUpperCase();
    await loadOrgDetails();
    showTopLevel('app');
    await refreshAll();
  }

  async function refreshAll(){
    await loadOrgSettings();
    await loadCases();
    await loadLetterTemplates();
    renderDashboard();
    renderCasesTable('all');
    renderLetterCaseOptions();
    renderPortalCaseOptions();
    await renderIntegrations();
    renderSourceStates();
    await loadStatementsData();
    renderStatementContacts();
    await loadSavedStatements();
    renderStatementTemplateOptions();
    renderPaymentsView();
    await loadRecoveryMatters();
    renderRecoveryCaseOptions();
    if(!document.querySelector('.view[data-view="recovery"]').hidden) selectRecoveryCase(recState.caseId);
  }
  document.getElementById('refreshBtn').addEventListener('click', function(){ refreshAll(); toast('Refreshed.'); });

  /* ---------- data loading ---------- */
  async function loadCases(){
    var r = await sb.from('cases')
      .select('id, status, interest_rate, opened_at, tribunal_body, debtors(*), invoices(id,invoice_number,description,amount,due_date,issued_date,status,source), payments(invoice_id,amount)')
      .eq('org_id', currentOrg.id)
      .order('opened_at', { ascending: true });
    if(r.error){ toast('Could not load cases: ' + r.error.message); cases = []; return; }
    var now = Date.now();
    cases = (r.data || []).map(function(c){
      // Payments reduce each invoice's balance; interest accrues per invoice on its own
      // outstanding balance and its own days overdue (same rules as the AI drafting function).
      var paidBy = {};
      (c.payments||[]).forEach(function(p){ if(p.invoice_id) paidBy[p.invoice_id] = (paidBy[p.invoice_id]||0) + Number(p.amount); });
      var open = (c.invoices||[]).filter(function(i){ return i.status !== 'paid' && i.status !== 'written_off'; }).map(function(i){
        var outstanding = Math.max(0, Math.round((Number(i.amount) - (paidBy[i.id]||0)) * 100) / 100);
        var days = i.due_date ? Math.max(0, daysPastDue(i.due_date)) : 0;
        // Interest only under the customer's accepted terms (Interest & Fees → Terms & rules).
        var ch = invoiceCharges({ id: i.id, case_id: c.id, debtor_id: c.debtor_id, issued_date: i.issued_date, due_date: i.due_date, balance: outstanding });
        var interest = ch.applied ? ch.interest : 0, fees = ch.applied ? ch.feeTotal : 0;
        return Object.assign({}, i, { paid: paidBy[i.id]||0, outstanding: outstanding, daysOverdue: days, interest: interest, fees: fees });
      }).filter(function(i){ return i.outstanding > 0.009; });
      var principal = Math.round(open.reduce(function(s,i){ return s + i.outstanding; }, 0) * 100) / 100;
      var daysOverdue = open.reduce(function(mx,i){ return Math.max(mx, i.daysOverdue); }, 0);
      var interest = Math.round(open.reduce(function(s,i){ return s + i.interest; }, 0) * 100) / 100;
      var fees = Math.round(open.reduce(function(s,i){ return s + i.fees; }, 0) * 100) / 100;
      return {
        id: c.id, status: c.status, openedAt: c.opened_at, interestRate: rateForDebtor(c.debtor_id), tribunalBody: c.tribunal_body,
        debtor: c.debtors || {}, invoices: open, allInvoices: (c.invoices || []).slice().sort(function(a,b){ return String(a.due_date||'').localeCompare(String(b.due_date||'')); }),
        invoiceNumber: open[0] ? open[0].invoice_number : '—',
        dueDate: open[0] ? open[0].due_date : null,
        amount: principal, daysOverdue: daysOverdue, interest: interest, fees: fees, total: Math.round((principal + interest + fees) * 100) / 100
      };
    });
  }

  async function loadLetterTemplates(){
    var r = await sb.from('letter_templates').select('*').eq('org_id', currentOrg.id);
    letterTemplates = r.data || [];
  }

