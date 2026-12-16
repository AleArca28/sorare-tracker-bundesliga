// Lettura dei dati del foglio e calcoli del calendario
(() => {
// ---------- Loader: trasformano le risposte di Google Sheets in righe ----------
dash.loader('classifica', {
  description: "Classifica (righe 5–22 del foglio Classifica), colonne rinominate per posizione; numero di giornate preso dal titolo in A1.",
  fn: ({answer}) => {
    const a = answer && answer.values ? answer : (answer && answer.content) || answer || {};
    const v = a.values || [];
    if (!v.length) throw new Error('Il foglio Classifica non ha restituito dati');
    const num = (s) => { if (s == null || s === '') return null; const n = Number(String(s).replace(',', '.').replace(/−/g, '-')); return Number.isFinite(n) ? n : null; };
    const g = (((v[0] && v[0][0]) || '').match(/dopo la\s+(\d+)/) || [])[1];
    const cols = ['Squadra','Pos','Pt','G','GF','GS','DR','PtCasa','GCasa','GFCasa','GSCasa','PtTrasf','GTrasf','GFTrasf','GSTrasf','Ultime5'];
    const rows = v.slice(4).filter((r) => r && r[0]).map((r) => {
      const o = {};
      cols.forEach((c, i) => { o[c] = (c === 'Squadra' || c === 'Ultime5') ? String(r[i] || '') : num(r[i]); });
      o.Giornate = g ? Number(g) : null;
      return o;
    });
    return {columns: [...cols, 'Giornate'], rows};
  }
});

dash.loader('partite', {
  description: "Una riga per squadra e partita (foglio Difficoltà partite): giornata, data, avversario, casa/trasferta e i valori del modello del power ranking (probabilità di vittoria, pareggio e sconfitta, punti attesi, coppa vicina, gol attesi, difficoltà, avversario tra le prime 6), convertiti in numeri.",
  fn: ({answer}) => {
    const a = answer && answer.values ? answer : (answer && answer.content) || answer || {};
    const v = a.values || [];
    if (!v.length) throw new Error('Il foglio Difficoltà partite non ha restituito dati');
    const num = (s) => { if (s == null || s === '') return null; const n = Number(String(s).replace(',', '.').replace(/−/g, '-')); return Number.isFinite(n) ? n : null; };
    const rows = v.slice(1).filter((r) => r && r[0] && r[1]).map((r) => ({Squadra: String(r[0]), Giornata: num(r[1]), Data: String(r[2] || ''), Avversario: String(r[3] || ''), CT: String(r[4] || ''), Vittoria: num(r[5]), Pareggio: num(r[6]), Sconfitta: num(r[7]), PuntiAttesi: num(r[8]), Coppa: num(r[9]), GolAttesi: num(r[10]), Difficolta: num(r[11]), Big: num(r[12])}));
    return {columns: ['Squadra','Giornata','Data','Avversario','CT','Vittoria','Pareggio','Sconfitta','PuntiAttesi','Coppa','GolAttesi','Difficolta','Big'], rows};
  }
});

dash.loader('mercato', {
  description: "Righe 5 in giù del foglio Prezzi giocatori; colonne rinominate per posizione, prezzi e medie convertiti in numeri; data del rilevamento presa dalla cella A2; cognome ricavato dal nome.",
  fn: ({answer}) => {
    const a = answer && answer.values ? answer : (answer && answer.content) || answer || {};
    const v = a.values || [];
    if (!v.length) throw new Error('Il foglio Prezzi giocatori non ha restituito dati');
    const num = (s) => { if (s == null || s === '') return null; let t = String(s).replace(/[€%\s+]/g, '').replace(/−/g, '-'); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); const n = Number(t); return Number.isFinite(n) ? n : null; };
    const intro = (v[1] && v[1][0]) || '';
    const m = intro.match(/(\d{2}\/\d{2}\/\d{4})(?:\s+verso le\s+(\d{1,2}[:.]\d{2}))?/);
    const ril = m ? m[1] + (m[2] ? ' verso le ' + m[2] : '') : '';
    const hdr = v[3] || [];
    const fin = ((hdr[15] || '').match(/G\d+\s*[–-]\s*\d+/) || [''])[0];
    const cols = ['Ruolo','Giocatore','Club','PosCarta','L15','L5','Istantaneo','Manager','MigliorInSeason','Classic','StagioneClassic','PosClassic','Delta','RisparmioClassic','Consiglio','IndiceCal','PunteggioCorretto','Note'];
    const numeric = new Set(['L15','L5','Istantaneo','Manager','MigliorInSeason','Classic','Delta','RisparmioClassic','IndiceCal','PunteggioCorretto']);
    const rows = v.slice(4).filter((r) => r && r[1]).map((r) => {
      const o = {};
      cols.forEach((c, i) => { const x = r[i] == null ? '' : r[i]; o[c] = numeric.has(c) ? num(x) : String(x); });
      o.Finestra = fin; o.Rilevamento = ril;
      const nome = String(r[1] || '').replace(/\s*\(.*\)\s*$/, '').trim();
      o.Cognome = nome.split(/\s+/).pop() || nome;
      return o;
    });
    return {columns: [...cols, 'Finestra', 'Rilevamento', 'Cognome'], rows};
  }
});

dash.loader('parametri', {
  description: "Parametri dell'indice di difficoltà (foglio Parametri, righe 5 in giù fino alla prima riga vuota) e testo della formula.",
  fn: ({answer}) => {
    const a = answer && answer.values ? answer : (answer && answer.content) || answer || {};
    const v = a.values || [];
    if (!v.length) throw new Error('Il foglio Parametri non ha restituito dati');
    const rows = [];
    for (const r of v.slice(4)) { if (!r || !r[0]) break; rows.push({Parametro: String(r[0]), Valore: String(r[1] || ''), Descrizione: String(r[2] || '')}); }
    const f = v.find((r) => r && r[0] && /^Formula/i.test(String(r[0])));
    rows.forEach((r) => { r.Formula = f ? String(f[0]) : ''; });
    return {columns: ['Parametro','Valore','Descrizione','Formula'], rows};
  }
});

dash.loader('power', {
  description: "Power ranking (righe 5–22 del foglio Power ranking), colonne rinominate per posizione, con posizione precedente e punti attesi nelle prossime giornate; numero di giornate preso dal titolo in A1.",
  fn: ({answer}) => {
    const a = answer && answer.values ? answer : (answer && answer.content) || answer || {};
    const v = a.values || [];
    if (!v.length) throw new Error('Il foglio Power ranking non ha restituito dati');
    const num = (s) => { if (s == null || s === '') return null; const n = Number(String(s).replace(',', '.').replace(/−/g, '-')); return Number.isFinite(n) ? n : null; };
    const g = (((v[0] && v[0][0]) || '').match(/dopo\s+(\d+)/) || [])[1];
    const rows = v.slice(4).filter((r) => r && r[1]).map((r) => ({Pos: num(r[0]), Squadra: String(r[1]), Pt: num(r[2]), Gol: String(r[3] || ''), DR: num(r[4]), Ultime5: String(r[5] || ''), Nota: String(r[6] || ''), Prec: num(r[7]), PuntiAttesi: num(r[8]), Giornate: g ? Number(g) : null}));
    return {columns: ['Pos','Squadra','Pt','Gol','DR','Ultime5','Nota','Prec','PuntiAttesi','Giornate'], rows};
  }
});

// ---------- Calcoli ----------
// Di chi è il percorso mostrato (Arca o Storghy): filtro «chi» della pagina, Arca se non scelto.
window.trkChi = () => (dash.params().chi === 'storghy' ? 'storghy' : 'arca');
// Giornate già giocate, prese dalla classifica: il calendario mostra solo quelle successive.
window.trkGiocate = (cls) => { const r = Array.isArray(cls) ? cls[0] : null; const n = r ? Number(r.Giornate) : NaN; return Number.isFinite(n) ? n : 0; };
dash.calc('calRange', {
  title: 'Calendario nelle giornate scelte',
  description: 'Per ogni squadra, la media della difficoltà delle partite (dal modello del power ranking) nelle giornate scelte con la barra (tutte quelle ancora da giocare se non scegli), i punti attesi in quelle giornate, le partite in casa e contro le prime 6 del power ranking; ordinato dal calendario più facile. Le giornate già giocate (dal titolo della classifica) sono escluse.',
  inputs: ['partite', 'classifica', 'power'],
  fn: (partite, classifica, power) => {
    const p = dash.params();
    const giocate = window.trkGiocate(classifica);
    const giornate = [...new Set(partite.map((r) => r.Giornata).filter((g) => g != null && g > giocate))].sort((x, y) => x - y);
    if (!giornate.length) return [];
    const lo = giornate[0], hi = giornate[giornate.length - 1];
    const fit = (x, d) => { const n = Number(x); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
    let da = fit(p.da, lo), a = fit(p.a, hi);
    if (da > a) [da, a] = [a, da];
    const rk = new Map((power || []).map((r) => [r.Squadra, r.Pos]));
    const per = d3.group(partite.filter((r) => r.Giornata >= da && r.Giornata <= a && r.Difficolta != null), (r) => r.Squadra);
    const rows = [...per].map(([sq, ps]) => ({
      Squadra: sq,
      Ranking: rk.has(sq) ? rk.get(sq) : null,
      Indice: Math.round(d3.mean(ps, (r) => r.Difficolta) * 100) / 100,
      PuntiAttesi: Math.round(d3.sum(ps, (r) => r.PuntiAttesi || 0) * 10) / 10,
      Partite: ps.length,
      Casa: ps.filter((r) => r.CT === 'C').length,
      Big: ps.filter((r) => r.Big === 1).length,
      Da: da, A: a
    }));
    rows.sort((x, y) => x.Indice - y.Indice || (x.Ranking ?? 99) - (y.Ranking ?? 99));
    rows.forEach((r, i) => { r.Rank = i + 1; });
    return rows;
  }
});

dash.calc('giornate', {
  title: 'Date delle giornate',
  description: 'Per ogni giornata ancora da giocare, la data della prima e dell\'ultima partita (dal foglio Difficoltà partite).',
  inputs: ['partite', 'classifica'],
  fn: (partite, classifica) => {
    const giocate = window.trkGiocate(classifica);
    const iso = (s) => { const m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; };
    const g = d3.group(partite.filter((r) => r.Giornata != null && r.Giornata > giocate), (r) => r.Giornata);
    return [...g].sort((a, b) => a[0] - b[0]).map(([n, ps]) => {
      const ds = ps.map((p) => iso(p.Data)).filter(Boolean).sort();
      return {Giornata: n, Dal: ds[0] || '', Al: ds[ds.length - 1] || ''};
    });
  }
});
})();
