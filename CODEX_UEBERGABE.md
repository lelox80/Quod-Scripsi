# Quod Scripsi · Der Sitzungssaal
## Codex-Übergabe für Version 0.1

**Auftrag:** Baue den mitgelieferten lokalen Quod-Scripsi-MVP zu einem spielbaren 2D-Sitzungssaal aus. Der Nutzer schreibt seine eigene These und sitzt sechs gemalten Figuren gegenüber. Erst lesen und beraten die vier Mitglieder des Komitees. Dann denken der Anwalt und die Opposition über denselben Absatz und die Beratung nach. Am Ende können beide Plädoyers und alle einzelnen Beraterstimmen gelesen werden. Nach einer Überarbeitung können sie zur vorherigen Runde Stellung nehmen.

Der Startpunkt ist der lauffähige MVP im Repo-Stamm. Python stellt den Editor lokal bereit, der Browser speichert Entwürfe, und der Python-Server ruft Ollama mit `qwen3:4b` auf. Der MVP enthält bereits lokale Bibliothek, Textmarkierungen, Randnotizen und Markdown-Export. Erweitere diesen Pfad und übernimm bestehende Entwürfe und Importe aus dem aktuellen Browserprofil.

---

## 1. Bildaufbau und Verhalten

Die Referenz ist `art/layout-vorlage.png`. `art/sitzungssaal-konzept.png` zeigt die angestrebte Komposition. `art/sitzungssaal-leer.png` ist der Hintergrund für die Laufzeit.

- **Perspektive:** Der Nutzer blickt von seinem Schreibpult in einen spätmittelalterlichen Ratssaal. Gemalte 2D-Ebenen, warmes Kerzenlicht, dunkles Holz und Putz. Verwende die mitgelieferte Grafik als visuellen Maßstab. Stelle Dialoge und Zustände als echte UI-Elemente dar.
- **Vordergrund links:** der Anwalt. **Vordergrund rechts:** die Opposition. Beide sitzen tiefer im Bild und sind etwa 25–35 % größer als die Berater. Die Figuren liegen als unabhängig schaltbare Ebenen über dem leeren Saal.
- **Hintere Bank, links nach rechts:** Bauer, Poet, Geistlicher, Professor. Jede Figur ist über Porträt und Namensleiste aufrufbar.
- **Unten mittig:** Ein normales, zugängliches Schreibfeld auf dem Pergament. Der Hintergrund darf perspektivisch gezeichnet sein. Der eigentliche Text bleibt waagrecht, gut kontrastiert und in angenehmer Zeilenlänge. Beim Tippen bleiben Cursor, Scrollposition und Pult stabil. Ein Fokusknopf kann die Schreibfläche vergrößern.
- **Wortmeldung:** Beim Klick auf eine Figur öffnet sich ihre Aussage in einer ruhigen, spielartigen Dialogfläche. Ein Klick auf «Plädoyers» öffnet Pro und Contra nebeneinander. An jedem Plädoyer sind die Berater verlinkt, deren Gedanken darin aufgegriffen werden. Die Auflistung «Beratung» zeigt auch die übrigen Wortmeldungen.
- **Schmale Fenster:** Hauptfiguren zuerst, die vier Berater in einer kompakten Bank darunter, dann der Editor und ein aufklappbarer Dialog. Alle Steuerelemente sind per Tastatur bedienbar. Während der Eingabe öffnet sich der Dialog nur auf Nutzeraktion. Beschriftungen benennen den jeweiligen Zustand zusätzlich zur Pose.

### Figuren und Assets

In jeder Figuren-PNG ist der Ausschnitt in eine Matrix mit zwei Spalten und zwei Zeilen geteilt. Jede Zelle misst **768 × 512 px**. Die obere Zeile zeigt die Ruhepose, die untere die Denkpose. Halte je Figur über beide Posen denselben Fußpunkt, dieselbe Größe und dieselbe Ebene. Die Atlanten enthalten einen Alphakanal und weiche Ausläufe. Prüfe die Kanten auf dem Saalhintergrund.

| Figur | Atlas und Spalte | Ruhe- und Denkpose | Auftrag an die KI |
|---|---|---|---|
| Der Anwalt · Pro | `figuren-anwalt-opposition.png`, links | Indigo und silberne Brosche. Im Denken Finger am Kinn, Blick nach unten. | Gib der konkreten These ihre stärkste faire Fassung. Zeige, unter welchen Annahmen sie trägt, und verwende passende Gedanken aus der Beratung. |
| Die Opposition · Contra | `figuren-anwalt-opposition.png`, rechts | Weinroter Mantel, geflochtenes Haar. Im Denken skeptischer Blick, offene Hand. | Finde den stärksten Einwand gegen dieselbe These. Kläre, ob die Schwachstelle in einem Beleg, einem Schluss oder einem Wertkonflikt liegt. |
| Der Bauer | `figuren-bauer-poet.png`, links | Arbeitsweste und helle Leinenärmel. Im Denken zählt er an den Fingern ab. | Hausverstand und Grundannahmen. Vereinfache, benenne betroffene Menschen und prüfe den Gedanken an einem konkreten Alltagsszenario. |
| Der Poet | `figuren-bauer-poet.png`, rechts | Grüne Kleidung, ockerfarbener Schal. Im Denken Feder an der Wange. | Eröffne durch eine Szene, Metapher oder einen Perspektivwechsel eine neue Richtung. Unterscheide sprachliches Bild und Tatsachenbehauptung. |
| Der Geistliche | `figuren-geistlicher-professor.png`, links | Dunkler Habit, Holzkreuz. Im Denken liest er in einem Buch. | Katholische, konservativ-theologische Perspektive. Unterscheide Schriftwort, kirchliche Lehre, deine Anwendung und das praktische Urteil. Verwende wörtliche Bibelzitate ausschließlich aus tatsächlich verfügbaren Quellpassagen mit verifizierter Fundstelle. |
| Der Professor | `figuren-geistlicher-professor.png`, rechts | Graublaue Robe, runde Brille. Im Denken hebt er die Brille an. | Moderne, aufgeklärte Perspektive. Präzisiere Begriffe, trenne Beobachtung und Bewertung und benenne, welche Prüfung oder Evidenz eine These stützen oder schwächen könnte. |

Beim Wechsel in die Denkpose reichen 120–180 ms für eine Überblendung. Mit reduzierter Bewegung wechselt das Bild direkt. Nach Abschluss kehrt die Figur in die Ruhepose zurück. Eine kleine Beschriftung wie «Wortmeldung bereit» zeigt, dass sie anklickbar ist. Sprechzustand und Auswahl dürfen dieselbe Ruhegrafik verwenden.

## 2. So läuft eine Runde

1. **Schreiben.** Live-Schalter an. Nach etwa 1,5 Sekunden Schreibpause wird der aktive Absatz ab einer sinnvollen Mindestlänge als fester Stand eingereicht. «Komitee anhören» startet dieselbe Runde auf Wunsch sofort.
2. **Beratung.** Bauer, Poet, Geistlicher und Professor wechseln in ihre Denkpose. Der Anwalt und die Opposition bleiben sichtbar in Ruhe. Die vier Berater bekommen unabhängig voneinander denselben Absatz, kurzen Kontext und verfügbare Quellenauszüge. Jede abgeschlossene Aussage ist sofort per Klick lesbar. Abweichende Ansichten bleiben sichtbar.
3. **Plädoyers.** Erst wenn alle vier Berater abgeschlossen haben oder mit einem sichtbaren Fehler beendet wurden, starten Anwalt und Opposition. Sie erhalten denselben Absatz und dieselben fertigen Beraterbeiträge. Ab hier geht nur die jeweils arbeitende Hauptfigur in die Denkpose. Pro und Contra können auf denselben Berater aus unterschiedlichen Gründen zurückgreifen.
4. **Auswertung.** «Plädoyers» zeigt beide Aussagen mit Beraterlinks. Jede Wortmeldung nennt die angesprochene Passage und endet möglichst mit einer konkreten Frage, an der du weiterschreiben kannst. Bei einer unklaren These darf die Hauptaussage eine präzise Rückfrage sein.
5. **Antworten und erneut vorlegen.** Merke eine Frage am Absatz, überarbeite den eigenen Text und lege ihn erneut vor. Gib der nächsten Runde den alten Absatz, die kurze relevante Wortmeldung und die Überarbeitung mit. Mindestens eine Figur benennt, welcher Punkt durch die Änderung geklärt ist und welche Frage offen bleibt. Der Nutzer steuert die Runde. Der Editor bleibt auch während einer Inferenz benutzbar.

Wenn eine Eingabe während der Runde geändert wird, bleibt der zuletzt fertige Stand lesbar und sichtbar als «Vorherige Fassung». Veraltete Antworten dürfen weder den neueren Absatz markieren noch dessen Protokoll überschreiben. Neue Eingaben werden zusammengefasst, damit längeres Tippen keine Warteschlange aus alten Fassungen erzeugt.

## 3. Lokale Modellintegration

- **Ein Modell, sechs Rollen.** Verwende das bestehende lokale Ollama-`qwen3:4b`. Jede Figur hat einen eigenen Systemprompt und eine eigenständig lesbare Antwort. Der Grundauftrag und die Formatregeln können geteilt werden. Beratungsprompts erhalten die übrigen Beraterantworten erst in der nächsten Runde, falls relevant.
- **Zwei echte Phasen.** Für den ersten stabilen Durchlauf auf der RTX 3070 eine Modellanfrage gleichzeitig einplanen. Zeige in der Beratungspose, wer liest und wer ansteht. Zeige danach pro Hauptfigur ihre echte Verarbeitung. Halte das Modell zwischen Aufrufen warm und die Antworten kurz. Miss Ende-zu-Ende-Zeit mit Aufwärm- und Folgerunde. Falls die Wartezeit stört, teste später gebündelte strukturierte Antworten pro Phase mit separaten Rollenfeldern.
- **Struktur statt freier Textblöcke.** Validierter Antworttyp mit `roleId`, `anchorText`, `statement`, `nextQuestion`, optional `sourceIds` und für die Hauptfiguren `advisorIds`. Die API ergänzt `roundId`, `draftId`, eindeutige Absatzreferenz und Status. Prüfe IDs gegen die tatsächlich übergebenen Quellen und Figuren. Markiere nur wörtlich vorhandene Textstellen aus der richtigen Absatzfassung. Quellenlinks kommen aus der Bibliothek. Das Modell schreibt keine URLs oder Zitate aus dem Gedächtnis in die UI.
- **Lokal und robust.** Den Server weiter auf Loopback betreiben und bestehende Host-/Token-Prüfung erhalten. Bei fehlendem Modell, Zeitüberschreitung, ungültiger Antwort oder abgebrochener Runde bleiben Editor, Entwürfe und Quellen verfügbar. Betroffene Wortmeldung hat einen sichtbaren Zustand mit Wiederholung. Eine Modellantwort darf den Entwurf nie direkt verändern.
- **Zustelllogik.** Wähle die einfachste Lösung, die Zwischenstände zuverlässig zeigt, z. B. einzelne sequenzielle Aufrufe aus dem bestehenden JavaScript mit einer serverseitigen Begrenzung. Der Phasenwechsel, die Denkposen und die fertigen Wortmeldungen hängen am selben Rundenzustand. Simulierter Modelladapter für reproduzierbare Tests, anschließend mindestens eine echte lokale Runde.

## 4. Erste Umsetzung im Repo

1. Bestehenden MVP ausführen und aktuelle Start-, Speicher- und Analysepfade prüfen. Übernimm den bisherigen Storage-Key und pflege Erweiterungen so ein, dass alte Entwürfe geladen werden.
2. Szene mit dem leeren Saal, den sechs interaktiven 2D-Figuren, zwei Posen pro Figur und dem funktionsfähigen Editor umsetzen. Verwende in der ersten visuellen Prüfung feste Beispielantworten, gekennzeichnet als Demo.
3. Die echte zweiphasige Modellrunde anbinden. Danach Ansicht für beide Plädoyers, Klick auf einzelne Berater, Frage merken und «Antworten und erneut vorlegen» verbinden. Den Demo-Modus über eine ausdrückliche Auswahl erreichbar machen, falls er bestehen bleibt.
4. Browserablauf und echte Modellrunde prüfen. Wenn Performance, Laufzeitverhalten oder Komposition auf der Zielhardware noch nicht beurteilt werden konnten, im README konkret festhalten. MVP-Start unter Windows als normalen Einstieg erhalten.

### Abnahme für 0.1

- Alle sechs Figuren sind bei großer Ansicht gleichzeitig sichtbar. Anwalt und Opposition sind links und rechts klar näher am Nutzer, der Text bleibt auf dem Pult.
- Die vier Berater wechseln vor den beiden Hauptpersonen in die Denkpose. Pro und Contra beginnen erst nach Ende der Beratung. Jeder hat genau eine klar zugeordnete Ruhe- und Denkpose.
- Zu einem Absatz gibt es vier eigenständige Beraterstimmen und je ein nachvollziehbares Pro- und Contra-Plädoyer. Ein Beraterlink springt zur tatsächlichen Aussage. Eine fehlgeschlagene Stimme ist sichtbar.
- Schnell zwischen Absätzen, Entwürfen und Fassungen wechseln. Alte Ergebnisse werden nie dem neuen Text zugeordnet. Während der Modellantwort weiterschreiben und Text markieren. Cursorposition und Eingabe bleiben stabil.
- Eine Überarbeitung mit Bezug zur vorigen Frage erzeugt eine erkennbare Fortsetzung der Diskussion. Randnotizen und Markdown-Export funktionieren weiterhin.
- Bei ausgeschaltetem Ollama, fehlendem Modell oder deaktivierter Live-Analyse bleibt die Schreibansicht verfügbar. Mit der Tastatur lassen sich Figuren anwählen, Dialoge schließen und der Schreibfokus wiederherstellen.
- Test mit der These «Die Gemeinde sollte Parkplätze direkt vor dem Schultor streichen, wenn der Schulweg dadurch sicherer wird». Eine brauchbare Runde thematisiert sowohl die konkrete Gefahrenstelle als auch mögliche Verlagerung, und die Perspektiven der vier Berater bleiben unterscheidbar.

## Umfang

Version 0.1 besteht aus einem Saal, sechs Figuren, zwei Posen je Figur, einer echten lokalen Beratungsrunde und dem bestehenden Editor mit Bibliothek. Spielgefühl entsteht durch Blickrichtung, die Abfolge der Wortmeldungen, Auswahl der Sprecher und deren Reaktion auf eine überarbeitete These.
