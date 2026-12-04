# Ringkönig – Box-Karriere

Box-Karrieresimulator im Browser: vom Amateur im Vereinsgym bis zum Weltmeister.
Three.js-Arena mit Pixel-Sprites, Handy-Oberfläche mit Apps (Kämpfe, Training, Sponsoring, Bank, Straße …),
Prolog, Bruder-Story, Straßenkämpfe, Gangs, Easter Eggs und ein Online-1v1 mit Lobby-Code und Rollback-Netcode.

## Spielen

Die fertige Version liegt in `docs/index.html` – eine einzige Datei, die ohne Server im Browser läuft.
Mit GitHub Pages (Settings → Pages → Branch `main`, Ordner `/docs`) ist sie unter
`https://<nutzer>.github.io/ringkoenig/` erreichbar. Dort funktioniert auch der Online-Modus.

## Bauen

Voraussetzungen: Node.js und Python 3.

```bash
npm install
python3 build.py          # baut dist/index.html
cp dist/index.html docs/index.html
```

`build.py` bündelt `src/` mit esbuild und setzt das Ergebnis in `index.template.html` ein.

## Aufbau

| Ordner / Datei | Inhalt |
| --- | --- |
| `src/fight.js` | Kampf-Engine (deterministisch, feste 60-Hz-Schritte, eigener Zufallsgenerator) |
| `src/fightView.js` | Kampfansicht, HUD, Ringsprecher, Titelzeremonie |
| `src/career.js` | Karriere, Welt, Rangliste (Top 100), Story, Sponsoren, Perks |
| `src/ui.js` | Handy-Oberfläche und alle Apps |
| `src/net.js` | Online-Modus: PeerJS-Lobby und Rollback-Netcode |
| `src/data.js` | Spieldaten (Trainer, Sponsoren, Verletzungen, Perk-Baum …) |
| `src/sounds.gen.js` | eingebettete Sounds (Base64) |
| `test/` | Test- und Simulationsskripte (Node und Playwright) |

## Credits

- Schlag-, Button-Sounds und Zählstimme: Kenney (kenney.nl), CC0
- Ringsprecher-Ansagen: synthetisiert mit der Piper-Stimme „norman“ (trainiert auf gemeinfreien LibriVox-Aufnahmen)
- Engine: three.js (MIT), PeerJS (MIT), esbuild (MIT)
