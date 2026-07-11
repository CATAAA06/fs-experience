# FS-X

*Passion. Experience. Strategy. Results.*

Il mondo Formula Student, per tutti: un videogioco manageriale (**FS-X Manager**, stile F1 Manager ma Formula Student) e le esperienze reali di **FS-Xperience** — **FS-X Lab** (engineer for a day) e **FS-X Event** (guida una vera monoposto FS in pista). Tema brand: nero + rosso + oro, dal deck ufficiale FS-X.

🌐 **Sito live:** https://cataaa06.github.io/fs-experience/

## Pagine

| Pagina | Contenuto |
|---|---|
| `index.html` | Chi siamo e cosa presentiamo |
| `game.html` | Anteprima di FS Manager + **demo giocabile** nel browser |
| `experience.html` | FS Experience: le due opzioni |
| `fs-lab.html` | FS Lab — dettagli, prezzi, prenotazione |
| `fs-event.html` | FS Event — dettagli e calendario eventi |
| `car.html` | La macchina: caratteristiche e produzione |
| `social.html` | Video e contenuti social |
| `team.html` | La collaborazione con il team |

## Struttura

Sito statico, nessuna build: HTML + CSS (`styles.css`) + JS vanilla. Navbar e footer con i loghi di partner, partner tecnici e circuiti sono iniettati su ogni pagina da `shared.js`. La demo del gioco è in `game.js`.

Per i loghi reali: aggiungere le immagini in `assets/partners/` e sostituire i segnaposto `.logo-ph` in `shared.js` con `<img>`.

## Sviluppo locale

Basta aprire `index.html` nel browser, oppure servire la cartella con un qualsiasi server statico. Ogni push su `main` viene pubblicato automaticamente su GitHub Pages in ~1 minuto.
