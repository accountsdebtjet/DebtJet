/* DebtJet: letters-tabs.js
 * Letters of Demand tabs.
 * Loaded by index.html in a fixed order; see js/README.md. Everything here shares one global scope.
 */

  /* ---------- Letters of Demand tabs ---------- */
  var ldPane = 'letter';
  function setLetterTab(t, keepPaper){
    if(t === 'cases') t = 'letter';
    ldPane = t; if(curView === 'letters') setTimeout(shellRefresh, 0);
    var sec = document.querySelector('.view[data-view="letters"]'); sec.setAttribute('data-ltab', t);
    Array.prototype.forEach.call(document.querySelectorAll('[data-ltab-btn]'), function(b){ var on = b.getAttribute('data-ltab-btn') === t; b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    var panel = t === 'letter' || t === 'templates' ? 'work' : t;
    Array.prototype.forEach.call(document.querySelectorAll('[data-ltab-panel]'), function(p){ p.hidden = p.getAttribute('data-ltab-panel') !== panel; });
    if(t === 'letter'){ ldTab = 'content'; renderLetterEditor(); }
    if(t === 'templates'){ if(ldTab === 'content') ldTab = 'design'; renderLetterEditor(); }
    if(curView === 'letters') renderStyleDock();
    if(typeof renderLetterTemplateSelect === 'function' && typeof ldTpl !== 'undefined' && ldTpl) renderLetterTemplateSelect();
    if(t === 'audit'){
      var h = document.getElementById('hist-letters'); if(!h.open) h.open = true;
      var c = currentLetterCase();
      document.getElementById('ldAuditHint').textContent = c ? 'History and correspondence for ' + c.debtor.name + '. Letters sent across all cases are listed below.' : 'Choose a case above to see its history. Letters sent across all cases are listed below.';
    }
    if((t === 'letter' || t === 'templates') && !keepPaper){ ldViewing = null; renderLetterPreview(); }
  }
  var ldPicker = cpInit({
    id: 'ldPicker',
    filters: [['open', 'Open cases'], ['no_letter', 'No letter sent yet'], ['all', 'All cases']],
    keep: function(c, f){ if(f === 'all') return true; if(caseDone(c.status)) return false; return f === 'no_letter' ? !ldLastLetter[c.id] : true; },
    meta: function(c){ var last = ldLastLetter[c.id]; return escapeHtml(cpInvoices(c)) + ' · ' + (last ? 'last letter ' + escapeHtml(fmt(last)) : 'no letter yet'); },
    cols: function(c){ var last = ldLastLetter[c.id]; return [['Last letter', last ? escapeHtml(fmt(last)) : '<span class="cp-none">None yet</span>']]; },
    current: function(){ return document.getElementById('letterCaseSelect').value; },
    pick: function(id){ selectLetterCase(id); }
  });
  /* Kept under their old names: other files call these when a case or its letters change. */
  function renderLetterCaseList(){ cpRender(ldPicker); }
  function renderLetterCaseCard(){ cpRender(ldPicker); }
  Array.prototype.forEach.call(document.querySelectorAll('[data-ltab-btn]'), function(b){ b.addEventListener('click', function(){ setLetterTab(this.getAttribute('data-ltab-btn')); }); });
  document.addEventListener('click', function(e){
    var g = e.target.closest('[data-ltab-go]'); if(g){ setLetterTab(g.getAttribute('data-ltab-go')); window.scrollTo(0, 0); }
  });

  initHistoryPanel('stmt'); initHistoryPanel('letters');
