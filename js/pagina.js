// Disegno della pagina: classifica, sezioni, power ranking, calendario, top carte
(() => {
window.trk = window.trk || {topRuolo: '', topSquadra: '', topOrd: 'ruolo', vendendo: null, elimina: null};
const IT = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['', ' €']});
const eur = (n) => n == null ? '—' : IT.format(',.2f')(n) + ' €';
const dec = (n, d) => n == null ? '—' : IT.format(',.' + d + 'f')(n);
const segno = (n) => n == null ? '—' : (n > 0 ? '+' : '') + dec(n, 0);

// Zone della classifica (colori)
const ZONE = {cl: dash.colors[0], el: dash.colors[1], co: dash.colors[2], pl: 'var(--color-warn)', re: 'var(--color-bad)'};
const zona = (p) => p == null ? null : p <= 4 ? 'cl' : p === 5 ? 'el' : p === 6 ? 'co' : p === 16 ? 'pl' : p >= 17 ? 're' : null;
Object.entries(ZONE).forEach(([k, c]) => document.querySelectorAll('.sw.zona-' + k).forEach((s) => { s.style.background = c; }));

function stato(el, ids) {
  const st = ids.map((id) => dash.data(id).status);
  if (st.includes('loading')) return 'loading';
  el.classList.remove('dash-skeleton');
  if (st.includes('error')) return 'error';
  if (st.some((s) => s !== 'ok')) return 'wait';
  return 'ok';
}
function errore(el, testo) { const p = document.createElement('p'); p.className = 'errore'; p.textContent = testo; el.replaceChildren(p); }
function cella(tr, testo, cls) { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = testo; tr.append(td); return td; }
function rigaErrore(tb, n, testo) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = n; td.className = 'errore'; td.textContent = testo; tr.append(td); tb.replaceChildren(tr); }
function forma(td, s) {
  td.textContent = '';
  const box = document.createElement('span'); box.className = 'forma';
  String(s || '').split(/\s+/).filter(Boolean).forEach((x) => { const i = document.createElement('i'); i.className = x; i.textContent = x; box.append(i); });
  td.append(box);
}

function semplice(name, id, field, fmt) {
  dash.draw(name, (el) => {
    const s = stato(el, [id]);
    if (s !== 'ok') { el.textContent = '—'; return; }
    const d = dash.data(id).data;
    const r = Array.isArray(d) ? d[0] : null;
    el.textContent = r && r[field] != null && r[field] !== '' ? fmt(r[field]) : '—';
  });
}
semplice('giornate', 'classifica', 'Giornate', (x) => String(x));
semplice('ril', 'mercato', 'Rilevamento', (x) => x);

// ---------- Sezioni (barra) ----------
// Barra principale: Power ranking, Top carte, Arca, Storghy. Arca e Storghy aprono lo stesso percorso
// (Roster, Premi, ROI) con i dati di uno o dell'altro: la scelta è il filtro «chi» della pagina.
const MAIN = [['tasto-power', 'sezione-power'], ['tasto-top', 'sezione-top'], ['tasto-arca', 'percorso'], ['tasto-storghy', 'percorso']];
const SUB = [['tasto-roster', 'sezione-roster'], ['tasto-premi', 'sezione-premi'], ['tasto-roi', 'sezione-roi']];
const PANNELLI = ['sezione-power', 'sezione-top', 'percorso'];
trk.sub = trk.sub || 'sezione-roster';
function apriSub(panelId) {
  trk.sub = panelId;
  SUB.forEach(([b, p]) => {
    document.querySelectorAll('#' + b).forEach((el) => el.setAttribute('aria-selected', p === panelId ? 'true' : 'false'));
    document.querySelectorAll('#' + p).forEach((el) => { el.hidden = p !== panelId; });
  });
}
function apri(tabId, link) {
  const m = MAIN.find(([b]) => b === tabId) || MAIN[0];
  MAIN.forEach(([b]) => document.querySelectorAll('#' + b).forEach((el) => el.setAttribute('aria-selected', b === m[0] ? 'true' : 'false')));
  PANNELLI.forEach((p) => document.querySelectorAll('#' + p).forEach((el) => { el.hidden = p !== m[1]; }));
  const chi = m[0] === 'tasto-storghy' ? 'storghy' : m[0] === 'tasto-arca' ? 'arca' : null;
  if (chi) {
    document.querySelectorAll('.nome-arca').forEach((el) => { el.hidden = chi !== 'arca'; });
    document.querySelectorAll('.nome-storghy').forEach((el) => { el.hidden = chi !== 'storghy'; });
    if (trkChi() !== chi) { trk.vendendo = trk.elimina = trk.dataEdit = trk.premioVendo = trk.premioElimina = null; dash.setParams({chi}); }
    apriSub(trk.sub);
  }
  if (link) dash.setLink(m[0]);
}
MAIN.forEach(([b]) => document.querySelectorAll('#' + b).forEach((el) => el.addEventListener('click', () => apri(b, true))));
SUB.forEach(([b, p]) => document.querySelectorAll('#' + b).forEach((el) => el.addEventListener('click', () => apriSub(p))));
(() => {
  const h = (location.hash || '').slice(1);
  if (!h) return;
  if (MAIN.some(([b]) => b === h)) { apri(h, false); return; }
  const t = document.getElementById(h);
  if (!t) return;
  const sub = SUB.find(([b, p]) => b === h || p === h || (t.closest && t.closest('#' + p)));
  if (sub) { trk.sub = sub[1]; apri(trkChi() === 'storghy' ? 'tasto-storghy' : 'tasto-arca', false); return; }
  const sec = MAIN.find(([b, p]) => p === h || (t.closest && t.closest('#' + p)));
  if (sec) apri(sec[0], false);
})();
const TUTTI = PANNELLI.concat(SUB.map(([, p]) => p));
let primaStampa = null;
window.addEventListener('beforeprint', () => { if (primaStampa == null) primaStampa = TUTTI.map((p) => document.getElementById(p)?.hidden); TUTTI.forEach((p) => document.querySelectorAll('#' + p).forEach((el) => { el.hidden = false; })); });
window.addEventListener('afterprint', () => { if (primaStampa) TUTTI.forEach((p, i) => document.querySelectorAll('#' + p).forEach((el) => { el.hidden = !!primaStampa[i]; })); primaStampa = null; });

// ---------- Classifica ----------
dash.draw('tabClassifica', (tb) => {
  const g = dash.data('classifica');
  if (g.status === 'loading') { tb.replaceChildren(); return; }
  if (g.status === 'error') { rigaErrore(tb, 10, 'La classifica non si è caricata.'); return; }
  if (g.status !== 'ok') { tb.replaceChildren(); return; }
  tb.replaceChildren(...g.data.map((r) => {
    const tr = document.createElement('tr');
    const tdp = cella(tr, dec(r.Pos, 0), 'n pos');
    const z = zona(r.Pos); if (z) tdp.style.borderLeftColor = ZONE[z];
    cella(tr, r.Squadra, 'squadra'); cella(tr, dec(r.Pt, 0), 'n forte'); cella(tr, dec(r.G, 0), 'n');
    cella(tr, dec(r.GF, 0), 'n'); cella(tr, dec(r.GS, 0), 'n'); cella(tr, segno(r.DR), 'n');
    cella(tr, dec(r.PtCasa, 0), 'n'); cella(tr, dec(r.PtTrasf, 0), 'n');
    forma(cella(tr, ''), r.Ultime5);
    return tr;
  }));
});

// ---------- Power ranking ----------
dash.draw('tabPower', (tb) => {
  const g = dash.data('power');
  if (g.status === 'loading') { tb.replaceChildren(); return; }
  if (g.status === 'error') { rigaErrore(tb, 9, 'Il power ranking non si è caricato.'); return; }
  if (g.status !== 'ok') { tb.replaceChildren(); return; }
  tb.replaceChildren(...g.data.map((r, i) => {
    const tr = document.createElement('tr');
    cella(tr, dec(r.Pos, 0), 'n forte'); cella(tr, r.Squadra, 'forte');
    const d = r.Prec != null && r.Pos != null ? r.Prec - r.Pos : null;
    const tv = cella(tr, d == null ? '—' : d > 0 ? '▲ ' + d : d < 0 ? '▼ ' + (-d) : '=', 'n ' + (d > 0 ? 'var-su' : d < 0 ? 'var-giu' : 'var-pari'));
    if (d != null) tv.title = d === 0 ? 'Stessa posizione dell\'aggiornamento precedente' : 'Prima era ' + r.Prec + '°';
    cella(tr, dec(r.Pt, 0), 'n'); cella(tr, r.Gol, 'n');
    cella(tr, segno(r.DR), 'n'); forma(cella(tr, ''), r.Ultime5);
    let xp = r.PuntiAttesi;
    if (xp == null) { const pg = dash.data('partite'), cl = dash.data('classifica'); if (pg.status === 'ok' && cl.status === 'ok') { const gi = window.trkGiocate(cl.data); xp = d3.sum(pg.data.filter((m) => m.Squadra === r.Squadra && m.Giornata > gi), (m) => m.PuntiAttesi || 0) || null; } }
    const tx = cella(tr, dec(xp, 1), 'n forte');
    if (r.PuntiAttesi != null) { tx.dataset.source = 'power'; tx.dataset.field = 'PuntiAttesi'; tx.dataset.row = i; }
    cella(tr, r.Nota, 'nota');
    return tr;
  }));
});

// ---------- Date delle giornate ----------
const pezzi = (s) => String(s || '').split('-');
const primoGiorno = (r) => { if (!r || !r.Dal) return ''; const [, m, d] = pezzi(r.Dal); return d + '/' + m; };
const intervallo = (r) => {
  if (!r || !r.Dal) return '—';
  const [y1, m1, d1] = pezzi(r.Dal), [y2, m2, d2] = pezzi(r.Al || r.Dal);
  if (r.Dal === (r.Al || r.Dal)) return d1 + '/' + m1 + '/' + y1;
  if (m1 === m2 && y1 === y2) return d1 + '–' + d2 + '/' + m1 + '/' + y1;
  return d1 + '/' + m1 + (y1 !== y2 ? '/' + y1 : '') + '–' + d2 + '/' + m2 + '/' + y2;
};
const dataLunga = (s) => { const [y, m, d] = pezzi(s); return s ? d + '/' + m + '/' + y : '—'; };

dash.draw('dateGiornate', (el) => {
  const g = dash.data('giornate');
  if (g.status !== 'ok' || !Array.isArray(g.data)) { el.textContent = '—'; return; }
  const L = limiti();
  el.replaceChildren(...g.data.map((r, i) => {
    const c = document.createElement('span');
    c.className = 'gd' + (L && r.Giornata >= L.da && r.Giornata <= L.a ? ' attiva' : '');
    const b = document.createElement('b'); b.textContent = 'G' + r.Giornata;
    const t = document.createElement('span'); t.textContent = ' ' + intervallo(r);
    t.dataset.source = 'giornate'; t.dataset.field = 'Dal'; t.dataset.row = i;
    c.append(b, t); return c;
  }));
});

dash.draw('periodoDate', (el) => {
  const c = dash.data('calRange'), g = dash.data('giornate');
  if (c.status !== 'ok' || g.status !== 'ok' || !Array.isArray(c.data) || !c.data.length || !Array.isArray(g.data)) { el.textContent = '—'; return; }
  const da = g.data.find((r) => r.Giornata === c.data[0].Da), a = g.data.find((r) => r.Giornata === c.data[0].A);
  el.textContent = da && a ? 'dal ' + dataLunga(da.Dal) + ' al ' + dataLunga(a.Al || a.Dal) : '—';
});

// ---------- Selettore delle giornate ----------
function limiti() {
  const g = dash.data('partite'), cl = dash.data('classifica');
  if (g.status !== 'ok' || cl.status !== 'ok') return null;
  const giocate = window.trkGiocate(cl.data);
  const gs = [...new Set(g.data.map((r) => r.Giornata).filter((x) => x != null && x > giocate))].sort((a, b) => a - b);
  if (!gs.length) return null;
  const lo = gs[0], hi = gs[gs.length - 1];
  const p = dash.params();
  const fit = (x, d) => { const n = Number(x); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
  let da = fit(p.da, lo), a = fit(p.a, hi);
  if (da > a) [da, a] = [a, da];
  return {lo, hi, da, a};
}

dash.draw('slider', {
  mount: (el) => {
    const valori = document.createElement('div'); valori.className = 'valori';
    const sx = document.createElement('span'); const dx = document.createElement('span');
    valori.append(sx, dx);
    const sl = document.createElement('div'); sl.className = 'slider';
    const bin = document.createElement('div'); bin.className = 'binario';
    const pieno = document.createElement('div'); pieno.className = 'pieno';
    const i1 = document.createElement('input'); i1.type = 'range'; i1.step = 1; i1.setAttribute('aria-label', 'Dalla giornata');
    const i2 = document.createElement('input'); i2.type = 'range'; i2.step = 1; i2.setAttribute('aria-label', 'Alla giornata');
    sl.append(bin, pieno, i1, i2);
    const tacche = document.createElement('div'); tacche.className = 'tacche';
    el.append(valori, sl, tacche);
    const made = {sx, dx, pieno, i1, i2, tacche, lim: null};
    const mostra = (da, a) => {
      sx.replaceChildren('Dalla ', Object.assign(document.createElement('b'), {textContent: da + 'ª giornata'}));
      dx.replaceChildren('alla ', Object.assign(document.createElement('b'), {textContent: a + 'ª giornata'}));
      const L = made.lim; if (!L) return;
      const span = Math.max(1, L.hi - L.lo);
      const w = sl.clientWidth || 300, pad = 10;
      const px = (v) => pad + (v - L.lo) / span * (w - 2 * pad);
      pieno.style.left = px(da) + 'px'; pieno.style.width = Math.max(4, px(a) - px(da)) + 'px';
    };
    made.mostra = mostra;
    const muovi = (chi) => {
      let da = Number(i1.value), a = Number(i2.value);
      if (da > a) { if (chi === 1) { a = da; i2.value = a; } else { da = a; i1.value = da; } }
      i1.style.zIndex = da >= (made.lim ? made.lim.hi : 0) ? 3 : 2;
      mostra(da, a);
      dash.setParams({da, a});
    };
    i1.addEventListener('input', () => muovi(1));
    i2.addEventListener('input', () => muovi(2));
    return made;
  },
  update: (el, made) => {
    el.classList.remove('dash-skeleton');
    const L = limiti();
    made.lim = L;
    if (!L) { made.i1.disabled = made.i2.disabled = true; made.sx.textContent = '—'; made.dx.textContent = ''; return; }
    made.i1.disabled = made.i2.disabled = false;
    [made.i1, made.i2].forEach((i) => { i.min = L.lo; i.max = L.hi; });
    if (document.activeElement !== made.i1) made.i1.value = L.da;
    if (document.activeElement !== made.i2) made.i2.value = L.a;
    const gd = dash.data('giornate');
    const dateG = new Map(gd.status === 'ok' && Array.isArray(gd.data) ? gd.data.map((r) => [r.Giornata, r]) : []);
    made.tacche.replaceChildren(...d3.range(L.lo, L.hi + 1).map((g) => {
      const s = document.createElement('span'); s.className = 'tacca';
      const b = document.createElement('b'); b.textContent = 'G' + g;
      const d = document.createElement('small'); d.textContent = primoGiorno(dateG.get(g));
      s.append(b, d); return s;
    }));
    made.mostra(L.da, L.a);
  }
});

// ---------- Riepilogo del periodo ----------
function daCal(name, fn) {
  dash.draw(name, (el) => {
    const g = dash.data('calRange');
    if (g.status !== 'ok' || !Array.isArray(g.data) || !g.data.length) { el.textContent = '—'; return; }
    fn(el, g.data);
  });
}
daCal('periodo', (el, d) => { el.textContent = d[0].Da === d[0].A ? 'G' + d[0].Da : 'G' + d[0].Da + '–' + d[0].A; });
daCal('nPartite', (el, d) => { el.dataset.source = 'calRange'; el.dataset.field = 'Partite'; el.dataset.row = 0; el.textContent = String(d[0].Partite); });
daCal('piuFacile', (el, d) => { el.dataset.source = 'calRange'; el.dataset.field = 'Squadra'; el.dataset.row = 0; el.textContent = d[0].Squadra; });
daCal('piuFacileIdx', (el, d) => { el.dataset.source = 'calRange'; el.dataset.field = 'Indice'; el.dataset.row = 0; el.textContent = dec(d[0].Indice, 2); });
daCal('piuDifficile', (el, d) => { const i = d.length - 1; el.dataset.source = 'calRange'; el.dataset.field = 'Squadra'; el.dataset.row = i; el.textContent = d[i].Squadra; });
daCal('piuDifficileIdx', (el, d) => { const i = d.length - 1; el.dataset.source = 'calRange'; el.dataset.field = 'Indice'; el.dataset.row = i; el.textContent = dec(d[i].Indice, 2); });

// ---------- Tabella calendario ----------
const livello = (x) => x == null ? '' : x < 0.4 ? 'd0' : x < 0.5 ? 'd1' : x < 0.6 ? 'd2' : 'd3';
const pct = (x) => x == null ? '—' : dec(x, 0) + '%';
dash.draw('tabCal', (tb) => {
  const g = dash.data('calRange');
  const pg = dash.data('partite');
  if (g.status === 'loading' || pg.status === 'loading') { tb.replaceChildren(); return; }
  if (g.status === 'error' || pg.status === 'error') { rigaErrore(tb, 8, 'Il calendario non si è caricato.'); return; }
  if (g.status !== 'ok' || !Array.isArray(g.data)) { tb.replaceChildren(); return; }
  const per = d3.group(pg.data, (r) => r.Squadra);
  tb.replaceChildren(...g.data.map((r) => {
    const tr = document.createElement('tr');
    cella(tr, dec(r.Rank, 0), 'n forte'); cella(tr, r.Squadra, 'forte'); cella(tr, r.Ranking == null ? '—' : r.Ranking + '°', 'n');
    const td = cella(tr, dec(r.Indice, 2), 'n forte');
    const b = document.createElement('span'); b.className = 'barra'; const i = document.createElement('i');
    i.style.width = Math.round(Math.max(0, Math.min(1, r.Indice || 0)) * 100) + '%'; b.append(i); td.append(b);
    cella(tr, dec(r.PuntiAttesi, 1), 'n');
    cella(tr, dec(r.Casa, 0), 'n'); cella(tr, dec(r.Big, 0), 'n');
    const tdp = cella(tr, '');
    const box = document.createElement('div'); box.className = 'partite';
    (per.get(r.Squadra) || []).filter((m) => m.Giornata >= r.Da && m.Giornata <= r.A).sort((x, y) => x.Giornata - y.Giornata).forEach((m) => {
      const c = document.createElement('div'); c.className = 'partita ' + livello(m.Difficolta);
      c.dataset.source = 'partite'; c.dataset.field = 'Avversario';
      c.dataset.where = 'Squadra=' + encodeURIComponent(m.Squadra) + '&Giornata=' + encodeURIComponent(m.Giornata);
      const gg = document.createElement('span'); gg.className = 'g'; gg.textContent = 'G' + m.Giornata + ' · ' + String(m.Data || '').slice(0, 5) + ' · ' + m.CT + (m.Coppa === 1 ? ' *' : '') + ' · ' + dec(m.Difficolta, 2);
      const av = document.createElement('span'); av.className = 'avv'; av.textContent = m.Avversario;
      c.title = m.Data + ' · ' + m.Avversario + (m.CT === 'C' ? ' in casa' : ' in trasferta') + ' · vittoria ' + pct(m.Vittoria) + ', pareggio ' + pct(m.Pareggio) + ', sconfitta ' + pct(m.Sconfitta) + ' · difficoltà ' + dec(m.Difficolta, 2) + (m.Coppa === 1 ? ' · vicino a un impegno di coppa' : '');
      c.append(gg, av); box.append(c);
    });
    tdp.append(box);
    return tr;
  }));
});

// ---------- Prossima giornata e mappa delle vittorie ----------
const GG = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const giornoSett = (s) => { const m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? GG[new Date(+m[3], +m[2] - 1, +m[1]).getDay()] + ' ' + m[1] + '/' + m[2] : String(s || ''); };
const isoData = (s) => { const m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? m[3] + m[2] + m[1] : ''; };
function prossimaG() {
  const pg = dash.data('partite'), cl = dash.data('classifica');
  if (pg.status !== 'ok' || cl.status !== 'ok') return null;
  const giocate = window.trkGiocate(cl.data);
  const gs = pg.data.map((r) => r.Giornata).filter((x) => x != null && x > giocate && pg.data.some((m) => m.Giornata === x && m.Vittoria != null));
  return gs.length ? Math.min(...gs) : null;
}
dash.draw('numProssima', (el) => { const n = prossimaG(); el.textContent = n ? n + 'ª giornata' : '—'; });
dash.draw('prossima', (el) => {
  const pg = dash.data('partite');
  if (pg.status === 'error') { errore(el, 'Le partite non si sono caricate.'); return; }
  const n = prossimaG();
  if (!n) { el.textContent = '—'; return; }
  const ms = pg.data.filter((m) => m.Giornata === n && m.CT === 'C' && m.Vittoria != null).sort((x, y) => isoData(x.Data).localeCompare(isoData(y.Data)));
  el.replaceChildren(...ms.map((m) => {
    const row = document.createElement('div'); row.className = 'prow';
    const q = document.createElement('div'); q.className = 'q'; q.textContent = m.Squadra + ' – ' + m.Avversario;
    const sm = document.createElement('small'); sm.textContent = giornoSett(m.Data) + (m.Coppa === 1 ? ' · coppa vicina' : ''); q.append(sm);
    const bar = document.createElement('div'); bar.className = 'pbar';
    bar.dataset.source = 'partite'; bar.dataset.where = 'Squadra=' + encodeURIComponent(m.Squadra) + '&Giornata=' + n;
    bar.title = m.Squadra + ' ' + pct(m.Vittoria) + ' · pareggio ' + pct(m.Pareggio) + ' · ' + m.Avversario + ' ' + pct(m.Sconfitta);
    [['casa', m.Vittoria, 'Vittoria'], ['pari', m.Pareggio, 'Pareggio'], ['trasf', m.Sconfitta, 'Sconfitta']].forEach(([c, v, f]) => {
      const s = document.createElement('span'); s.className = c; s.style.width = (v || 0) + '%'; s.textContent = pct(v);
      s.dataset.source = 'partite'; s.dataset.field = f; s.dataset.where = bar.dataset.where; bar.append(s);
    });
    row.append(q, bar); return row;
  }));
});
const fascia = (v) => v == null ? '' : v < 20 ? 'm0' : v < 35 ? 'm1' : v < 50 ? 'm2' : v < 65 ? 'm3' : 'm4';
function giornateFuture() {
  const pg = dash.data('partite'), cl = dash.data('classifica');
  if (pg.status !== 'ok' || cl.status !== 'ok') return [];
  const giocate = window.trkGiocate(cl.data);
  return [...new Set(pg.data.filter((m) => m.Giornata > giocate && m.Vittoria != null).map((m) => m.Giornata))].sort((a, b) => a - b);
}
dash.draw('mappaTesta', (tr) => {
  const gs = giornateFuture();
  const th0 = document.createElement('th');
  tr.replaceChildren(th0, ...gs.map((g) => { const th = document.createElement('th'); th.textContent = 'G' + g; return th; }));
});
dash.draw('mappa', (tb) => {
  const pg = dash.data('partite'), pw = dash.data('power');
  if (pg.status === 'error') { rigaErrore(tb, 8, 'Le partite non si sono caricate.'); return; }
  const gs = giornateFuture();
  if (!gs.length || pw.status !== 'ok') { tb.replaceChildren(); return; }
  const per = d3.group(pg.data, (m) => m.Squadra);
  tb.replaceChildren(...pw.data.map((r) => {
    const tr = document.createElement('tr');
    const n = document.createElement('td'); n.className = 'sq'; n.textContent = r.Squadra; tr.append(n);
    const ms = new Map((per.get(r.Squadra) || []).map((m) => [m.Giornata, m]));
    gs.forEach((g) => {
      const td = document.createElement('td'); const m = ms.get(g);
      if (m) {
        const d = document.createElement('div'); d.className = 'mc ' + fascia(m.Vittoria);
        d.textContent = (m.Coppa === 1 ? '◆ ' : '') + m.Avversario.slice(0, 3) + ' ' + m.CT + ' ' + pct(m.Vittoria);
        d.dataset.source = 'partite'; d.dataset.field = 'Vittoria'; d.dataset.where = 'Squadra=' + encodeURIComponent(m.Squadra) + '&Giornata=' + g;
        d.title = giornoSett(m.Data) + ' · ' + r.Squadra + ' – ' + m.Avversario + (m.CT === 'C' ? ' (casa)' : ' (trasferta)') + ' · vittoria ' + pct(m.Vittoria) + ', pareggio ' + pct(m.Pareggio) + ', sconfitta ' + pct(m.Sconfitta) + (m.Coppa === 1 ? ' · vicino a un impegno di coppa' : '');
        td.append(d);
      }
      tr.append(td);
    });
    return tr;
  }));
});

// ---------- Top carte ----------
const ORD_RUOLO = {POR: 0, DIF: 1, CEN: 2, ATT: 3};
document.querySelectorAll('#topRuolo').forEach((s) => { s.value = trk.topRuolo; s.addEventListener('change', () => { trk.topRuolo = s.value; dash.draw('tabTop'); dash.draw('topConta'); }); });
document.querySelectorAll('#topOrdina').forEach((s) => { s.value = trk.topOrd; s.addEventListener('change', () => { trk.topOrd = s.value; dash.draw('tabTop'); }); });

dash.draw('topSquadra', (sel) => {
  const g = dash.data('mercato');
  const squadre = g.status === 'ok' ? [...new Set(g.data.map((r) => r.Club).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it')) : [];
  if (trk.topSquadra && !squadre.includes(trk.topSquadra)) trk.topSquadra = '';
  sel.replaceChildren(new Option('Tutte le squadre', ''), ...squadre.map((c) => new Option(c, c)));
  sel.value = trk.topSquadra;
  sel.onchange = () => { trk.topSquadra = sel.value; dash.draw('tabTop'); dash.draw('topConta'); };
});

function righeTop() {
  const g = dash.data('mercato');
  if (g.status !== 'ok') return null;
  const rows = g.data.filter((r) => (!trk.topRuolo || r.Ruolo === trk.topRuolo) && (!trk.topSquadra || r.Club === trk.topSquadra));
  const nz = (x) => x == null ? -Infinity : x;
  const by = {
    ruolo: (a, b) => (ORD_RUOLO[a.Ruolo] ?? 9) - (ORD_RUOLO[b.Ruolo] ?? 9) || nz(b.MigliorInSeason) - nz(a.MigliorInSeason),
    insDesc: (a, b) => nz(b.MigliorInSeason) - nz(a.MigliorInSeason),
    insAsc: (a, b) => (a.MigliorInSeason ?? Infinity) - (b.MigliorInSeason ?? Infinity),
    claDesc: (a, b) => nz(b.Classic) - nz(a.Classic),
    claAsc: (a, b) => (a.Classic ?? Infinity) - (b.Classic ?? Infinity),
    delta: (a, b) => nz(b.Delta) - nz(a.Delta)
  };
  return rows.slice().sort(by[trk.topOrd] || by.ruolo);
}

dash.draw('topConta', (el) => {
  const r = righeTop();
  el.textContent = r == null ? '—' : (r.length === 1 ? '1 carta' : r.length + ' carte');
});

dash.draw('tabTop', (tb) => {
  const g = dash.data('mercato');
  if (g.status === 'loading') { tb.replaceChildren(); return; }
  if (g.status === 'error') { rigaErrore(tb, 6, 'I prezzi non si sono caricati.'); return; }
  if (g.status !== 'ok') { tb.replaceChildren(); return; }
  const rows = righeTop();
  if (!rows.length) { rigaErrore(tb, 6, 'Nessuna carta con questi filtri.'); return; }
  tb.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    tr.dataset.key = encodeURIComponent(r.Giocatore);
    cella(tr, r.Cognome, 'forte');
    const tdr = cella(tr, ''); const sp = document.createElement('span'); sp.className = 'ruolo'; sp.textContent = r.Ruolo; tdr.append(sp);
    cella(tr, r.Club);
    cella(tr, eur(r.MigliorInSeason), 'n');
    const tdc = cella(tr, eur(r.Classic), 'n');
    if (r.Classic != null && r.PosClassic && r.PosClassic !== r.Ruolo) { const x = document.createElement('span'); x.className = 'altroR'; x.textContent = 'come ' + r.PosClassic; tdc.append(x); }
    const tdd = cella(tr, eur(r.Delta), 'n forte');
    if (r.Delta > 0) tdd.classList.add('su'); else if (r.Delta < 0) tdd.classList.add('giu');
    if (r.Note) tr.title = r.Note;
    return tr;
  }));
});
})();
