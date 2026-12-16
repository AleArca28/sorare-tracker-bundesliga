// premi.js
(() => {
// Tracker Sorare: sezione Premi (premi in denaro e carte vinte, salvati nel database del tracker)
window.trk = window.trk || {};
const ITp = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['', ' €']});
const eurP = (n) => n == null ? '—' : ITp.format(',.2f')(n) + ' €';
const premiPath = () => (window.trkChi() === 'storghy' ? 'data/storghy/premi' : 'data/premi/voci');
const COMMISSIONE = 0.05; // commissione Sorare sulle vendite (5%)
const oggiP = () => d3.timeFormat('%Y-%m-%d')(new Date());
const dataItP = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || '—'); };

dash.calc('premiView', {
  title: 'Premi con valori netti',
  description: 'Ogni premio salvato da chi è scelto (Arca o Storghy): per il denaro l\'importo, per le carte vinte il prezzo di vendita meno la commissione Sorare del 5%.',
  inputs: ['premi', 'premiS'],
  fn: (premiArca, premiStorghy) => {
    const premi = dash.params().chi === 'storghy' ? premiStorghy : premiArca;
    const COMM = 0.05;
    const n = (x) => x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x);
    return premi.map((r) => {
      const cash = r.Tipo === 'cash';
      const lordo = cash ? null : n(r.PrezzoVendita);
      const netto = lordo == null ? null : Math.round(lordo * (1 - COMM) * 100) / 100;
      const importo = cash ? n(r.Importo) : null;
      return {id: r.id, Tipo: cash ? 'cash' : 'carta', Data: r.Data || '', Descrizione: r.Descrizione || '', Importo: importo,
        Nome: r.Nome || '', Lordo: lordo, Netto: netto, DataVendita: r.DataVendita || '', Venduta: !cash && lordo != null,
        Valore: cash ? importo : netto};
    });
  }
});

dash.calc('premiTot', {
  title: 'Totale premi',
  description: 'Somma dei premi in denaro, delle carte vinte e vendute (al netto del 5%) e totale complessivo.',
  inputs: ['premiView'],
  fn: (premiView) => {
    const cash = premiView.filter((r) => r.Tipo === 'cash');
    const carte = premiView.filter((r) => r.Tipo === 'carta');
    const s = (rows) => Math.round(d3.sum(rows, (r) => r.Valore || 0) * 100) / 100;
    return [{Cash: s(cash), Carte: s(carte), Totale: s(premiView), NCash: cash.length, NCarte: carte.length}];
  }
});

let dbPp = null;
async function salvaP(fn) {
  let ok = true;
  try { dbPp = dbPp || claude.use('db'); const db = await dbPp; if (!db) throw new Error('db'); await fn(db); } catch (e) { ok = false; }
  document.querySelectorAll('#premiAvviso').forEach((p) => { p.hidden = ok; });
  return ok;
}

// ---------- Modulo "Aggiungi premio" ----------
function tipoScelto() { const t = document.getElementById('pTipo'); return t && t.value === 'carta' ? 'carta' : 'cash'; }
function aggiornaTipo() {
  const t = tipoScelto();
  document.querySelectorAll('#gruppoCash').forEach((g) => { g.hidden = t !== 'cash'; });
  document.querySelectorAll('#gruppoCarta').forEach((g) => { g.hidden = t !== 'carta'; });
  document.querySelectorAll('#pImporto').forEach((i) => { i.required = t === 'cash'; });
  document.querySelectorAll('#pNome').forEach((i) => { i.required = t === 'carta'; });
  dash.draw('pNetto');
}
document.querySelectorAll('#pData, #pDataVendita').forEach((d) => { d.value = oggiP(); });
document.querySelectorAll('#pTipo').forEach((s) => s.addEventListener('change', aggiornaTipo));
document.querySelectorAll('#pPrezzo').forEach((s) => s.addEventListener('input', () => dash.draw('pNetto')));
document.querySelectorAll('#btnPremio').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#formPremio').forEach((f) => { f.hidden = !f.hidden; });
  aggiornaTipo();
}));
document.querySelectorAll('#pAnnulla').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#formPremio').forEach((f) => { f.hidden = true; });
}));

dash.draw('pGiocatori', (dl) => {
  const g = dash.data('mercato');
  const nomi = g.status === 'ok' ? [...new Set(g.data.map((r) => String(r.Giocatore).replace(/\s*\(.*\)\s*$/, '').trim()))].sort((a, b) => a.localeCompare(b, 'it')) : [];
  dl.replaceChildren(...nomi.map((n) => { const o = document.createElement('option'); o.value = n; return o; }));
});

dash.draw('pNetto', (el) => {
  const pr = document.getElementById('pPrezzo');
  const v = pr ? Number(String(pr.value).replace(',', '.')) : NaN;
  if (tipoScelto() !== 'carta') { el.textContent = 'I premi in denaro si registrano per intero.'; return; }
  if (!pr || pr.value === '' || !(v >= 0)) { el.textContent = 'La vendita si registra al netto della commissione Sorare del 5%. Lascia vuoto il prezzo se non l\'hai ancora venduta.'; return; }
  const b = document.createElement('b'); b.textContent = eurP(Math.round(v * (1 - COMMISSIONE) * 100) / 100);
  el.replaceChildren('Verrà registrato al netto del 5%: ', b);
});

document.querySelectorAll('#formPremio').forEach((f) => f.addEventListener('submit', async (e) => {
  e.preventDefault();
  const val = (id) => { const x = f.querySelector('#' + id); return x ? x.value : ''; };
  const num = (s) => Number(String(s).replace(',', '.'));
  let riga;
  if (tipoScelto() === 'cash') {
    const imp = num(val('pImporto'));
    if (val('pImporto') === '' || !(imp >= 0)) { document.querySelectorAll('#premiAvviso').forEach((p) => { p.hidden = false; }); return; }
    riga = {Tipo: 'cash', Importo: Math.round(imp * 100) / 100, Data: val('pData') || oggiP(), Descrizione: val('pDescrizione').trim()};
  } else {
    const nome = val('pNome').trim();
    const pr = val('pPrezzo');
    if (!nome || (pr !== '' && !(num(pr) >= 0))) { document.querySelectorAll('#premiAvviso').forEach((p) => { p.hidden = false; }); return; }
    riga = {Tipo: 'carta', Nome: nome, Descrizione: val('pDescrizioneCarta').trim(), Data: val('pDataVendita') || oggiP(),
      PrezzoVendita: pr === '' ? null : Math.round(num(pr) * 100) / 100, DataVendita: pr === '' ? null : (val('pDataVendita') || oggiP())};
  }
  const ok = await salvaP((db) => db.collection(premiPath()).add(riga));
  if (ok) {
    f.hidden = true;
    f.querySelectorAll('#pImporto, #pDescrizione, #pNome, #pPrezzo, #pDescrizioneCarta').forEach((i) => { i.value = ''; });
    f.querySelectorAll('#pData, #pDataVendita').forEach((d) => { d.value = oggiP(); });
    dash.draw('pNetto');
  }
}));

// ---------- Tabelle ----------
function cellaP(tr, testo, cls) { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = testo; tr.append(td); return td; }
function rigaVuota(tb, n, testo, cls) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = n; td.className = cls || 'vuoto'; td.textContent = testo; tr.append(td); tb.replaceChildren(tr); }
function btnP(testo, cls, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn piccolo ' + (cls || ''); b.textContent = testo; b.addEventListener('click', fn); return b; }
function ridisegnaPremi() { dash.draw('premiCash'); dash.draw('premiCarte'); }
function azioniPremio(td, r) {
  td.className = 'azioni';
  if (trk.premioVendo === r.id) {
    const inp = document.createElement('input'); inp.type = 'number'; inp.step = '0.01'; inp.min = '0'; inp.placeholder = 'Prezzo €'; inp.setAttribute('aria-label', 'Prezzo di vendita');
    const dv = document.createElement('input'); dv.type = 'date'; dv.className = 'campoData'; dv.min = '2020-01-01'; dv.max = oggiP(); dv.value = oggiP(); dv.setAttribute('aria-label', 'Data di vendita'); dv.style.marginRight = '4px';
    const conferma = async () => {
      const v = Number(String(inp.value).replace(',', '.'));
      if (inp.value === '' || !(v >= 0)) { inp.focus(); return; }
      const dataV = dv.value && dv.validity.valid ? dv.value : oggiP();
      const ok = await salvaP((db) => db.doc(premiPath() + '/' + r.id).update({PrezzoVendita: Math.round(v * 100) / 100, DataVendita: dataV}));
      if (ok) { trk.premioVendo = null; ridisegnaPremi(); }
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); conferma(); } });
    td.append(inp, dv, btnP('Conferma', 'vendi', conferma), ' ', btnP('Annulla', '', () => { trk.premioVendo = null; ridisegnaPremi(); }));
    setTimeout(() => inp.focus(), 0);
  } else if (trk.premioElimina === r.id) {
    td.append('Eliminare? ', btnP('Sì', '', async () => { const ok = await salvaP((db) => db.doc(premiPath() + '/' + r.id).delete()); if (ok) trk.premioElimina = null; }), ' ', btnP('No', '', () => { trk.premioElimina = null; ridisegnaPremi(); }));
  } else {
    if (r.Tipo === 'carta' && !r.Venduta) td.append(btnP('Vendi', 'vendi', () => { trk.premioVendo = r.id; trk.premioElimina = null; ridisegnaPremi(); }), ' ');
    const x = btnP('×', 'x', () => { trk.premioElimina = r.id; trk.premioVendo = null; ridisegnaPremi(); });
    x.setAttribute('aria-label', 'Elimina premio'); td.append(x);
  }
}

dash.draw('premiCash', (tb) => {
  const g = dash.data('premiView');
  if (g.status === 'loading') { tb.replaceChildren(); return; }
  if (g.status === 'error') { rigaVuota(tb, 4, 'I premi non si sono caricati.', 'errore'); return; }
  if (g.status !== 'ok' || !Array.isArray(g.data)) { tb.replaceChildren(); return; }
  const rows = g.data.filter((r) => r.Tipo === 'cash').sort((a, b) => String(b.Data).localeCompare(String(a.Data)));
  if (!rows.length) { rigaVuota(tb, 4, 'Nessun premio in denaro: usa «+ Aggiungi premio».'); return; }
  tb.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
    cellaP(tr, dataItP(r.Data)); cellaP(tr, r.Descrizione || '—'); cellaP(tr, eurP(r.Importo), 'n forte');
    azioniPremio(cellaP(tr, ''), r);
    return tr;
  }));
});

dash.draw('premiCarte', (tb) => {
  const g = dash.data('premiView');
  if (g.status === 'loading') { tb.replaceChildren(); return; }
  if (g.status === 'error') { rigaVuota(tb, 6, 'I premi non si sono caricati.', 'errore'); return; }
  if (g.status !== 'ok' || !Array.isArray(g.data)) { tb.replaceChildren(); return; }
  const rows = g.data.filter((r) => r.Tipo === 'carta').sort((a, b) => String(b.DataVendita || b.Data).localeCompare(String(a.DataVendita || a.Data)));
  if (!rows.length) { rigaVuota(tb, 6, 'Nessuna carta vinta: usa «+ Aggiungi premio».'); return; }
  tb.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
    cellaP(tr, r.Nome, 'forte'); cellaP(tr, r.Descrizione || '—');
    if (r.Venduta) {
      cellaP(tr, dataItP(r.DataVendita)); cellaP(tr, eurP(r.Lordo), 'n'); cellaP(tr, eurP(r.Netto), 'n forte');
    } else {
      cellaP(tr, '—'); const td = cellaP(tr, 'da vendere', 'n daVendere'); td.colSpan = 2;
    }
    azioniPremio(cellaP(tr, ''), r);
    return tr;
  }));
});

function totale(name, field, fmt) {
  dash.draw(name, (el) => {
    const g = dash.data('premiTot');
    if (g.status !== 'ok' || !Array.isArray(g.data) || !g.data[0]) { el.textContent = '—'; return; }
    el.textContent = fmt(g.data[0][field]);
  });
}
totale('totCash', 'Cash', eurP);
totale('totCarte', 'Carte', eurP);
totale('totPremi', 'Totale', eurP);
totale('nCash', 'NCash', (n) => '· ' + (n === 1 ? '1 premio' : n + ' premi'));
totale('nCarte', 'NCarte', (n) => '· ' + (n === 1 ? '1 carta' : n + ' carte'));
})();
