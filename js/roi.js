// roi.js
(() => {
// Tracker Sorare: sezione ROI (uscite, entrate, andamento e proiezione)
window.trk = window.trk || {};
const ITr = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['', ' €']});
const eurR = (n) => n == null ? '—' : ITr.format(',.2f')(n) + ' €';
const eurS = (n) => n == null ? '—' : (n > 0 ? '+' : '') + ITr.format(',.2f')(n) + ' €';
const pctS = (n) => n == null ? '—' : (n > 0 ? '+' : '') + ITr.format(',.1f')(n) + '%';
const dataItR = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : '—'; };
const oggiR = () => d3.timeFormat('%Y-%m-%d')(new Date());

dash.calc('movimenti', {
  title: 'Movimenti (uscite ed entrate)',
  description: 'Ogni acquisto del roster è un\'uscita; ogni vendita del roster (al netto del 5%), ogni premio in denaro e ogni carta vinta e venduta (al netto del 5%) è un\'entrata.',
  inputs: ['rosterView', 'premiView'],
  fn: (rosterView, premiView) => {
    const out = [];
    for (const r of rosterView) {
      if (r.PrezzoAcquisto != null) out.push({Chiave: 'acq-' + r.id, Data: r.DataAcquisto || '', Tipo: 'Acquisto', Descrizione: r.Nome + ' · ' + r.Versione, Valore: -r.PrezzoAcquisto});
      if (r.Venduta && r.PrezzoVendita != null) out.push({Chiave: 'ven-' + r.id, Data: r.DataVendita || '', Tipo: 'Vendita', Descrizione: r.Nome + ' · ' + r.Versione, Valore: r.PrezzoVendita});
    }
    for (const p of premiView) {
      if (p.Valore == null) continue;
      out.push({Chiave: 'pre-' + p.id, Data: (p.Tipo === 'cash' ? p.Data : p.DataVendita) || '', Tipo: p.Tipo === 'cash' ? 'Premio in denaro' : 'Carta vinta venduta', Descrizione: p.Tipo === 'cash' ? (p.Descrizione || 'Premio') : p.Nome, Valore: p.Valore});
    }
    return out.sort((a, b) => String(b.Data).localeCompare(String(a.Data)));
  }
});

dash.calc('roiTot', {
  title: 'Riepilogo ROI',
  description: 'Uscite, entrate e netto rientro (entrate meno uscite), in euro e in percentuale delle uscite; proiezione aggiungendo le carte ancora nel roster vendute al prezzo più basso dell\'ultimo aggiornamento, meno il 5%.',
  inputs: ['movimenti', 'rosterView'],
  fn: (movimenti, rosterView) => {
    const COMM = 0.05;
    const r2 = (x) => Math.round(x * 100) / 100;
    const uscite = r2(-d3.sum(movimenti.filter((m) => m.Valore < 0), (m) => m.Valore));
    const entrate = r2(d3.sum(movimenti.filter((m) => m.Valore > 0), (m) => m.Valore));
    const netto = r2(entrate - uscite);
    const inMano = rosterView.filter((r) => !r.Venduta);
    const senzaPrezzo = inMano.filter((r) => r.PrezzoAttuale == null).length;
    const valoreCarte = r2(d3.sum(inMano, (r) => r.PrezzoAttuale == null ? 0 : r.PrezzoAttuale * (1 - COMM)));
    const proiezione = r2(netto + valoreCarte);
    const pct = (x) => uscite > 0 ? Math.round(x / uscite * 1000) / 10 : null;
    return [{Uscite: uscite, UsciteSegno: -uscite, Entrate: entrate, Netto: netto, NettoPct: pct(netto), ValoreCarte: valoreCarte, CarteInMano: inMano.length, SenzaPrezzo: senzaPrezzo, Proiezione: proiezione, ProiezionePct: pct(proiezione)}];
  }
});

dash.calc('roiSerie', {
  title: 'Andamento nel tempo',
  description: 'Per ogni giorno con un movimento: uscite ed entrate accumulate fino a quel giorno, netto rientro in euro e in percentuale delle uscite.',
  inputs: ['movimenti'],
  fn: (movimenti) => {
    const datate = movimenti.filter((m) => /^\d{4}-\d{2}-\d{2}/.test(m.Data));
    const prima = datate.length ? datate.map((m) => m.Data.slice(0, 10)).sort()[0] : null;
    const perGiorno = d3.rollup(movimenti, (v) => ({u: -d3.sum(v.filter((m) => m.Valore < 0), (m) => m.Valore), e: d3.sum(v.filter((m) => m.Valore > 0), (m) => m.Valore)}),
      (m) => /^\d{4}-\d{2}-\d{2}/.test(m.Data) ? m.Data.slice(0, 10) : prima);
    let u = 0, e = 0;
    return [...perGiorno].filter(([d]) => d).sort((a, b) => a[0].localeCompare(b[0])).map(([d, x]) => {
      u += x.u; e += x.e;
      const n = Math.round((e - u) * 100) / 100;
      return {Data: d, Uscite: Math.round(u * 100) / 100, Entrate: Math.round(e * 100) / 100, Netto: n, NettoPct: u > 0 ? Math.round(n / u * 1000) / 10 : null};
    });
  }
});

// ---------- Numeri ----------
function numRoi(name, field, fmt, colora) {
  dash.draw(name, (el) => {
    const g = dash.data('roiTot');
    if (g.status !== 'ok' || !Array.isArray(g.data) || !g.data[0]) { el.textContent = '—'; return; }
    const v = g.data[0][field];
    el.textContent = fmt(v);
    if (colora) { el.classList.toggle('pos', v > 0); el.classList.toggle('neg', v < 0); }
  });
}
numRoi('roiUscite', 'UsciteSegno', (v) => eurR(v));
numRoi('roiEntrate', 'Entrate', (v) => eurS(v));
numRoi('roiNetto', 'Netto', eurS, true);
numRoi('roiNettoPct', 'NettoPct', pctS);
numRoi('roiProiezione', 'Proiezione', eurS, true);
numRoi('roiProiezionePct', 'ProiezionePct', pctS);
numRoi('roiValoreCarte', 'ValoreCarte', eurR);
numRoi('roiCarteInMano', 'CarteInMano', (n) => n == null ? '—' : (n === 1 ? '1 carta' : n + ' carte'));
dash.draw('roiSenzaPrezzo', (el) => {
  const g = dash.data('roiTot');
  const n = g.status === 'ok' && g.data && g.data[0] ? g.data[0].SenzaPrezzo : 0;
  el.textContent = n ? (n === 1 ? '1 carta non ha un prezzo attuale e non è contata.' : n + ' carte non hanno un prezzo attuale e non sono contate.') : '';
});

// ---------- Tabelle uscite / entrate ----------
function cellaR(tr, testo, cls) { const td = document.createElement('td'); if (cls) td.className = cls; td.textContent = testo; tr.append(td); return td; }
function vuotaR(tb, n, testo, cls) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = n; td.className = cls || 'vuoto'; td.textContent = testo; tr.append(td); tb.replaceChildren(tr); }
function tabMov(name, filtro, vuoto, cls) {
  dash.draw(name, (tb) => {
    const g = dash.data('movimenti');
    if (g.status === 'loading') { tb.replaceChildren(); return; }
    if (g.status === 'error') { vuotaR(tb, 4, 'I movimenti non si sono caricati.', 'errore'); return; }
    if (g.status !== 'ok' || !Array.isArray(g.data)) { tb.replaceChildren(); return; }
    const rows = g.data.filter(filtro);
    if (!rows.length) { vuotaR(tb, 4, vuoto); return; }
    tb.replaceChildren(...rows.map((m) => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(m.Chiave);
      cellaR(tr, dataItR(m.Data)); cellaR(tr, m.Tipo); cellaR(tr, m.Descrizione, 'forte'); cellaR(tr, eurS(m.Valore), 'n forte ' + cls);
      return tr;
    }));
  });
}
tabMov('tabUscite', (m) => m.Valore < 0, 'Nessuna uscita: gli acquisti del Roster compaiono qui.', 'uscita');
tabMov('tabEntrate', (m) => m.Valore > 0, 'Nessuna entrata: vendite e premi compaiono qui.', 'entrata');

// ---------- Grafici ----------
trk.roiScala = trk.roiScala || 'eur';
document.querySelectorAll('#roiScala button').forEach((b) => {
  b.setAttribute('aria-pressed', b.value === trk.roiScala ? 'true' : 'false');
  b.addEventListener('click', () => {
    trk.roiScala = b.value;
    document.querySelectorAll('#roiScala button').forEach((x) => x.setAttribute('aria-pressed', x.value === trk.roiScala ? 'true' : 'false'));
    dash.draw('graficoRoi');
  });
});

document.querySelectorAll('.legendaG i').forEach((i) => { i.style.borderColor = dash.colors[0]; });
const parseD = d3.timeParse('%Y-%m-%d');
const fmtD = d3.timeFormat('%d/%m/%Y');
function disegnaLinea(el, opz) {
  // opz: {punti:[{d,v}], fmtY, proiezione: {v} | null, colore, label}
  el.replaceChildren();
  const W = Math.max(300, el.clientWidth || 640), H = 300;
  const oggi = parseD(oggiR());
  let pts = opz.punti.filter((p) => p.v != null);
  if (!pts.length) { const p = document.createElement('p'); p.className = 'vuoto'; p.textContent = opz.vuoto; el.append(p); return; }
  const ultimo = pts[pts.length - 1];
  if (ultimo.d < oggi) pts = pts.concat([{d: oggi, v: ultimo.v, finto: true}]);
  const valori = pts.map((p) => p.v).concat(opz.proiezione ? [opz.proiezione.v] : []).concat([0]);
  const y = d3.scaleLinear().domain(d3.extent(valori)).nice().range([H - 30, 14]);
  if (y.domain()[0] === y.domain()[1]) y.domain([y.domain()[0] - 1, y.domain()[1] + 1]);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', opz.label);
  const yT = y.ticks(5);
  const probe = svg.append('text').attr('class', 'axis').style('font-size', 'var(--cds-font-size-caption)').text(opz.fmtY(d3.max(yT, Math.abs) * -1));
  const ml = Math.ceil((probe.node().getComputedTextLength() || 50) + 12); probe.remove();
  const mr = opz.proiezione ? 120 : 20;
  const d0 = pts[0].d, d1 = oggi;
  const x = d3.scaleTime().domain(d0 < d1 ? [d0, d1] : [d3.timeDay.offset(d1, -1), d1]).range([ml, W - mr]);
  svg.append('g').attr('class', 'grid').selectAll('line').data(yT).join('line').attr('x1', ml).attr('x2', W - mr).attr('y1', y).attr('y2', y);
  svg.append('line').attr('class', 'zero').attr('x1', ml).attr('x2', W - mr).attr('y1', y(0)).attr('y2', y(0));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${ml},0)`).call(d3.axisLeft(y).tickValues(yT).tickFormat(opz.fmtY).tickSize(0)).call((g) => g.select('.domain').remove());
  const nT = Math.max(2, Math.floor((W - ml - mr) / 90));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - 30})`).call(d3.axisBottom(x).ticks(nT).tickFormat(d3.timeFormat('%d/%m')).tickSizeOuter(0));
  const col = opz.colore;
  svg.append('path').datum(pts).attr('fill', 'none').style('stroke', col).attr('stroke-width', 2.2)
    .attr('d', d3.line().curve(d3.curveStepAfter).x((p) => x(p.d)).y((p) => y(p.v)));
  svg.append('g').selectAll('circle').data(pts.filter((p) => !p.finto)).join('circle').attr('r', 3).attr('cx', (p) => x(p.d)).attr('cy', (p) => y(p.v)).style('fill', col);
  if (opz.proiezione) {
    const xp = x(oggi), yp = y(opz.proiezione.v);
    svg.append('line').attr('x1', xp).attr('x2', xp + 40).attr('y1', y(ultimo.v)).attr('y2', yp).style('stroke', col).attr('stroke-width', 2).attr('stroke-dasharray', '5 4');
    svg.append('circle').attr('cx', xp + 40).attr('cy', yp).attr('r', 5).style('fill', 'var(--color-bg)').style('stroke', col).attr('stroke-width', 2);
    svg.append('text').attr('class', 'etichetta').attr('x', xp + 48).attr('y', yp - 6).text('Se vendi tutto');
    svg.append('text').attr('class', 'etichetta').attr('x', xp + 48).attr('y', yp + 10).style('font-weight', '600').text(opz.fmtY(opz.proiezione.v));
  }
  const hi = svg.append('circle').attr('r', 5).style('fill', col).style('stroke', 'var(--color-bg)').attr('stroke-width', 2).style('display', 'none');
  const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.append(tip);
  const veri = pts.filter((p) => !p.finto);
  svg.on('pointermove', (ev) => {
    const [mx] = d3.pointer(ev, svg.node());
    const sc = (svg.node().getBoundingClientRect().width || W) / W;
    const sx = mx / sc;
    let k = 0, best = Infinity; veri.forEach((p, i) => { const dd = Math.abs(x(p.d) - sx); if (dd < best) { best = dd; k = i; } });
    const p = veri[k];
    hi.style('display', null).attr('cx', x(p.d)).attr('cy', y(p.v));
    const t = document.createElement('div'); t.className = 't'; t.textContent = fmtD(p.d);
    const v = document.createElement('div'); v.textContent = opz.testoTip(p);
    tip.replaceChildren(t, v); tip.hidden = false;
    let left = x(p.d) * sc + 10; const tw = tip.offsetWidth || 120;
    if (left + tw > el.clientWidth) left = x(p.d) * sc - tw - 10;
    tip.style.left = left + 'px'; tip.style.top = Math.max(0, y(p.v) * sc - 44) + 'px';
  }).on('pointerleave', () => { tip.hidden = true; hi.style('display', 'none'); });
}

dash.draw('graficoRoi', (el) => {
  const g = dash.data('roiSerie');
  if (g.status === 'loading') { el.textContent = '—'; return; }
  el.classList.remove('dash-skeleton');
  if (g.status === 'error') { el.textContent = 'Il grafico non si è caricato.'; return; }
  if (g.status !== 'ok' || !Array.isArray(g.data)) { el.textContent = '—'; return; }
  const pct = trk.roiScala === 'pct';
  const punti = g.data.map((r) => ({d: parseD(r.Data), v: pct ? r.NettoPct : r.Netto, r}));
  disegnaLinea(el, {punti, colore: dash.colors[0], proiezione: null,
    fmtY: pct ? (n) => ITr.format(',.0f')(n) + '%' : (n) => ITr.format(',.0f')(n) + ' €',
    vuoto: 'Il grafico compare quando aggiungi il primo acquisto nel Roster.',
    label: 'Andamento del netto rientro nel tempo, ' + (pct ? 'in percentuale delle uscite' : 'in euro'),
    testoTip: (p) => 'Netto ' + eurS(p.r.Netto) + ' (' + pctS(p.r.NettoPct) + ') · uscite ' + eurR(p.r.Uscite) + ' · entrate ' + eurR(p.r.Entrate)});
});

dash.draw('graficoProiezione', (el) => {
  const g = dash.data('roiSerie'), t = dash.data('roiTot');
  if (g.status === 'loading' || t.status === 'loading') { el.textContent = '—'; return; }
  el.classList.remove('dash-skeleton');
  if (g.status === 'error' || t.status === 'error') { el.textContent = 'Il grafico non si è caricato.'; return; }
  if (g.status !== 'ok' || t.status !== 'ok' || !Array.isArray(g.data) || !t.data || !t.data[0]) { el.textContent = '—'; return; }
  const tot = t.data[0];
  const punti = g.data.map((r) => ({d: parseD(r.Data), v: r.Netto, r}));
  disegnaLinea(el, {punti, colore: dash.colors[0], proiezione: {v: tot.Proiezione},
    fmtY: (n) => ITr.format(',.0f')(n) + ' €',
    vuoto: 'Il grafico compare quando aggiungi il primo acquisto nel Roster.',
    label: 'Netto rientro nel tempo e proiezione se vendessi oggi tutte le carte del roster: ' + eurS(tot.Proiezione),
    testoTip: (p) => 'Netto ' + eurS(p.r.Netto) + ' (' + pctS(p.r.NettoPct) + ')'});
});
})();
