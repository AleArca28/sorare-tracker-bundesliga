// roster.js
(() => {
// Tracker Sorare: sezione Roster (carte comprate e vendute, salvate nel database del tracker)
window.trk = window.trk || {};
const IT = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['', ' €']});
const eur = (n) => n == null ? '—' : IT.format(',.2f')(n) + ' €';
function cella(tr, testo, cls) { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = testo; tr.append(td); return td; }
function rigaErrore(tb, n, testo) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = n; td.className = 'errore'; td.textContent = testo; tr.append(td); tb.replaceChildren(tr); }
dash.calc('rosterView', {
  title: 'Roster con prezzi attuali',
  description: 'Le carte salvate nel roster di chi è scelto (Arca o Storghy), ciascuna con il prezzo attuale preso dai prezzi giocatori (in-season o Classic secondo la versione) e, per le vendute, il prezzo di vendita al netto della commissione Sorare del 5% e la differenza tra vendita netta e acquisto.',
  inputs: ['roster', 'rosterS', 'mercato'],
  fn: (rosterArca, rosterStorghy, mercato) => {
    const roster = dash.params().chi === 'storghy' ? rosterStorghy : rosterArca;
    const m = new Map(mercato.map((r) => [r.Giocatore, r]));
    const n = (x) => x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x);
    return roster.map((r) => {
      const x = m.get(r.Giocatore);
      const att = x ? (r.Versione === 'Classic' ? x.Classic : x.MigliorInSeason) : null;
      const COMM = 0.05; // commissione Sorare sulle vendite
      const acq = n(r.PrezzoAcquisto), lordo = n(r.PrezzoVendita);
      const ven = lordo == null ? null : Math.round(lordo * (1 - COMM) * 100) / 100;
      return {id: r.id, Giocatore: r.Giocatore || '', Nome: r.Nome || '', Squadra: r.Squadra || '', Ruolo: r.Ruolo || '', Versione: r.Versione || '',
        PrezzoAcquisto: acq, PrezzoAttuale: att, Venduta: !!r.Venduta, PrezzoVendita: ven, PrezzoVenditaLordo: lordo,
        Differenza: ven != null && acq != null ? Math.round((ven - acq) * 100) / 100 : null,
        DataAcquisto: r.DataAcquisto || '', DataVendita: r.DataVendita || ''};
    });
  }
});

// ---------- Roster ----------
const rosterPath = () => (window.trkChi() === 'storghy' ? 'data/storghy/carte' : 'data/roster/carte');
const oggi = () => d3.timeFormat('%Y-%m-%d')(new Date());
const dataIt = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || '—'); };
let dbP = null;
async function salva(fn) {
  let ok = true;
  try { dbP = dbP || claude.use('db'); const db = await dbP; if (!db) throw new Error('db'); await fn(db); } catch (e) { ok = false; }
  document.querySelectorAll('#rosterAvviso').forEach((p) => { p.hidden = ok; });
  return ok;
}
document.querySelectorAll('#fData').forEach((d) => { d.value = oggi(); });
document.querySelectorAll('#btnAggiungi').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#formAggiungi').forEach((f) => { f.hidden = !f.hidden; });
}));
document.querySelectorAll('#fAnnulla').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#formAggiungi').forEach((f) => { f.hidden = true; });
}));
document.querySelectorAll('#fVersione').forEach((s) => s.addEventListener('change', () => dash.draw('fAttuale')));

function trovaCarta(giocatore) {
  const g = dash.data('mercato');
  return g.status === 'ok' ? g.data.find((r) => r.Giocatore === giocatore) : null;
}
const nomePulito = (s) => String(s || '').replace(/\s*\(.*\)\s*$/, '').trim();

dash.draw('fGiocatore', (sel) => {
  const g = dash.data('mercato');
  const cur = sel.value;
  const nomiR = {POR: 'Portieri', DIF: 'Difensori', CEN: 'Centrocampisti', ATT: 'Attaccanti'};
  const rows = g.status === 'ok' ? g.data.slice() : [];
  const gruppi = Object.keys(nomiR).map((k) => {
    const og = document.createElement('optgroup'); og.label = nomiR[k];
    rows.filter((r) => r.Ruolo === k).sort((a, b) => a.Cognome.localeCompare(b.Cognome, 'it')).forEach((r) => {
      og.append(new Option(r.Cognome + ' (' + nomePulito(r.Giocatore) + ') · ' + r.Club + ' · ' + r.Ruolo, r.Giocatore));
    });
    return og;
  });
  sel.replaceChildren(new Option('Scegli il giocatore…', ''), ...gruppi);
  if (cur && rows.some((r) => r.Giocatore === cur)) sel.value = cur;
  sel.onchange = () => dash.draw('fAttuale');
});

dash.draw('fAttuale', (el) => {
  const sel = document.getElementById('fGiocatore');
  const ver = document.getElementById('fVersione');
  const c = sel && sel.value ? trovaCarta(sel.value) : null;
  if (!c) { el.textContent = 'Scegli un giocatore per vedere il prezzo attuale.'; delete el.dataset.source; return; }
  const classic = ver && ver.value === 'Classic';
  const campo = classic ? 'Classic' : 'MigliorInSeason';
  const b = document.createElement('b'); b.textContent = eur(c[campo]);
  b.dataset.source = 'mercato'; b.dataset.field = campo; b.dataset.where = 'Giocatore=' + encodeURIComponent(c.Giocatore);
  el.replaceChildren('Prezzo attuale ' + (classic ? 'Classic' : 'in-season') + ': ', b, c[campo] != null ? ' · se lasci vuoto il prezzo d\'acquisto, salvo questo' : ' · nessun prezzo di mercato: inserisci tu il prezzo d\'acquisto');
});

document.querySelectorAll('#formAggiungi').forEach((f) => f.addEventListener('submit', async (e) => {
  e.preventDefault();
  const sel = f.querySelector('#fGiocatore'), ver = f.querySelector('#fVersione'), pr = f.querySelector('#fPrezzo'), dt = f.querySelector('#fData');
  const c = trovaCarta(sel.value);
  const versione = ver.value === 'Classic' ? 'Classic' : 'In-season';
  // Prezzo vuoto: si usa il prezzo di mercato più basso del momento (in-season o Classic secondo la versione)
  const vMin = c ? (versione === 'Classic' ? c.Classic : c.MigliorInSeason) : null;
  const mercatoMin = vMin == null || vMin === '' ? NaN : Number(vMin);
  const prezzo = String(pr.value).trim() === '' ? mercatoMin : Number(String(pr.value).replace(',', '.'));
  if (!c || !Number.isFinite(prezzo) || !(prezzo >= 0)) { document.querySelectorAll('#rosterAvviso').forEach((p) => { p.hidden = false; }); return; }
  const ruolo = versione === 'Classic' ? (c.PosClassic || c.Ruolo) : (c.PosCarta || c.Ruolo);
  const riga = {Giocatore: c.Giocatore, Nome: nomePulito(c.Giocatore), Squadra: c.Club, Ruolo: ruolo, Versione: versione,
    PrezzoAcquisto: Math.round(prezzo * 100) / 100, DataAcquisto: dt.value || oggi(), Venduta: false, PrezzoVendita: null, DataVendita: null};
  const ok = await salva((db) => db.collection(rosterPath()).add(riga));
  if (ok) { f.hidden = true; pr.value = ''; sel.value = ''; dt.value = oggi(); dash.draw('fAttuale'); }
}));

function bottone(testo, cls, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn piccolo ' + (cls || ''); b.textContent = testo; b.addEventListener('click', fn); return b; }
function badgeRuolo(td, r) { td.textContent = ''; const sp = document.createElement('span'); sp.className = 'ruolo'; sp.textContent = r || '—'; td.append(sp); }
function azioniRiga(td, r, venduta) {
  td.className = 'azioni';
  if (trk.vendendo === r.id && !venduta) {
    const inp = document.createElement('input'); inp.type = 'number'; inp.step = '0.01'; inp.min = '0'; inp.placeholder = 'Prezzo €'; inp.setAttribute('aria-label', 'Prezzo di vendita');
    const dv = document.createElement('input'); dv.type = 'date'; dv.className = 'campoData'; dv.min = '2020-01-01'; dv.max = oggi(); dv.value = oggi(); dv.setAttribute('aria-label', 'Data di vendita'); dv.style.marginRight = '4px';
    const conferma = async () => {
      const v = Number(String(inp.value).replace(',', '.'));
      if (inp.value === '' || !(v >= 0)) { inp.focus(); return; }
      const dataV = dv.value && dv.validity.valid ? dv.value : oggi();
      const ok = await salva((db) => db.doc(rosterPath() + '/' + r.id).update({Venduta: true, PrezzoVendita: Math.round(v * 100) / 100, DataVendita: dataV}));
      if (ok) { trk.vendendo = null; dash.draw('roster' + r.Ruolo); }
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); conferma(); } });
    dv.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); conferma(); } });
    td.append(inp, dv, bottone('Conferma', 'vendi', conferma), ' ', bottone('Annulla', '', () => { trk.vendendo = null; ridisegnaRoster(); }));
    setTimeout(() => inp.focus(), 0);
  } else if (trk.elimina === r.id) {
    td.append('Eliminare? ', bottone('Sì', '', async () => { const ok = await salva((db) => db.doc(rosterPath() + '/' + r.id).delete()); if (ok) { trk.elimina = null; } }), ' ', bottone('No', '', () => { trk.elimina = null; ridisegnaRoster(); }));
  } else {
    if (!venduta) td.append(bottone('Vendi', 'vendi', () => { trk.vendendo = r.id; trk.elimina = null; ridisegnaRoster(); }), ' ');
    td.append(bottone('×', 'x', () => { trk.elimina = r.id; trk.vendendo = null; ridisegnaRoster(); }));
    td.lastChild.setAttribute('aria-label', 'Elimina ' + r.Nome);
  }
}
function cellaData(tr, r, campo) {
  campo = campo || 'DataAcquisto';
  const chiave = r.id + ':' + campo;
  const td = cella(tr, '');
  if (trk.dataEdit === chiave) {
    const inp = document.createElement('input'); inp.type = 'date'; inp.className = 'campoData';
    inp.min = '2020-01-01'; inp.max = oggi(); inp.value = r[campo] || ''; inp.setAttribute('aria-label', campo === 'DataVendita' ? 'Data di vendita' : 'Data d\'acquisto');
    const salvaData = async () => {
      if (!inp.value || !inp.validity.valid) return;
      const ok = await salva((db) => db.doc(rosterPath() + '/' + r.id).update({[campo]: inp.value}));
      if (ok) { trk.dataEdit = null; ridisegnaRoster(); }
    };
    inp.addEventListener('change', salvaData);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); salvaData(); } if (e.key === 'Escape') { trk.dataEdit = null; ridisegnaRoster(); } });
    td.append(inp, ' ', bottone('Annulla', '', () => { trk.dataEdit = null; ridisegnaRoster(); }));
    setTimeout(() => inp.focus(), 0);
  } else {
    const b = bottone(r[campo] ? dataIt(r[campo]) : '+ data', 'data' + (r[campo] ? '' : ' manca'), () => { trk.dataEdit = chiave; trk.vendendo = null; trk.elimina = null; ridisegnaRoster(); });
    b.title = campo === 'DataVendita' ? 'Modifica la data di vendita' : 'Modifica la data d\'acquisto';
    td.append(b);
  }
  return td;
}
function ridisegnaRoster() { ['POR', 'DIF', 'CEN', 'ATT', 'VEN'].forEach((k) => dash.draw('roster' + k)); }

function rosterBox(ruolo) {
  dash.draw('roster' + ruolo, (tb) => {
    const g = dash.data('rosterView');
    if (g.status === 'loading') { tb.replaceChildren(); return; }
    if (g.status === 'error') { rigaErrore(tb, 7, 'Il roster non si è caricato.'); return; }
    if (g.status !== 'ok' || !Array.isArray(g.data)) { tb.replaceChildren(); return; }
    const rows = g.data.filter((r) => !r.Venduta && r.Ruolo === ruolo).sort((a, b) => a.Nome.localeCompare(b.Nome, 'it'));
    if (!rows.length) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 8; td.className = 'vuoto'; td.textContent = 'Nessuna carta: usa «+ Aggiungi giocatore».'; tr.append(td); tb.replaceChildren(tr); return; }
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
      cella(tr, r.Nome, 'forte'); cella(tr, r.Squadra); badgeRuolo(cella(tr, ''), r.Ruolo); cella(tr, r.Versione); cellaData(tr, r);
      cella(tr, eur(r.PrezzoAcquisto), 'n');
      const ta = cella(tr, eur(r.PrezzoAttuale), 'n forte');
      if (r.PrezzoAttuale != null && r.PrezzoAcquisto != null) { if (r.PrezzoAttuale > r.PrezzoAcquisto) ta.classList.add('su'); else if (r.PrezzoAttuale < r.PrezzoAcquisto) ta.classList.add('giu'); }
      azioniRiga(cella(tr, ''), r, false);
      return tr;
    }));
  });
  dash.draw('conta' + ruolo, (el) => {
    const g = dash.data('rosterView');
    if (g.status !== 'ok' || !Array.isArray(g.data)) { el.textContent = '—'; return; }
    const n = g.data.filter((r) => !r.Venduta && r.Ruolo === ruolo).length;
    el.textContent = '· ' + (n === 1 ? '1 carta' : n + ' carte');
  });
}
['POR', 'DIF', 'CEN', 'ATT'].forEach(rosterBox);

dash.draw('rosterVEN', (tb) => {
  const g = dash.data('rosterView');
  if (g.status === 'loading') { tb.replaceChildren(); return; }
  if (g.status === 'error') { rigaErrore(tb, 9, 'Il roster non si è caricato.'); return; }
  if (g.status !== 'ok' || !Array.isArray(g.data)) { tb.replaceChildren(); return; }
  const rows = g.data.filter((r) => r.Venduta).sort((a, b) => String(b.DataVendita).localeCompare(String(a.DataVendita)));
  if (!rows.length) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 10; td.className = 'vuoto'; td.textContent = 'Nessuna carta venduta.'; tr.append(td); tb.replaceChildren(tr); return; }
  tb.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
    cella(tr, r.Nome, 'forte'); cella(tr, r.Squadra); badgeRuolo(cella(tr, ''), r.Ruolo); cella(tr, r.Versione); cellaData(tr, r);
    cella(tr, eur(r.PrezzoAcquisto), 'n'); const tv = cella(tr, eur(r.PrezzoVendita), 'n'); if (r.PrezzoVenditaLordo != null) tv.title = 'Prezzo inserito ' + eur(r.PrezzoVenditaLordo) + ', meno il 5% di commissione Sorare';
    const td = cella(tr, r.Differenza == null ? '—' : eur(r.Differenza), 'n forte');
    if (r.Differenza > 0) td.classList.add('su'); else if (r.Differenza < 0) td.classList.add('giu');
    cellaData(tr, r, 'DataVendita');
    azioniRiga(cella(tr, ''), r, true);
    return tr;
  }));
});
dash.draw('contaVEN', (el) => {
  const g = dash.data('rosterView');
  if (g.status !== 'ok' || !Array.isArray(g.data)) { el.textContent = '—'; return; }
  const n = g.data.filter((r) => r.Venduta).length;
  el.textContent = '· ' + (n === 1 ? '1 carta' : n + ' carte');
});
})();
