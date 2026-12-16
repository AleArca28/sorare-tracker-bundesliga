# Tracker Sorare Bundesliga

Sito statico (Netlify) per seguire i percorsi Sorare di **Arca** e **Storghy**.

- I dati vengono dal foglio Google "Bundesliga Sorare", letti tramite lo script del foglio (`js/runtime.js`, costante `API`).
- Roster e premi si salvano nelle schede *Roster/Premi Arca* e *Roster/Premi Storghy*: ogni percorso si modifica solo con il suo PIN (impostato nelle proprietà dello script, mai nel codice).
- Netlify pubblica la cartella così com'è (vedi `netlify.toml`): nessuna build.
