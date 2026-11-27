# Quod Scripsi · Lokaler MVP

Ein Schreibeditor für Essays und freie Entwürfe. Nach einer kurzen Schreibpause untersucht die Live-Analyse den aktiven Absatz. Links erscheinen mögliche nächste Gedanken. Rechts stehen passende Originalauszüge aus der Bibliothek. Markierte Formulierungen gehören zu einem Absatz mit Fundstellen.

## Starten

Benötigt Python 3.10 oder neuer. Für die KI-Analyse brauchst du zusätzlich eine aktuelle Version von [Ollama](https://ollama.com/download).

1. ZIP vollständig entpacken.
2. Ollama installieren und starten. Im Terminal einmal das Modell laden:

   ```text
   ollama pull qwen3:4b
   ```

3. Unter Windows **Start_Quod_Scripsi.cmd** doppelklicken. Alternativ im entpackten Ordner unter Windows `py -3 app.py` ausführen. Unter macOS oder Linux `python3 app.py` ausführen.
4. Der Editor öffnet sich im Browser unter [127.0.0.1:8765](http://127.0.0.1:8765). Falls Ollama erst nach dem Editor startet, oben auf den Modellstatus und dann auf **Verbindung prüfen** klicken.

Das Terminalfenster bleibt während der Nutzung geöffnet. Zum Beenden Strg+C drücken. Ist Port 8765 belegt, kannst du mit `--port 8766` starten. Ein anderer Port bekommt einen eigenen Browserspeicher.

## Einmal durchspielen

- Der Beispielentwurf beginnt mit einem Gedanken zu Freiheit und Schaden. Setze den Cursor in den ersten Absatz und warte kurz. Ohne Ollama zeigt die App gekennzeichnete Stichworttreffer. Mit Modell erscheint nach der ersten Ladezeit eine Qwen-Analyse.
- Wechsle zum zweiten Absatz oder schreibe über Kunst und Leid. Die Seitenleisten folgen dem Cursor. Mit **Strg+Enter** kannst du den Absatz sofort analysieren, auf dem Mac auch mit **⌘+Enter**.
- Öffne die Passage, lies Kontext und Ausgabe und speichere sie oder eine Frage als Randnotiz.
- Unter **Bibliothek** kannst du eigene TXT- oder Markdown-Dateien hinzufügen. Sie werden in lokal durchsuchbare Textabschnitte geteilt. **Export** lädt deinen Entwurf samt Randnotizen als Markdown herunter.

## Daten und Quellen

Server, Editor und Ollama kommunizieren über die lokale Loopback-Adresse. Entwürfe, Randnotizen und Importe liegen in diesem Browserprofil. Beim Löschen der Browserdaten gehen sie verloren. Der Markdown-Export sichert Entwurf und Randnotizen. Quellenlinks können externe Websites öffnen.

Die mitgelieferte Sammlung umfasst sieben ausgewählte Ausgangstexte. Die App zeigt kurze überprüfbare Passagen mit Werk, Abschnitt und Link. Die längeren Fassungen liegen bei den jeweiligen Anbietern. Die Suche wählt aus dieser Sammlung und passenden eigenen Textabschnitten aus. Die Analyse wird lokal von Qwen3 4B erzeugt. Automatische Markierungen für Qwen-Ergebnisse erscheinen nur, wenn der vom Modell genannte Wortlaut tatsächlich im Entwurf steht und eine Fundstelle vorliegt.

Quellcode liegt in `app.py` und `static/`. Der lokale Server verwendet die Python-Standardbibliothek. Das Modell wird separat über Ollama bezogen.
