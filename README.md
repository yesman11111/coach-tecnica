# Coach tecnica

App web (si apre da Safari su iPhone) che guarda la fotocamera, riconosce la posizione del corpo con
MediaPipe Pose e, mentre ti alleni, conta le ripetizioni e ti avvisa a voce degli errori principali.

## Esercizi

Tutta la scheda (28 esercizi), divisi per giorno: l'app si apre sul giorno di oggi.

- **Lunedì**: leg press, stacchi gambe tese, affondi, leg extension, leg curl, calf in piedi, calf press, alzate laterali ai cavi, lat presa neutra
- **Martedì**: curl ai cavi, french press, hammer curl, pushdown corda, reverse pec deck
- **Mercoledì**: alzate laterali manubri, panca inclinata ai cavi, trazioni, chest press, rematore, croci, crunch
- **Venerdì**: alzate posteriori, lat presa larga, T-bar, pullover, panca ai cavi, reverse pec deck, curl su panca inclinata, pushdown barra, Pallof press

Per ogni esercizio: ampiezza del movimento, posizione di partenza, compensi (busto che dondola, gomiti che si spostano) e velocità della fase negativa.
Polpacci, croci, alzate posteriori e crunch usano un conteggio adattivo: l'app impara l'escursione durante la serie.

## Durante e dopo la serie

- **Obiettivi del giorno**: carico, ripetizioni per serie e recupero della settimana (`src/targets.js`, da aggiornare dopo ogni seduta). A fine serie confronta le ripetizioni con l'obiettivo.
- **RIR stimato dalla velocità**: dalla 3ª ripetizione confronta la velocità della spinta con le prime due; al −25% dice "ancora una o due", al −40% "vicino al cedimento".
- **Timer di recupero** automatico dopo ogni serie, con avviso a 10" e "+30\"" / "Salta".
- **Sinistra/destra**: negli affondi (gamba avanti) e nei curl/tricipiti se inquadrati di fronte.
- **Video della serie** con lo scheletro sopra: "Rivedi la peggiore", tocca una ripetizione per rivederla, "Salva video".
- **Storico** sul telefono (localStorage): grafico del massimale stimato (Epley) o delle ripetizioni a corpo libero, ultime serie.

- **Taratura personale**: dopo 6 ripetizioni pulite di un esercizio impara la tua escursione abituale; poi avvisa se una ripetizione è più corta del 20% e fa partire subito il conteggio adattivo.
- **Invia al coach**: video + file `.json` con le misure e i punti del corpo di ogni fotogramma. Su iPhone: "Salva su File" › iCloud Drive › *Coach tecnica* (cartella letta dal Mac).
- **Storico**: "Copia tutto lo storico" (testo da incollare in chat), "Cancella oggi" (serie e taratura di oggi), "Azzera taratura".

Oltre alla fotocamera in diretta puoi anche caricare un video già registrato ("Analizza un video").
A fine serie: riepilogo con errori per ripetizione e "Copia riepilogo" da incollare in chat.

## Avvio in locale

```bash
python3 -m http.server 8790
```

Poi apri http://localhost:8790. La fotocamera funziona solo su `localhost` o su un indirizzo **https**:
per usarla dall'iPhone la cartella va pubblicata su un hosting statico https (GitHub Pages, Netlify, Vercel…).
Non serve nessun passaggio di build: si pubblica la cartella così com'è.

## Test

```bash
npm test
```

## Struttura

- `src/geometry.js`: angoli, lato più visibile, smussatura
- `src/repEngine.js`: conteggio ripetizioni con isteresi e tempi di discesa/risalita
- `src/exercises/`: catalogo per giorno (`index.js`), misure (`measures.js`), controlli riutilizzabili (`checks.js`) ed esercizi per gruppo
- `src/tracker.js`: collega i landmark di ogni frame all'esercizio
- `src/setSummary.js`: riepilogo della serie e frase da pronunciare
- `src/pose.js`, `src/voice.js`, `src/app.js`: MediaPipe, voce, interfaccia

## Limiti

- Il telefono deve stare fermo e inquadrare tutto il corpo; luce buona.
- Il modello vede in 2D: la schiena curva negli stacchi non si misura in modo affidabile, quindi non viene segnalata.
- Le soglie sono un punto di partenza: vanno tarate dopo le prime prove in palestra.
