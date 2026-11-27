# Quod Scripsi 0.1 · Der Sitzungssaal

Ein lokaler Schreibeditor mit einem gemalten Ratssaal. Vier Berater lesen denselben Absatz aus verschiedenen Blickwinkeln. Danach wägen der Anwalt und die Opposition die These anhand der Beratung ab.

## Starten

1. Unter Windows **Start_Quod_Scripsi.cmd** doppelklicken oder im Projektordner `python app.py` ausführen. Mit eingerichtetem Python Launcher funktioniert auch `py -3 app.py`. Unter macOS oder Linux `python3 app.py` verwenden. Python 3.10 oder neuer genügt.
2. Für die lokalen Wortmeldungen [Ollama](https://ollama.com/download) starten und einmal `ollama pull qwen3:4b` ausführen. Wenn Ollama später gestartet wurde, oben den Modellstatus öffnen und **Verbindung prüfen** wählen.
3. Den Editor im bisherigen Browserprofil unter [127.0.0.1:8765](http://127.0.0.1:8765) öffnen. Entwürfe, Randnotizen und Importe des MVP werden dort weiterverwendet. Ein anderer Port oder ein anderes Browserprofil hat einen eigenen Speicher.

Das Terminal bleibt während der Nutzung geöffnet. Strg+C beendet den Server. Mit `--no-browser` lässt sich der Server ohne automatischen Browserstart ausführen.
Wenn der frühere MVP noch auf Port 8765 läuft, beende zuerst dessen Server. Starte danach Version 0.1 auf derselben Adresse, damit der Browser die bisherigen Entwürfe und Importe findet.

## Eine Runde spielen

- Setze den Cursor in einen Absatz mit mindestens fünf Wörtern. Bei aktiver **Live-Analyse** startet die Runde nach etwa 1,5 Sekunden Schreibpause. **Komitee anhören** startet sie sofort, auch mit **Strg+Enter** beziehungsweise **⌘+Enter**.
- Die vier Berater nehmen zuerst die Denkpose ein. Das Namensschild zeigt, wer liest und wer ansteht. Ein Klick auf eine Figur zeigt unterhalb des Saals ihren Standpunkt in einem Satz. **Ganze Wortmeldung** klappt Begründung, Rückfrage und vorhandene Quellen auf.
- Danach denken Anwalt und Opposition nacheinander. **Beratung** und **Plädoyers** öffnen die vollständigen Beiträge unterhalb des Saals. Die Plädoyers verlinken die aufgegriffenen Beraterstimmen. **Esc** schließt den Lesebereich. **Schreibfokus** vergrößert das Pergament unter der Figurenreihe.
- Wähle in einer Wortmeldung **Frage am Absatz merken**. Ändere den Absatz und klicke auf **Antworten und erneut vorlegen**. Der Rat erhält die alte Fassung, den ausgewählten Beitrag mit Frage und den neuen Absatz. Über **Vorherige Fassung** bleiben frühere Beiträge der aktuellen Sitzung erreichbar.
- **Bibliothek** importiert TXT und Markdown. **Export** lädt den Entwurf samt Randnotizen als Markdown herunter. Im Modus **Demo** laufen dieselben Phasen mit festen, gekennzeichneten Beispielen ohne Ollama.

## Ablauf und Daten

Editor und Modellserver kommunizieren über Loopback. Entwürfe, Randnotizen, gemerkte Fragen und Importe liegen im Browserprofil. Die Wortmeldungen selbst bleiben bis zum Neuladen im geöffneten Tab. Exportiere Entwürfe, die du außerhalb des Browsers sichern möchtest. Quellenlinks können externe Websites öffnen.

Qwen bearbeitet eine Rolle nach der anderen und bleibt zwischen erfolgreichen Anfragen zehn Minuten geladen. Die Zustellung gehört immer zu einer Absatzfassung. Beim Ändern des aktiven Absatzes läuft die bereits gestartete Anfrage aus. Weitere Stimmen für diese Fassung entfallen. Der Editor und die lokale Stichwortsuche sind auch bei einer fehlgeschlagenen oder abgebrochenen Runde verfügbar. Fehlgeschlagene Stimmen lassen sich aus der aktuellen Wortmeldung erneut anfragen.

Der Rat liest bis zu 4.200 Zeichen pro Absatz. Bei längeren Absätzen bleibt der gesamte Entwurf im Editor und Export erhalten. Fundstellen werden aus der lokalen Bibliothek angezeigt. Eine Modellmarkierung erscheint nur an einem wörtlichen Ausschnitt der übergebenen Fassung.

## Prüfung

Die Schulweg-These aus der Übergabe lief in der ersten 0.1-Fassung in Chromium mit lokalem Qwen3 4B auf einer RTX 3070 und Ollama 0.40.16. Alle zwölf Wortmeldungen kamen ohne Wiederholung an. Gemessen wurde ab der ersten Modellanfrage bis zur letzten Antwort jeder Runde.

- **Erste Runde mit Kaltstart · 77,2 Sekunden.** Die Opposition sprach das mögliche Ausweichen auf weniger regulierte Bereiche an. Beide Plädoyers verlinkten die Berater, auf die sie sich bezogen.
- **Erneute Vorlage mit warmem Modell · 78,6 Sekunden.** Der überarbeitete Absatz ergänzte eine befristete Sperre, eine betreute Ausstiegsstelle und Zählungen am Tor sowie in zwei Nebenstraßen. Pro und Contra griffen die Messung und das Verlagerungsrisiko auf. Offen blieb unter anderem, wie die Nutzung der Ausstiegsstelle erfasst werden soll.

Im Browser wurden auch die Tastaturbedienung, der Wechsel zwischen Fassungen und Entwürfen, die Ansichten bei 1440 und 390 Pixeln sowie Randnotizen und Markdown-Export geprüft. Modellfehler und Wiederholung wurden mit einem simulierten Ausfall geprüft. Einzelne echte Qwen-Beiträge enthielten sprachliche Fehler.

Für das überarbeitete Layout wurde zusätzlich bei acht Breiten von 320 bis 1920 Pixeln geprüft, ob Figuren, Schreibfeld und Bedienelemente getrennt bleiben. Eine echte Schulweg-Runde mit den neuen Rollenprompts prüfte die Kurzfassung und die aufklappbare Wortmeldung für alle sechs Figuren.
