/* DebtJet: case-picker.js
 * One case picker used by Letters of Demand and Debt Recovery (replaces their Cases tabs).
 * Loaded by index.html in a fixed order; see js/README.md. Everything here shares one global scope.
 *
 * cpInit({ id, filters: [[value, label], ...], keep(c, filter), meta(c) -> html, cols(c) -> [[label, html], ...], current() -> case id, pick(id) })
 * builds the picker inside the element with that id and returns the picker object (call cpRender(p) to refresh).
 * Layout (6 Dec 2026): a ledger strip. The first cell is a select box with the customer's initials and name;
 * the other cells are labelled figures (Overdue, Invoices, and a section-specific one).
 */

  var CP_CHEV = '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var cpOpen = null;

  function cpInit(o){
    var root = document.getElementById(o.id); if(!root) return null;
    o.root = root; o.f = o.filters[0][0]; o.q = '';
    root.classList.add('cp');
    root.innerHTML = '<div class="cp-sel">'
      + '<div class="cp-tile dt-card"><div class="dt-inner"></div>'
      + '<button type="button" class="cp-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="Choose another case" title="Choose another case">' + CP_CHEV + '</button></div>'
      + '<div class="cp-pop" hidden>'
      + '<div class="cp-tools"><input type="search" placeholder="Search name or invoice…" aria-label="Search cases" autocomplete="off">'
      + '<select aria-label="Show">' + o.filters.map(function(f){ return '<option value="' + escapeHtml(f[0]) + '">' + escapeHtml(f[1]) + '</option>'; }).join('') + '</select></div>'
      + '<div class="cp-list" role="listbox" aria-label="Cases"></div></div></div>'
      + '<div class="cp-cols"></div>';
    var btn = root.querySelector('.cp-btn'), pop = root.querySelector('.cp-pop'), q = root.querySelector('.cp-tools input'), sel = root.querySelector('.cp-tools select'), list = root.querySelector('.cp-list');
    btn.addEventListener('click', function(){ if(pop.hidden) cpShow(o); else cpClose(o, true); });
    root.querySelector('.cp-tile').addEventListener('click', function(e){
      var go = e.target.closest('[data-cp-go]');
      if(go){ cpClose(o); dashGo(go.getAttribute('data-cp-go'), o.current()); return; }
      if(e.target.closest('[data-cp-flip]')){ o.flipped = !o.flipped; cpRender(o); var f = root.querySelector(o.flipped ? '.dt-back-main' : '.dt-front'); if(f) f.focus(); }
    });
    q.addEventListener('input', function(){ o.q = this.value; cpRender(o); });
    sel.addEventListener('change', function(){ o.f = this.value; cpRender(o); });
    list.addEventListener('click', function(e){
      var r = e.target.closest('[data-cp]'); if(!r) return;
      var id = r.getAttribute('data-cp'); cpClose(o, true);
      if(id !== o.current()){ o.flipped = false; o.pick(id); }
      cpRender(o);
    });
    root.addEventListener('keydown', function(e){
      if(e.key === 'Escape' && !pop.hidden){ e.stopPropagation(); cpClose(o, true); return; }
      if(e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var rows = Array.prototype.slice.call(list.querySelectorAll('[data-cp]')); if(!rows.length) return;
      var i = rows.indexOf(document.activeElement);
      if(e.target === q || e.target === sel){ if(e.key === 'ArrowDown'){ e.preventDefault(); rows[0].focus(); } return; }
      if(i < 0) return;
      e.preventDefault();
      if(e.key === 'ArrowDown' && i < rows.length - 1) rows[i + 1].focus();
      else if(e.key === 'ArrowUp'){ if(i > 0) rows[i - 1].focus(); else q.focus(); }
    });
    cpRender(o);
    return o;
  }
  function cpShow(o){
    if(cpOpen && cpOpen !== o) cpClose(cpOpen);
    var pop = o.root.querySelector('.cp-pop'), btn = o.root.querySelector('.cp-btn');
    pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); cpOpen = o;
    cpRender(o);
    var q = o.root.querySelector('.cp-tools input'); q.focus(); q.select();
    var s = o.root.querySelector('.cp-row.sel'); if(s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
  }
  function cpClose(o, focusBtn){
    if(!o) return;
    o.root.querySelector('.cp-pop').hidden = true;
    var btn = o.root.querySelector('.cp-btn'); btn.setAttribute('aria-expanded', 'false');
    if(cpOpen === o) cpOpen = null;
    if(focusBtn) btn.focus();
  }
  function cpRender(o){
    if(!o || !o.root) return;
    var cur = o.current(), c = cases.filter(function(x){ return x.id === cur; })[0];
    cpTile(o, c);
    o.root.querySelector('.cp-cols').innerHTML = c ? cpCols(c).concat(o.cols ? o.cols(c) : []).map(function(x){ return '<div class="cp-col"><span class="cp-k">' + escapeHtml(x[0]) + '</span><span class="cp-v">' + x[1] + '</span></div>'; }).join('') : '';
    if(o.root.querySelector('.cp-pop').hidden) return;
    var q = o.q.trim().toLowerCase();
    var rows = cases.filter(function(x){ return o.keep(x, o.f) || x.id === cur; }).filter(function(x){
      return !q || String(x.debtor.name || '').toLowerCase().indexOf(q) >= 0 || x.invoices.some(function(i){ return String(i.invoice_number || '').toLowerCase().indexOf(q) >= 0; });
    });
    o.root.querySelector('.cp-list').innerHTML = rows.length ? rows.map(function(x){
      return '<button type="button" role="option" class="cp-row' + (x.id === cur ? ' sel' : '') + '" aria-selected="' + (x.id === cur ? 'true' : 'false') + '" data-cp="' + escapeHtml(x.id) + '">'
        + '<span class="cp-row-main"><b>' + escapeHtml(x.debtor.name || '—') + '</b><span>' + (o.meta ? o.meta(x, false) : '') + '</span></span>'
        + '<span class="cp-row-side"><b>' + money(x.total) + '</b>' + pill(x.status) + '</span></button>';
    }).join('') : '<div class="cp-empty">No cases match.</div>';
  }
  /* The case as a dashboard tile: name, amount owing and age bar on the front (coloured by the oldest overdue
     invoice's band); invoices and links on the back. The flip icon sits top right; the list arrow bottom right. */
  function cpTile(o, c){
    var card = o.root.querySelector('.cp-tile'), inner = card.querySelector('.dt-inner');
    if(!c){ card.className = 'cp-tile dt-card dt-c-h'; inner.innerHTML = '<div class="dt-face dt-front cp-empty-tile">Choose a case</div>'; return; }
    var its = (c.invoices || []).map(function(i){ var n = dashDays(i.due_date); return { inv: i, days: n, band: dashBandOf(n), amt: Number(i.outstanding) || 0 }; }).sort(function(a, b){ return b.days - a.days; });
    var tone = its.length ? its[0].band.tone : 'h', total = its.reduce(function(s, x){ return s + x.amt; }, 0), n = its.length, f = !!o.flipped;
    var bar = n > 1 ? '<span class="dt-bar" aria-hidden="true">' + dashBands().map(function(bd){ var a = its.filter(function(x){ return x.band.key === bd.key; }).reduce(function(s, x){ return s + x.amt; }, 0); return a > 0.004 ? '<span class="dt-c-' + bd.tone + '" style="flex:' + a + '"></span>' : ''; }).join('') + '</span>' : '';
    var rows = n > 2 ? [its[0], null] : its;
    card.className = 'cp-tile dt-card dt-c-' + tone + (f ? ' flipped' : '');
    inner.innerHTML = '<button type="button" class="dt-face dt-front" data-cp-flip aria-label="' + escapeHtml((c.debtor.name || '') + ', ' + money(total) + (n > 1 ? ', ' + n + ' invoices' : '') + '. Show details') + '"' + (f ? ' tabindex="-1" aria-hidden="true"' : '') + '>'
      + '<b class="dt-name">' + escapeHtml(c.debtor.name || '—') + '</b><span class="dt-amt">' + money(total) + '</span>' + bar
      + '<span class="dt-corner">' + DASH_FLIP + (n > 1 ? '<span class="dt-count" title="' + n + ' invoices">' + DASH_DOCS + n + '</span>' : '') + '</span></button>'
      + '<div class="dt-face dt-back"' + (f ? '' : ' aria-hidden="true"') + '>'
      + '<button type="button" class="dt-back-main" data-cp-flip aria-label="Turn back over"' + (f ? '' : ' tabindex="-1"') + '>'
      + rows.map(function(x){ return x ? '<span class="dt-line"><span>' + escapeHtml(x.inv.invoice_number || 'Invoice') + '</span><b>' + money(x.amt) + '</b></span>' : '<span class="dt-line"><span>+' + (n - 1) + ' more</span></span>'; }).join('')
      + '<span class="dt-corner">' + DASH_FLIP + '</span></button>'
      + '<span class="dt-links">' + DASH_LINKS.map(function(l){ return '<button type="button" class="dt-go" data-cp-go="' + l[0] + '" aria-label="' + escapeHtml(l[1]) + '" title="' + escapeHtml(l[1]) + '"' + (f ? '' : ' tabindex="-1"') + '>' + dashIcon(l[0]) + '</button>'; }).join('') + '</span></div>';
  }
  function cpInitials(n){ var w = String(n || '').replace(/\b(pty|ltd|limited|the|and|&)\b/gi, ' ').trim().split(/\s+/).filter(Boolean); return ((w[0] || '?').charAt(0) + (w[1] ? w[1].charAt(0) : '')).toUpperCase(); }
  /* Overdue only: invoices not yet due are left out. */
  function cpOverdue(c){ var over = (c.invoices || []).filter(function(i){ return i.daysOverdue > 0; }); return { n: over.length, amt: over.reduce(function(s, i){ return s + (Number(i.outstanding) || 0); }, 0), oldest: over.reduce(function(m, i){ return Math.max(m, i.daysOverdue); }, 0) }; }
  function cpCols(c){
    var o = cpOverdue(c);
    return [['Overdue', o.n ? '<b>' + money(o.amt) + '</b>' : '<span class="cp-none">Nothing overdue</span>'],
      ['Invoices', o.n ? o.n + ' overdue · oldest <b class="' + (o.oldest >= 90 ? 'cp-crit' : o.oldest >= 30 ? 'cp-warn' : '') + '">' + o.oldest + ' day' + (o.oldest === 1 ? '' : 's') + '</b>' : (c.invoices || []).length + ' not yet due']];
  }
  function cpInvoices(c){ var n = c.invoices.length; return n + ' invoice' + (n === 1 ? '' : 's') + (c.daysOverdue > 0 ? ' · oldest ' + c.daysOverdue + ' days overdue' : ''); }
  document.addEventListener('mousedown', function(e){ if(cpOpen && !cpOpen.root.contains(e.target)) cpClose(cpOpen); });
