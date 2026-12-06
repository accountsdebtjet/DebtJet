/* DebtJet: cases.js
 * Dashboard, Debtors & Cases list, contact cards (ABN check) and case detail.
 * Loaded by index.html in a fixed order; see js/README.md. Everything here shares one global scope.
 */

  /* ---------- dashboard ---------- */
  // The dashboard is drawn by js/dashboard.js (the date heading, Overdue / Next 30 days and the timeline).
  function renderDashboard(){ renderDashTimeline(); }

  /* ---------- cases list ---------- */
  document.getElementById('caseFilters').innerHTML = [{key:'all',label:'All open'}].concat(STATUS_GROUPS).map(function(g,i){
    return '<button class="chip'+(i===0?' active':'')+'" data-filter="'+g.key+'">'+escapeHtml(g.label)+'</button>';
  }).join('');
  document.getElementById('caseFilters').addEventListener('click', function(e){
    var btn = e.target.closest('.chip'); if(!btn) return;
    Array.prototype.forEach.call(document.querySelectorAll('#caseFilters .chip'), function(c){c.classList.remove('active');});
    btn.classList.add('active');
    currentCaseFilter = btn.getAttribute('data-filter');
    renderCasesTable(currentCaseFilter);
  });

  function renderCasesTable(filter){
    var rows = cases.filter(function(c){ return filter==='all' ? !caseDone(c.status) : statusGroup(c.status)===filter; });
    document.getElementById('casesBody').innerHTML = rows.length ? rows.map(function(c){
      return '<tr class="clickable" data-case="'+c.id+'"><td class="name-cell">'+escapeHtml(c.debtor.name)+' '+nameCheckBadge(c.debtor, true)+'<div class="sub">'+escapeHtml(c.invoiceNumber)+' · ABN '+escapeHtml(c.debtor.abn ? fmtAbn(c.debtor.abn) : '—')+(c.debtor.legal_name && c.debtor.name_check !== 'match' ? ' · '+escapeHtml(c.debtor.legal_name) : '')+'</div></td>'+
        '<td class="num">'+money(c.total)+'</td><td>'+c.daysOverdue+' days</td><td>'+pill(c.status)+'</td><td><button class="btn sm ghost">Open →</button></td></tr>';
    }).join('') : '<tr><td colspan="5" class="empty-note">No cases match this filter.</td></tr>';
    Array.prototype.forEach.call(document.getElementById('casesBody').querySelectorAll('[data-case]'), function(el){ el.addEventListener('click', function(){ openCase(this.getAttribute('data-case')); }); });
  }

  /* ---------- Debtor contact cards + ABN register check ---------- */
  // True when the legal name on file came from an ABN register check (not typed in by hand).
  function legalFromRegister(d){ return !!(d && d.legal_name && d.abr_checked_at && /^(match|similar|different|cancelled)$/.test(d.name_check || '')); }
  var NAME_CHECK = {
    match:       { label: 'Matches ABN register', cls: 'ok',   icon: '✓' },
    similar:     { label: 'Similar to register name', cls: 'warn', icon: '!' },
    different:   { label: 'Differs from register name', cls: 'crit', icon: '!' },
    not_found:   { label: 'ABN not found', cls: 'crit', icon: '✕' },
    invalid_abn: { label: 'ABN invalid', cls: 'crit', icon: '✕' },
    cancelled:   { label: 'ABN cancelled', cls: 'crit', icon: '✕' }
  };
  var AU_STATES = ['', 'ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA'];
  // Debtor type: a business entity (ABN) or a person who owes money in their own name (no ABN).
  var DEBTOR_KINDS = [
    ['company', 'Company (Pty Ltd or Ltd)'], ['sole_trader', 'Sole trader'], ['partnership', 'Partnership'], ['trust', 'Trust'],
    ['association', 'Incorporated association or co-op'], ['government', 'Government body'], ['individual', 'Individual (no ABN, owes in their own name)']
  ];
  var DEBTOR_KIND_LABEL = {}; DEBTOR_KINDS.forEach(function(k){ DEBTOR_KIND_LABEL[k[0]] = k[1]; });
  function isPerson(d){ return !!d && d.debtor_kind === 'individual'; }
  // Map the ABN register's entity type to a debtor type.
  function kindFromAbr(t){
    t = String(t || '');
    if(/sole trader|individual/i.test(t)) return 'sole_trader';
    if(/partnership/i.test(t)) return 'partnership';
    if(/trust/i.test(t)) return 'trust';
    if(/government|council|commonwealth|state entity/i.test(t)) return 'government';
    if(/company/i.test(t)) return 'company';
    if(/association|incorporated|co-operative|cooperative/i.test(t)) return 'association';
    return null;
  }
  function kindFromCsv(v){
    v = String(v || '').trim().toLowerCase(); if(!v) return null;
    if(/^(individual|person|personal|consumer)/.test(v)) return 'individual';
    if(/sole/.test(v)) return 'sole_trader';
    if(/partner/.test(v)) return 'partnership';
    if(/trust/.test(v)) return 'trust';
    if(/assoc|co-?op|incorporated/.test(v)) return 'association';
    if(/gov|council/.test(v)) return 'government';
    if(/company|pty|ltd|limited/.test(v)) return 'company';
    return null;
  }
  function fmtAbn(a){ a = String(a || '').replace(/\D/g, ''); return a.length === 11 ? a.slice(0,2)+' '+a.slice(2,5)+' '+a.slice(5,8)+' '+a.slice(8) : (a || '—'); }
  function fmtAcn(a){ a = String(a || '').replace(/\D/g, ''); return a.length === 9 ? a.slice(0,3)+' '+a.slice(3,6)+' '+a.slice(6) : (a || '—'); }
  function validAbnClient(abn){ abn = String(abn || '').replace(/\D/g, ''); if(!/^\d{11}$/.test(abn)) return false; var w = [10,1,3,5,7,9,11,13,15,17,19], d = abn.split('').map(Number); d[0] -= 1; return d.reduce(function(s, x, i){ return s + x * w.at(i); }, 0) % 89 === 0; }
  function nameCheckBadge(d, small){
    if(!d || !d.abr_checked_at) return small ? '' : '<span class="nc-badge none">Not checked</span>';
    var n = NAME_CHECK[d.name_check] || { label: 'Checked', cls: 'none', icon: '·' };
    return small ? '<span class="nc-dot '+n.cls+'" title="'+escapeHtml(n.label)+'">'+n.icon+'</span>' : '<span class="nc-badge '+n.cls+'">'+n.icon+' '+escapeHtml(n.label)+'</span>';
  }
  // The name a letter of demand should use: the legal entity, with the trading name when different.
  function letterAddresseeName(d){
    if(!d) return '';
    if(d.legal_name && d.name && d.legal_name.trim().toLowerCase() !== String(d.name).trim().toLowerCase()) return d.legal_name + ' (trading as ' + d.name + ')';
    return d.legal_name || d.name || '';
  }
  function postalLines(d){
    return [d.address_line1, d.address_line2, [d.suburb, d.state, d.postcode].filter(Boolean).join(' '), d.country && d.country !== 'Australia' ? d.country : ''].filter(function(x){ return x && String(x).trim(); });
  }
  var ccContacts = {}, ccEditing = false, ccSearch = null;
  async function loadDebtorContacts(debtorId){
    var r = await sb.from('debtor_contacts').select('*').eq('debtor_id', debtorId).order('is_primary', { ascending: false }).order('created_at');
    ccContacts[debtorId] = r.data || [];
  }
  function renderContactCard(c){
    var d = c.debtor, box = document.getElementById('contactCard'); if(!box) return;
    if(ccEditing){ box.innerHTML = renderContactEdit(d); return; }
    var dl = function(rows){ return '<dl class="cc-dl">'+rows.filter(function(r){ return r[1]; }).map(function(r){ return '<dt>'+r[0]+'</dt><dd>'+r[1]+'</dd>'; }).join('')+'</dl>'; };
    var abnLink = d.abn ? '<a href="https://abr.business.gov.au/ABN/View?abn='+escapeHtml(String(d.abn).replace(/\D/g, ''))+'" target="_blank" rel="noopener">'+escapeHtml(fmtAbn(d.abn))+'</a>' : '';
    var warn = '';
    if(d.abr_checked_at && (d.name_check === 'different' || d.name_check === 'similar'))
      warn = '<div class="ai-flag '+(d.name_check === 'different' ? 'stop' : 'caution')+'">The name on file, “'+escapeHtml(d.name)+'”, '+(d.name_check === 'different' ? "doesn't match" : 'is close to but not the same as')+' the registered entity “'+escapeHtml(d.legal_name || '')+'”. A letter of demand should name the legal entity: <b>'+escapeHtml(letterAddresseeName(d))+'</b>. Confirm the ABN is the right business before sending.</div>';
    else if(d.name_check === 'cancelled') warn = '<div class="ai-flag stop">This ABN is <b>'+escapeHtml(d.abn_status || 'not active')+'</b>'+(d.abn_status_from ? ' since '+escapeHtml(fmt(d.abn_status_from)) : '')+'. The business may have closed or been deregistered. Check ASIC before taking recovery action.</div>';
    else if(d.name_check === 'invalid_abn' || d.name_check === 'not_found') warn = '<div class="ai-flag stop">The ABN on file '+(d.name_check === 'invalid_abn' ? "isn't a valid ABN" : "wasn't found on the register")+'. Edit it or use “Find ABN”.</div>';
    else if(isPerson(d)) warn = '<div class="ai-flag info">An individual who owes money in their own name: no ABN is needed. Use their full legal name (first and last name) and home address on letters and claims.</div>';
    else if(!d.debtor_kind) warn = '<div class="ai-flag info">Set the debtor type (business or individual) with “Edit details”, so DebtJet knows whether an ABN is needed.' + (d.abn ? '' : ' If this is a business, use “Find ABN”.') + '</div>';
    else if(!d.abn) warn = '<div class="ai-flag info">No ABN on file. Use “Find ABN” to search the register by name, then confirm it is the right business.</div>';
    if(d.debtor_kind === 'sole_trader' && !isPerson(d)) warn += '<div class="ai-flag info">A sole trader’s debts are the person’s own. Name them as “Full Name trading as Business Name” on letters and claims.</div>';
    var contacts = ccContacts[d.id] || [];
    var people = (d.contact_name || d.email || d.phone ? [{ name: d.contact_name || 'Main contact', role: 'From '+(d.xero_contact_id ? 'Xero' : 'import'), email: d.email, phone: d.phone, primary: true, fixed: true }] : [])
      .concat(contacts.map(function(x){ return { id: x.id, name: x.name, role: x.role, email: x.email, phone: x.phone, primary: x.is_primary, notes: x.notes }; }));
    var postal = postalLines(d);
    box.innerHTML = '<div class="card cc-card"><div class="card-head"><div><h3>Contact card</h3><div class="cc-sub">'+(isPerson(d) ? '' : nameCheckBadge(d))+(d.abr_checked_at ? ' <span class="hint-r">Register checked '+escapeHtml(fmtDateTime(d.abr_checked_at))+'</span>' : '')+'</div></div>'
      + '<div class="action-row"><button class="btn sm" type="button" data-cc="edit">Edit details</button>'
      + (isPerson(d) ? '' : d.abn ? '<button class="btn sm" type="button" data-cc="check">Re-check ABN</button>' : '<button class="btn sm primary" type="button" data-cc="find">Find ABN</button>')
      + (isPerson(d) ? '' : '<a class="btn sm ghost" href="https://connectonline.asic.gov.au/" target="_blank" rel="noopener" title="Free ASIC search: company status and registered office suburb. Paid extracts show the full address and directors.">ASIC search ↗</a>')+'</div></div>'
      + '<div class="card-body">' + warn
      + (ccSearch ? renderAbnSearch() : '')
      + '<div class="cc-grid">'
      +   '<div><h4>' + (isPerson(d) ? 'Person' : 'Business') + '</h4>' + dl([
            ['Debtor type', d.debtor_kind ? escapeHtml(DEBTOR_KIND_LABEL[d.debtor_kind] || d.debtor_kind) : '<span class="hint-r">Not set</span>'],
            [isPerson(d) ? 'Full name' : 'Name on file', escapeHtml(d.name)],
            ['Legal name', escapeHtml(d.legal_name || '')],
            ['Business names', escapeHtml((d.business_names || []).join(', '))],
            ['ABN', abnLink + (d.abn_status ? ' <span class="hint-r">'+escapeHtml(d.abn_status)+(d.abn_status_from ? ' from '+escapeHtml(fmt(d.abn_status_from)) : '')+'</span>' : '')],
            ['ACN', d.acn ? escapeHtml(fmtAcn(d.acn)) : ''],
            ['Register entity type', escapeHtml(d.entity_type || '')],
            ['GST', d.abr_checked_at ? (d.gst_from ? 'Registered from '+escapeHtml(fmt(d.gst_from)) : 'Not registered') : ''],
            ['Register location', escapeHtml([d.abr_state, d.abr_postcode].filter(Boolean).join(' '))]
          ]) + '</div>'
      +   '<div><h4>People</h4>' + (people.length ? people.map(function(p){
            return '<div class="cc-person"><div><b>'+escapeHtml(p.name)+'</b>'+(p.primary ? ' <span class="cc-tag">Primary</span>' : '')+(p.role ? '<div class="hint-r">'+escapeHtml(p.role)+'</div>' : '')
              + (p.email ? '<div><a href="mailto:'+escapeHtml(p.email)+'">'+escapeHtml(p.email)+'</a></div>' : '') + (p.phone ? '<div><a href="tel:'+escapeHtml(String(p.phone).replace(/[^\d+]/g, ''))+'">'+escapeHtml(p.phone)+'</a></div>' : '')
              + (p.notes ? '<div class="hint-r">'+escapeHtml(p.notes)+'</div>' : '') + '</div>'
              + (p.id ? '<button class="linkbtn" type="button" data-cc-del="'+escapeHtml(p.id)+'">Remove</button>' : '') + '</div>';
          }).join('') : '<div class="empty-note">No contacts yet.</div>')
      +     '<button class="linkbtn" type="button" data-cc="addperson">+ Add a contact</button><div id="ccPersonForm"></div>'
      +     ccGroupsHtml(d) + '</div>'
      +   '<div><h4>Postal address</h4>' + (postal.length ? '<div class="cc-addr">'+postal.map(escapeHtml).join('<br>')+'</div>' : '<div class="empty-note">No postal address. Letters of demand need one.</div>')
      +     (d.website ? '<h4>Website</h4><div><a href="'+escapeHtml(/^https?:/i.test(d.website) ? d.website : 'https://'+d.website)+'" target="_blank" rel="noopener">'+escapeHtml(d.website)+'</a></div>' : '')
      +     (d.notes ? '<h4>Notes</h4><div class="cc-notes">'+escapeHtml(d.notes)+'</div>' : '')
      +     '<h4>On letters of demand</h4><div class="cc-addr">'+escapeHtml(letterAddresseeName(d))+(d.abn && !isPerson(d) ? '<br>ABN '+escapeHtml(fmtAbn(d.abn)) : '')+(postal.length ? '<br>'+postal.map(escapeHtml).join('<br>') : '')+'</div>'
      +   '</div>'
      + '</div></div></div>';
  }
  // Contact groups on the contact card: see, add to and take out of groups (Xero groups change in Xero too).
  function ccGroupsHtml(d){
    if(typeof stmtGroups === 'undefined') return '';
    var mine = (stmtGroupsOf[d.id] || []).map(function(gid){ return stmtGroups.filter(function(g){ return g.id === gid; })[0]; }).filter(Boolean);
    var others = stmtGroups.filter(function(g){ return mine.indexOf(g) < 0 && (!g.xero_group_id || d.xero_contact_id); });
    return '<h4>Contact groups</h4><div class="cc-groups">' + (mine.length ? mine.map(function(g){
        return '<span class="cc-grp">' + escapeHtml(g.name) + (g.xero_group_id ? ' <span class="grp-x" title="Contact group in Xero">Xero</span>' : '') + '<button type="button" class="linkbtn" data-cc-grp-rm="' + escapeHtml(g.id) + '" title="Take out of this group" aria-label="Take out of ' + escapeHtml(g.name) + '">✕</button></span>';
      }).join('') : '<span class="hint-r">Not in a group. Statements only merge contacts in the same group (or with the same ABN).</span>') + '</div>'
      + '<label class="cc-grp-add"><select data-cc-grp-add aria-label="Add to a contact group"><option value="">Add to a group…</option>'
      + others.map(function(g){ return '<option value="' + escapeHtml(g.id) + '">' + escapeHtml(g.name) + (g.xero_group_id ? ' (Xero)' : '') + '</option>'; }).join('')
      + '<option value="__new">New group…</option></select></label>';
  }
  function renderContactEdit(d){
    var f = function(k, label, extra){ return '<label'+(extra && extra.wide ? ' class="span2"' : '')+'>'+label+'<input data-ce="'+k+'" value="'+escapeHtml(d[k] || '')+'"'+(extra && extra.attrs ? ' '+extra.attrs : '')+' /></label>'; };
    return '<div class="card cc-card"><div class="card-head"><h3>Edit contact card</h3></div><div class="card-body"><div class="form-grid cc-form">'
      + '<label class="span2">Debtor type<select data-ce="debtor_kind"><option value="">Choose…</option>' + DEBTOR_KINDS.map(function(k){ return '<option value="'+k[0]+'"'+(d.debtor_kind === k[0] ? ' selected' : '')+'>'+escapeHtml(k[1])+'</option>'; }).join('') + '</select>'
      +   '<span class="fine">Businesses need an ABN. An individual owes money in their own name and has no ABN.</span></label>'
      + f('name', isPerson(d) ? 'Full name (as in Xero)' : 'Name on file (as in Xero)', { wide: true })
      + '<label class="cc-abn"'+(isPerson(d) ? ' hidden' : '')+'>ABN<input data-ce="abn" value="'+escapeHtml(d.abn || '')+'" inputmode="numeric" maxlength="14" /></label>' + f('website', 'Website')
      + '<label class="cc-abn span2"'+(isPerson(d) ? ' hidden' : '')+'>Legal name<input data-ce="legal_name" value="'+escapeHtml(d.legal_name || '')+'" maxlength="200" placeholder="e.g. Jacaranda Early Learning Pty Ltd" />'
      +   '<span class="fine">The registered entity name, used on claims. Re-check ABN fills it from the ABN register, or copy it from ABN Lookup or an ASIC search.</span></label>'
      + '<label class="cc-abn"'+(isPerson(d) ? ' hidden' : '')+'>ACN (companies)<input data-ce="acn" value="'+escapeHtml(d.acn || '')+'" inputmode="numeric" maxlength="11" /></label><span class="cc-abn"'+(isPerson(d) ? ' hidden' : '')+'></span>'
      + f('contact_name', isPerson(d) ? 'Preferred name' : 'Main contact') + f('email', 'Email', { attrs: 'type="email"' })
      + f('phone', 'Phone') + '<span></span>'
      + f('address_line1', 'Address line 1', { wide: true }) + f('address_line2', 'Address line 2', { wide: true })
      + f('suburb', 'Suburb') + '<label>State<select data-ce="state">'+AU_STATES.map(function(s){ return '<option'+(s === (d.state || '') ? ' selected' : '')+'>'+s+'</option>'; }).join('')+'</select></label>'
      + f('postcode', 'Postcode', { attrs: 'inputmode="numeric" maxlength="4"' }) + f('country', 'Country')
      + '<label class="span2">Notes<textarea data-ce="notes" rows="3" maxlength="2000">'+escapeHtml(d.notes || '')+'</textarea></label>'
      + '</div><div class="fine">If this debtor syncs from Xero, Xero will overwrite the name, ABN, email and phone on the next sync. Change those in Xero instead. Address, website and notes are kept.</div>'
      + '<div class="send-row"><button class="btn primary" type="button" data-cc="save">Save</button><button class="btn ghost" type="button" data-cc="cancel">Cancel</button></div></div></div>';
  }
  function renderAbnSearch(){
    var s = ccSearch;
    return '<div class="cc-search"><div class="cc-search-bar"><input id="ccSearchName" value="'+escapeHtml(s.q)+'" placeholder="Business name or ABN" /><button class="btn sm primary" type="button" data-cc="dosearch">Search register</button><button class="btn sm ghost" type="button" data-cc="closesearch">Close</button></div>'
      + (s.loading ? '<div class="empty-note">Searching the ABN register…</div>'
        : s.error ? '<div class="ai-flag caution">'+escapeHtml(s.error)+'</div>'
        : s.results ? (s.results.length ? '<table class="cc-results"><thead><tr><th>Name</th><th>ABN</th><th>Status</th><th>Location</th><th></th></tr></thead><tbody>'+s.results.map(function(r){
            return '<tr><td>'+escapeHtml(r.name)+'<div class="hint-r">'+escapeHtml(r.name_type || '')+'</div></td><td style="white-space:nowrap;">'+escapeHtml(fmtAbn(r.abn))+'</td><td>'+escapeHtml(r.status || '')+'</td><td>'+escapeHtml([r.state, r.postcode].filter(Boolean).join(' '))+'</td><td><button class="btn sm" type="button" data-cc-pick="'+escapeHtml(r.abn)+'">This one</button></td></tr>';
          }).join('')+'</tbody></table><div class="fine">Pick only when you are sure it is the same business: check the location, and the legal name on an invoice or contract.</div>' : '<div class="empty-note">No matches. Try a shorter name, or ask the debtor for their ABN.</div>') : '')
      + '</div>';
  }
  async function abnCheck(c, abn){
    var d = await invokeFn('abn-lookup', { abn: abn || c.debtor.abn, debtor_id: c.debtor.id, save: true });
    if(!d.ok){ toast(d.error || 'ABN check failed.'); }
    else {
      toast('ABN checked: ' + ((NAME_CHECK[d.name_check] || {}).label || 'done') + '.');
      var k = kindFromAbr((d.details && d.details.entity_type) || d.entity_type);
      if(k && !c.debtor.debtor_kind) await sb.from('debtors').update({ debtor_kind: k }).eq('id', c.debtor.id);
    }
    await refreshDebtorOnCase(c);
    return d;
  }
  async function refreshDebtorOnCase(c){
    var r = await sb.from('debtors').select('*').eq('id', c.debtor.id).maybeSingle();
    if(r.data){ cases.forEach(function(x){ if(x.debtor.id === r.data.id) x.debtor = r.data; }); c.debtor = r.data; }
    renderContactCard(c); renderCasesTable(currentCaseFilter || 'all');
  }
  function wireContactCard(c){
    var box = document.getElementById('contactCard'); if(!box) return;
    box.addEventListener('change', async function(e){
      if(!e.target.hasAttribute('data-cc-grp-add')) return;
      var v = e.target.value; e.target.value = ''; if(!v) return;
      if(v === '__new'){ if(await groupContacts([c.debtor.id])) renderContactCard(c); return; }
      if(await groupMemberChange('add', v, c.debtor.id)) renderContactCard(c);
    });
    box.addEventListener('click', async function(e){
      var t = e.target, act = t.getAttribute('data-cc');
      if(t.getAttribute('data-cc-pick')){ ccSearch = null; t.disabled = true; await abnCheck(c, t.getAttribute('data-cc-pick')); return; }
      if(t.getAttribute('data-cc-grp-rm')){
        var g = stmtGroups.filter(function(x){ return x.id === t.getAttribute('data-cc-grp-rm'); })[0]; if(!g) return;
        if(!await djAsk('Take ' + (c.debtor.name || 'this contact') + ' out of “' + g.name + '”?' + (g.xero_group_id ? '\n\nThis group comes from Xero, so it changes in Xero too.' : ''), { ok: 'Take out' })) return;
        if(await groupMemberChange('remove', g.id, c.debtor.id)) renderContactCard(c);
        return;
      }
      if(t.getAttribute('data-cc-del')){
        if(!await djAsk('Remove this contact?')) return;
        var del = await sb.from('debtor_contacts').delete().eq('id', t.getAttribute('data-cc-del'));
        if(del.error){ toast(del.error.message); return; }
        await loadDebtorContacts(c.debtor.id); renderContactCard(c); return;
      }
      if(!act) return;
      if(act === 'edit'){ ccEditing = true; renderContactCard(c); return; }
      if(act === 'cancel'){ ccEditing = false; renderContactCard(c); return; }
      if(act === 'check'){ t.disabled = true; t.textContent = 'Checking…'; await abnCheck(c); return; }
      if(act === 'find'){ ccSearch = { q: c.debtor.name || '' }; renderContactCard(c); runAbnSearch(c); return; }
      if(act === 'closesearch'){ ccSearch = null; renderContactCard(c); return; }
      if(act === 'dosearch'){ ccSearch.q = document.getElementById('ccSearchName').value.trim(); runAbnSearch(c); return; }
      if(act === 'addperson'){
        document.getElementById('ccPersonForm').innerHTML = '<div class="form-grid cc-person-form"><label>Name<input data-cp="name" maxlength="120" /></label><label>Role<input data-cp="role" maxlength="80" placeholder="e.g. Accounts payable" /></label>'
          + '<label>Email<input data-cp="email" type="email" maxlength="320" /></label><label>Phone<input data-cp="phone" maxlength="40" /></label>'
          + '<label class="span2 inline-check"><input type="checkbox" data-cp="primary" /> Primary contact for collections</label></div>'
          + '<div class="send-row"><button class="btn sm primary" type="button" data-cc="saveperson">Add contact</button></div>';
        return;
      }
      if(act === 'saveperson'){
        var g = function(k){ var el = box.querySelector('[data-cp="'+k+'"]'); return el.type === 'checkbox' ? el.checked : el.value.trim(); };
        if(!g('name')){ toast('Add a name.'); return; }
        if(g('primary')) await sb.from('debtor_contacts').update({ is_primary: false }).eq('debtor_id', c.debtor.id);
        var ins = await sb.from('debtor_contacts').insert({ org_id: currentOrg.id, debtor_id: c.debtor.id, name: g('name'), role: g('role') || null, email: g('email') || null, phone: g('phone') || null, is_primary: !!g('primary') });
        if(ins.error){ toast(ins.error.message); return; }
        await loadDebtorContacts(c.debtor.id); renderContactCard(c); toast('Contact added.'); return;
      }
      if(act === 'save'){
        var v = function(k){ var el = box.querySelector('[data-ce="'+k+'"]'); var x = el.value.trim(); return x === '' ? null : x; };
        var kind = v('debtor_kind');
        var abn = kind === 'individual' ? null : ((v('abn') || '').replace(/\D/g, '') || null);
        if(abn && !validAbnClient(abn)){ toast("That ABN isn't valid. Check it for typos."); return; }
        if(kind === 'individual' && c.debtor.abn && !await djAsk('Individuals have no ABN. Remove the ABN on file for ' + c.debtor.name + '?')) return;
        if(v('postcode') && !/^\d{4}$/.test(v('postcode'))){ toast('Postcode should be 4 digits.'); return; }
        var legal = kind === 'individual' ? null : v('legal_name');
        var acn = kind === 'individual' ? null : ((v('acn') || '').replace(/\D/g, '') || null);
        if(acn && acn.length !== 9){ toast('An ACN has 9 digits.'); return; }
        var legalByHand = legal !== (c.debtor.legal_name || null);
        if(legalByHand && legal && legalFromRegister(c.debtor) && !await djAsk('This replaces the legal name from the ABN register (' + c.debtor.legal_name + '). Continue?')) return;
        var row = { name: v('name') || c.debtor.name, abn: abn, debtor_kind: kind, website: v('website'), contact_name: v('contact_name'), email: v('email'), phone: v('phone'),
          address_line1: v('address_line1'), address_line2: v('address_line2'), suburb: v('suburb'), state: v('state'), postcode: v('postcode'), country: v('country'), notes: v('notes'), legal_name: legal, acn: acn };
        var abnChanged = abn !== (c.debtor.abn || null) || row.name !== c.debtor.name;
        if(abnChanged) Object.assign(row, { name_check: null, abr_checked_at: null });
        else if(legalByHand && legalFromRegister(c.debtor)) Object.assign(row, { name_check: null, abr_checked_at: null });
        if(kind === 'individual' && c.debtor.abn) Object.assign(row, { name_check: null, abr_checked_at: null, legal_name: null, acn: null, abn_status: null, entity_type: null });
        var up = await sb.from('debtors').update(row).eq('id', c.debtor.id);
        if(up.error){ toast('Could not save: ' + up.error.message); return; }
        ccEditing = false;
        if(abn && abnChanged) await abnCheck(c, abn); else await refreshDebtorOnCase(c);
        toast('Contact card saved.');
      }
    });
    box.addEventListener('change', function(e){
      if(e.target.getAttribute('data-ce') !== 'debtor_kind') return;
      box.querySelectorAll('.cc-abn').forEach(function(el){ el.hidden = e.target.value === 'individual'; });
    });
    box.addEventListener('keydown', function(e){ if(e.key === 'Enter' && e.target.id === 'ccSearchName'){ e.preventDefault(); box.querySelector('[data-cc="dosearch"]').click(); } });
  }
  async function runAbnSearch(c){
    var q = (ccSearch.q || '').trim(); if(!q) return;
    ccSearch.loading = true; ccSearch.error = null; ccSearch.results = null; renderContactCard(c);
    var digitsOnly = q.replace(/\D/g, '');
    var d = /^\d{11}$/.test(digitsOnly) ? await invokeFn('abn-lookup', { abn: digitsOnly }) : await invokeFn('abn-lookup', { name: q });
    if(!ccSearch) return;
    ccSearch.loading = false;
    if(!d.ok) ccSearch.error = d.error || 'Search failed.';
    else ccSearch.results = d.results || (d.details ? [{ abn: d.details.abn, name: d.details.legal_name, name_type: d.details.entity_type, status: d.details.abn_status, state: d.details.abr_state, postcode: d.details.abr_postcode }] : []);
    renderContactCard(c);
  }
  // Check every debtor that has an ABN (Debtors & Cases toolbar).
  async function checkAllAbns(btn){
    var seen = {}, list = cases.map(function(c){ return c.debtor; }).filter(function(d){ if(!d.abn || seen[d.id]) return false; seen[d.id] = true; return true; });
    if(!list.length){ toast('No debtors have an ABN yet. Open a case and use “Find ABN”.'); return; }
    btn.disabled = true; var done = 0, issues = 0;
    for(var i = 0; i < list.length; i++){
      btn.textContent = 'Checking ' + (i + 1) + ' of ' + list.length + '…';
      var d = await invokeFn('abn-lookup', { abn: list.at(i).abn, debtor_id: list.at(i).id, save: true });
      if(d && d.error && /isn't set up/.test(d.error)){ toast(d.error); break; }
      done++; if(!d.ok || (d.name_check && d.name_check !== 'match')) issues++;
    }
    await loadCases(); renderCasesTable(currentCaseFilter || 'all');
    btn.disabled = false; btn.textContent = 'Check all ABNs';
    toast('Checked ' + done + ' debtor' + (done === 1 ? '' : 's') + (issues ? ', ' + issues + ' need a look.' : ', all match.'));
  }

  /* ---------- case detail ---------- */

  // Case summary, ledger style: what's owed, how it's made up, and each invoice's state.
  // One highlight only (the total). Lateness uses tone, not the highlighter.
  function caseSummaryHtml(c, events){
    var did = c.debtor && c.debtor.id;
    var rows = (c.invoices || []).slice().sort(function(a, b){ return String(a.due_date || '').localeCompare(String(b.due_date || '')); }).map(function(i){
      var ch = invoiceCharges({ id: i.id, case_id: c.id, debtor_id: did, issued_date: i.issued_date, due_date: i.due_date, balance: i.outstanding });
      var amt = r2((ch.interest || 0) + (ch.feeTotal || 0));
      return { i: i, ch: ch, applied: ch.applied ? amt : 0, pending: ch.state === 'pending' ? amt : 0 };
    });
    var sum = function(k){ return r2(rows.reduce(function(s, r){ return s + r[k]; }, 0)); };
    var principal = r2(rows.reduce(function(s, r){ return s + r.i.outstanding; }, 0));
    var interest = r2(rows.reduce(function(s, r){ return s + (r.ch.applied ? r.ch.interest : 0); }, 0));
    var fees = r2(rows.reduce(function(s, r){ return s + (r.ch.applied ? r.ch.feeTotal : 0); }, 0));
    var pending = sum('pending'), total = r2(principal + interest + fees);
    var over = rows.filter(function(r){ return r.i.daysOverdue > 0; });
    var soon = rows.filter(function(r){ return !(r.i.daysOverdue > 0); });
    var oldest = over.reduce(function(m, r){ return Math.max(m, r.i.daysOverdue); }, 0);
    var plural = function(n, w){ return n + ' ' + w + (n === 1 ? '' : 's'); };
    var today = localTodayISO();
    var ageTxt = function(i){
      if(!i.due_date) return '<span class="cs-age">—</span>';
      var d = isoDiff(today, i.due_date);
      if(d > 0) return '<span class="cs-age ' + (d >= 90 ? 'crit' : d >= 30 ? 'warn' : 'late') + '">' + plural(d, 'day') + ' overdue</span>';
      return '<span class="cs-age due">' + (d === 0 ? 'Due today' : 'Due in ' + plural(-d, 'day')) + '</span>';
    };
    var chTxt = function(r){
      if(r.applied) return money(r.applied);
      if(r.pending) return '<span class="cs-pend" title="Waiting for approval under Interest &amp; Fees">' + money(r.pending) + ' to approve</span>';
      if(r.ch.state === 'waiting') return '<span class="cs-muted">' + escapeHtml(r.ch.label) + '</span>';
      return '<span class="cs-muted">—</span>';
    };
    var terms = did ? resolveTerms(did, null) : { ok: false, code: 'no_terms' };
    var basis;
    if(terms.ok){
      var cfg = terms.cfg, bits = [];
      if(cfg.interest_enabled && cfg.rate_pa) bits.push('interest at ' + r2(cfg.rate_pa * 100) + '% a year ' + (START_LABEL[cfg.interest_start] || '').toLowerCase());
      if((cfg.fees || []).length) bits.push((cfg.fees.length === 1 ? 'one fee' : cfg.fees.length + ' fees'));
      basis = '<span class="cs-basis-ok">Charges under ' + escapeHtml(terms.doc.title) + '</span>' + (bits.length ? ': ' + escapeHtml(bits.join(' and ')) : '') + (terms.acc && terms.acc.accepted_on ? ' · accepted ' + fmt(terms.acc.accepted_on) : '');
    } else {
      var why = terms.code === 'no_evidence' ? 'Terms are recorded for this customer, but without evidence of acceptance.'
        : terms.code === 'unconfirmed' ? 'What this customer’s terms allow hasn’t been confirmed yet.'
        : 'This customer has no accepted terms on file.';
      basis = '<span class="cs-basis-off">No interest or fees.</span> ' + why + ' <button type="button" class="linkish" data-cs-terms>' + (terms.code === 'no_terms' ? 'Add terms' : 'Check terms') + '</button>';
    }
    return '<section class="case-sum">'
      + '<div class="cs-top">'
        + '<div class="cs-owing"><div class="cs-k">Total owing</div><div class="cs-big"><span>' + money(total) + '</span></div>'
          + (interest || fees ? '<div class="cs-parts"><span>Invoices <b>' + money(principal) + '</b></span>' + (interest ? '<span>Interest <b>' + money(interest) + '</b></span>' : '') + (fees ? '<span>Fees <b>' + money(fees) + '</b></span>' : '') + '</div>' : '')
          + '<div class="cs-basis">' + basis + '</div></div>'
      + '</div>'
      + '<div class="cs-facts">'
        + '<div><span class="cs-k">Overdue</span><b>' + (over.length ? money(r2(over.reduce(function(s, r){ return s + r.i.outstanding; }, 0))) : '—') + '</b><em>' + (over.length ? plural(over.length, 'invoice') + ', oldest ' + plural(oldest, 'day') : 'Nothing overdue') + '</em></div>'
        + '<div><span class="cs-k">Not due yet</span><b>' + (soon.length ? money(r2(soon.reduce(function(s, r){ return s + r.i.outstanding; }, 0))) : '—') + '</b><em>' + plural(soon.length, 'invoice') + '</em></div>'
        + '<div><span class="cs-k">Interest &amp; fees</span><b>' + money(r2(interest + fees)) + '</b><em>' + (pending ? money(pending) + ' waiting for approval' : 'Included in the total') + '</em></div>'
      + '</div>'
      + '<div class="cs-scroll"><table class="cs-t"><thead><tr><th scope="col">Invoice</th><th scope="col" class="cs-sm-hide">Due</th><th scope="col">Status</th><th scope="col" class="num cs-sm-hide">Amount</th><th scope="col" class="num cs-sm-hide">Interest &amp; fees</th><th scope="col" class="num">Owing</th></tr></thead><tbody>'
      + rows.map(function(r){ var i = r.i; return '<tr><td>' + escapeHtml(i.invoice_number || '—') + '</td><td class="cs-sm-hide">' + (i.due_date ? fmt(i.due_date) : '—') + '</td><td>' + ageTxt(i) + '</td><td class="num cs-sm-hide">' + money(i.outstanding) + '</td><td class="num cs-sm-hide">' + chTxt(r) + '</td><td class="num">' + money(r2(i.outstanding + r.applied)) + '</td></tr>'; }).join('')
      + '<tr class="tot"><td class="cs-tot-l">Total owing</td><td class="cs-sm-hide"></td><td></td><td class="num cs-sm-hide">' + money(principal) + '</td><td class="num cs-sm-hide">' + money(r2(interest + fees)) + '</td><td class="num"><span>' + money(total) + '</span></td></tr></tbody></table></div></section>';
  }
  // Next step: what the records show for this case, and the DebtJet screen that deals with it. Facts only, no advice.
  function caseNextStep(c){
    var d = c.debtor || {}, did = d.id, today = localTodayISO();
    var pending = r2((c.invoices || []).reduce(function(s, i){
      var ch = invoiceCharges({ id: i.id, case_id: c.id, debtor_id: did, issued_date: i.issued_date, due_date: i.due_date, balance: i.outstanding });
      return s + (ch.state === 'pending' ? (ch.interest || 0) + (ch.feeTotal || 0) : 0);
    }, 0));
    var over = (c.invoices || []).filter(function(i){ return i.daysOverdue > 0; });
    var notDue = (c.invoices || []).filter(function(i){ return !(i.daysOverdue > 0) && i.due_date; }).sort(function(a, b){ return a.due_date.localeCompare(b.due_date); });
    var oldest = over.reduce(function(m, i){ return Math.max(m, i.daysOverdue); }, 0);
    var m = (typeof recMatters !== 'undefined' ? recMatters : []).filter(function(x){ return x.case_id === c.id; })[0] || null;
    var last = typeof ldLastLetter !== 'undefined' ? ldLastLetter[c.id] : null;
    var n = function(k, w){ return k + ' ' + w + (k === 1 ? '' : 's'); };
    var step;
    if(caseDone(c.status)) step = { text: 'This case is marked ' + escapeHtml((STATUS_LABEL[c.status] || c.status).toLowerCase()) + '.' };
    else if(pending > 0) step = { text: '<b>' + money(pending) + '</b> of interest and fees is waiting for your approval, so it isn’t in the total yet.', btn: '<button class="btn primary" type="button" data-cs-review>Review charges</button>' };
    else if(m){
      var na = recNextAction(m, c, null);
      step = { text: 'Recovery file: <b>' + escapeHtml(REC_STATUS[m.status] || m.status) + '</b>' + (na.due ? ', next date ' + escapeHtml(fmt(na.due)) : '') + '.', btn: '<button class="btn primary" type="button" data-cs-next="recovery">Continue recovery</button>' };
    }
    else if(!over.length) step = { text: notDue.length ? 'Nothing overdue. The next invoice is due ' + escapeHtml(fmt(notDue[0].due_date)) + '.' : 'Nothing overdue.', btn: '<button class="btn" type="button" data-cs-next="statement">Send a statement</button>' };
    else if(!last) step = { text: n(over.length, 'invoice') + ' overdue, the oldest by ' + n(oldest, 'day') + '. No letter of demand recorded yet.', btn: '<button class="btn primary" type="button" data-cs-next="letter">Write a letter of demand</button>' };
    else step = { text: 'Letter of demand sent ' + escapeHtml(fmt(last)) + ' (' + n(Math.max(0, isoDiff(today, String(last).slice(0, 10))), 'day') + ' ago). ' + n(over.length, 'invoice') + ' still overdue.', btn: '<button class="btn primary" type="button" data-cs-next="recovery">Open Debt Recovery</button>' };
    var terms = did ? resolveTerms(did, null) : { ok: false };
    var person = isPerson(d);
    var facts = [
      [terms.ok, terms.ok ? 'Accepted terms on file' : 'No accepted terms on file'],
      [!!postalLines(d).length, postalLines(d).length ? 'Postal address on file' : 'No postal address'],
      [!!d.debtor_kind, d.debtor_kind ? 'Debtor type: ' + (DEBTOR_KIND_LABEL[d.debtor_kind] || d.debtor_kind) : 'Debtor type not set'],
      person ? null : [!!(d.abn && d.abr_checked_at && d.name_check === 'match'), !d.abn ? 'No ABN on file' : d.abr_checked_at ? (d.name_check === 'match' ? 'ABN checked on the register' : 'ABN checked: needs a look') : 'ABN not checked yet'],
      [!!last, last ? 'Letter of demand sent ' + fmt(last) : 'No letter of demand yet']
    ].filter(Boolean);
    return '<section class="case-next rail-sec"><h3>Next step</h3><p>' + step.text + '</p>' + (step.btn ? '<div class="case-next-act">' + step.btn + '</div>' : '')
      + '<ul class="case-facts" aria-label="Records">' + facts.map(function(f){ return '<li class="' + (f[0] ? 'ok' : 'no') + '"><span aria-hidden="true">' + (f[0] ? '✓' : '–') + '</span>' + escapeHtml(f[1]) + '</li>'; }).join('') + '</ul></section>';
  }
  async function openCase(id){
    var c = cases.filter(function(x){return x.id===id;})[0];
    if(!c) return;
    var ev = await sb.from('case_events').select('*').eq('case_id', id).order('occurred_at', { ascending: true });
    var events = ev.data || [];
    var nt = await sb.from('case_notes').select('*, invoice:invoices(invoice_number)').or('case_id.eq.'+id+(c.debtor.id ? ',debtor_id.eq.'+c.debtor.id : '')).order('occurred_at', { ascending: false });
    var notes = nt.data || [];
    var feed = await actLoad({ caseId: id, debtorId: c.debtor.id });
    var html = ''
      +'<button class="back-link" id="backToCases">← Back to Debtors &amp; Cases</button>'
      +'<div class="detail-head"><div><h2>'+escapeHtml(c.debtor.name)+' '+nameCheckBadge(c.debtor, true)+'</h2><div class="meta">'+[c.debtor.legal_name ? escapeHtml(c.debtor.legal_name) : '', isPerson(c.debtor) ? '' : 'ABN '+escapeHtml(c.debtor.abn ? fmtAbn(c.debtor.abn) : '—'), escapeHtml(c.debtor.state || ''), c.opened_at ? 'Case opened '+escapeHtml(fmt(c.opened_at)) : ''].filter(Boolean).join(' · ')+' '+pill(c.status)+'</div></div>'
        +'<div class="action-row"><button class="btn" id="openRecoveryBtn">Debt Recovery</button><button class="btn primary" data-goto="letters" data-preselect="'+c.id+'">Send letter of demand</button></div></div>'
      +'<div class="case-grid"><div class="case-main">'
      + caseSummaryHtml(c, events)
      +'<div id="casePaymentsBox"></div>'
      +'<div id="caseNotesBox"></div>'
      +'</div><aside class="case-rail" aria-label="Next step and contact">'
      + caseNextStep(c)
      +'<div id="contactCard"></div>'
      +'</aside></div>';
    document.getElementById('detailView').innerHTML = html;
    showView('detail'); setActiveNav('cases');
    ccEditing = false; ccSearch = null;
    await loadDebtorContacts(c.debtor.id);
    renderContactCard(c); wireContactCard(c);
    document.getElementById('backToCases').addEventListener('click', function(){ showView('cases'); setActiveNav('cases'); });
    var termsBtn = document.getElementById('detailView').querySelector('[data-cs-terms]');
    if(termsBtn) termsBtn.addEventListener('click', function(){ showView('interest'); setActiveNav('interest'); showChargeTab('terms'); });
    var reviewBtn = document.getElementById('detailView').querySelector('[data-cs-review]');
    if(reviewBtn) reviewBtn.addEventListener('click', function(){ showView('interest'); setActiveNav('interest'); showChargeTab('invoices'); });
    var nextBtn = document.getElementById('detailView').querySelector('[data-cs-next]');
    if(nextBtn) nextBtn.addEventListener('click', function(){
      var a = this.getAttribute('data-cs-next');
      if(a === 'letter'){ selectLetterCase(c.id); showView('letters'); setActiveNav('letters'); setLetterTab('letter'); }
      else if(a === 'recovery'){ recState.caseId = c.id; showView('recovery'); setActiveNav('recovery'); setRecTab(recBestTab(recFileOf(c.id))); }
      else if(a === 'statement'){ showView('statements'); setActiveNav('statements'); setStmtTab('contacts'); focusAccount({ type: 'debtor', id: c.debtor.id }); }
    });
    var gotoBtn = document.getElementById('detailView').querySelector('[data-goto]');
    if(gotoBtn) gotoBtn.addEventListener('click', function(){ selectLetterCase(c.id); showView('letters'); setActiveNav('letters'); });
    var openRec = document.getElementById('openRecoveryBtn');
    if(openRec) openRec.addEventListener('click', function(){ recState.caseId = c.id; showView('recovery'); setActiveNav('recovery'); });
    await caseLogLoad(c);
    caseLogMount(c, notes, feed.items);
  }

  var TITLES = {
    dashboard:['Dashboard','Overview of outstanding debt across all clients'],
    settings:['Settings','Your business details and logo, used on statements and letters'],
    cases:['Debtors & Cases','Every open and resolved recovery case'],
    detail:['Case detail','Full history for this debtor'],
    letters:['Letters of Demand','Draft, preview and send recovery correspondence'],
    recovery:['Debt Recovery','Take an unpaid debt to your state’s tribunal or court, step by step'],
    statements:['Account Statements','Compile multi-invoice statements for one or more contacts'],
    payments:['Payment details','Where and how customers pay you'],
    interest:['Interest & Fees','Rules, overdue invoices and what each will be charged'],
    portal:['Debtor Portal','Live preview of the self-service page your debtors see'],
    integrations:['Integrations','Connected accounting, email and calendar tools']
  };
  function showView(name){
    Array.prototype.forEach.call(document.querySelectorAll('.view'), function(v){ v.hidden = v.getAttribute('data-view') !== name; });
    document.getElementById('pageTitle').textContent = name === 'dashboard' ? dashTitle() : TITLES[name][0];
    document.getElementById('pageSub').textContent = name === 'dashboard' ? '' : TITLES[name][1];
    document.getElementById('sidebar').classList.remove('open');
    window.scrollTo(0,0);
    if(name === 'recovery'){ renderRecoveryCaseOptions(); selectRecoveryCase(recState.caseId); }
    if(name === 'settings') renderSettings();
    curView = name; shellRefresh();
  }
  function setActiveNav(name){ Array.prototype.forEach.call(document.querySelectorAll('.nav-btn'), function(b){ b.classList.toggle('active', b.getAttribute('data-view')===name); }); }
  Array.prototype.forEach.call(document.querySelectorAll('.nav-btn[data-view]'), function(btn){ btn.addEventListener('click', function(){ var v=this.getAttribute('data-view'); showView(v); setActiveNav(v); }); });
  document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-goto-settings]'); if(!t) return; e.preventDefault(); showView('settings'); setActiveNav('settings'); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-goto="cases"]'), function(btn){ btn.addEventListener('click', function(){ showView('cases'); setActiveNav('cases'); }); });

  /* ---------- letters ---------- */
  function textToParagraphs(t){ return escapeHtml(t||'').split(/\n{2,}/).map(function(p){ return '<p>'+p.replace(/\n/g,'<br>')+'</p>'; }).join(''); }
  async function loadNoteFlags(c){
    if(!c || !c.debtor || !c.debtor.id) return [];
    var r = await sb.from('case_notes').select('invoice_id, category, summary, promised_date, promised_amount, dispute_reason, occurred_at')
      .eq('debtor_id', c.debtor.id).order('occurred_at', { ascending: false }).limit(40);
    var notes = r.data || [], flags = [], today = new Date().toISOString().slice(0,10), recentCut = Date.now() - 45*86400000;
    var latestByInv = {}; notes.forEach(function(n){ if(n.invoice_id && !latestByInv[n.invoice_id]) latestByInv[n.invoice_id] = n; });
    var disputed = c.invoices.filter(function(i){ return latestByInv[i.id] && latestByInv[i.id].category === 'dispute'; });
    if(disputed.length) flags.push({ level:'stop', message:'Disputed by the debtor: ' + disputed.map(function(i){ var n = latestByInv[i.id]; return i.invoice_number + (n.dispute_reason ? ' ('+n.dispute_reason+')' : ''); }).join('; ') + '. Respond to the dispute before demanding payment of these invoices.' });
    var recent = notes.filter(function(n){ return new Date(n.occurred_at).getTime() > recentCut; });
    var promise = recent.filter(function(n){ return n.category === 'promise_to_pay' && n.promised_date; })[0];
    if(promise && promise.promised_date >= today) flags.push({ level:'caution', message:'Debtor promised to pay' + (promise.promised_amount ? ' '+money(promise.promised_amount) : '') + ' by ' + fmt(promise.promised_date) + '. Consider waiting until then.' });
    else if(promise) flags.push({ level:'info', message:'Debtor promised to pay by ' + fmt(promise.promised_date) + ' and has not paid.' });
    if(recent.some(function(n){ return n.category === 'payment_made'; })) flags.push({ level:'caution', message:'Debtor says they have already paid. Check bank records before sending a demand.' });
    if(recent.some(function(n){ return n.category === 'hardship'; })) flags.push({ level:'caution', message:'Debtor has raised financial hardship. Offer a payment arrangement and avoid pressure.' });
    if(recent.some(function(n){ return n.category === 'payment_plan_request'; })) flags.push({ level:'info', message:'Debtor has asked for a payment plan.' });
    return flags;
  }
  // Notices can be closed. Warnings that stop a send ('stop') come back next session; the rest stay closed
  // until their wording changes (a new bank change, a different dispute), so new situations still show.
  function flagKey(f){ var s = String(f.level) + '|' + String(f.message), h = 0; for(var i = 0; i < s.length; i++){ h = (h * 31 + s.charCodeAt(i)) | 0; } return 'f' + (h >>> 0).toString(36); }
  function flagClosed(f){ var k = flagKey(f); try { return (f.level === 'stop' ? sessionStorage : localStorage).getItem('dj.flag.' + k) === '1'; } catch(e){ return false; } }
  function renderFlags(el, flags){
    var list = (flags || []).filter(function(f){ return !flagClosed(f); });
    el.innerHTML = list.map(function(f){ return '<div class="ai-flag '+escapeHtml(f.level)+' dj-dismissable" data-flag="'+flagKey(f)+'" data-flag-level="'+escapeHtml(f.level)+'"><span>'+escapeHtml(f.message)+'</span><button type="button" class="flag-x" aria-label="Close this notice" title="'+(f.level === 'stop' ? 'Hide until you next sign in' : 'Hide this notice')+'">×</button></div>'; }).join('');
  }
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('.ai-flag.dj-dismissable > span:first-child');
    if(t && !e.target.closest('a,button')){ var f = t.parentNode; if(!f.classList.contains('stop')) f.classList.toggle('open'); return; }
    var x = e.target.closest && e.target.closest('.flag-x'); if(!x) return;
    var box = x.closest('[data-flag]'), k = box.getAttribute('data-flag');
    try { (box.getAttribute('data-flag-level') === 'stop' ? sessionStorage : localStorage).setItem('dj.flag.' + k, '1'); } catch(err){}
    box.remove();
  });
  // Calls a server function and returns its JSON even when it answers with an error status.
  async function invokeFn(name, body){
    var res = await sb.functions.invoke(name, { body: body });
    if(!res.error) return res.data || {};
    var out = { error: res.error.message };
    if(res.error.context && typeof res.error.context.json === 'function'){
      try{ var j = await res.error.context.json(); if(j) out = Object.assign(out, j); }catch(e){}
    }
    return out;
  }
