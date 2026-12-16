// Motore del sito: legge i dati dal foglio Google (tramite lo script del foglio),
// tiene i calcoli e ridisegna la pagina. Le modifiche si salvano nel foglio con il PIN di chi le fa.
(() => {
  const API = 'https://script.google.com/macros/s/AKfycbwO4vDaIpyP6nGEIzpqDJ6eTPH-bHQw3TmsQBn-fTZXiARBnbPggx91MFMS9Yxt6a-BWg/exec';

  // Dati letti dal foglio: nome usato nella pagina -> chiave nella risposta dello script
  const FOGLI = {classifica: 'classifica', partite: 'partite', mercato: 'prezzi', parametri: 'parametri', power: 'power', calendario: 'ranking'};
  // Archivi dei percorsi: nome usato nella pagina -> [chi, tipo]
  const ARCHIVI = {roster: ['arca', 'roster'], rosterS: ['storghy', 'roster'], premi: ['arca', 'premi'], premiS: ['storghy', 'premi']};
  const PERCORSI = {'data/roster/carte': ['arca', 'roster'], 'data/storghy/carte': ['storghy', 'roster'], 'data/premi/voci': ['arca', 'premi'], 'data/storghy/premi': ['storghy', 'premi']};
  const NOMI = {arca: 'Arca', storghy: 'Storghy'};

  let raw = null, statoDati = 'loading', messaggio = '';
  const loaders = {}, calcs = {}, draws = {}, onDatas = [];
  let cache = {};
  let params = {};
  try { params = JSON.parse(localStorage.getItem('trk.params') || '{}') || {}; } catch (e) { params = {}; }

  const dash = {
    colors: ['#2b6cb0', '#d0742c', '#2f9e5a', '#8e5cd9', '#d64545'],
    loader(id, o) { loaders[id] = o.fn; },
    calc(id, o) { calcs[id] = o; },
    data(id) { return dati(id, new Set()); },
    draw(name, fn) {
      if (fn === undefined) { disegnaNome(name); return; }
      draws[name] = typeof fn === 'function' ? {update: (el) => fn(el)} : fn;
    },
    onData(fn) { onDatas.push(fn); },
    params() { return Object.assign({}, params); },
    setParams(p) {
      Object.assign(params, p);
      try { localStorage.setItem('trk.params', JSON.stringify(params)); } catch (e) {}
      cache = {}; pianifica();
    },
    resetParams() { params = {}; try { localStorage.removeItem('trk.params'); } catch (e) {} cache = {}; pianifica(); },
    setLink(name) { try { history.replaceState(null, '', '#' + name); } catch (e) {} },
    refresh() { carica(); },
    render() { pianifica(); }
  };
  window.dash = dash;

  function dati(id, visti) {
    if (id in cache) return cache[id];
    let out;
    if (FOGLI[id]) {
      if (statoDati !== 'ok') out = {status: statoDati, data: [], message: messaggio};
      else {
        try {
          const ans = {values: raw[FOGLI[id]] || []};
          const r = loaders[id] ? loaders[id]({answer: ans}) : ans.values;
          out = r && Array.isArray(r.rows) ? {status: 'ok', data: r.rows, columns: r.columns} : {status: 'ok', data: r};
        } catch (e) { console.error(id, e); out = {status: 'error', data: [], message: String(e.message || e)}; }
      }
    } else if (ARCHIVI[id]) {
      const [chi, tipo] = ARCHIVI[id];
      out = statoDati !== 'ok' ? {status: statoDati, data: [], message: messaggio} : {status: 'ok', data: ((raw[chi] || {})[tipo] || []).map((r) => Object.assign({}, r))};
    } else if (calcs[id]) {
      if (visti.has(id)) return {status: 'error', data: null};
      visti.add(id);
      const ins = (calcs[id].inputs || []).map((i) => dati(i, visti));
      const bad = ins.find((x) => x.status !== 'ok');
      if (bad) out = {status: bad.status, data: null, message: bad.message};
      else {
        try { out = {status: 'ok', data: calcs[id].fn(...ins.map((x) => x.data))}; }
        catch (e) { console.error(id, e); out = {status: 'error', data: null, message: String(e.message || e)}; }
      }
    } else out = {status: 'missing', data: []};
    cache[id] = out;
    return out;
  }

  // ---------- Disegno ----------
  const visibile = (el) => !el.closest('[hidden]') && !(el.parentElement && el.parentElement.closest('[data-draw]'));
  function disegnaEl(name, el) {
    const d = draws[name];
    if (!d) return;
    try {
      if (d.mount && !el.__trkMade) { el.replaceChildren(); el.__trkMade = d.mount(el) || {}; }
      if (d.update) d.update(el, el.__trkMade);
    } catch (e) { console.error('disegno ' + name, e); }
  }
  function disegnaNome(name) {
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { if (visibile(el)) disegnaEl(name, el); });
  }
  function disegnaTutto() {
    onDatas.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    document.querySelectorAll('[data-draw]').forEach((el) => { if (visibile(el)) disegnaEl(el.getAttribute('data-draw'), el); });
    aggiornaStato();
  }
  let rif = 0;
  function pianifica() { if (!rif) rif = requestAnimationFrame(() => { rif = 0; disegnaTutto(); }); }
  let larg = 0;
  window.addEventListener('resize', () => { clearTimeout(larg); larg = setTimeout(pianifica, 150); });

  // ---------- Lettura dal foglio ----------
  let letto = null, daCopia = false;
  // All'apertura mostra subito l'ultima copia salvata su questo dispositivo, poi la aggiorna dal foglio
  try {
    const c = JSON.parse(localStorage.getItem('trk.copia') || 'null');
    if (c && c.raw) { raw = c.raw; statoDati = 'ok'; letto = new Date(c.at); daCopia = true; }
  } catch (e) {}
  async function carica() {
    document.querySelectorAll('#aggiornaDati').forEach((b) => { b.disabled = true; });
    try {
      const r = await fetch(API + '?t=' + Date.now());
      if (!r.ok) throw new Error('HTTP ' + r.status);
      raw = await r.json();
      statoDati = 'ok'; messaggio = ''; letto = new Date(); daCopia = false;
      try { localStorage.setItem('trk.copia', JSON.stringify({at: letto.toISOString(), raw})); } catch (e2) {}
    } catch (e) {
      console.error(e);
      daCopia = false;
      if (!raw) { statoDati = 'error'; messaggio = 'Non riesco a leggere il foglio.'; }
      avviso('Non riesco a leggere i dati dal foglio. Riprova tra poco.', true);
    }
    document.querySelectorAll('#aggiornaDati').forEach((b) => { b.disabled = false; });
    cache = {};
    pianifica();
  }

  // ---------- PIN e salvataggi ----------
  const chiavePin = (chi) => 'trk.pin.' + chi;
  const pinSalvato = (chi) => { try { return localStorage.getItem(chiavePin(chi)) || ''; } catch (e) { return ''; } };
  const dimenticaPin = (chi) => { try { localStorage.removeItem(chiavePin(chi)); } catch (e) {} aggiornaStato(); };

  async function post(corpo) {
    const r = await fetch(API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(corpo)});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  function chiediPin(chi) {
    const p = pinSalvato(chi);
    if (p) return Promise.resolve(p);
    return new Promise((resolve, reject) => {
      const dlg = document.getElementById('dlgPin');
      const inp = document.getElementById('pinInput');
      const err = document.getElementById('pinErrore');
      document.getElementById('pinChi').textContent = NOMI[chi];
      inp.value = ''; err.hidden = true; dlg.hidden = false;
      setTimeout(() => inp.focus(), 0);
      const chiudi = () => { dlg.hidden = true; form.removeEventListener('submit', invia); annulla.removeEventListener('click', esci); };
      const form = document.getElementById('pinForm');
      const annulla = document.getElementById('pinAnnulla');
      const esci = () => { chiudi(); reject(new Error('annullato')); };
      const invia = async (e) => {
        e.preventDefault();
        const pin = inp.value.trim();
        if (!pin) return;
        err.hidden = true;
        try {
          const j = await post({chi, pin, azione: 'verifica'});
          if (!j.ok) { err.textContent = 'PIN sbagliato. Riprova.'; err.hidden = false; inp.select(); return; }
          try { localStorage.setItem(chiavePin(chi), pin); } catch (e2) {}
          chiudi(); aggiornaStato(); resolve(pin);
        } catch (e2) { err.textContent = 'Connessione non riuscita. Riprova.'; err.hidden = false; }
      };
      form.addEventListener('submit', invia);
      annulla.addEventListener('click', esci);
    });
  }

  async function scrivi(percorso, azione, id, valori) {
    const pc = PERCORSI[percorso];
    if (!pc) throw new Error('percorso sconosciuto');
    const [chi, tipo] = pc;
    const pin = await chiediPin(chi);
    avviso('Salvataggio…');
    const j = await post({chi, pin, azione, tipo, id, dati: valori});
    if (!j.ok) {
      if (j.errore === 'PIN errato') dimenticaPin(chi);
      avviso('Non salvato: ' + (j.errore || 'errore'), true);
      throw new Error(j.errore || 'errore');
    }
    avviso('Salvato ✓');
    await carica();
    return j;
  }

  const db = {
    collection: (percorso) => ({add: (riga) => scrivi(percorso, 'aggiungi', null, riga)}),
    doc: (pieno) => {
      const i = pieno.lastIndexOf('/');
      const percorso = pieno.slice(0, i), id = pieno.slice(i + 1);
      return {update: (v) => scrivi(percorso, 'aggiorna', id, v), set: (v) => scrivi(percorso, 'aggiorna', id, v), delete: () => scrivi(percorso, 'elimina', id, null)};
    }
  };
  window.claude = {use: async (n) => (n === 'db' ? db : null)};

  // ---------- Barra di stato ----------
  let timerAvviso = 0;
  function avviso(testo, errore) {
    const t = document.getElementById('avviso');
    if (!t) return;
    t.textContent = testo; t.classList.toggle('errore', !!errore); t.hidden = false;
    clearTimeout(timerAvviso);
    timerAvviso = setTimeout(() => { t.hidden = true; }, errore ? 6000 : 2500);
  }
  function aggiornaStato() {
    document.querySelectorAll('#lettoAlle').forEach((el) => {
      const ora = letto ? letto.toLocaleString('it-IT', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '';
      el.textContent = !letto ? (statoDati === 'error' ? 'Dati non disponibili' : 'Caricamento dati…') : daCopia ? 'Ultima lettura ' + ora + ' · aggiornamento in corso…' : 'Dati letti il ' + ora;
    });
    const chi = params.chi === 'storghy' ? 'storghy' : 'arca';
    document.querySelectorAll('#statoPin').forEach((el) => {
      el.textContent = pinSalvato(chi) ? '🔓 Modifiche sbloccate su questo dispositivo' : '🔒 Per salvare serve il PIN di ' + NOMI[chi];
    });
    document.querySelectorAll('#bloccaPin').forEach((b) => { b.hidden = !pinSalvato(chi); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('#aggiornaDati').forEach((b) => b.addEventListener('click', carica));
    document.querySelectorAll('#bloccaPin').forEach((b) => b.addEventListener('click', () => dimenticaPin(params.chi === 'storghy' ? 'storghy' : 'arca')));
    // Quando si cambia sezione, si disegna quella che compare
    // Quando compare una parte nascosta (una sezione, un modulo), si disegna quello che contiene
    const oss = new MutationObserver((lista) => {
      if (lista.some((m) => m.target.nodeType === 1 && !m.target.hidden && !m.target.closest('[data-draw]') && m.target.querySelector('[data-draw]'))) pianifica();
    });
    oss.observe(document.body, {attributes: true, attributeFilter: ['hidden'], subtree: true});
    pianifica();
    carica();
  });
})();
