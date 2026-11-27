"use strict";

const ROLE_NAMES = {
  bauer: "Der Bauer",
  poet: "Der Poet",
  geistlicher: "Der Geistliche",
  professor: "Der Professor",
  anwalt: "Der Anwalt · Pro",
  opposition: "Die Opposition · Contra",
};
const ADVISORS = ["bauer", "poet", "geistlicher", "professor"];
const ADVOCATES = ["anwalt", "opposition"];
const ROLES = [...ADVISORS, ...ADVOCATES];
const ROLE_STATES = {
  idle: "In Ruhe", waiting: "Wartet auf Beratung", queued: "Steht an", reading: "Liest und denkt",
  ready: "Wortmeldung bereit", error: "Wortmeldung fehlgeschlagen", canceled: "Abgebrochen",
};
const roundHistory = [];
const figures = new Map();
const chamber = document.querySelector(".council-chamber");
const readingPanel = $("council-dialog");
const modeSelect = $("council-mode");
let inFlight = null;
let pending = null;
let liveTimer;
let composing = false;
let reading = null;
let renderedReading = "";

function activeBlock() {
  return {
    draftId: current().id,
    paragraphId: current().paragraphIds[activeIndex],
    text: pieces()[activeIndex]?.text || "",
    mode: modeSelect.value,
  };
}

function sameSeat(a, b) {
  return a.draftId === b.draftId && a.paragraphId === b.paragraphId && a.mode === b.mode;
}

function sameSnapshot(a, b) {
  return sameSeat(a, b) && a.text === b.text;
}

function exactRound(block) {
  return roundHistory.find((round) => sameSnapshot(round, block));
}

function previousRound(block) {
  const older = roundHistory.filter((round) => sameSeat(round, block) && round.text !== block.text);
  return older.find((round) => round.phase === "complete") ||
    older.find((round) => ROLES.some((id) => round.voices[id].status === "ready"));
}

function visibleRound(block) {
  const exact = exactRound(block);
  return exact?.phase === "canceled" ? previousRound(block) || exact : exact || previousRound(block);
}

function rememberedQuestion(block) {
  return current().notes.findLast((note) => note.paragraphId === block.paragraphId && note.followup?.mode === block.mode);
}

function sourceInputs(matches) {
  return matches
    .filter(({ row }) => row.id.startsWith("local-"))
    .slice(0, 6)
    .map(({ row }) => ({ id: row.id, title: row.title.slice(0, 180), location: row.location, quote: row.quote.slice(0, 750) }));
}

function makeRound(block) {
  const paragraph = block.text.trim().slice(0, 4200);
  const matches = localMatches(paragraph);
  const { followup } = rememberedQuestion(block) || {};
  const previous = followup && followup.paragraph !== paragraph ? followup : undefined;
  return {
    ...block, paragraph, previous, roundId: crypto.randomUUID(), phase: "advice",
    context: (current().title.slice(0, 140) + "\n" + (pieces()[activeIndex - 1]?.text || "").slice(-500)),
    sources: sourceInputs(matches),
    sourceIds: matches.filter(({ row }) => !row.id.startsWith("local-")).slice(0, 4).map(({ row }) => row.id),
    voices: Object.fromEntries(ROLES.map((id) => [id, {
      status: ADVISORS.includes(id) ? "queued" : "waiting",
    }])),
  };
}

function councilResult(draftId, paragraphId, text) {
  const round = exactRound({ draftId, paragraphId, text, mode: "local" });
  if (!round || round.phase === "canceled" || modeSelect.value !== "local") return null;
  const voices = ROLES.map((id) => round.voices[id]).filter((voice) => voice.status === "ready");
  if (!voices.length) return null;
  const ids = [...new Set(voices.flatMap((voice) => voice.sourceIds))];
  return {
    mode: "council",
    focus: voices.find((voice) => voice.anchorText)?.anchorText || "",
    matches: ids.length
      ? ids.map((source) => ({ source, relation: "Aus der Beratung" }))
      : fallback(text).matches,
  };
}

function schedule() {
  clearTimeout(liveTimer);
  if (composing || !ui.auto.checked || (modeSelect.value === "local" && modelState !== "ready")) return;
  liveTimer = setTimeout(() => runRound(false), 1500);
}

function suspendLive() {
  composing = true;
  clearTimeout(liveTimer);
}

function resumeLive() {
  composing = false;
  schedule();
}

function cancelRound(round) {
  round.phase = "canceled";
  for (const voice of Object.values(round.voices)) {
    if (["waiting", "queued", "reading"].includes(voice.status)) voice.status = "canceled";
  }
}

function councilChanged() {
  const block = activeBlock();
  if (inFlight && !sameSnapshot(inFlight, block)) cancelRound(inFlight);
  if (pending && !sameSnapshot(pending.block, block)) pending = null;
  if (reading && !sameSeat(reading.block, block)) closeReading(false);
  refreshCouncil();
  schedule();
}

function runRound(manual) {
  clearTimeout(liveTimer);
  const block = activeBlock();
  if (block.text.trim().split(/\s+/).length < 5 || composing) return;
  if (!manual && (!ui.auto.checked || exactRound(block) || (block.mode === "local" && modelState !== "ready"))) return;
  if (inFlight) {
    if (inFlight.phase === "canceled") pending = { block, manual };
    return;
  }
  const round = makeRound(block);
  roundHistory.unshift(round);
  if (roundHistory.length > 48) roundHistory.pop();
  return processRound(round);
}

async function requestVoice(round, roleId) {
  const advisors = Object.fromEntries(ADVISORS
    .filter((id) => round.voices[id].status === "ready")
    .map((id) => [id, round.voices[id].statement]));
  const { draftId, roundId, paragraphId, paragraph, context, mode, sources, sourceIds, previous } = round;
  const response = await fetch("/api/council/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Local-Token": TOKEN },
    body: JSON.stringify({
      draftId, roundId, paragraphId, paragraph, context, mode, sources, sourceIds, previous, roleId,
      advisors: ADVOCATES.includes(roleId) ? advisors : {},
    }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Die Wortmeldung konnte nicht geladen werden.");
  if (payload.status !== "ready" || payload.roundId !== roundId || payload.draftId !== draftId ||
      payload.paragraphId !== paragraphId || payload.roleId !== roleId) {
    throw new Error("Die Wortmeldung konnte dieser Fassung nicht zugeordnet werden.");
  }
  return payload;
}

async function processRound(round) {
  inFlight = round;
  const started = performance.now();
  try {
    for (const id of ROLES) {
      if (round.phase === "canceled") break;
      if (round.voices[id].status === "ready" || round.voices[id].status === "error") continue;
      round.phase = ADVISORS.includes(id) ? "advice" : "pleas";
      if (round.phase === "pleas") {
        for (const advocate of ADVOCATES) {
          if (round.voices[advocate].status === "waiting") round.voices[advocate].status = "queued";
        }
      }
      round.voices[id] = { status: "reading" };
      refreshCouncil();
      try {
        const answer = await requestVoice(round, id);
        if (round.phase !== "canceled") round.voices[id] = answer;
      } catch (error) {
        if (round.phase !== "canceled") {
          const message = error instanceof TypeError ? "Der lokale Server ist nicht erreichbar." : error.message;
          round.voices[id] = { status: "error", error: message };
        }
      }
      if (round.phase !== "canceled" && sameSnapshot(round, activeBlock())) redraw();
    }
    if (round.phase !== "canceled") round.phase = "complete";
  } finally {
    round.elapsedMs = Math.round(performance.now() - started);
    inFlight = null;
    refreshCouncil();
    const next = pending;
    pending = null;
    if (next && sameSnapshot(next.block, activeBlock())) void runRound(next.manual);
  }
}

function retryVoice(round, id) {
  if (inFlight || exactRound(activeBlock()) !== round || round.phase !== "complete") return;
  round.voices[id] = { status: "queued" };
  if (ADVISORS.includes(id)) {
    for (const advocate of ADVOCATES) round.voices[advocate] = { status: "waiting" };
  }
  void processRound(round);
}

function createFigure(id) {
  const figure = action("", () => openReading(id, figure), "figure");
  figure.dataset.role = id;
  figure.setAttribute("aria-controls", "council-dialog");
  figure.setAttribute("aria-expanded", "false");
  const portrait = node("span", "", "portrait");
  portrait.setAttribute("aria-hidden", "true");
  portrait.append(node("span", "", "rest"), node("span", "", "thinking"));
  const label = node("span", "", "figure-label");
  const status = node("span", "", "figure-state");
  label.append(node("span", ROLE_NAMES[id], "figure-name"), status);
  figure.append(portrait, label);
  figures.set(id, { figure, status });
  return figure;
}

function roundStatus(block, round) {
  if (block.text.trim().split(/\s+/).length < 5) return "Schreib mindestens fünf Wörter für eine Beratung.";
  if (inFlight?.phase === "canceled") return "Die letzte Modellanfrage läuft aus.";
  if (!round) return block.mode === "demo" ? "Demo mit festen Beispielwortmeldungen" :
    modelState === "missing" || modelState === "offline" ? "Lokale Stichwortsuche · Modell prüfen" :
      block.text.trim().length > 4200 ? "Der Rat liest die ersten 4.200 Zeichen." : "Der Rat wartet auf deinen Absatz.";
  if (!sameSnapshot(round, block)) return "Vorherige Fassung · Bereit zur erneuten Vorlage";
  const prefix = round.mode === "demo" ? "Demo · " : "";
  const runningRole = ROLES.find((id) => round.voices[id].status === "reading");
  if (runningRole) {
    const phase = round.phase === "advice" ? "Beratung" : "Plädoyers";
    return prefix + phase + " · " + ROLE_NAMES[runningRole] + " liest";
  }
  if (round.phase === "canceled") return prefix + "Runde abgebrochen";
  const errors = ROLES.filter((id) => round.voices[id].status === "error").length;
  if (errors) return prefix + (errors === 1 ? "Eine Wortmeldung fehlt" : errors + " Wortmeldungen fehlen");
  return prefix + "Beratung und Plädoyers bereit";
}

function refreshCouncil() {
  const block = activeBlock();
  const round = visibleRound(block);
  const currentRound = exactRound(block);
  for (const [id, { figure, status }] of figures) {
    const voice = round?.voices[id];
    const value = voice?.status || "idle";
    const working = round && sameSnapshot(round, block) &&
      (value === "reading" || (value === "queued" && ADVISORS.includes(id)));
    figure.dataset.pose = working ? "thinking" : "rest";
    figure.dataset.state = value;
    figure.setAttribute("aria-expanded", String(reading?.view === id));
    const label = ROLE_STATES[value];
    if (status.textContent !== label) status.textContent = label;
  }
  const message = roundStatus(block, round);
  if (ui.status.textContent !== message) ui.status.textContent = message;
  $("cancel-round").hidden = !inFlight || inFlight.phase === "canceled";
  $("analyze").disabled = block.text.trim().split(/\s+/).length < 5 || inFlight === currentRound && Boolean(currentRound) && inFlight.phase !== "canceled";
  $("open-advice").setAttribute("aria-expanded", String(reading?.view === "advice"));
  $("open-pleas").setAttribute("aria-expanded", String(reading?.view === "pleas"));
  $("open-previous").hidden = !previousRound(block) || round === previousRound(block);
  $("open-previous").setAttribute("aria-expanded", String(Boolean(reading?.round && reading.round === previousRound(block))));
  const note = rememberedQuestion(block);
  $("revision").hidden = !note;
  if (note) {
    if ($("revision-question").textContent !== note.text) $("revision-question").textContent = note.text;
    $("resubmit").disabled = note.followup.paragraph === block.text.trim().slice(0, 4200) ||
      $("analyze").disabled;
  }
  renderReading();
}

function openReading(view, trigger, round = visibleRound(activeBlock())) {
  const returnTo = trigger || reading?.trigger;
  reading = { view, trigger: returnTo, round, block: activeBlock() };
  renderedReading = "";
  readingPanel.removeAttribute("data-view");
  readingPanel.hidden = false;
  refreshCouncil();
  $("council-heading").focus({ preventScroll: true });
  readingPanel.scrollIntoView({ block: "start" });
}

function closeReading(restoreFocus = true) {
  const trigger = reading?.trigger;
  reading = null;
  renderedReading = "";
  readingPanel.hidden = true;
  if (restoreFocus && (trigger || ui.editor)) {
    (trigger?.isConnected && !trigger.hidden ? trigger : ui.editor).focus();
  }
  if (restoreFocus) refreshCouncil();
}

function bookmarkQuestion(round, id, button) {
  if (!sameSnapshot(round, activeBlock())) return;
  const voice = round.voices[id];
  addNote(voice.nextQuestion, "", {
    followup: { roleId: id, paragraph: round.paragraph, statement: voice.statement, question: voice.nextQuestion, mode: round.mode },
  });
  button.textContent = "Gemerkt";
  button.disabled = true;
  refreshCouncil();
}

function librarySource(source) {
  const row = sourceById(source);
  if (!row) return;
  $("library-search").value = row.title;
  drawLibrary();
  ui.library.showModal();
}

function renderVoice(round, id, currentVersion, brief, expanded) {
  const voice = round?.voices[id];
  const card = node("article", "", "voice-card");
  card.dataset.role = id;
  if (!brief) card.append(node("h3", ROLE_NAMES[id]));
  if (!voice || voice.status !== "ready") {
    card.append(node("p", voice?.error || ROLE_STATES[voice?.status || "idle"] + ".", "empty"));
    if (voice?.status === "error" && currentVersion && exactRound(activeBlock()) === round) {
      const retry = action("Wortmeldung wiederholen", () => retryVoice(round, id));
      retry.dataset.voiceAction = id + "-retry";
      retry.disabled = Boolean(inFlight);
      card.append(retry);
    }
    return card;
  }

  let body = card;
  if (brief) {
    const summary = voice.summary || voice.statement.split(/(?<=[.!?])\s+/, 1)[0];
    body = node("details");
    body.open = expanded;
    body.append(node("summary", "Ganze Wortmeldung"));
    card.append(node("p", summary, "voice-summary"), body);
  }
  if (voice.anchorText) body.append(node("blockquote", voice.anchorText));
  body.append(node("p", voice.statement), node("p", voice.nextQuestion, "next-question"));
  const footer = node("footer");
  for (const source of voice.sourceIds) {
    const row = sourceById(source);
    if (row) {
      const link = action(row.title + " · " + row.location, () => librarySource(source));
      link.dataset.voiceAction = id + "-" + source;
      footer.append(link);
    }
  }
  if (voice.advisorIds.length) {
    footer.append(node("p", "Aus der Beratung"));
    for (const advisor of voice.advisorIds) {
      const link = action(ROLE_NAMES[advisor], () => openReading(advisor, null, round));
      link.dataset.voiceAction = id + "-" + advisor;
      footer.append(link);
    }
  }
  if (currentVersion) {
    const saved = current().notes.some((note) => note.paragraphId === round.paragraphId &&
      note.followup?.paragraph === round.paragraph && note.followup.roleId === id && note.text === voice.nextQuestion);
    const mark = action(saved ? "Gemerkt" : "Frage am Absatz merken", (event) => bookmarkQuestion(round, id, event.currentTarget));
    mark.dataset.voiceAction = id + "-bookmark";
    mark.disabled = saved;
    footer.append(mark);
  }
  if (footer.childNodes.length) body.append(footer);
  return card;
}

function renderReading() {
  if (!reading) return;
  const { view } = reading;
  const round = reading.round || visibleRound(activeBlock());
  const currentVersion = round && sameSnapshot(round, activeBlock()) && round.phase !== "canceled";
  const ids = view === "advice" ? ADVISORS : view === "pleas" ? ADVOCATES : [view];
  const signature = JSON.stringify([view, round?.roundId, currentVersion, inFlight?.roundId,
    ids.map((id) => round?.voices[id]), current().notes.length]);
  if (signature === renderedReading) return;
  renderedReading = signature;
  const expanded = readingPanel.dataset.view === view && Boolean(readingPanel.querySelector(".voice-card details[open]"));
  readingPanel.dataset.view = view;
  $("council-heading").textContent = view === "advice" ? "Beratung" : view === "pleas" ? "Plädoyers" : ROLE_NAMES[view];
  const tags = [];
  if (round?.mode === "demo" || !round && modeSelect.value === "demo") tags.push("Demo");
  if (round && !sameSnapshot(round, activeBlock())) tags.push("Vorherige Fassung");
  if (round?.phase === "canceled") tags.push("Runde abgebrochen");
  if (round?.previous) tags.push("Erneute Vorlage");
  if (round?.text.trim().length > 4200) tags.push("Erste 4.200 Zeichen");
  $("council-edition").textContent = tags.join(" · ");
  const focusKey = document.activeElement.dataset.voiceAction;
  const cards = ids.map((id) => renderVoice(round, id, currentVersion, view === id, expanded));
  if (round && !sameSnapshot(round, activeBlock())) cards.unshift(node("blockquote", round.paragraph, "reading-context"));
  $("council-voices").replaceChildren(...cards);
  if (focusKey) {
    const restored = [...readingPanel.querySelectorAll("[data-voice-action]")]
      .find((button) => button.dataset.voiceAction === focusKey && !button.disabled);
    (restored || $("council-heading")).focus({ preventScroll: true });
  }
}

$("advocates").append(...ADVOCATES.map(createFigure));
$("advisors").append(...ADVISORS.map(createFigure));
$("open-advice").addEventListener("click", (event) => openReading("advice", event.currentTarget));
$("open-pleas").addEventListener("click", (event) => openReading("pleas", event.currentTarget));
$("open-previous").addEventListener("click", (event) => openReading("pleas", event.currentTarget, previousRound(activeBlock())));
$("close-council").addEventListener("click", () => closeReading());
$("cancel-round").addEventListener("click", () => {
  if (!inFlight) return;
  clearTimeout(liveTimer);
  pending = null;
  cancelRound(inFlight);
  redraw();
  refreshCouncil();
  $("analyze").focus({ preventScroll: true });
});
$("resubmit").addEventListener("click", () => {
  closeReading(false);
  ui.editor.focus({ preventScroll: true });
  void runRound(true);
});
modeSelect.addEventListener("change", () => {
  redraw();
  councilChanged();
});
$("writing-focus").addEventListener("click", (event) => {
  const expanded = event.currentTarget.getAttribute("aria-pressed") !== "true";
  chamber.dataset.focus = String(expanded);
  event.currentTarget.setAttribute("aria-pressed", String(expanded));
  event.currentTarget.textContent = expanded ? "Schreibfokus beenden" : "Schreibfokus";
  closeReading(false);
  ui.editor.focus({ preventScroll: true });
  resizeFields();
  syncMirrorScroll();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && reading && !ui.library.open && !ui.setup.open) {
    event.preventDefault();
    closeReading();
  }
});

startEditor();
