"use strict";

const $ = (id) => document.getElementById(id);
const ui = {
  title: $("title"), editor: $("editor"), mirror: $("editor-mirror"), drafts: $("drafts"),
  status: $("working-status"), sourceList: $("source-list"), sourceEmpty: $("source-empty"),
  library: $("library-dialog"), setup: $("setup-dialog"), auto: $("auto-analysis"),
};
const TOKEN = document.querySelector('meta[name="local-token"]').content;
const STORAGE_KEY = "quod-scripsi-mvp-v1";
const example = {
  id: "example",
  title: "Wo endet meine Freiheit?",
  body: "Der Staat sollte sich erst dann in meine Entscheidungen einmischen, wenn ich damit anderen schade.\n\nHeißt Freiheit auch, dass ich mich an Regeln halte, die ich gemeinsam mit anderen beschließen konnte?",
  notes: [],
};
const stopWords = new Set(("aber alle alles auch auf aus bei bin bis dabei damit dann das dass dein dem den denn der des die dir doch dort durch ein eine einem einen einer eines er etwa etwas freue für ganz gegen habe haben hat hier hin ich ihm ihn ihr ihre im in ist ja kann kein mit muss nach neben noch nur oder sehr sein seine sich sie sind so soll sollte schon über um und uns unter vom von vor war was weil weiter welche welchem welchen welcher wenn werden wie wieder wir wird wo zu zum zur zwischen man dene dieser dieses diese einem können").split(" "));
let corpus = [];
let modelState = "checking";
let storageWorks = true;
let activeIndex = 0;
let libraryMessage = "";
let selectedSource = "";
const lookups = new Map();
const importTerms = new WeakMap();

function initialState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.drafts) && saved.drafts.length && Array.isArray(saved.imports)) return saved;
  } catch {
    storageWorks = false;
  }
  return { current: example.id, drafts: [structuredClone(example)], imports: [], auto: true };
}

const state = initialState();

function current() {
  return state.drafts.find((draft) => draft.id === state.current) || state.drafts[0];
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageWorks = true;
  } catch {
    storageWorks = false;
  }
  const message = storageWorks ? "Lokal gespeichert" : "Speicher voll oder gesperrt · Export nutzen";
  if ($("save-state").textContent !== message) $("save-state").textContent = message;
  return storageWorks;
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function action(label, handler, className = "text-button") {
  const element = node("button", label, className);
  element.type = "button";
  element.addEventListener("click", handler);
  return element;
}

function fold(value) {
  return value.toLocaleLowerCase("de").normalize("NFKD").replace(/\p{M}/gu, "").replaceAll("ß", "ss");
}

function terms(value) {
  return new Set(fold(value).match(/[\p{L}\p{N}]{3,}/gu)?.filter((word) => !stopWords.has(word)) || []);
}

function pieces(body = ui.editor.value) {
  const split = [];
  const pattern = /\n[ \t]*\n(?:[ \t]*\n)*/g;
  let start = 0;
  for (const separator of body.matchAll(pattern)) {
    split.push({ text: body.slice(start, separator.index), start, end: separator.index });
    start = separator.index + separator[0].length;
  }
  split.push({ text: body.slice(start), start, end: body.length });
  return split;
}

function syncParagraphIds(before, after, ids) {
  const oldBlocks = pieces(before).map(({ text }) => text);
  const newBlocks = pieces(after).map(({ text }) => text);
  if (!Array.isArray(ids) || ids.length !== oldBlocks.length) {
    ids = oldBlocks.map(() => crypto.randomUUID());
  }
  if (before === after) return ids;

  let head = 0;
  let oldTail = oldBlocks.length;
  let newTail = newBlocks.length;
  while (head < oldTail && head < newTail && oldBlocks[head] === newBlocks[head]) head++;
  while (oldTail > head && newTail > head && oldBlocks[oldTail - 1] === newBlocks[newTail - 1]) {
    oldTail--;
    newTail--;
  }
  const middle = newBlocks.slice(head, newTail).map(() => crypto.randomUUID());
  if (oldTail - head === 1 && newTail - head === 1) middle[0] = ids[head];
  const updated = [...ids.slice(0, head), ...middle, ...ids.slice(oldTail)];
  if (oldBlocks.length !== newBlocks.length) {
    // An inserted or deleted duplicate makes matching by position ambiguous.
    const hasDuplicates = (blocks) => {
      const counts = new Map();
      for (const text of blocks) counts.set(text, (counts.get(text) || 0) + 1);
      return counts;
    };
    const oldCounts = hasDuplicates(oldBlocks);
    const newCounts = hasDuplicates(newBlocks);
    return updated.map((id, index) => {
      const text = newBlocks[index];
      return oldCounts.get(text) > 1 || newCounts.get(text) > 1 ? crypto.randomUUID() : id;
    });
  }
  return updated;
}

function syncActive() {
  const cursor = ui.editor.selectionStart;
  const blocks = pieces();
  const index = blocks.findIndex((block) => cursor <= block.end);
  const next = index < 0 ? blocks.length - 1 : index;
  const changed = activeIndex !== next;
  if (changed) selectedSource = "";
  activeIndex = next;
  return changed;
}

function sourceById(id) {
  return corpus.find((row) => row.id === id) || state.imports.flatMap((item) => item.parts).find((row) => row.id === id);
}

function localMatches(text) {
  const folded = fold(text);
  const wordSet = terms(text);
  const builtIn = corpus.map((row) => {
    const hits = row.tags.filter((tag) => folded.includes(fold(tag)));
    const strong = hits.filter((tag) => !["freiheit", "gleichheit", "gesetz", "leid", "kunst", "schön", "staat", "demokratie", "autorität"].includes(tag));
    return { row, score: strong.length * 2.25 + (hits.length - strong.length) * .6 };
  }).filter(({ score }) => score >= 2.1);
  const imported = state.imports.flatMap((item) => item.parts).map((row) => {
    if (!importTerms.has(row)) importTerms.set(row, terms(row.quote));
    const comparison = importTerms.get(row);
    const overlap = [...wordSet].filter((word) => comparison.has(word)).length;
    return { row, score: overlap >= 2 ? overlap * 1.1 : 0 };
  }).filter(({ score }) => score >= 2.1);
  return [...builtIn, ...imported].sort((a, b) => b.score - a.score);
}

function fallback(text) {
  const matches = localMatches(text).slice(0, 3);
  const firstSentence = text.trim().match(/^[^.!?\n]+[.!?]?/)?.[0].trim() || "";
  return {
    mode: "lookup",
    focus: firstSentence.length <= 200 ? firstSentence : firstSentence.slice(0, 180).replace(/\s+\S*$/, ""),
    matches: matches.map(({ row }) => ({ source: row.id, relation: "Stichworttreffer", why: "" })),
  };
}

function resultFor(text, index) {
  if (!text || text.trim().split(/\s+/).filter(Boolean).length < 5) return null;
  const modelResult = councilResult(current().id, current().paragraphIds[index], text);
  if (modelResult) return modelResult;
  if (!lookups.has(text)) {
    lookups.set(text, fallback(text));
    if (lookups.size > 140) lookups.delete(lookups.keys().next().value);
  }
  return lookups.get(text);
}

function resizeFields() {
  ui.title.style.height = "auto";
  ui.title.style.height = ui.title.scrollHeight + "px";
}

function syncMirrorScroll() {
  ui.mirror.scrollTop = ui.editor.scrollTop;
  ui.mirror.scrollLeft = ui.editor.scrollLeft;
}

function drawEditor() {
  const content = document.createDocumentFragment();
  const body = ui.editor.value;
  let end = 0;
  for (const [index, block] of pieces().entries()) {
    const result = resultFor(block.text, index);
    const localOffset = result?.focus ? block.text.indexOf(result.focus) : -1;
    if (localOffset < 0 || (result.mode === "lookup" && !result.matches.length)) continue;
    const offset = block.start + localOffset;
    const mark = node("mark", result.focus);
    mark.dataset.origin = result.mode;
    content.append(document.createTextNode(body.slice(end, offset)), mark);
    end = offset + result.focus.length;
  }
  content.append(document.createTextNode(body.slice(end) + "\u200b"));
  ui.mirror.replaceChildren(content);
  syncMirrorScroll();
  const words = body.trim().match(/\S+/g)?.length || 0;
  $("word-count").textContent = words + (words === 1 ? " Wort" : " Wörter");
}

function addNote(text, source, details = {}) {
  if (!text.trim()) return;
  const block = pieces()[activeIndex]?.text.trim() || "";
  current().notes.push({ text: text.trim(), source: source || "", anchor: block.slice(0, 100),
    paragraphId: current().paragraphIds[activeIndex], ...details });
  persist();
  drawNotes();
}

function drawNotes() {
  const notes = current().notes;
  $("note-count").textContent = notes.length || "";
  $("notes-list").replaceChildren(...notes.map((note, index) => {
    const item = node("li", "", "note-card");
    item.append(node("p", note.text));
    if (note.source) {
      item.append(action("Quelle öffnen", () => {
        const dialog = ui.library;
        $("library-search").value = sourceById(note.source)?.title || "";
        drawLibrary();
        dialog.showModal();
      }));
    }
    const block = note.paragraphId && pieces()[current().paragraphIds.indexOf(note.paragraphId)];
    const noteAnchor = note.paragraphId ? (block?.start ?? -1) : (note.anchor ? ui.editor.value.indexOf(note.anchor) : -1);
    if (noteAnchor >= 0) {
      item.append(" ", action("Absatz", () => {
        ui.editor.focus();
        ui.editor.setSelectionRange(noteAnchor, block?.end ?? (noteAnchor + note.anchor.length));
        followCursor();
      }));
    }
    item.append(" ", action("Entfernen", () => {
      notes.splice(index, 1);
      persist();
      drawNotes();
      refreshCouncil();
    }));
    return item;
  }));
}

function makeSourceCard(row, match = null) {
  const card = node("article", "", "source-card");
  if (match) card.append(node("span", match.relation, "card-kicker"));
  card.append(node("h3", row.title), node("p", [row.author, row.year].filter(Boolean).join(" · "), "source-author"));
  card.append(node("blockquote", row.quote));
  card.append(node("p", row.location, "source-meta"));
  if (match?.why) card.append(node("p", match.why, "source-why"));
  if (row.summary || row.edition) {
    const details = node("details");
    details.append(node("summary", "Kontext und Ausgabe"));
    if (row.summary) details.append(node("p", row.summary));
    if (row.edition) details.append(node("p", row.edition, "source-meta"));
    card.append(details);
  }
  const footer = node("footer");
  if (row.url) {
    const original = node("a", "Originalquelle ↗");
    original.href = row.url;
    original.target = "_blank";
    original.rel = "noopener noreferrer";
    footer.append(original);
  }
  footer.append(action("Am Absatz merken", (event) => {
    addNote(row.author + ", „" + row.title + "“ · " + row.location, row.id);
    event.currentTarget.disabled = true;
    event.currentTarget.textContent = "Gemerkt";
  }));
  card.append(footer);
  if (selectedSource === row.id) card.dataset.selected = "true";
  return card;
}

function drawPanels() {
  const paragraph = pieces()[activeIndex]?.text || "";
  const result = resultFor(paragraph, activeIndex);
  const matches = result?.matches.map((match) => ({ match, row: sourceById(match.source) })).filter(({ row }) => row) || [];
  ui.sourceList.replaceChildren(...matches.map(({ row, match }) => makeSourceCard(row, match)));
  $("source-count").hidden = !matches.length;
  $("source-count").textContent = matches.length;
  $("jump-source").hidden = !matches.length;
  ui.sourceEmpty.textContent = libraryMessage || (matches.length ? "" : "Für diesen Absatz liegen keine passenden Passagen vor.");
}

function redraw() {
  drawEditor();
  drawPanels();
}

function showSources() {
  selectedSource = resultFor(pieces()[activeIndex]?.text, activeIndex)?.matches[0]?.source || "";
  $("sources-panel").open = true;
  drawPanels();
  const card = ui.sourceList.querySelector("[data-selected]");
  if (card) {
    card.tabIndex = -1;
    card.focus();
  }
}

function applyDraft() {
  const draft = current();
  draft.paragraphIds = syncParagraphIds(draft.body, draft.body, draft.paragraphIds);
  ui.title.value = draft.title;
  ui.editor.value = draft.body;
  ui.editor.setSelectionRange(0, 0);
  activeIndex = 0;
  selectedSource = "";
  $("draft-kind").textContent = draft.id === example.id ? "Beispielentwurf" : "Entwurf";
  resizeFields();
  ui.auto.checked = state.auto;
  drawDrafts();
  drawNotes();
  redraw();
  persist();
  councilChanged();
}

function drawDrafts() {
  ui.drafts.replaceChildren(...state.drafts.map((draft) => {
    const option = node("option", draft.title.trim() || "Unbenannter Entwurf");
    option.value = draft.id;
    return option;
  }));
  ui.drafts.value = current().id;
}

function updateModelLabel() {
  const ready = modelState === "ready";
  $("model-status").dataset.state = modelState;
  const labels = { ready: "Qwen3 4B · lokal", missing: "Qwen fehlt", offline: "Stichwortmodus", checking: "Ollama wird geprüft" };
  $("model-label").textContent = labels[modelState];
  $("setup-state").textContent = ready ? "Qwen3 4B ist verbunden." : modelState === "missing" ? "Ollama läuft. Das Modell fehlt noch." : "Ollama antwortet derzeit nicht.";
}

async function checkModel() {
  try {
    const response = await fetch("/api/status");
    modelState = response.ok ? (await response.json()).state : "offline";
  } catch {
    modelState = "offline";
  }
  updateModelLabel();
  refreshCouncil();
  schedule();
}

function wholeLibrary() {
  return [...corpus, ...state.imports.flatMap((item) => item.parts)];
}

function drawLibrary() {
  const query = fold($("library-search").value.trim());
  const matching = wholeLibrary().filter((row) => fold([row.title, row.author, row.quote, row.summary].join(" ")).includes(query));
  $("library-items").replaceChildren(...matching.slice(0, 24).map((row) => makeSourceCard(row)));
  if (!matching.length) $("library-items").append(node("p", "Keine passenden Texte gefunden.", "empty"));
  if (matching.length > 24) $("library-items").append(node("p", "Die Suche zeigt die ersten 24 Fundstellen. Verfeinere den Suchbegriff für weitere Treffer.", "empty"));
}

function importParts(text) {
  const chunks = [];
  let buffer = "";
  const usable = text.replace(/\r\n?/g, "\n").trim();
  for (const paragraph of usable.split(/\n[ \t]*\n+/)) {
    const words = paragraph.match(/\S+\s*/g) || [];
    for (const word of words) {
      if (buffer.length + word.length > 720 && buffer.trim()) {
        chunks.push(buffer.trim());
        buffer = "";
      }
      buffer += word;
    }
    if (buffer.length > 290) {
      chunks.push(buffer.trim());
      buffer = "";
    } else if (buffer.trim()) {
      buffer += "\n\n";
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());
  return chunks;
}

async function importText(file) {
  const status = $("import-status");
  status.textContent = "";
  if (!file) return;
  if (!/\.(txt|md)$/i.test(file.name) || file.size > 180000 || state.imports.length >= 15) {
    status.textContent = "Pro Datei sind 180 KB als TXT oder MD möglich. Maximal 15 eigene Texte.";
    return;
  }
  const decoded = await file.text();
  const chunks = importParts(decoded);
  if (!chunks.length) {
    status.textContent = "Die Datei enthält keinen lesbaren Text.";
    return;
  }
  const duplicate = state.imports.find((item) => item.title === file.name && item.parts.map((row) => row.quote).join("\n") === chunks.join("\n"));
  if (duplicate) {
    status.textContent = "Dieser Text ist bereits in der Bibliothek.";
    return;
  }
  const id = crypto.randomUUID();
  const parts = chunks.map((quote, index) => ({
    id: "local-" + id + "-" + index, title: file.name, author: "Eigener Import",
    location: "Textabschnitt " + (index + 1), quote, tags: [],
  }));
  state.imports.push({ title: file.name, parts });
  if (!persist()) {
    state.imports.pop();
    persist();
    status.textContent = "Für diesen Import reicht der lokale Browserspeicher nicht.";
    return;
  }
  lookups.clear();
  $("library-search").value = file.name;
  status.textContent = file.name + " · " + parts.length + " Textabschnitte importiert.";
  drawLibrary();
  redraw();
  schedule();
}

function exportDraft() {
  const draft = current();
  const notes = draft.notes.map(({ text, source }) => {
    const row = source && sourceById(source);
    return "- " + text + (row?.url ? " <" + row.url + ">" : "");
  });
  const text = "# " + (draft.title || "Unbenannter Entwurf") + "\n\n" + draft.body +
    (notes.length ? "\n\n## Randnotizen\n\n" + notes.join("\n") : "") + "\n";
  const objectUrl = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = (draft.title.trim().replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 80) || "quod-scripsi") + ".md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 500);
}

ui.title.addEventListener("input", () => {
  current().title = ui.title.value;
  drawDrafts();
  resizeFields();
  persist();
});
ui.editor.addEventListener("input", () => {
  const draft = current();
  draft.paragraphIds = syncParagraphIds(draft.body, ui.editor.value, draft.paragraphIds);
  draft.body = ui.editor.value;
  syncActive();
  persist();
  redraw();
  councilChanged();
});
function followCursor() {
  if (!syncActive()) return;
  drawPanels();
  councilChanged();
}
ui.editor.addEventListener("click", followCursor);
ui.editor.addEventListener("scroll", syncMirrorScroll);
ui.editor.addEventListener("compositionstart", () => suspendLive());
ui.editor.addEventListener("compositionend", () => resumeLive());
ui.editor.addEventListener("keyup", followCursor);
ui.editor.addEventListener("select", followCursor);
ui.drafts.addEventListener("change", () => {
  state.current = ui.drafts.value;
  applyDraft();
});
ui.auto.addEventListener("change", () => {
  state.auto = ui.auto.checked;
  persist();
  refreshCouncil();
  schedule();
});
$("new-draft").addEventListener("click", () => {
  const draft = { id: crypto.randomUUID(), title: "", body: "", notes: [] };
  state.drafts.push(draft);
  state.current = draft.id;
  applyDraft();
  ui.title.focus();
});
$("analyze").addEventListener("click", () => runRound(true));
document.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing && !ui.library.open && !ui.setup.open) {
    event.preventDefault();
    runRound(true);
  }
});
$("open-library").addEventListener("click", () => {
  $("library-search").value = "";
  $("import-status").textContent = "";
  drawLibrary();
  ui.library.showModal();
});
$("library-search").addEventListener("input", drawLibrary);
$("import-file").addEventListener("change", (event) => {
  importText(event.currentTarget.files[0]).catch(() => {
    $("import-status").textContent = "Die Datei konnte nicht gelesen werden.";
  });
  event.currentTarget.value = "";
});
for (const button of document.querySelectorAll("[data-close]")) {
  button.addEventListener("click", () => $(button.dataset.close).close());
}
$("model-status").addEventListener("click", () => {
  ui.setup.showModal();
  checkModel();
});
$("recheck").addEventListener("click", checkModel);
$("jump-source").addEventListener("click", showSources);
$("export").addEventListener("click", exportDraft);
$("note-form").addEventListener("submit", (event) => {
  event.preventDefault();
  addNote($("note").value);
  $("note").value = "";
});
window.addEventListener("resize", resizeFields);

function startEditor() {
  applyDraft();
  fetch("/corpus.json").then((response) => {
    if (!response.ok) throw new Error("Bibliothek nicht erreichbar");
    return response.json();
  }).then((rows) => {
    corpus = rows;
    lookups.clear();
    redraw();
    checkModel();
  }).catch(() => {
    libraryMessage = "Die Startbibliothek konnte nicht geladen werden. Starte die App über app.py.";
    drawPanels();
  });
}
