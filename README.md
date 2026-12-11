# Coach tecnica

App web (si apre da Safari su iPhone) che guarda la fotocamera, riconosce la posizione del corpo con
MediaPipe Pose e, mentre ti alleni, conta le ripetizioni e ti avvisa a voce degli errori principali.

## Esercizi (v1)

| Esercizio | Inquadratura | Cosa controlla |
|---|---|---|
| Leg press | di lato, all'altezza del sedile | profondità (ginocchio ~90°), discesa ≥ 1,2", ginocchia non bloccate |
| Stacchi gambe tese | di lato, all'altezza dell'anca, 3–4 m | ginocchia quasi tese (≥ 135°), mani sotto il ginocchio, discesa ≥ 1,5" |
| Trazioni | di fronte o di lato | mento sopra la sbarra, braccia distese in basso, discesa ≥ 1" |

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
- `src/exercises/`: un file per esercizio (misure e regole di valutazione)
- `src/tracker.js`: collega i landmark di ogni frame all'esercizio
- `src/setSummary.js`: riepilogo della serie e frase da pronunciare
- `src/pose.js`, `src/voice.js`, `src/app.js`: MediaPipe, voce, interfaccia

## Limiti

- Il telefono deve stare fermo e inquadrare tutto il corpo; luce buona.
- Il modello vede in 2D: la schiena curva negli stacchi non si misura in modo affidabile, quindi non viene segnalata.
- Le soglie sono un punto di partenza: vanno tarate dopo le prime prove in palestra.
