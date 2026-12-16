/**
 * SM9-CBT
 * Fixed JSON schema v1.0 — Official NTA CBT Behavior & Clean Results
 */
(function () {
  "use strict";

  // ─────────────────────────────────────────────────────────────
  // Anti-copy and Anti-zoom Protection
  // ─────────────────────────────────────────────────────────────
  
  // Prevent context menu (right-click) - but allow in input/textarea
  document.addEventListener('contextmenu', function(e) {
    const target = e.target;
    if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      return false;
    }
  });

  // Prevent copy (Ctrl+C, Cmd+C) - but allow in input/textarea
  document.addEventListener('copy', function(e) {
    const target = document.activeElement;
    if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      return false;
    }
  });

  // Prevent cut (Ctrl+X, Cmd+X) - but allow in input/textarea
  document.addEventListener('cut', function(e) {
    const target = document.activeElement;
    if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      return false;
    }
  });

  // Prevent paste (Ctrl+V, Cmd+V) outside input/textarea
  document.addEventListener('paste', function(e) {
    const target = document.activeElement;
    if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
      e.preventDefault();
      return false;
    }
  });

  // Prevent keyboard shortcuts for zoom and copy/paste outside inputs
  document.addEventListener('keydown', function(e) {
    const target = document.activeElement;
    const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
    
    // Allow all shortcuts in input/textarea fields
    if (isInput) return;
    
    // Block Ctrl/Cmd + C (copy)
    if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
      e.preventDefault();
      return false;
    }
    // Block Ctrl/Cmd + X (cut)
    if ((e.ctrlKey || e.metaKey) && e.key === 'x') {
      e.preventDefault();
      return false;
    }
    // Block Ctrl/Cmd + V (paste)
    if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
      e.preventDefault();
      return false;
    }
    // Block Ctrl/Cmd + + (zoom in)
    if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '=')) {
      e.preventDefault();
      return false;
    }
    // Block Ctrl/Cmd + - (zoom out)
    if ((e.ctrlKey || e.metaKey) && e.key === '-') {
      e.preventDefault();
      return false;
    }
    // Block Ctrl/Cmd + 0 (reset zoom)
    if ((e.ctrlKey || e.metaKey) && e.key === '0') {
      e.preventDefault();
      return false;
    }
  });

  // Prevent touch-based zoom (pinch-to-zoom)
  document.addEventListener('touchmove', function(e) {
    if (e.touches.length > 1) {
      e.preventDefault();
    }
  }, { passive: false });

  // Prevent wheel-based zoom (Ctrl + scroll)
  document.addEventListener('wheel', function(e) {
    if (e.ctrlKey) {
      e.preventDefault();
      return false;
    }
  }, { passive: false });

  // ─────────────────────────────────────────────────────────────
  // Constants
  // ─────────────────────────────────────────────────────────────
  const SCHEMA_VERSION = "1.0";
  const MARKING = Object.freeze({ correct: 4, incorrect: -1, unattempted: 0 });
  const VALID_TYPES = Object.freeze([
    "single_correct",
    "multiple_correct",
    "integer_numerical",
  ]);
  const VALID_PATTERNS = Object.freeze(["JEE_MAIN", "JEE_ADVANCED", "CUSTOM"]);

  const TYPE_LABELS = {
    single_correct: "SINGLE CHOICE",
    multiple_correct: "MULTIPLE CHOICE",
    integer_numerical: "INTEGER ANSWER",
  };

  // ─────────────────────────────────────────────────────────────
  // JEE Main 2026 Percentile & Rank Estimator
  // Official NTA Paper 1 unique candidates (Apr 20, 2026 release): 15,38,468
  // Official NTA 2026 General (UR) JEE Adv. qualifying cutoff: 93.4123549 %ile
  // Curve calibrated to JEE Main 2026 19-shift post-result distributions
  // (Easy / Moderate / Tough shift envelopes) with monotone cubic interpolation.
  // ─────────────────────────────────────────────────────────────
  const JEE_MAIN_2026_CANDIDATES = 1538468;
  const JEE_MAIN_2026_UR_CUTOFF = 93.4123549;
  const KNWDLE_RANK_API_URL = "https://knwdle.com/api/tools/percentile-to-rank-calculator";

  // Anchor points: [marksOutOf300, easyShiftPct, moderateShiftPct, toughShiftPct]
  const JEE_MARKS_PERCENTILE_TABLE = Object.freeze([
    [-75,  0.0001,   0.0001,   0.0001],
    [-50,  0.0100,   0.0200,   0.0400],
    [-35,  0.0600,   0.1000,   0.1800],
    [-20,  0.3000,   0.4800,   0.8500],
    [-10,  1.0500,   1.5500,   2.4500],
    [ -5,  2.1000,   3.0500,   4.6000],
    [  0,  4.2000,   5.7147,   8.1000],
    [ 10, 13.8000,  18.1665,  24.2000],
    [ 20, 29.5000,  36.5846,  44.5000],
    [ 30, 47.5000,  56.0910,  63.2000],
    [ 40, 60.5000,  69.5797,  74.8000],
    [ 50, 70.2000,  78.3511,  82.1000],
    [ 60, 76.5000,  83.8909,  86.8000],
    [ 70, 81.2000,  87.5181,  90.0000],
    [ 80, 84.8000,  90.2763,  92.4000],
    [ 90, 87.8000,  92.2188,  94.1300],
    [100, 90.2000,  93.8020,  95.3800],
    [110, 92.2000,  95.0563,  96.5000],
    [120, 93.7500,  96.0687,  97.3300],
    [130, 95.0500,  96.8784,  97.9900],
    [140, 96.2200,  97.5430,  98.4900],
    [150, 97.0800,  98.0929,  98.8500],
    [160, 97.7300,  98.5282,  99.0900],
    [170, 98.2600,  98.8798,  99.2650],
    [175, 98.5000,  99.0350,  99.3550],
    [180, 98.6900,  99.1731,  99.4400],
    [190, 99.0000,  99.4086,  99.6000],
    [200, 99.2100,  99.5750,  99.7300],
    [210, 99.4100,  99.6916,  99.8300],
    [220, 99.5800,  99.7819,  99.8950],
    [230, 99.7200,  99.8706,  99.9320],
    [240, 99.8300,  99.9155,  99.9580],
    [250, 99.9100,  99.9523,  99.9780],
    [260, 99.9550,  99.9769,  99.9905],
    [270, 99.9800,  99.9910,  99.9965],
    [280, 99.9920,  99.9962,  99.9988],
    [290, 99.9975,  99.9989,  99.9999],
    [300, 100.0000, 100.0000, 100.0000],
  ]);

  // ─────────────────────────────────────────────────────────────
  // JEE Main 2026 subject percentile estimates (per 100 marks).
  // NTA calculates a separate percentile for each subject within a shift,
  // but does not publish the complete raw-score distributions needed for
  // an exact marks-to-percentile conversion. These are illustrative curves,
  // not official NTA tables. Published 2026 analyses disagree: for example,
  // Infinity Learn estimates 99 %ile at 55–62 / 63–68 / 47–50 marks
  // (Physics / Chemistry / Mathematics), while Zollege's shift estimates
  // span roughly 65–80 / 60–70+ / 35–60. See README for links and limits.
  // The moderate curves use approximate interpolated anchors (~66 / 69 / 54
  // at 99 %ile) and the requested general ordering: Maths is least scoring,
  // Chemistry most scoring. In individual 2026 shifts Physics could be more
  // scoring than Chemistry. Easy/tough columns are synthetic envelopes, not
  // measured shift distributions. [marksOutOf100, easy, moderate, tough].
  // ─────────────────────────────────────────────────────────────
  const JEE_SUBJECT_PERCENTILE_TABLES = Object.freeze({
    physics: Object.freeze([
      [-25,  0.0100,  0.0100,  0.6000],
      [-15,  0.6000,  1.5000,  3.2000],
      [ -5,  4.5000, 10.0000, 16.0000],
      [  0, 18.0000, 26.0000, 34.0000],
      [ 10, 44.0000, 52.0000, 60.0000],
      [ 20, 60.6499, 72.0000, 82.2222],
      [ 30, 78.9862, 87.0000, 90.7061],
      [ 40, 89.6740, 92.4000, 94.3131],
      [ 50, 93.7440, 95.4000, 97.0841],
      [ 60, 96.5376, 98.0000, 99.0409],
      [ 70, 98.7269, 99.4500, 99.6819],
      [ 80, 99.6212, 99.7800, 99.9096],
      [ 90, 99.8706, 99.9600, 99.9864],
      [100, 100.0000, 100.0000, 100.0000],
    ]),
    chemistry: Object.freeze([
      [-25,  0.0100,  0.0100,  0.5000],
      [-15,  0.4000,  1.0000,  2.2000],
      [ -5,  3.0000,  7.0000, 14.0000],
      [  0, 12.0000, 20.0000, 28.0000],
      [ 10, 37.0000, 45.0000, 53.0000],
      [ 20, 53.9990, 66.0000, 75.7800],
      [ 30, 72.7200, 81.0000, 87.0740],
      [ 40, 85.2293, 90.0000, 92.8074],
      [ 50, 91.9931, 94.3000, 96.4999],
      [ 60, 95.8013, 97.6000, 98.6541],
      [ 70, 98.3477, 99.1000, 99.4802],
      [ 80, 99.3739, 99.6500, 99.8509],
      [ 90, 99.7912, 99.9300, 99.9760],
      [100, 100.0000, 100.0000, 100.0000],
    ]),
    mathematics: Object.freeze([
      [-25,  0.0100,  0.0100,  1.2000],
      [-15,  0.8000,  2.0000,  4.0000],
      [ -5,  6.0000, 12.0000, 20.0000],
      [  0, 21.0000, 31.0000, 41.0000],
      [ 10, 50.0000, 59.0000, 68.0000],
      [ 20, 61.3115, 79.0000, 91.5000],
      [ 30, 80.5406, 91.5000, 95.6000],
      [ 40, 92.0844, 95.6000, 98.5000],
      [ 50, 95.9440, 98.5000, 99.4000],
      [ 60, 98.6319, 99.4000, 99.7500],
      [ 70, 99.4485, 99.7500, 99.9300],
      [ 80, 99.7735, 99.9300, 99.9900],
      [ 90, 99.9388, 99.9900, 99.9970],
      [100, 100.0000, 100.0000, 100.0000],
    ]),
  });

  const JEE_SUBJECT_LABELS = Object.freeze({
    physics: "Physics",
    chemistry: "Chemistry",
    mathematics: "Mathematics",
  });

  // The sample is kept as one canonical, tagged JSON file and loaded on demand.
  const SAMPLE_PAPER_URL = "./jee-mock-test-rich-set-1.json";

  // ─────────────────────────────────────────────────────────────
  // State
  // ─────────────────────────────────────────────────────────────
  let paper = null;
  let questions = [];
  
  // Confirmed responses: qid -> { selectedKeys: [], numerical: "", marked: false, visited: false, timeSpentSec: 0 }
  let responses = {};
  
  // Unsaved draft inputs while looking at current question:
  let stagedDrafts = {}; // qid -> { selectedKeys: [], numerical: "" }

  let currentIndex = 0;
  let remainingSeconds = 0;
  let totalDurationSeconds = 0;
  let timerId = null;
  let questionTimerId = null;
  let examStartedAt = null;
  let examEndedAt = null;
  let phase = "load";
  let resultData = null;
  let pendingJsonText = "";
  let activeAnswerKeySubject = "";
  let activeAnalysisSubject = "";
  let activeJeeShift = "moderate";
  let jeeRankReqToken = 0;
  // Standing-card mode for the current result: { kind: "full" } or
  // { kind: "subject", subject, subjectLabel } — null when neither applies.
  let activeStandingMode = null;

  // ─────────────────────────────────────────────────────────────
  // DOM helpers
  // ─────────────────────────────────────────────────────────────
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ─────────────────────────────────────────────────────────────
  // Fullscreen Management
  // ─────────────────────────────────────────────────────────────
  // Screens that should be in fullscreen mode (like watching a video fullscreen —
  // hides browser tabs, address bar, bookmarks bar etc. for distraction-free exam).
  const FULLSCREEN_SCREENS = new Set(["instructions", "exam"]);

  function isFullscreenActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
  }

  function requestFullscreen() {
    const el = document.documentElement;
    try {
      if (el.requestFullscreen) return el.requestFullscreen();
      if (el.webkitRequestFullscreen) return el.webkitRequestFullscreen();
      if (el.mozRequestFullScreen) return el.mozRequestFullScreen();
      if (el.msRequestFullscreen) return el.msRequestFullscreen();
    } catch (_) { /* fullscreen denied — silently continue without it */ }
    return Promise.resolve();
  }

  function exitFullscreen() {
    try {
      if (document.exitFullscreen) return document.exitFullscreen();
      if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
      if (document.mozCancelFullScreen) return document.mozCancelFullScreen();
      if (document.msExitFullscreen) return document.msExitFullscreen();
    } catch (_) { /* ignore */ }
    return Promise.resolve();
  }

  // Called when entering a fullscreen-eligible screen. Must be triggered from a
  // user gesture (click handler) because browsers block programmatic fullscreen.
  function ensureFullscreenForScreen(screenName) {
    if (FULLSCREEN_SCREENS.has(screenName) && !isFullscreenActive()) {
      requestFullscreen();
    }
  }

  // Called when leaving a fullscreen screen to go back to load / error / result.
  function ensureExitFullscreenForScreen(screenName) {
    if (!FULLSCREEN_SCREENS.has(screenName) && isFullscreenActive()) {
      exitFullscreen();
    }
  }

  function showScreen(id) {
    $$(".screen").forEach((s) => s.classList.remove("active"));
    const el = document.getElementById(id);
    if (el) el.classList.add("active");
    phase = id.replace("screen-", "");
    // Every stage starts at the top — never land mid-scroll (e.g. on results).
    window.scrollTo(0, 0);
    applyStageTheme();
    // Handle fullscreen entry/exit based on the new screen
    ensureExitFullscreenForScreen(phase);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderRich(str) {
    const text = String(str ?? "");
    const katexLib = typeof katex !== "undefined" ? katex : null;
    const plain = (t) => escapeHtml(t).replace(/\\\$/g, "$");
    if (!katexLib || text.indexOf("$") === -1) return plain(text);
    const re = /(?<!\\)\$\$([\s\S]+?)(?<!\\)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      out += plain(text.slice(last, m.index));
      const display = m[1] !== undefined;
      try {
        out += katexLib.renderToString((display ? m[1] : m[2]).trim(), {
          displayMode: display,
          throwOnError: false,
          output: "html",
          strict: "ignore",
        });
      } catch (err) {
        out += escapeHtml(m[0]);
      }
      last = m.index + m[0].length;
    }
    return out + plain(text.slice(last));
  }

  // Only image data URIs, https URLs and relative paths are allowed.
  function safeImageSrc(src) {
    if (typeof src !== "string") return "";
    const v = src.trim();
    if (!v) return "";
    if (/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,[a-z0-9+/=]+$/i.test(v)) return v;
    if (/^https:\/\//i.test(v)) return v;
    if (/^(?![a-z][a-z0-9+.-]*:)(?!\/\/)[^\s"'<>]+$/i.test(v)) return v;
    return "";
  }

  function figureHtml(src, cls) {
    const safe = safeImageSrc(src);
    if (!safe) return "";
    return `<span class="${cls || "q-figure"}"><img src="${escapeHtml(safe)}" alt="Figure" draggable="false"></span>`;
  }

  function formatTime(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(h)}:${pad(m)}:${pad(sec)}`;
  }

  function formatSecsToMinSec(secCount) {
    const s = Math.max(0, Math.floor(secCount || 0));
    const m = Math.floor(s / 60);
    const sec = s % 60;
    if (m > 0) return `${m}m ${sec}s`;
    return `${sec}s`;
  }

  // ─────────────────────────────────────────────────────────────
  // Theme handling
  // ─────────────────────────────────────────────────────────────
  // Stage defaults: load/results keep the dark gradient theme,
  // instructions/exam default to the NTA light theme. The global
  // toggle overrides the theme for the current stage on demand;
  // that override is remembered if the same stage is revisited,
  // while other stages keep applying their own defaults.
  const STAGE_DEFAULT_THEME = Object.freeze({
    load: "dark",
    error: "dark",
    instructions: "light",
    exam: "light",
    result: "dark",
  });

  // Manual overrides chosen via the toggle: stage -> "dark" | "light"
  const stageThemeOverrides = {};

  function getTheme() {
    return document.documentElement.getAttribute("data-theme") === "light"
      ? "light"
      : "dark";
  }

  function setTheme(theme) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    const btn = $("#theme-toggle");
    if (btn) {
      btn.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
      btn.title = next === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
    }
  }

  function applyStageTheme() {
    setTheme(stageThemeOverrides[phase] || STAGE_DEFAULT_THEME[phase] || "dark");
  }

  function toggleTheme() {
    const next = getTheme() === "dark" ? "light" : "dark";
    stageThemeOverrides[phase] = next;
    setTheme(next);
  }

  // ─────────────────────────────────────────────────────────────
  // Schema Validation
  // ─────────────────────────────────────────────────────────────
  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function isNonEmptyString(v) {
    return typeof v === "string" && v.trim().length > 0;
  }

  function isNumber(v) {
    return typeof v === "number" && Number.isFinite(v);
  }

  function validatePaper(data) {
    const errors = [];
    if (!isPlainObject(data)) return { ok: false, errors: ["Root value must be an object."], data: null };
    if (data.schemaVersion !== SCHEMA_VERSION) errors.push(`schemaVersion must be "${SCHEMA_VERSION}".`);
    if (!isNonEmptyString(data.appName)) errors.push("appName must be a non-empty string.");
    if (!isPlainObject(data.exam)) errors.push("exam must be an object.");
    if (!Array.isArray(data.questions) || data.questions.length === 0) {
      errors.push("questions must be a non-empty array.");
    } else {
      data.questions.forEach((question, index) => {
        if (!isPlainObject(question)) {
          errors.push(`questions[${index}] must be an object.`);
        } else if (!VALID_TYPES.includes(question.type)) {
          errors.push(`questions[${index}].type is not supported.`);
        }
      });
    }
    return { ok: errors.length === 0, errors, data: errors.length === 0 ? data : null };
  }

  function parseAndValidate(text) {
    try {
      return validatePaper(JSON.parse(text));
    } catch (err) {
      return { ok: false, errors: [`Invalid JSON syntax: ${err.message}`], data: null };
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Response Helpers
  // ─────────────────────────────────────────────────────────────
  function ensureResponse(qid) {
    if (!responses[qid]) {
      responses[qid] = {
        selectedKeys: [],
        numerical: "",
        marked: false,
        visited: false,
        timeSpentSec: 0,
      };
    }
    return responses[qid];
  }

  function ensureStagedDraft(qid) {
    if (!stagedDrafts[qid]) {
      const resp = ensureResponse(qid);
      stagedDrafts[qid] = {
        selectedKeys: [...(resp.selectedKeys || [])],
        numerical: resp.numerical || "",
      };
    }
    return stagedDrafts[qid];
  }

  function isAnswerSaved(q, resp) {
    if (!resp) return false;
    if (q.type === "integer_numerical") {
      return String(resp.numerical ?? "").trim() !== "";
    }
    return Array.isArray(resp.selectedKeys) && resp.selectedKeys.length > 0;
  }

  function getStatus(q, resp) {
    const visited = resp?.visited;
    const answered = isAnswerSaved(q, resp);
    const marked = !!resp?.marked;

    if (!visited) return "not-visited";
    if (answered && marked) return "answered-marked";
    if (marked) return "marked";
    if (answered) return "answered";
    return "not-answered";
  }

  function countStatuses() {
    const counts = {
      answered: 0,
      "not-answered": 0,
      "not-visited": 0,
      marked: 0,
      "answered-marked": 0,
    };
    questions.forEach((q) => {
      const st = getStatus(q, responses[q.id]);
      counts[st] = (counts[st] || 0) + 1;
    });
    return counts;
  }

  // ─────────────────────────────────────────────────────────────
  // Scoring
  // ─────────────────────────────────────────────────────────────
  function gradeQuestion(q, resp) {
    const correctPts = MARKING.correct;
    const incorrectPts = MARKING.incorrect;

    if (!isAnswerSaved(q, resp)) {
      return { status: "unattempted", marks: MARKING.unattempted };
    }

    if (q.type === "integer_numerical") {
      const raw = String(resp.numerical).trim();
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        return { status: "incorrect", marks: incorrectPts };
      }
      const expected = q.answer.value;
      const tol = isNumber(q.answer.tolerance) ? Math.abs(q.answer.tolerance) : 0;
      const ok = Math.abs(num - expected) <= tol;
      return ok
        ? { status: "correct", marks: correctPts }
        : { status: "incorrect", marks: incorrectPts };
    }

    const selected = [...(resp.selectedKeys || [])].map(String).sort();
    const correct = [...(q.answer.correctKeys || [])].map(String).sort();
    const ok =
      selected.length === correct.length && selected.every((k, i) => k === correct[i]);
    return ok
      ? { status: "correct", marks: correctPts }
      : { status: "incorrect", marks: incorrectPts };
  }

  function computeResults() {
    const bySection = {};
    let totalScore = 0;
    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    const maxScore = questions.length * MARKING.correct;
    const details = [];

    const sectionOrder =
      (paper.exam && paper.exam.sectionOrder) ||
      [...new Set(questions.map((q) => q.section))];

    sectionOrder.forEach((s) => {
      bySection[s] = { score: 0, correct: 0, incorrect: 0, unattempted: 0, total: 0, max: 0, timeSpentSec: 0 };
    });

    questions.forEach((q) => {
      const resp = responses[q.id] || {};
      const g = gradeQuestion(q, resp);
      totalScore += g.marks;
      if (g.status === "correct") correct++;
      else if (g.status === "incorrect") incorrect++;
      else unattempted++;

      if (!bySection[q.section]) {
        bySection[q.section] = { score: 0, correct: 0, incorrect: 0, unattempted: 0, total: 0, max: 0, timeSpentSec: 0 };
      }
      const sec = bySection[q.section];
      sec.score += g.marks;
      sec.total += 1;
      sec.max += MARKING.correct;
      sec[g.status] += 1;
      sec.timeSpentSec += (resp.timeSpentSec || 0);

      details.push({
        id: q.id,
        section: q.section,
        type: q.type,
        status: g.status,
        marks: g.marks,
        timeSpentSec: resp.timeSpentSec || 0,
        userAns: q.type === "integer_numerical" ? (resp.numerical || "") : (resp.selectedKeys || []).join(", "),
      });
    });

    const attempted = correct + incorrect;
    const accuracy = attempted === 0 ? 0 : Math.round((correct / attempted) * 100);
    const started = examStartedAt ? new Date(examStartedAt).getTime() : Date.now();
    const ended = examEndedAt ? new Date(examEndedAt).getTime() : Date.now();
    const timeTakenMs = Math.max(0, ended - started);

    return {
      totalScore,
      maxScore,
      correct,
      incorrect,
      unattempted,
      attempted,
      accuracy,
      timeTakenMs,
      bySection,
      sectionOrder,
      details,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // JEE Main Percentile & Rank Engine
  // ─────────────────────────────────────────────────────────────
  function classifyPcmSection(sectionName) {
    const clean = String(sectionName || "")
      .trim()
      .replace(/_/g, " ")
      .replace(/\s+/g, " ");
    if (/^physics(?:\s*[-–:|]?\s*(?:sec(?:tion)?\s*[ab12]|part\s*[ab12]))?$/i.test(clean)) {
      return "physics";
    }
    if (/^chemistry(?:\s*[-–:|]?\s*(?:sec(?:tion)?\s*[ab12]|part\s*[ab12]))?$/i.test(clean)) {
      return "chemistry";
    }
    if (/^(?:mathematics|maths?)(?:\s*[-–:|]?\s*(?:sec(?:tion)?\s*[ab12]|part\s*[ab12]))?$/i.test(clean)) {
      return "mathematics";
    }
    return "other";
  }

  // Strictly eligible ONLY for full 75-question PCM mocks:
  // 25 Physics + 25 Chemistry + 25 Mathematics (max 300 marks).
  // Rejects non-75 papers and 75-question single-subject/chapter tests.
  function isEligibleForJeePercentile(qList, res) {
    if (!Array.isArray(qList) || qList.length !== 75) return false;
    if (!res || res.maxScore !== 300) return false;

    const counts = { physics: 0, chemistry: 0, mathematics: 0, other: 0 };
    for (let i = 0; i < qList.length; i++) {
      const subj = classifyPcmSection(qList[i]?.section);
      counts[subj] += 1;
    }

    return (
      counts.physics === 25 &&
      counts.chemistry === 25 &&
      counts.mathematics === 25 &&
      counts.other === 0
    );
  }

  // Subject tests may also use labels such as "Organic Chemistry" or
  // "PHYSICS_SECTION_A". Reject ambiguous labels mentioning two subjects;
  // the strict full-mock classifier above remains unchanged.
  function subjectMatches(text) {
    const clean = String(text || "").replace(/_/g, " ");
    const matches = [];
    if (/\bphysics\b/i.test(clean)) matches.push("physics");
    if (/\bchemistry\b/i.test(clean)) matches.push("chemistry");
    if (/\b(?:mathematics|maths?)\b/i.test(clean)) matches.push("mathematics");
    return matches;
  }

  function classifySubjectLoose(sectionName) {
    const matches = subjectMatches(sectionName);
    return matches.length === 1 ? matches[0] : "other";
  }

  function isGenericSectionLabel(sectionName) {
    const clean = String(sectionName || "").trim().replace(/_/g, " ");
    return /^(?:(?:sec(?:tion)?|part)\s*[-–:|]?\s*(?:[ab]|\d+)?|questions?)$/i.test(clean);
  }

  // Which standing curve applies to this paper?
  //  - "full":    75Q PCM mock (25-25-25, /300) — overall percentile curve.
  //  - "subject": 25Q single-subject test (/100) — that subject's own curve.
  //  - null:      neither (card stays hidden, no confetti).
  function detectJeeStandingMode(qList, res, exam = null) {
    if (isEligibleForJeePercentile(qList, res)) return { kind: "full" };
    if (!Array.isArray(qList) || qList.length !== 25) return null;
    if (!res || res.maxScore !== 100) return null;

    let detected = null;
    let hasGenericSection = false;
    for (let i = 0; i < qList.length; i++) {
      const section = qList[i]?.section;
      let subj = classifyPcmSection(section);
      if (subj === "other") subj = classifySubjectLoose(section);
      if (subj === "other" && isGenericSectionLabel(section)) {
        hasGenericSection = true;
        continue;
      }
      if (subj === "other") return null;
      if (detected === null) detected = subj;
      else if (detected !== subj) return null;
    }

    // Some subject papers use generic "Section A/B" labels. Infer those only
    // from an unambiguous subject already present in another section or in the
    // exam title; never turn an unknown or mixed-subject label into a match.
    if (hasGenericSection) {
      const titleSubjects = subjectMatches(exam?.examTitle);
      if (titleSubjects.length > 1) return null;
      const titleSubject = titleSubjects[0] || null;
      if (detected && titleSubject && detected !== titleSubject) return null;
      if (!detected) detected = titleSubject;
    }
    if (!detected) return null;
    return {
      kind: "subject",
      subject: detected,
      subjectLabel: JEE_SUBJECT_LABELS[detected],
    };
  }

  // Fritsch-Carlson Monotone Cubic Hermite Spline (PCHIP)
  // Guarantees smooth, strictly non-decreasing interpolation with zero overshoot.
  function interpolatePchip(xs, ys, x) {
    const n = xs.length;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];

    const h = new Array(n - 1);
    const d = new Array(n - 1);
    for (let i = 0; i < n - 1; i++) {
      h[i] = xs[i + 1] - xs[i];
      d[i] = (ys[i + 1] - ys[i]) / h[i];
    }

    const m = new Array(n);
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] <= 0 || d[i] <= 0) {
        m[i] = 0;
      } else {
        const w1 = 2 * h[i] + h[i - 1];
        const w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
      }
    }
    if (d[0] === 0) m[0] = 0;
    else if (m[0] > 3 * d[0]) m[0] = 3 * d[0];
    if (d[n - 2] === 0) m[n - 1] = 0;
    else if (m[n - 1] > 3 * d[n - 2]) m[n - 1] = 3 * d[n - 2];

    let idx = 0;
    for (let i = 0; i < n - 1; i++) {
      if (x >= xs[i] && x <= xs[i + 1]) {
        idx = i;
        break;
      }
    }

    const span = h[idx];
    const t = (x - xs[idx]) / span;
    const t2 = t * t;
    const t3 = t2 * t;
    const val =
      (2 * t3 - 3 * t2 + 1) * ys[idx] +
      (t3 - 2 * t2 + t) * span * m[idx] +
      (-2 * t3 + 3 * t2) * ys[idx + 1] +
      (t3 - t2) * span * m[idx + 1];

    return Math.min(100, Math.max(0.0001, val));
  }

  // Both full-paper and subject estimates use the same monotone interpolation;
  // the selected table determines the marks range (−75…300 or −25…100).
  function percentileFromMarks(marks, shiftKey, table = JEE_MARKS_PERCENTILE_TABLE) {
    const minMarks = table[0][0];
    const maxMarks = table[table.length - 1][0];
    const clamped = Math.min(maxMarks, Math.max(minMarks, Number(marks) || 0));
    if (clamped >= maxMarks) return 100;
    const colIdx = shiftKey === "easy" ? 1 : shiftKey === "tough" ? 3 : 2;
    const xs = table.map((row) => row[0]);
    const ys = table.map((row) => row[colIdx]);
    return interpolatePchip(xs, ys, clamped);
  }

  function rankFromPercentileLocal(percentile, totalCandidates = JEE_MAIN_2026_CANDIDATES) {
    if (percentile >= 100) return 1;
    const raw = Math.round(((100 - percentile) / 100) * totalCandidates) + 1;
    return Math.min(totalCandidates, Math.max(1, raw));
  }

  function formatIndianNumber(num) {
    return Math.round(num).toLocaleString("en-IN");
  }

  function formatPercentileDisplay(pct) {
    if (pct >= 99.5) return `${pct.toFixed(4)} %ile`;
    return `${pct.toFixed(2)} %ile`;
  }

  function formatPercentileShort(pct) {
    if (pct >= 99.5) return pct.toFixed(3);
    return pct.toFixed(2);
  }

  function estimateJeeStanding(marks, shiftKey, table = JEE_MARKS_PERCENTILE_TABLE) {
    const easyPct = percentileFromMarks(marks, "easy", table);
    const moderatePct = percentileFromMarks(marks, "moderate", table);
    const toughPct = percentileFromMarks(marks, "tough", table);

    const percentile =
      shiftKey === "easy" ? easyPct : shiftKey === "tough" ? toughPct : moderatePct;
    const rank = rankFromPercentileLocal(percentile);
    const bestRank = rankFromPercentileLocal(toughPct);
    const worstRank = rankFromPercentileLocal(easyPct);
    const candidatesBeaten = Math.max(0, JEE_MAIN_2026_CANDIDATES - rank);
    const topPct = Math.min(100, Math.max(0.0001, (rank / JEE_MAIN_2026_CANDIDATES) * 100));

    return {
      percentile,
      minPercentile: easyPct,
      maxPercentile: toughPct,
      rank,
      bestRank,
      worstRank,
      candidatesBeaten,
      topPct,
      meetsUrCutoff: percentile >= JEE_MAIN_2026_UR_CUTOFF,
    };
  }

  function updateStandingRankUI(rank) {
    const beaten = Math.max(0, JEE_MAIN_2026_CANDIDATES - rank);
    const topPct = Math.min(100, Math.max(0.0001, (rank / JEE_MAIN_2026_CANDIDATES) * 100));
    const rankEl = $("#r-jee-rank");
    const topEl = $("#r-jee-top-pct");
    const beatenEl = $("#r-jee-beaten");

    if (rankEl) rankEl.textContent = `#${formatIndianNumber(rank)}`;
    if (topEl) {
      topEl.textContent =
        topPct < 0.01 ? "Top 0.01%" : topPct < 1 ? `Top ${topPct.toFixed(2)}%` : `Top ${topPct.toFixed(1)}%`;
    }
    if (beatenEl) {
      beatenEl.textContent = activeStandingMode && activeStandingMode.kind === "subject"
        ? `~${formatIndianNumber(beaten)} below in a ${formatIndianNumber(JEE_MAIN_2026_CANDIDATES)} reference pool`
        : `Outscored ~${formatIndianNumber(beaten)} of ${formatIndianNumber(JEE_MAIN_2026_CANDIDATES)}`;
    }
  }

  async function syncLiveRankFromApi(percentile, token) {
    if (typeof fetch !== "function") return;
    if (percentile >= 100) return; // AIR 1 is exact

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 3500) : null;

    try {
      const url = `${KNWDLE_RANK_API_URL}?percentile=${encodeURIComponent(
        percentile.toFixed(4)
      )}&candidates=${JEE_MAIN_2026_CANDIDATES}`;
      const resp = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller ? controller.signal : undefined,
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (token !== jeeRankReqToken) return;

      const rawVal =
        data?.result?.primaryValue ??
        data?.result?.extras?.[0]?.value ??
        null;
      const parsedRank = Number(String(rawVal || "").replace(/[^\d.]/g, ""));
      if (
        Number.isFinite(parsedRank) &&
        parsedRank >= 1 &&
        parsedRank <= JEE_MAIN_2026_CANDIDATES
      ) {
        const cleanRank = Math.round(parsedRank);
        updateStandingRankUI(cleanRank);
        const statusEl = $("#r-jee-source-status");
        if (statusEl) {
          statusEl.textContent = `Live Rank API Synced · JEE Main 2026 (${formatIndianNumber(
            JEE_MAIN_2026_CANDIDATES
          )} pool)`;
          statusEl.classList.add("api-synced");
        }
      }
    } catch (_) {
      // Offline or blocked — keep the instant calibrated NTA 2026 estimate silently.
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Result Confetti
  // ─────────────────────────────────────────────────────────────
  // Tier is decided by percentile: golden for 99 %ile and above, white for
  // the 90 %ile → cut-off band, colourful for anything at/above the cut-off.
  const CONFETTI_PERCENTILE_MIN = 90;
  const CONFETTI_GOLDEN_PERCENTILE = 99;

  // Palettes are fixed (not theme variables) so confetti keeps its identity
  // in both the dark and light result themes.
  const CONFETTI_PALETTES = Object.freeze({
    colourful: Object.freeze([
      "#ff4d6d", "#ffd166", "#06d6a0", "#4cc9f0",
      "#b5179e", "#f78c6b", "#7b61ff", "#7bdff2",
    ]),
    golden: Object.freeze([
      "#ffec99", "#ffe066", "#ffd23f", "#f5b700",
      "#d99a00", "#eaa800", "#ffc300",
    ]),
    white: Object.freeze([
      "#ffffff", "#f2f2f2", "#e6e6e6", "#fafafa", "#dcdcdc",
    ]),
  });

  // Visibility flags are checked every frame so the animation pauses (instead
  // of burning frames) when the user opens another screen or a modal.
  const confetti = {
    canvas: null,
    ctx: null,
    particles: [],
    dpr: 1,
    rafId: null,
    startTs: 0,
    lastTs: 0,
    done: false,
    tier: "",
    staticTimer: null,
    rainMs: 0,
    spawnAcc: 0,
    spawnSeq: 0,
  };
  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function getConfettiTier(percentile) {
    if (!Number.isFinite(percentile)) return "";
    if (percentile >= CONFETTI_GOLDEN_PERCENTILE) return "golden";
    if (percentile >= JEE_MAIN_2026_UR_CUTOFF) return "colourful";
    if (percentile >= CONFETTI_PERCENTILE_MIN) return "white";
    return "";
  }

  function isConfettiViewVisible() {
    if (phase !== "result") return false;
    if (document.visibilityState === "hidden") return false;
    const resultScreen = document.getElementById("screen-result");
    if (!resultScreen || !resultScreen.classList.contains("active")) return false;
    return !$$(".modal:not([hidden])").length;
  }

  function makeConfettiParticle(tier, burst, viewW, viewH) {
    const palette = CONFETTI_PALETTES[tier];
    const golden = tier === "golden";
    // Burst 0 = pop from the top-right (where the JEE standing card holds the
    // percentile), burst 1 = spread across the header, bursts 2+ = rain from
    // above the viewport so the shower keeps going for its full duration.
    const rain = burst >= 2;
    const x = rain
      ? Math.random() * viewW
      : burst === 0
        ? viewW * 0.72
        : viewW * (0.06 + Math.random() * 0.6);
    const y = burst === 0
      ? viewH * 0.04
      : rain ? -20 - Math.random() * viewH * 0.35 : -30 - Math.random() * 150;
    const angle = burst === 0
      ? Math.PI * (0.85 + Math.random() * 0.3)
      : Math.PI * (0.12 + Math.random() * 0.76);
    const speed = burst === 0
      ? 10 + Math.random() * 9
      : rain ? 1 + Math.random() * 2 : 2 + Math.random() * 4;

    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 6 + Math.random() * 8,
      h: 4 + Math.random() * 8,
      color: palette[Math.floor(Math.random() * palette.length)],
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.35,
      tilt: Math.random() * Math.PI * 2,
      tiltSpeed: 0.06 + Math.random() * 0.16,
      drag: rain ? 0.02 : burst === 0 ? 0.045 + Math.random() * 0.03 : 0.02 + Math.random() * 0.02,
      wobbleAmp: 0.5 + Math.random() * 1.2,
      wobbleFreq: 0.002 + Math.random() * 0.004,
      wobblePhase: Math.random() * Math.PI * 2,
      // Golden confetti drifts down slower for a premium, lingering shower.
      gravity: (golden ? 0.06 : 0.09) + Math.random() * 0.04,
      terminalVy: golden ? 1.6 + Math.random() * 0.7 : 2 + Math.random() * 0.9,
      shape: Math.random() < (golden ? 0.3 : 0.2) ? "ribbon" : "rect",
      outline: tier === "white",
    };
  }

  function launchConfetti(tier, burstCount) {
    const canvas = $("#confetti-canvas");
    const ctx = canvas ? canvas.getContext("2d") : null;
    if (!canvas || !ctx || !CONFETTI_PALETTES[tier]) return;

    // Same-tier rerenders (e.g. the shift toggle re-rendering the card) keep
    // the current shower rolling instead of snapping it back to the start.
    const fresh = confetti.tier !== tier || confetti.done || !confetti.particles.length;
    if (fresh) {
      confetti.particles = [];
      confetti.tier = tier;
      confetti.done = false;
      const viewW = window.innerWidth || 320;
      const viewH = window.innerHeight || 480;
      for (let burst = 0; burst < (burstCount || 2); burst++) {
        const count = tier === "golden" ? 80 : 65;
        for (let i = 0; i < count; i++) {
          confetti.particles.push(makeConfettiParticle(tier, burst, viewW, viewH));
        }
      }
    }

    confetti.canvas = canvas;
    confetti.ctx = ctx;
    confetti.dpr = window.devicePixelRatio || 1;
    confetti.done = false;
    if (fresh || !confetti.rafId) {
      confetti.startTs = 0;
      confetti.lastTs = 0;
      confetti.rainMs = tier === "golden" ? 5000 : tier === "white" ? 4000 : 3500;
      confetti.spawnAcc = 0;
    }
    canvas.hidden = false;
    canvas.setAttribute("aria-hidden", "true");

    if (prefersReducedMotion) {
      // Static frames instead of animation, then clear the overlay.
      const width = Math.round(window.innerWidth * confetti.dpr);
      const height = Math.round(window.innerHeight * confetti.dpr);
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(confetti.dpr, 0, 0, confetti.dpr, 0, 0);
      confetti.particles.forEach((p) => drawConfettiParticle(ctx, p));
      clearTimeout(confetti.staticTimer);
      confetti.staticTimer = setTimeout(stopConfetti, 2000);
    } else if (confetti.rafId === null) {
      confetti.rafId = requestAnimationFrame(stepConfetti);
    }
  }

  function drawConfettiParticle(ctx, p) {
    // Squash the piece horizontally as it tilts to fake 3D flutter.
    const scale = Math.abs(Math.cos(p.tilt)) || 0.18;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    if (p.shape === "ribbon") {
      ctx.fillRect(-p.w / 2, -p.h * 0.6, p.w * 0.42, p.h * 1.9);
    } else {
      ctx.fillRect((-p.w / 2) * scale, -p.h / 2, p.w * scale, p.h);
    }
    if (p.outline) {
      // White confetti stays legible when the result screen is in light theme.
      ctx.strokeStyle = "rgba(110, 120, 145, 0.45)";
      ctx.lineWidth = 1;
      if (p.shape === "ribbon") ctx.strokeRect(-p.w / 2, -p.h * 0.6, p.w * 0.42, p.h * 1.9);
      else ctx.strokeRect((-p.w / 2) * scale, -p.h / 2, p.w * scale, p.h);
    }
    ctx.restore();
  }

  function stepConfetti(ts) {
    const state = confetti;
    if (!state.ctx || !state.canvas) return;

    // Closed / hidden — skip frames, keep the animation alive until visible.
    if (!isConfettiViewVisible()) {
      state.rafId = requestAnimationFrame(stepConfetti);
      return;
    }

    const canvas = state.canvas;
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    const dpr = state.dpr;
    const pixelW = Math.round(cssW * dpr);
    const pixelH = Math.round(cssH * dpr);
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    } else {
      state.ctx.setTransform(1, 0, 0, 1, 0, 0);
      state.ctx.clearRect(0, 0, pixelW, pixelH);
    }
    state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!state.startTs) state.startTs = ts;
    const elapsed = ts - state.startTs;
    // Scale simulation to real time so 60 Hz and 120 Hz screens match.
    const frameScale = state.lastTs
      ? Math.min(2, Math.max(0.25, (ts - state.lastTs) / 16.667))
      : 1;
    state.lastTs = ts;

    // Keep the shower topped up: trickle in fresh pieces from above for the
    // first few seconds so the fall lasts well beyond the opening pop.
    if (elapsed < state.rainMs) {
      state.spawnAcc += frameScale;
      while (state.spawnAcc >= 2.5) {
        state.spawnAcc -= 2.5;
        state.particles.push(
          makeConfettiParticle(state.tier, 2 + (state.spawnSeq++ % 3), cssW, cssH)
        );
      }
    }

    const alive = [];
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      p.vx *= 1 - p.drag * frameScale * 0.5;
      p.vy = Math.min(p.terminalVy, p.vy * (1 - p.drag * frameScale * 0.35) + p.gravity * frameScale);
      // Flutter: visible horizontal sway that eases off as the piece slows.
      p.x += (p.vx + Math.sin(elapsed * p.wobbleFreq + p.wobblePhase) * p.wobbleAmp * Math.min(1, Math.abs(p.vy) / 4)) * frameScale;
      p.y += p.vy * frameScale;
      p.rotation += p.spin * frameScale;
      p.tilt += p.tiltSpeed * frameScale;

      if (p.y < cssH + 60 && p.x > -80 && p.x < cssW + 80) {
        alive.push(p);
        drawConfettiParticle(state.ctx, p);
      }
    }
    state.particles = alive;

    const minDuration =
      state.tier === "golden" ? 9500 : state.tier === "white" ? 8000 : 7500;
    const finished = elapsed > minDuration && state.particles.length === 0;
    if (finished) {
      state.done = true;
      state.ctx.setTransform(1, 0, 0, 1, 0, 0);
      state.ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.hidden = true;
      state.rafId = null;
      return;
    }
    state.rafId = requestAnimationFrame(stepConfetti);
  }

  function stopConfetti() {
    if (confetti.rafId !== null) {
      cancelAnimationFrame(confetti.rafId);
      confetti.rafId = null;
    }
    if (confetti.staticTimer !== null) {
      clearTimeout(confetti.staticTimer);
      confetti.staticTimer = null;
    }
    confetti.particles = [];
    confetti.tier = "";
    confetti.done = false;
    const canvas = $("#confetti-canvas");
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      canvas.hidden = true;
    }
  }

  function updateResultConfetti(est) {
    const tier = getConfettiTier(est.percentile);
    if (!tier) {
      stopConfetti();
      return;
    }
    launchConfetti(tier, 2);
  }

  function renderJeeStandingCard() {
    const card = $("#r-jee-standing-card");
    if (!card) return;

    jeeRankReqToken += 1;
    const currentToken = jeeRankReqToken;

    const mode = detectJeeStandingMode(questions, resultData, paper?.exam);
    if (!mode) {
      activeStandingMode = null;
      card.hidden = true;
      stopConfetti();
      return;
    }
    activeStandingMode = mode;
    const isSubject = mode.kind === "subject";
    const perfectMax = isSubject ? 100 : 300;

    card.hidden = false;

    const table = isSubject ? JEE_SUBJECT_PERCENTILE_TABLES[mode.subject] : JEE_MARKS_PERCENTILE_TABLE;
    const est = estimateJeeStanding(resultData.totalScore, activeJeeShift, table);

    // Mode-specific card labels (full-mock wording is the original default).
    const titleEl = $("#r-jee-card-title");
    if (titleEl) {
      titleEl.textContent = isSubject
        ? `${mode.subjectLabel} Percentile & Rank`
        : "Expected Percentile & Rank";
    }
    const subjectPill = $("#r-jee-subject-pill");
    if (subjectPill) {
      subjectPill.hidden = !isSubject;
      if (isSubject) {
        subjectPill.textContent = `${mode.subjectLabel.toUpperCase()} · ${resultData.totalScore}/100`;
      }
    }
    const poolPill = $("#r-jee-pool-pill");
    if (poolPill) {
      poolPill.textContent = isSubject
        ? `${formatIndianNumber(JEE_MAIN_2026_CANDIDATES)} reference pool`
        : `${formatIndianNumber(JEE_MAIN_2026_CANDIDATES)} Competitors`;
    }
    const subjectNote = $("#r-jee-subject-note");
    if (subjectNote) subjectNote.hidden = !isSubject;
    const pctLbl = $("#r-jee-pct-lbl-text");
    if (pctLbl) {
      pctLbl.textContent = isSubject
        ? `Predicted ${mode.subjectLabel} Percentile`
        : "Predicted Percentile";
    }
    const rankLbl = $("#r-jee-rank-lbl-text");
    if (rankLbl) {
      rankLbl.textContent = isSubject
        ? `Estimated ${mode.subjectLabel} Rank`
        : "Predicted AIR (CRL)";
    }
    const meterCutoffLbl = $("#r-jee-meter-cutoff-lbl");
    if (meterCutoffLbl) {
      meterCutoffLbl.textContent = isSubject ? "Reference · 93.41%ile" : "UR Cutoff · 93.41%";
    }
    const meterCutoff = $("#r-jee-meter-cutoff");
    if (meterCutoff) {
      meterCutoff.title = isSubject
        ? "2026 overall UR cutoff; reference only for a subject test"
        : "JEE Adv. 2026 UR Cutoff: 93.41%ile";
    }

    // Sync active shift button state
    $$("#r-jee-shift-toggle .shift-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.shift === activeJeeShift);
    });

    $("#r-jee-percentile").textContent = formatPercentileDisplay(est.percentile);
    $("#r-jee-percentile-range").textContent =
      resultData.totalScore >= perfectMax
        ? (isSubject ? "Full marks (100 %ile estimate)" : "Top shift score (100 %ile)")
        : `Across shifts: ${formatPercentileShort(est.minPercentile)} – ${formatPercentileShort(est.maxPercentile)}%`;

    updateStandingRankUI(est.rank);
    $("#r-jee-rank-range").textContent =
      resultData.totalScore >= perfectMax
        ? (isSubject ? "Model maximum (rank #1)" : "All India Topper (AIR 1)")
        : `Shift range: #${formatIndianNumber(est.bestRank)} – #${formatIndianNumber(est.worstRank)}`;

    const cutoffBadge = $("#r-jee-cutoff-badge");
    if (est.meetsUrCutoff) {
      // Full mocks compare against the Adv. qualifying cutoff itself; subject
      // percentiles borrow the same 93.41 %ile mark as the reference band
      // (Adv. eligibility officially uses the overall /300 percentile).
      cutoffBadge.textContent = isSubject
        ? "✓ Above 93.41%ile reference"
        : "✓ Above JEE Adv. UR Cutoff (93.41%)";
      cutoffBadge.className = "jee-cutoff-badge qualified";
    } else {
      cutoffBadge.textContent = isSubject
        ? "Below 93.41%ile reference"
        : "Below JEE Adv. UR Cutoff (93.41%)";
      cutoffBadge.className = "jee-cutoff-badge below";
    }

    const meterFill = $("#r-jee-meter-fill");
    if (meterFill) {
      meterFill.style.width = `${Math.min(100, Math.max(0.5, est.percentile)).toFixed(2)}%`;
    }

    const statusEl = $("#r-jee-source-status");
    if (statusEl) {
      const shiftLabel = activeJeeShift.charAt(0).toUpperCase() + activeJeeShift.slice(1);
      statusEl.textContent = isSubject
        ? `2026-based ${mode.subjectLabel} estimate · ${shiftLabel} shift`
        : `JEE Main 2026 Normalisation (19 Shifts · ${shiftLabel})`;
      statusEl.classList.remove("api-synced");
    }

    // Both modes feed the displayed percentile to the unchanged 90+, 93.41+
    // and 99+ confetti tiers.
    updateResultConfetti(est);

    // The existing API cross-check predicts overall AIR, not subject ranks.
    // Keep the full-mock behavior, but use the local reference-pool estimate
    // only for subject tests.
    if (!isSubject) syncLiveRankFromApi(est.percentile, currentToken);
  }

  // ─────────────────────────────────────────────────────────────
  // Timers
  // ─────────────────────────────────────────────────────────────
  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
    if (questionTimerId) { clearInterval(questionTimerId); questionTimerId = null; }
  }

  function updateTimerUI() {
    const el = $("#timer-value");
    if (el) el.textContent = formatTime(remainingSeconds);
  }

  function startTimer() {
    stopTimer();
    updateTimerUI();
    timerId = setInterval(() => {
      remainingSeconds -= 1;
      if (remainingSeconds <= 0) {
        remainingSeconds = 0;
        updateTimerUI();
        stopTimer();
        onTimeUp();
        return;
      }
      updateTimerUI();
    }, 1000);

    questionTimerId = setInterval(() => {
      if (phase === "exam" && questions[currentIndex]) {
        const qid = questions[currentIndex].id;
        const resp = ensureResponse(qid);
        resp.timeSpentSec = (resp.timeSpentSec || 0) + 1;
      }
    }, 1000);
  }

  function onTimeUp() {
    $("#modal-timeup").hidden = false;
    finalizeSubmission(true);
  }

  // ─────────────────────────────────────────────────────────────
  // Exam Setup
  // ─────────────────────────────────────────────────────────────
  function orderQuestions(data) {
    const order = data.exam.sectionOrder || [];
    const list = [...data.questions];
    list.sort((a, b) => {
      const ia = order.indexOf(a.section);
      const ib = order.indexOf(b.section);
      if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return (a.number || 0) - (b.number || 0);
    });
    return list;
  }

  function preparePaper(data, opts = {}) {
    paper = data;
    questions = orderQuestions(data);
    responses = opts.responses || {};
    questions.forEach((q) => ensureResponse(q.id));
    currentIndex = opts.currentIndex ?? 0;
    totalDurationSeconds = (data.exam.durationMinutes || 180) * 60;
    remainingSeconds = opts.remainingSeconds != null ? opts.remainingSeconds : totalDurationSeconds;
    examStartedAt = opts.examStartedAt ?? null;
    examEndedAt = opts.examEndedAt ?? null;
    resultData = opts.resultData ?? null;
  }

  // ─────────────────────────────────────────────────────────────
  // Rendering — NTA Exam View
  // ─────────────────────────────────────────────────────────────
  function renderSectionTabs() {
    const host = $("#section-tabs");
    if (!host || !paper) return;
    const order = paper.exam.sectionOrder || [];
    const currentQ = questions[currentIndex];
    host.innerHTML = order
      .map((sec) => {
        const active = currentQ && currentQ.section === sec ? "active" : "";
        return `<button type="button" class="section-tab ${active}" data-section="${escapeHtml(
          sec
        )}">${escapeHtml(sec)}</button>`;
      })
      .join("");
  }

  function renderPalette() {
    const host = $("#palette-sections");
    if (!host || !paper) return;
    const order = paper.exam.sectionOrder || [];

    host.innerHTML = order
      .map((sec) => {
        const qs = questions
          .map((q, idx) => ({ q, idx }))
          .filter(({ q }) => q.section === sec);
        const buttons = qs
          .map(({ q, idx }) => {
            const st = getStatus(q, responses[q.id]);
            const iconClass =
              st === "not-visited" ? "icon-not-visited" :
              st === "not-answered" ? "icon-not-answered" :
              st === "answered" ? "icon-answered" :
              st === "marked" ? "icon-marked" : "icon-answered-marked";
            // Ring geometry for the current-question highlight — mirrors the
            // shape of this question's status icon (square, ribbon, pentagon
            // or circle). Applied on the button so the ring layer can sit
            // behind the icon even when the icon uses clip-path.
            const ringClass =
              st === "not-answered" ? "ring-ribbon" :
              st === "answered" ? "ring-pentagon" :
              st === "not-visited" ? "ring-square" : "ring-circle";
            const curBtn =
              idx === currentIndex ? ` is-current ${ringClass}` : "";

            return `<button type="button" class="palette-btn${curBtn}" data-index="${idx}" title="Question ${q.number}">
              <span class="nta-icon ${iconClass}">${q.number < 10 ? '0' + q.number : q.number}</span>
            </button>`;
          })
          .join("");
        return `<div class="palette-section">
          <div class="palette-section-title">${escapeHtml(sec)}</div>
          <div class="palette-grid">${buttons}</div>
        </div>`;
      })
      .join("");

    const counts = countStatuses();
    $("#leg-answered").textContent = counts.answered;
    $("#leg-not-answered").textContent = counts["not-answered"];
    $("#leg-not-visited").textContent = counts["not-visited"];
    $("#leg-marked").textContent = counts.marked;
    $("#leg-answered-marked").textContent = counts["answered-marked"];
  }

  function renderQuestion() {
    const q = questions[currentIndex];
    if (!q) return;

    // Mark as visited
    const resp = ensureResponse(q.id);
    resp.visited = true;

    // Load uncommitted staged draft from saved answer or current draft
    const draft = ensureStagedDraft(q.id);

    $("#q-num").textContent = `Question ${q.number}`;
    $("#q-stem").innerHTML = renderRich(q.stem) + figureHtml(q.figure);

    const optArea = $("#options-area");
    const numArea = $("#numerical-area");

    if (q.type === "integer_numerical") {
      optArea.innerHTML = "";
      optArea.classList.remove("multi");
      numArea.hidden = false;
      const input = $("#num-input");
      input.value = draft.numerical || "";
    } else {
      numArea.hidden = true;
      const selected = new Set(draft.selectedKeys || []);
      const multi = q.type === "multiple_correct";
      optArea.classList.toggle("multi", multi);
      const opts = q.options || [];

      // NTA portal layout: "Options :" heading + numbered option lines that are
      // inert display-only text, then a separate evenly-spaced radio row
      // underneath — only the radio buttons actually select an answer.
      const rows = opts
        .map(
          (opt, i) => `<div class="option-row">
            <span class="option-index">${i + 1}.</span>
            <span class="option-text">${renderRich(opt.text)}${figureHtml(opt.image, "opt-figure")}</span>
          </div>`
        )
        .join("");
      const choices = opts
        .map((opt, i) => {
          const sel = selected.has(opt.key);
          return `<button type="button" class="option-choice${sel ? " selected" : ""}" data-key="${escapeHtml(opt.key)}" aria-pressed="${sel}">
            <span class="choice-dot"></span>
            <span class="choice-num">${i + 1})</span>
          </button>`;
        })
        .join("");
      optArea.innerHTML = `
        <div class="options-label">Options :</div>
        <div class="option-list">${rows}</div>
        <div class="option-choice-row">${choices}</div>`;
    }

    renderSectionTabs();
    renderPalette();
  }

  // ─────────────────────────────────────────────────────────────
  // Action Handlers
  // ─────────────────────────────────────────────────────────────
  function selectOption(key) {
    const q = questions[currentIndex];
    if (!q || q.type === "integer_numerical") return;
    const draft = ensureStagedDraft(q.id);
    const multi = q.type === "multiple_correct";

    if (multi) {
      const set = new Set(draft.selectedKeys || []);
      if (set.has(key)) set.delete(key);
      else set.add(key);
      draft.selectedKeys = [...set];
    } else {
      if (draft.selectedKeys.includes(key)) {
        draft.selectedKeys = [];
      } else {
        draft.selectedKeys = [key];
      }
    }
    renderQuestion();
  }

  function handleClear() {
    const q = questions[currentIndex];
    if (!q) return;
    
    // Clear draft stage
    stagedDrafts[q.id] = { selectedKeys: [], numerical: "" };
    
    // Clear saved response as well
    const resp = ensureResponse(q.id);
    resp.selectedKeys = [];
    resp.numerical = "";
    resp.marked = false;

    renderQuestion();
  }

  function commitAndNavigate({ saveAnswer = false, setMark = false, moveDir = 1 } = {}) {
    const q = questions[currentIndex];
    if (!q) return;

    const resp = ensureResponse(q.id);
    const draft = stagedDrafts[q.id];

    if (saveAnswer) {
      if (q.type === "integer_numerical") {
        const val = $("#num-input") ? $("#num-input").value : draft.numerical;
        resp.numerical = val;
      } else {
        resp.selectedKeys = [...(draft?.selectedKeys || [])];
      }
      resp.marked = setMark;
    } else {
      // Just set mark without saving draft unless already answered
      if (setMark) resp.marked = true;
      // Revert unsaved draft back to saved state when navigating away without saving
      stagedDrafts[q.id] = {
        selectedKeys: [...(resp.selectedKeys || [])],
        numerical: resp.numerical || "",
      };
    }

    const nextIdx = currentIndex + moveDir;
    if (nextIdx >= 0 && nextIdx < questions.length) {
      currentIndex = nextIdx;
    }
    renderQuestion();
  }

  // ─────────────────────────────────────────────────────────────
  // Submit & Finalize
  // ─────────────────────────────────────────────────────────────
  function openSubmitModal() {
    const counts = countStatuses();
    const total = questions.length;
    const answered = counts.answered + counts["answered-marked"];
    const marked = counts.marked + counts["answered-marked"];
    const notAns = counts["not-answered"] + counts["not-visited"];

    $("#submit-summary").innerHTML = `
      <div class="row"><span>Total questions:</span><span>${total}</span></div>
      <div class="row"><span>Answered:</span><span>${answered}</span></div>
      <div class="row"><span>Not Answered:</span><span>${notAns}</span></div>
      <div class="row"><span>Marked for Review:</span><span>${marked}</span></div>
    `;
    $("#modal-submit").hidden = false;
  }

  function closeSubmitModal() {
    $("#modal-submit").hidden = true;
  }

  function finalizeSubmission(fromTimeUp) {
    stopTimer();
    closeSubmitModal();
    examEndedAt = new Date().toISOString();
    if (!examStartedAt) examStartedAt = examEndedAt;
    resultData = computeResults();
    activeJeeShift = inferPaperDifficulty(questions).level || "moderate";
    activeAnalysisSubject = "";
    phase = "result";
    renderResultDashboard();
    if (!fromTimeUp) {
      $("#modal-timeup").hidden = true;
      showScreen("screen-result");
    }
  }

  // ─────────────────────────────────────────────────────────────
  // Optional metadata-based performance analysis
  // ─────────────────────────────────────────────────────────────
  function normalizeDifficulty(value) {
    const level = String(value || "").trim().toLowerCase();
    return ["easy", "moderate", "tough"].includes(level) ? level : "";
  }

  function inferPaperDifficulty(questionList = questions) {
    const counts = { easy: 0, moderate: 0, tough: 0 };
    questionList.forEach((q) => {
      const level = normalizeDifficulty(q?.difficulty);
      if (level) counts[level]++;
    });
    const taggedCount = counts.easy + counts.moderate + counts.tough;
    const total = questionList.length;
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const hasEnoughTags = total > 0 && taggedCount >= Math.ceil(total * 0.6);
    const isClearMajority = taggedCount > 0 && top[0][1] > top[1][1] && top[0][1] / taggedCount >= 0.5;
    return {
      counts,
      taggedCount,
      total,
      level: hasEnoughTags && isClearMajority ? top[0][0] : "",
    };
  }

  function buildTopicAnalysis(questionList = questions, responseMap = responses) {
    const groups = new Map();
    questionList.forEach((q) => {
      const chapter = String(q?.chapter || "").trim();
      const topic = String(q?.topic || "").trim();
      if (!chapter && !topic) return;
      const key = JSON.stringify([chapter, topic]);
      if (!groups.has(key)) {
        groups.set(key, {
          chapter,
          topic,
          total: 0,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          score: 0,
          timeSpentSec: 0,
        });
      }
      const group = groups.get(key);
      const resp = responseMap[q.id] || {};
      const graded = gradeQuestion(q, resp);
      group.total++;
      group[graded.status]++;
      group.score += graded.marks;
      group.timeSpentSec += Number(resp.timeSpentSec) || 0;
    });

    return [...groups.values()].map((group) => {
      const attempted = group.correct + group.incorrect;
      return {
        ...group,
        attempted,
        accuracy: attempted ? Math.round(group.correct / attempted * 100) : null,
        max: group.total * MARKING.correct,
      };
    }).sort((a, b) => (a.chapter || a.topic).localeCompare(b.chapter || b.topic) || a.topic.localeCompare(b.topic));
  }

  function buildSubjectAnalysis(questionList = questions, responseMap = responses) {
    const groups = new Map();
    questionList.forEach((q) => {
      const section = String(q?.section || "Other");
      if (!groups.has(section)) {
        groups.set(section, { section, total: 0, correct: 0, incorrect: 0, unattempted: 0, score: 0, timeSpentSec: 0 });
      }
      const group = groups.get(section);
      const resp = responseMap[q.id] || {};
      const graded = gradeQuestion(q, resp);
      group.total++;
      group[graded.status]++;
      group.score += graded.marks;
      group.timeSpentSec += Number(resp.timeSpentSec) || 0;
    });
    const order = resultData?.sectionOrder || [];
    return [...groups.values()].map((group) => {
      const attempted = group.correct + group.incorrect;
      return { ...group, attempted, accuracy: attempted ? Math.round(group.correct / attempted * 100) : null, max: group.total * MARKING.correct };
    }).sort((a, b) => {
      const ia = order.indexOf(a.section);
      const ib = order.indexOf(b.section);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.section.localeCompare(b.section);
    });
  }

  function renderTopicAnalysis() {
    const tabsHost = $("#analysis-subject-tabs");
    const panel = $("#r-analysis-subject-panel");
    const subjectsHost = $("#r-analysis-subjects");
    const subjectInsightHost = $("#r-analysis-subject-insight");
    const difficultyHost = $("#r-analysis-difficulty");
    const emptyHost = $("#r-analysis-empty");
    if (!tabsHost || !panel || !subjectsHost || !subjectInsightHost || !difficultyHost || !emptyHost) return;

    const difficulty = inferPaperDifficulty(questions);
    const hasDifficultyTags = difficulty.taggedCount > 0;
    const taggedPct = difficulty.total ? Math.round(difficulty.taggedCount / difficulty.total * 100) : 0;
    const recommended = difficulty.level ? difficulty.level[0].toUpperCase() + difficulty.level.slice(1) : "Mixed / not enough tags";
    difficultyHost.innerHTML = hasDifficultyTags
      ? `<div class="analysis-difficulty-head"><strong>Paper difficulty from question tags</strong><span class="analysis-recommendation">Suggested level: ${escapeHtml(recommended)}</span></div>
         <div class="analysis-difficulty-bars" aria-label="Question difficulty mix">
           ${["easy", "moderate", "tough"].map((level) => {
             const count = difficulty.counts[level];
             const pct = difficulty.taggedCount ? Math.round(count / difficulty.taggedCount * 100) : 0;
             return `<div class="analysis-difficulty-row"><span>${level[0].toUpperCase() + level.slice(1)}</span><div class="analysis-bar"><i class="difficulty-${level}" style="width:${pct}%"></i></div><strong>${count}</strong></div>`;
           }).join("")}
         </div><small>${difficulty.taggedCount} of ${difficulty.total} questions tagged (${taggedPct}%). A clear majority sets the initial percentile curve; you can change it above.</small>`
      : `<div class="analysis-difficulty-head"><strong>Paper difficulty</strong><span class="analysis-recommendation">Moderate default</span></div><small>No usable difficulty tags yet. The percentile curve remains at Moderate.</small>`;

    const subjects = buildSubjectAnalysis(questions, responses);
    const formatSectionLabel = (section) => String(section).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
      .replace(/\b\w/g, (char) => char.toUpperCase());
    if (!subjects.some((subject) => subject.section === activeAnalysisSubject)) {
      activeAnalysisSubject = subjects[0]?.section || "";
    }
    activeAnswerKeySubject = activeAnalysisSubject;
    tabsHost.innerHTML = subjects.map((subject, index) => {
      const selected = subject.section === activeAnalysisSubject;
      return `<button type="button" id="analysis-subject-tab-${index}" class="ak-tab analysis-tab ${selected ? "active" : ""}" role="tab" aria-selected="${selected}" aria-controls="r-analysis-subject-panel" data-subject="${escapeHtml(subject.section)}">${escapeHtml(formatSectionLabel(subject.section))}</button>`;
    }).join("");

    const activeSubject = subjects.find((subject) => subject.section === activeAnalysisSubject);
    const activeTabIndex = subjects.findIndex((subject) => subject.section === activeAnalysisSubject);
    if (activeTabIndex >= 0) panel.setAttribute("aria-labelledby", `analysis-subject-tab-${activeTabIndex}`);

    if (activeSubject) {
      const total = activeSubject.total || 1;
      const correctStop = (activeSubject.correct / total * 100).toFixed(2);
      const incorrectStop = ((activeSubject.correct + activeSubject.incorrect) / total * 100).toFixed(2);
      const label = formatSectionLabel(activeSubject.section);
      const accuracy = activeSubject.accuracy == null ? "—" : `${activeSubject.accuracy}%`;
      const attemptedLabel = activeSubject.attempted ? `${activeSubject.correct}/${activeSubject.attempted} correct` : "No attempts yet";
      const ariaLabel = `${activeSubject.correct} correct, ${activeSubject.incorrect} incorrect, ${activeSubject.unattempted} skipped`;
      subjectsHost.innerHTML = `<article class="analysis-subject-card">
        <div class="analysis-subject-top"><div><span class="analysis-subject-eyebrow">SELECTED SUBJECT</span><h4>${escapeHtml(label)}</h4></div><span class="analysis-subject-score">${activeSubject.score}<small> / ${activeSubject.max}</small></span></div>
        <div class="analysis-subject-main">
          <div class="analysis-pie" role="img" aria-label="${escapeHtml(ariaLabel)}" style="--pie-correct:${correctStop}%;--pie-incorrect:${incorrectStop}%"><div><strong>${activeSubject.total}</strong><span>questions</span></div></div>
          <div class="analysis-subject-metrics"><strong>${accuracy}</strong><span>accuracy</span><small>${attemptedLabel}</small><div class="analysis-accuracy-track"><i style="width:${activeSubject.accuracy == null ? 0 : activeSubject.accuracy}%"></i></div></div>
        </div>
        <div class="analysis-pie-legend"><span><i class="legend-correct"></i>Correct <b>${activeSubject.correct}</b></span><span><i class="legend-incorrect"></i>Incorrect <b>${activeSubject.incorrect}</b></span><span><i class="legend-skipped"></i>Skipped <b>${activeSubject.unattempted}</b></span></div>
        <div class="analysis-subject-foot"><span>Time spent</span><strong>${formatSecsToMinSec(activeSubject.timeSpentSec)}</strong></div>
      </article>`;

      const subjectTopicGroups = buildTopicAnalysis(
        questions.filter((question) => question.section === activeAnalysisSubject),
        responses,
      );
      emptyHost.hidden = subjectTopicGroups.length > 0;
      const attemptedTopics = subjectTopicGroups.filter((group) => group.attempted > 0);
      const strongestTopic = attemptedTopics.slice().sort((a, b) => b.accuracy - a.accuracy)[0];
      const focusTopic = subjectTopicGroups.filter((group) => group.attempted > 0 || group.unattempted > 0)
        .slice().sort((a, b) => (a.attempted ? a.accuracy : 0) - (b.attempted ? b.accuracy : 0) || b.unattempted - a.unattempted)[0];
      const topicCallout = (title, group, kind) => {
        const labelText = group ? [group.chapter, group.topic].filter(Boolean).join(" · ") : "No tagged results yet";
        const subText = group ? (group.accuracy == null ? `${group.unattempted} skipped` : `${group.accuracy}% accuracy · ${group.correct}/${group.total} correct`) : "Answer tagged questions to see insights";
        return `<div class="analysis-insight ${kind}"><span>${title}</span><strong>${escapeHtml(labelText)}</strong><small>${escapeHtml(subText)}</small></div>`;
      };
      subjectInsightHost.innerHTML = `${topicCallout("Strongest topic in this subject", strongestTopic, "is-strength")}${topicCallout("Practice next in this subject", focusTopic, "is-focus")}`;
    } else {
      subjectsHost.innerHTML = "";
      subjectInsightHost.innerHTML = "";
      emptyHost.hidden = false;
    }

  }

  // ─────────────────────────────────────────────────────────────
  // Render Result Dashboard & Answer Key
  // ─────────────────────────────────────────────────────────────
  function renderResultDashboard() {
    if (!resultData || !paper) return;

    $("#report-exam-title-head").textContent = paper.exam.examTitle || "JEE MAIN TEST_DEMO";

    // Metadata analysis sets the suggested difficulty before the standing card renders.
    renderTopicAnalysis();

    // Card 0: percentile & rank for 75Q PCM mocks and 25Q subject tests
    renderJeeStandingCard();

    // Card 1: Test Summary
    $("#r-stat-date").textContent = new Date(examStartedAt || Date.now()).toLocaleDateString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric'
    });
    $("#r-stat-time").textContent = new Date().toLocaleTimeString("en-US", {
      // en-US + hour12 renders conventional uppercase meridiem, e.g. "05:12 PM"
      hour: "2-digit", minute: "2-digit", hour12: true
    });
    $("#r-stat-duration").textContent = `${paper.exam.durationMinutes || 180} mins`;
    $("#r-stat-timetaken").textContent = formatSecsToMinSec(resultData.timeTakenMs / 1000);

    // Card 2: Test Results
    $("#r-res-score").textContent = `${resultData.totalScore}/${resultData.maxScore}`;
    $("#r-res-correct").textContent = resultData.correct;
    $("#r-res-incorrect").textContent = resultData.incorrect;
    $("#r-res-skipped").textContent = resultData.unattempted;
    $("#r-res-accuracy").textContent = `${resultData.accuracy}%`;

    // Card 3: Section Summary
    const secTbody = $("#r-sec-tbody");
    secTbody.innerHTML = (resultData.sectionOrder || Object.keys(resultData.bySection))
      .filter((s) => resultData.bySection[s])
      .map((s) => {
        const sec = resultData.bySection[s];
        const displaySection = s.split(/[\s_]+/)
          .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
          .join(" ");

        let scoreClass = "";
        if (sec.score > 0) scoreClass = "txt-green";
        else if (sec.score < 0) scoreClass = "txt-red";

        return `<tr>
          <td><strong>${escapeHtml(displaySection)}</strong></td>
          <td><span class="badge-pill-neutral">${sec.total}</span></td>
          <td><span class="badge-pill-neutral">${formatSecsToMinSec(sec.timeSpentSec)}</span></td>
          <td><span class="badge-pill-correct">${sec.correct}</span></td>
          <td><span class="badge-pill-incorrect">${sec.incorrect}</span></td>
          <td><span class="badge-pill-neutral">${sec.unattempted}</span></td>
          <td>
            <div class="sec-score-container">
              <div class="sec-score-val ${scoreClass}">${sec.score}</div>
              <div class="sec-score-max">/ ${sec.max}</div>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    // Card 4: Answer Key Tabs
    const subjects = resultData.sectionOrder || ["PHYSICS", "CHEMISTRY", "MATHEMATICS"];
    if (!activeAnswerKeySubject || !subjects.includes(activeAnswerKeySubject)) {
      activeAnswerKeySubject = subjects[0];
    }

    const tabsHost = $("#answer-key-subject-tabs");
    tabsHost.innerHTML = subjects
      .map(
        (sub) =>
          `<button type="button" class="ak-tab ${
            sub === activeAnswerKeySubject ? "active" : ""
          }" data-subject="${escapeHtml(sub)}">${escapeHtml(sub)}</button>`
      )
      .join("");

    renderAnswerKeyTable();
  }

  function renderAnswerKeyTable() {
    if (!resultData) return;
    const tbody = $("#r-answerkey-tbody");
    const subQuestions = questions.filter((q) => q.section === activeAnswerKeySubject);

    tbody.innerHTML = subQuestions
      .map((q) => {
        const resp = responses[q.id] || {};
        const graded = gradeQuestion(q, resp);
        const correctAnswer = q.type === "integer_numerical"
          ? String(q.answer.value)
          : (q.answer.correctKeys || []).join(", ");
        const userAnswer = isAnswerSaved(q, resp)
          ? (q.type === "integer_numerical" ? String(resp.numerical) : (resp.selectedKeys || []).join(", "))
          : "Not Answered";
        const difficulty = normalizeDifficulty(q.difficulty);
        const typeLabel = String(TYPE_LABELS[q.type] || q.type).toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
        const chapter = String(q.chapter || "—");
        const score = graded.marks > 0 ? `+${graded.marks}` : String(graded.marks);
        const scoreClass = graded.marks > 0 ? "txt-green" : graded.marks < 0 ? "txt-red" : "";

        return `<tr>
          <td><strong>${escapeHtml(String(q.number ?? "—"))}</strong></td>
          <td><strong>${escapeHtml(chapter)}</strong><small class="answer-key-qtype">(${escapeHtml(typeLabel)})</small></td>
          <td>${escapeHtml(String(q.topic || "—"))}</td>
          <td>${difficulty ? `<span class="analysis-difficulty-tag difficulty-tag-${difficulty}">${difficulty[0].toUpperCase() + difficulty.slice(1)}</span>` : "—"}</td>
          <td><span class="${scoreClass}"><strong>${score}</strong></span></td>
          <td><strong class="txt-green">${escapeHtml(correctAnswer)}</strong></td>
          <td>
            <span class="${graded.status === "correct" ? "txt-green" : graded.status === "incorrect" ? "txt-red" : ""}">${escapeHtml(userAnswer)}</span>
            <small class="ak-time">${formatSecsToMinSec(resp.timeSpentSec || 0)}</small>
          </td>
          <td><button type="button" class="btn-view-detail" data-qid="${escapeHtml(String(q.id))}">👁 View</button></td>
        </tr>`;
      })
      .join("");
  }

  function showQuestionDetailModal(qid) {
    const q = questions.find((item) => item.id === qid);
    if (!q) return;

    const resp = responses[q.id] || {};
    const g = gradeQuestion(q, resp);

    $("#qd-qnum").textContent = `Question ${q.number}`;
    $("#qd-subject").textContent = q.section;
    $("#qd-type").textContent = TYPE_LABELS[q.type] || q.type;
    $("#qd-stem").innerHTML = renderRich(q.stem) + figureHtml(q.figure);

    const optArea = $("#qd-options");
    const numArea = $("#qd-numerical");

    if (q.type === "integer_numerical") {
      optArea.innerHTML = "";
      numArea.hidden = false;
      numArea.innerHTML = `<div class="review-num-row">
        <div>User Entered: <strong>${escapeHtml(resp.numerical || "—")}</strong></div>
        <div>Correct Answer: <strong class="txt-green">${escapeHtml(q.answer.value)}</strong></div>
      </div>`;
    } else {
      numArea.hidden = true;
      const userSelected = new Set(resp.selectedKeys || []);
      const correctKeys = new Set(q.answer.correctKeys || []);

      optArea.innerHTML = (q.options || [])
        .map((opt) => {
          const isUser = userSelected.has(opt.key);
          const isCorrect = correctKeys.has(opt.key);
          let borderCls = "";
          if (isCorrect) borderCls = "style='border-color:#3fb950; background:rgba(46,160,67,0.1);'";
          else if (isUser && !isCorrect) borderCls = "style='border-color:#f85149; background:rgba(248,81,73,0.1);'";

          return `<div class="option-item" ${borderCls}>
            <span class="option-key">${escapeHtml(opt.key)})</span>
            <span class="option-text">${renderRich(opt.text)}${figureHtml(opt.image, "opt-figure")}</span>
            ${isCorrect ? '<span class="txt-green" style="font-weight:bold;">[Correct]</span>' : ''}
            ${isUser && !isCorrect ? '<span class="txt-red" style="font-weight:bold;">[Your Choice]</span>' : ''}
          </div>`;
        })
        .join("");
    }

    let userAnsText = "Not Answered";
    if (isAnswerSaved(q, resp)) {
      userAnsText = q.type === "integer_numerical" ? resp.numerical : (resp.selectedKeys || []).join(", ");
    }
    const correctText = q.type === "integer_numerical" ? q.answer.value : (q.answer.correctKeys || []).join(", ");

    $("#qd-user-ans").textContent = userAnsText;
    $("#qd-correct-ans").textContent = correctText;
    $("#qd-score").textContent = `${g.marks > 0 ? '+' + g.marks : g.marks} marks (${g.status})`;

    const expBox = $("#qd-explanation-box");
    if (q.explanation) {
      expBox.hidden = false;
      $("#qd-explanation-text").innerHTML = renderRich(q.explanation) + figureHtml(q.explanationFigure);
    } else {
      expBox.hidden = true;
    }

    $("#modal-q-detail").hidden = false;
  }

  // ─────────────────────────────────────────────────────────────
  // Event Bindings
  // ─────────────────────────────────────────────────────────────
  function bindEvents() {
    // Global Theme Toggle — switches the color theme for the current stage
    $("#theme-toggle").addEventListener("click", toggleTheme);

    // Tabs on Load Screen
    $$(".import-tabs .tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        $$(".import-tabs .tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const name = tab.dataset.tab;
        $$(".import-panel").forEach((p) => p.classList.remove("active"));
        const panel = document.getElementById(`panel-${name}`);
        if (panel) panel.classList.add("active");
      });
    });

    // File Upload
    const fileInput = $("#file-input");
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      $("#file-name").textContent = file.name;
      const reader = new FileReader();
      reader.onload = () => {
        pendingJsonText = String(reader.result || "");
        $("#json-input").value = pendingJsonText;
      };
      reader.readAsText(file);
    });

    // Load the canonical 75-question tagged JEE paper directly from this app.
    // The JSON remains outside the paste editor and is fetched same-origin.
    $("#btn-load-sample").addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const msg = $("#validation-msg");
      button.disabled = true;
      button.textContent = "Loading sample paper…";
      msg.hidden = true;
      try {
        const response = await fetch(new URL(SAMPLE_PAPER_URL, document.baseURI));
        if (!response.ok) throw new Error(`Could not load sample paper (HTTP ${response.status}).`);
        const sample = await response.json();
        const result = validatePaper(sample);
        if (!result.ok) throw new Error(result.errors[0]);

        // Clear any previously pasted/uploaded JSON so the sample starts fresh.
        $("#json-input").value = "";
        pendingJsonText = "";
        preparePaper(result.data);
        $("#instr-exam-title-text").textContent = result.data.exam.examTitle;
        $("#instr-duration-text").textContent = result.data.exam.durationMinutes || 180;
        $("#agree-check").checked = false;
        $("#btn-begin-exam").disabled = true;
        showScreen("screen-instructions");
        // Enter fullscreen (must be triggered from user gesture)
        ensureFullscreenForScreen("instructions");
      } catch (error) {
        msg.hidden = false;
        msg.className = "validation-msg err";
        msg.textContent = `Sample paper error: ${error.message || "Unable to load the file."}`;
      } finally {
        button.disabled = false;
        button.textContent = "Load Sample Paper";
      }
    });

    // Validate JSON Button
    $("#btn-validate").addEventListener("click", () => {
      const text = $("#json-input").value.trim() || pendingJsonText;
      if (!text) return;
      const result = parseAndValidate(text);
      const msg = $("#validation-msg");
      msg.hidden = false;
      if (result.ok) {
        msg.className = "validation-msg ok";
        msg.textContent = `Valid Schema v1.0 — ${result.data.exam.examTitle} (${result.data.questions.length} Questions)`;
      } else {
        msg.className = "validation-msg err";
        msg.textContent = `Validation Error: ${result.errors[0]}`;
      }
    });

    // Start Exam Button
    $("#btn-start").addEventListener("click", () => {
      const text = $("#json-input").value.trim() || pendingJsonText;
      if (!text) return;
      const result = parseAndValidate(text);
      if (!result.ok) {
        $("#error-list").innerHTML = result.errors.map((e) => `<li>${escapeHtml(e)}</li>`).join("");
        showScreen("screen-error");
        return;
      }
      preparePaper(result.data);
      $("#instr-exam-title-text").textContent = result.data.exam.examTitle;
      $("#instr-duration-text").textContent = result.data.exam.durationMinutes || 180;
      $("#agree-check").checked = false;
      $("#btn-begin-exam").disabled = true;
      showScreen("screen-instructions");
      // Enter fullscreen (must be triggered from user gesture)
      ensureFullscreenForScreen("instructions");
    });

    $("#btn-error-back").addEventListener("click", () => showScreen("screen-load"));
    $("#btn-instr-back").addEventListener("click", () => showScreen("screen-load"));

    $("#agree-check").addEventListener("change", (e) => {
      $("#btn-begin-exam").disabled = !e.target.checked;
    });

    // Begin Exam Proceed
    $("#btn-begin-exam").addEventListener("click", () => {
      if (!$("#agree-check").checked) return;
      examStartedAt = new Date().toISOString();
      $("#exam-display-name").textContent = paper.exam.examTitle || "JEE-Main";
      $("#exam-subject-display").textContent = paper.exam.examId || "3001_JEE MAIN DEMO";
      const container = $("#exam-layout-container");
      container.classList.remove("collapsed", "mobile-palette-open");
      updatePaletteToggleArrow();
      showScreen("screen-exam");
      renderQuestion();
      startTimer();
      // Ensure fullscreen is active for exam (re-enter if user exited during instructions)
      ensureFullscreenForScreen("exam");
    });

    // Option Selection (NTA behaviour: only the radio buttons are functional —
    // the numbered option lines above them are display-only)
    $("#options-area").addEventListener("click", (e) => {
      const choice = e.target.closest(".option-choice");
      if (!choice) return;
      selectOption(choice.dataset.key);
    });

    // Numerical Input Event
    $("#num-keypad").addEventListener("click", (e) => {
      const button = e.target.closest("button[data-key]");
      if (!button) return;
      const input = $("#num-input");
      const key = button.dataset.key;
      if (key === "clear") input.value = "";
      else if (key === "backspace") input.value = input.value.slice(0, -1);
      else input.value += key;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

    $("#num-input").addEventListener("input", (e) => {
      const q = questions[currentIndex];
      if (!q) return;
      const draft = ensureStagedDraft(q.id);
      let v = e.target.value.replace(/[^\d.\-]/g, "");
      e.target.value = v;
      draft.numerical = v;
    });

    // NTA Navigation Action Buttons
    $("#btn-save-next").addEventListener("click", () => commitAndNavigate({ saveAnswer: true, setMark: false, moveDir: 1 }));
    $("#btn-save-mark").addEventListener("click", () => commitAndNavigate({ saveAnswer: true, setMark: true, moveDir: 1 }));
    $("#btn-mark-next").addEventListener("click", () => commitAndNavigate({ saveAnswer: false, setMark: true, moveDir: 1 }));
    $("#btn-clear").addEventListener("click", () => handleClear());
    
    $("#btn-prev").addEventListener("click", () => commitAndNavigate({ saveAnswer: false, moveDir: -1 }));
    $("#btn-next").addEventListener("click", () => commitAndNavigate({ saveAnswer: false, moveDir: 1 }));

    // Section Tabs Navigation
    $("#section-tabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".section-tab");
      if (!tab) return;
      const sec = tab.dataset.section;
      if (sec) {
        const targetIndex = questions.findIndex((q) => q.section === sec);
        if (targetIndex !== -1 && targetIndex !== currentIndex) {
          commitAndNavigate({ saveAnswer: false, moveDir: targetIndex - currentIndex });
        }
      }
    });

    function isMobileExamView() {
      return window.matchMedia("(max-width: 768px)").matches;
    }

    function updatePaletteToggleArrow() {
      const container = $("#exam-layout-container");
      const btn = $("#btn-toggle-palette");
      if (!container || !btn) return;
      if (isMobileExamView()) {
        btn.textContent = container.classList.contains("mobile-palette-open") ? ">" : "<";
      } else {
        btn.textContent = container.classList.contains("collapsed") ? "<" : ">";
      }
    }

    // Palette Click
    $("#palette-sections").addEventListener("click", (e) => {
      const btn = e.target.closest(".palette-btn");
      if (!btn) return;
      const idx = Number(btn.dataset.index);
      if (Number.isInteger(idx)) {
        commitAndNavigate({ saveAnswer: false, moveDir: idx - currentIndex });
        if (isMobileExamView()) {
          const container = $("#exam-layout-container");
          container.classList.remove("mobile-palette-open");
          updatePaletteToggleArrow();
        }
      }
    });

    // Toggle Side Palette
    $("#btn-toggle-palette").addEventListener("click", () => {
      const container = $("#exam-layout-container");
      if (isMobileExamView()) {
        container.classList.toggle("mobile-palette-open");
      } else {
        container.classList.toggle("collapsed");
      }
      updatePaletteToggleArrow();
    });

    window.addEventListener("resize", updatePaletteToggleArrow);

    // Submit Modal Events
    $("#btn-submit-exam").addEventListener("click", openSubmitModal);
    $("#btn-cancel-submit").addEventListener("click", closeSubmitModal);
    $("#btn-confirm-submit").addEventListener("click", () => finalizeSubmission(false));

    $("#btn-timeup-ok").addEventListener("click", () => {
      $("#modal-timeup").hidden = true;
      showScreen("screen-result");
      renderResultDashboard();
    });

    // Performance Analysis subject tabs — render only the selected subject.
    $("#analysis-subject-tabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".analysis-tab");
      if (!tab || !tab.dataset.subject) return;
      activeAnalysisSubject = tab.dataset.subject;
      activeAnswerKeySubject = activeAnalysisSubject;
      renderTopicAnalysis();
      $$("#answer-key-subject-tabs .ak-tab").forEach((button) => {
        button.classList.toggle("active", button.dataset.subject === activeAnswerKeySubject);
      });
      renderAnswerKeyTable();
    });

    // Answer Key Subject Tabs
    $("#answer-key-subject-tabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".ak-tab");
      if (!tab) return;
      activeAnswerKeySubject = tab.dataset.subject;
      activeAnalysisSubject = activeAnswerKeySubject;
      $$("#answer-key-subject-tabs .ak-tab").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.subject === activeAnswerKeySubject);
      });
      renderTopicAnalysis();
      renderAnswerKeyTable();
    });

    // JEE Main Shift Difficulty Toggle (Tough / Moderate / Easy)
    const shiftToggle = $("#r-jee-shift-toggle");
    if (shiftToggle) {
      shiftToggle.addEventListener("click", (e) => {
        const btn = e.target.closest(".shift-pill");
        if (!btn || !btn.dataset.shift) return;
        activeJeeShift = btn.dataset.shift;
        renderJeeStandingCard();
      });
    }

    // Answer Key Detail View Button Click
    $("#r-answerkey-tbody").addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-view-detail");
      if (!btn) return;
      showQuestionDetailModal(btn.dataset.qid);
    });

    // Close Question Detail Modal
    $("#btn-close-qd").addEventListener("click", () => $("#modal-q-detail").hidden = true);
    $("#modal-q-backdrop").addEventListener("click", () => $("#modal-q-detail").hidden = true);

    // New Test / Load Another Paper Button
    $("#btn-new-test").addEventListener("click", () => {
      stopTimer();
      stopConfetti();
      jeeRankReqToken += 1;
      activeJeeShift = "moderate";
      activeStandingMode = null;
      paper = null;
      questions = [];
      responses = {};
      stagedDrafts = {};
      resultData = null;
      $("#json-input").value = "";
      $("#validation-msg").hidden = true;
      showScreen("screen-load");
    });
  }

  // ─────────────────────────────────────────────────────────────
  // Boot
  // ─────────────────────────────────────────────────────────────
  function boot() {
    bindEvents();
    showScreen("screen-load");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
