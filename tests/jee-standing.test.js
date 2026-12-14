// Run with: node --test tests/jee-standing.test.js
// Exercise the real browser script inside a small DOM harness without adding a
// production export or a test dependency to this static app.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const source = fs.readFileSync(path.join(root, "app.js"), "utf8");

function fakeElement() {
  const classes = new Set();
  const ctx = { setTransform() {}, clearRect() {} };
  return {
    hidden: false,
    textContent: "",
    className: "",
    title: "",
    style: {},
    dataset: {},
    classList: {
      add(...names) { names.forEach((name) => classes.add(name)); },
      remove(...names) { names.forEach((name) => classes.delete(name)); },
      contains(name) { return classes.has(name); },
      toggle(name, force) {
        const enabled = force === undefined ? !classes.has(name) : !!force;
        if (enabled) classes.add(name);
        else classes.delete(name);
        return enabled;
      },
    },
    setAttribute() {},
    getContext() { return ctx; },
  };
}

function createHarness(fetchImpl = async () => ({ ok: false })) {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, "HTML IDs must be unique");
  const elements = Object.fromEntries(ids.map((id) => [id, fakeElement()]));
  const shifts = ["tough", "moderate", "easy"].map((name) => {
    const el = fakeElement();
    el.dataset.shift = name;
    return el;
  });
  const document = {
    readyState: "loading", // Do not boot; test the actual functions directly.
    addEventListener() {},
    querySelector(selector) {
      return selector.startsWith("#") ? elements[selector.slice(1)] || null : null;
    },
    querySelectorAll(selector) {
      if (selector === "#r-jee-shift-toggle .shift-pill") return shifts;
      return [];
    },
    getElementById(id) { return elements[id] || null; },
  };
  const window = {
    matchMedia: () => ({ matches: false }),
    innerWidth: 1024,
    innerHeight: 768,
    devicePixelRatio: 1,
  };
  const context = vm.createContext({
    document,
    window,
    fetch: fetchImpl,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
  });
  const bootMarker = '  if (document.readyState === "loading") {';
  assert.equal(source.split(bootMarker).length, 2, "test hook must precede boot exactly once");
  const hook = `
    globalThis.__standingTest = {
      detectJeeStandingMode, percentileFromMarks, estimateJeeStanding,
      rankFromPercentileLocal, getConfettiTier, renderJeeStandingCard,
      JEE_MARKS_PERCENTILE_TABLE, JEE_SUBJECT_PERCENTILE_TABLES,
      JEE_MAIN_2026_CANDIDATES, JEE_MAIN_2026_UR_CUTOFF,
      SAMPLE_PAPER_URL, buildTopicAnalysis, buildSubjectAnalysis, inferPaperDifficulty, renderTopicAnalysis, renderAnswerKeyTable, validatePaper,
      getActiveTier: () => confetti.tier,
      getActiveJeeShift: () => activeJeeShift,
      getActiveAnalysisSubject: () => activeAnalysisSubject,
      setAnswerKeyInput(qList, responseMap, section) {
        questions = qList;
        responses = responseMap;
        activeAnswerKeySubject = section;
        resultData = {};
      },
      setAnalysisInput(qList, responseMap = {}) {
        questions = qList;
        responses = responseMap;
      },
      setAnalysisSubject(section) { activeAnalysisSubject = section; },
      setResult(qList, score, maxScore, shift = "moderate") {
        questions = qList;
        resultData = { totalScore: score, maxScore };
        activeJeeShift = shift;
      },
    };
  `;
  vm.runInContext(source.replace(bootMarker, hook + bootMarker), context, { filename: "app.js" });
  return { api: context.__standingTest, elements, shifts };
}

const questions = (count, section) => Array.from({ length: count }, () => ({ section }));
const fullMock = () => [
  ...questions(25, "PHYSICS"),
  ...questions(25, "CHEMISTRY"),
  ...questions(25, "MATHEMATICS"),
];

function marksFor(api, table, percentile, shift = "moderate") {
  let lo = -25;
  let hi = 100;
  for (let i = 0; i < 50; i++) {
    const middle = (lo + hi) / 2;
    if (api.percentileFromMarks(middle, shift, table) < percentile) lo = middle;
    else hi = middle;
  }
  return (lo + hi) / 2;
}

test("detects full PCM and single-subject 25Q tests, but rejects ambiguous papers", () => {
  const { api } = createHarness();
  assert.equal(api.detectJeeStandingMode(fullMock(), { maxScore: 300 }).kind, "full");
  const names = [
    ["PHYSICS", "physics"],
    ["Physics Section A", "physics"],
    ["PHYSICS_SECTION_B", "physics"],
    ["Organic Chemistry", "chemistry"],
    ["MATHEMATICS", "mathematics"],
    ["Maths - Part B", "mathematics"],
    ["MATH_SEC_A", "mathematics"],
  ];
  for (const [name, subject] of names) {
    const mode = api.detectJeeStandingMode(questions(25, name), { maxScore: 100 });
    assert.equal(mode.kind, "subject", name);
    assert.equal(mode.subject, subject, name);
  }
  const splitSections = [...questions(20, "Physics Section A"), ...questions(5, "Physics Section B")];
  assert.equal(api.detectJeeStandingMode(splitSections, { maxScore: 100 }).subject, "physics");
  const genericSections = [...questions(20, "Section A"), ...questions(5, "Section B")];
  assert.equal(api.detectJeeStandingMode(genericSections, { maxScore: 100 }, { examTitle: "JEE Chemistry Test" }).subject, "chemistry");
  assert.equal(api.detectJeeStandingMode(genericSections, { maxScore: 100 }, { examTitle: "JEE Main" }), null);
  assert.equal(api.detectJeeStandingMode(genericSections, { maxScore: 100 }, { examTitle: "Physics and Chemistry" }), null);
  const partlyGeneric = [...questions(20, "Physics Section A"), ...questions(5, "Section B")];
  assert.equal(api.detectJeeStandingMode(partlyGeneric, { maxScore: 100 }).subject, "physics");
  assert.equal(api.detectJeeStandingMode(partlyGeneric, { maxScore: 100 }, { examTitle: "Chemistry Test" }), null);
  assert.equal(api.detectJeeStandingMode(partlyGeneric, { maxScore: 100 }, { examTitle: "Physics and Chemistry" }), null);
  assert.equal(api.detectJeeStandingMode([...questions(24, "Physics"), { section: "Biology" }], { maxScore: 100 }, { examTitle: "Physics Test" }), null);
  assert.equal(api.detectJeeStandingMode(questions(24, "PHYSICS"), { maxScore: 96 }), null);
  assert.equal(api.detectJeeStandingMode(questions(26, "PHYSICS"), { maxScore: 104 }), null);
  assert.equal(api.detectJeeStandingMode(questions(25, "PHYSICS"), { maxScore: 99 }), null);
  assert.equal(api.detectJeeStandingMode(questions(25, "BIOLOGY"), { maxScore: 100 }), null);
  assert.equal(api.detectJeeStandingMode(questions(25, "Physics and Chemistry"), { maxScore: 100 }), null);
  assert.equal(api.detectJeeStandingMode([...questions(24, "Physics"), { section: "Chemistry" }], { maxScore: 100 }), null);
  assert.equal(api.detectJeeStandingMode([...questions(24, "Physics"), null], { maxScore: 100 }), null);
  assert.equal(api.detectJeeStandingMode(questions(75, "Physics"), { maxScore: 300 }), null);
  assert.equal(api.detectJeeStandingMode([...questions(24, "Physics"), ...questions(26, "Chemistry"), ...questions(25, "Maths")], { maxScore: 300 }), null);
});

test("subject curves are monotone, ordered by difficulty and bounded for every shift", () => {
  const { api } = createHarness();
  const tables = api.JEE_SUBJECT_PERCENTILE_TABLES;
  const subjects = ["physics", "chemistry", "mathematics"];
  const shifts = ["easy", "moderate", "tough"];
  for (const subject of subjects) {
    for (const shift of shifts) {
      let previous = -Infinity;
      for (let mark = -25; mark <= 100; mark += 0.5) {
        const pct = api.percentileFromMarks(mark, shift, tables[subject]);
        assert.ok(pct >= 0 && pct <= 100, `${subject} ${shift}: bounds at ${mark}`);
        assert.ok(pct >= previous - 1e-9, `${subject} ${shift}: monotonicity at ${mark}`);
        previous = pct;
      }
      assert.equal(api.percentileFromMarks(100, shift, tables[subject]), 100);
      assert.equal(api.percentileFromMarks(120, shift, tables[subject]), 100);
      assert.equal(api.percentileFromMarks(-100, shift, tables[subject]), api.percentileFromMarks(-25, shift, tables[subject]));
    }
    for (let mark = -25; mark <= 100; mark += 0.5) {
      const [easy, moderate, tough] = shifts.map((s) => api.percentileFromMarks(mark, s, tables[subject]));
      assert.ok(easy <= moderate + 1e-9 && moderate <= tough + 1e-9, `${subject}: shift ordering at ${mark}`);
    }
  }
  for (const shift of shifts) {
    for (let mark = 0; mark < 100; mark += 1) {
      const chemistry = api.percentileFromMarks(mark, shift, tables.chemistry);
      const physics = api.percentileFromMarks(mark, shift, tables.physics);
      const maths = api.percentileFromMarks(mark, shift, tables.mathematics);
      assert.ok(chemistry <= physics + 1e-9 && physics <= maths + 1e-9, `${shift}: subject ordering at ${mark}`);
    }
  }
});

test("moderate curves use distinct, documented 2026-inspired 90/95/99 anchors", () => {
  const { api } = createHarness();
  const expected = {
    physics: [34.6, 48.5, 65.7],
    chemistry: [40.0, 51.9, 68.9],
    mathematics: [28.1, 38.2, 54.4],
  };
  for (const [subject, marks] of Object.entries(expected)) {
    const table = api.JEE_SUBJECT_PERCENTILE_TABLES[subject];
    [90, 95, 99].forEach((pct, i) => {
      assert.ok(Math.abs(marksFor(api, table, pct) - marks[i]) < 0.15, `${subject} ${pct}%ile`);
      assert.ok(marksFor(api, table, pct, "tough") < marksFor(api, table, pct, "moderate"));
      assert.ok(marksFor(api, table, pct, "moderate") < marksFor(api, table, pct, "easy"));
    });
  }
  const subjectRanks = Object.values(api.JEE_SUBJECT_PERCENTILE_TABLES)
    .map((table) => api.estimateJeeStanding(60, "moderate", table).rank);
  assert.ok(subjectRanks[2] < subjectRanks[0] && subjectRanks[0] < subjectRanks[1]);
});

test("full-paper curve and pool-to-rank conversion retain their original results", () => {
  const { api } = createHarness();
  assert.equal(api.percentileFromMarks(0, "moderate"), 5.7147);
  assert.equal(api.percentileFromMarks(80, "moderate"), 90.2763);
  assert.equal(api.percentileFromMarks(175, "moderate"), 99.0350);
  assert.equal(api.percentileFromMarks(300, "moderate"), 100);
  assert.equal(api.percentileFromMarks(-999, "moderate"), 0.0001);
  assert.equal(api.rankFromPercentileLocal(100), 1);
  assert.equal(api.rankFromPercentileLocal(0), api.JEE_MAIN_2026_CANDIDATES);
  assert.equal(api.rankFromPercentileLocal(99), 15386);
  const standing = api.estimateJeeStanding(175, "moderate");
  assert.equal(standing.percentile, 99.0350);
  assert.equal(standing.rank, Math.round((100 - 99.0350) / 100 * 1538468) + 1);
  assert.ok(standing.bestRank <= standing.rank && standing.rank <= standing.worstRank);
});

test("the built-in sample is the validated 75-question rich mock", () => {
  const { api } = createHarness();
  const sample = JSON.parse(fs.readFileSync(path.join(root, "jee-mock-test-rich-set-1.json"), "utf8"));
  assert.equal(api.SAMPLE_PAPER_URL, "./jee-mock-test-rich-set-1.json");
  assert.equal(api.validatePaper(sample).ok, true);
  assert.equal(sample.schemaVersion, "1.0");
  assert.equal(sample.appName, "SM9 CBT");
  assert.equal(sample.questions.length, 75);
  assert.ok(sample.questions.every((question) => question.marks.correct === 4 && question.marks.incorrect === -1));
  assert.ok(sample.questions.filter((question) => question.figure).length >= 18);
  assert.ok(sample.questions.filter((question) => question.explanationFigure).length >= 2);
  assert.ok(sample.questions.filter((question) => question.options.some((option) => option.image)).length >= 3);
});

test("the JEE mock sample remains the tagged 75-question set with equal subject sections", () => {
  const { api } = createHarness();
  const sample = JSON.parse(fs.readFileSync(path.join(root, "samples/jee-mock-test-set-1.json"), "utf8"));
  const validation = api.validatePaper(sample);
  assert.equal(validation.ok, true, validation.errors.join("; "));
  assert.equal(sample.questions.length, 75);
  for (const subject of ["PHYSICS", "CHEMISTRY", "MATHEMATICS"]) {
    const subjectQuestions = sample.questions.filter((q) => q.section === subject);
    assert.equal(subjectQuestions.length, 25, `${subject} question count`);
    assert.ok(subjectQuestions.every((q) => q.chapter && q.topic && ["easy", "moderate", "tough"].includes(q.difficulty)));
  }
  assert.equal(new Set(sample.questions.map((q) => q.id)).size, 75);
});

test("the 25-question topic-analysis demo is valid v1.0 and has useful metadata coverage", () => {
  const { api } = createHarness();
  const sample = JSON.parse(fs.readFileSync(path.join(root, "samples/physics-topic-analysis-demo.json"), "utf8"));
  const validation = api.validatePaper(sample);
  assert.equal(validation.ok, true, validation.errors.join("; "));
  assert.equal(sample.questions.length, 25);
  assert.ok(sample.questions.every((q) => q.chapter && q.topic && ["easy", "moderate", "tough"].includes(q.difficulty)));
  assert.equal(new Set(sample.questions.map((q) => q.number)).size, 25);
});

test("topic analysis groups tagged questions and calculates score, accuracy, skips and time", () => {
  const { api } = createHarness();
  const makeQ = (id, chapter, topic, answer = "A", difficulty = "moderate") => ({
    id, section: "PHYSICS", type: "single_correct", chapter, topic, difficulty,
    answer: { correctKeys: [answer] },
  });
  const qs = [
    makeQ("a", "Electrostatics", "Electric field"),
    makeQ("b", "Electrostatics", "Electric field"),
    makeQ("c", "Electrostatics", "Electric field"),
    makeQ("d", "Current Electricity", "Ohm's law"),
    { ...makeQ("e", "Optics", "Reflection"), topic: "" }, // chapter-only metadata is supported
  ];
  const responses = {
    a: { selectedKeys: ["A"], timeSpentSec: 20 },
    b: { selectedKeys: ["B"], timeSpentSec: 30 },
    d: { selectedKeys: ["A"], timeSpentSec: 10 },
  };
  const groups = api.buildTopicAnalysis(qs, responses);
  const electric = groups.find((g) => g.topic === "Electric field");
  assert.equal(electric.total, 3);
  assert.equal(electric.correct, 1);
  assert.equal(electric.incorrect, 1);
  assert.equal(electric.unattempted, 1);
  assert.equal(electric.accuracy, 50);
  assert.equal(electric.score, 3);
  assert.equal(electric.timeSpentSec, 50);
  assert.equal(groups.find((g) => g.chapter === "Optics").accuracy, null);
  assert.equal(api.inferPaperDifficulty(qs).level, "moderate");
});

test("subject snapshot summarizes each section and renders accessible outcome doughnut charts", () => {
  const { api, elements } = createHarness();
  const makeQ = (id, section) => ({
    id, section, type: "single_correct", chapter: "Shared chapter", topic: "Shared topic",
    difficulty: "moderate", answer: { correctKeys: ["A"] },
  });
  const qs = [
    makeQ("p1", "PHYSICS"), makeQ("p2", "PHYSICS"), makeQ("p3", "PHYSICS"), makeQ("p4", "PHYSICS"),
    makeQ("c1", "CHEMISTRY"), makeQ("c2", "CHEMISTRY"),
    makeQ("m1", "MATHEMATICS"), makeQ("m2", "MATHEMATICS"), makeQ("m3", "MATHEMATICS"),
  ];
  const responses = {
    p1: { selectedKeys: ["A"], timeSpentSec: 15 },
    p2: { selectedKeys: ["A"], timeSpentSec: 15 },
    p3: { selectedKeys: ["B"], timeSpentSec: 30 },
    c1: { selectedKeys: ["A"], timeSpentSec: 10 },
    c2: { selectedKeys: ["A"], timeSpentSec: 10 },
    m1: { selectedKeys: ["A"], timeSpentSec: 20 },
    m2: { selectedKeys: ["B"], timeSpentSec: 25 },
  };
  api.setAnalysisInput(qs, responses);
  const subjects = api.buildSubjectAnalysis(qs, responses);
  const physics = subjects.find((subject) => subject.section === "PHYSICS");
  assert.equal(physics.correct, 2);
  assert.equal(physics.incorrect, 1);
  assert.equal(physics.unattempted, 1);
  assert.equal(physics.accuracy, 67);
  assert.equal(physics.score, 7);
  api.setAnalysisSubject("PHYSICS");
  api.renderTopicAnalysis();
  assert.match(elements["analysis-subject-tabs"].innerHTML, /Physics/);
  assert.match(elements["analysis-subject-tabs"].innerHTML, /Chemistry/);
  assert.match(elements["r-analysis-subjects"].innerHTML, /aria-label="2 correct, 1 incorrect, 1 skipped"/);
  assert.match(elements["r-analysis-subjects"].innerHTML, /--pie-correct:50\.00%/);
  assert.match(elements["r-analysis-subject-insight"].innerHTML, /Strongest topic in this subject/);
  assert.equal(api.getActiveAnalysisSubject(), "PHYSICS");
  assert.doesNotMatch(elements["r-analysis-subjects"].innerHTML, /Chemistry/);

  api.setAnalysisSubject("MATHEMATICS");
  api.renderTopicAnalysis();
  assert.match(elements["r-analysis-subjects"].innerHTML, /1 correct, 1 incorrect, 1 skipped/);
  assert.equal(api.getActiveAnalysisSubject(), "MATHEMATICS");
});

test("question difficulty majority recommends a curve only when enough tags are present", () => {
  const { api } = createHarness();
  const questions = [
    { difficulty: "tough" }, { difficulty: "Tough" }, { difficulty: "tough" },
    { difficulty: "moderate" }, { difficulty: "easy" },
  ];
  assert.equal(api.inferPaperDifficulty(questions).level, "tough");
  assert.equal(api.inferPaperDifficulty([{ difficulty: "easy" }, {}, {}, {}, {}]).level, "");
  assert.equal(api.inferPaperDifficulty([
    { difficulty: "easy" }, { difficulty: "easy" },
    { difficulty: "moderate" }, { difficulty: "moderate" },
  ]).level, "");
});

test("analysis tabs show only the selected subject and its topic insights", () => {
  const { api, elements } = createHarness();
  const qs = [
    { id: "q1", section: "PHYSICS", type: "single_correct", chapter: "Mechanics", topic: "Kinematics", difficulty: "tough", answer: { correctKeys: ["A"] } },
    { id: "q2", section: "PHYSICS", type: "single_correct", chapter: "Mechanics", topic: "Kinematics", difficulty: "tough", answer: { correctKeys: ["A"] } },
    { id: "q3", section: "PHYSICS", type: "single_correct", chapter: "Mechanics", topic: "Newton's laws", difficulty: "tough", answer: { correctKeys: ["A"] } },
  ];
  api.setAnalysisInput(qs, { q1: { selectedKeys: ["A"] }, q2: { selectedKeys: ["B"] } });
  api.renderTopicAnalysis();
  assert.equal(api.getActiveJeeShift(), "moderate", "rendering or changing analysis tabs must not override the percentile toggle");
  assert.match(elements["r-analysis-difficulty"].innerHTML, /Suggested level: Tough/);
  assert.match(elements["r-analysis-subject-insight"].innerHTML, /Kinematics/);
  assert.match(elements["r-analysis-subject-insight"].innerHTML, /Strongest topic in this subject/);
  assert.equal(elements["r-analysis-empty"].hidden, true);
});

test("the answer key combines metadata, type, outcome, marks, answers, timing and details by subject", () => {
  const { api, elements } = createHarness();
  const qs = [
    { id: "u1", number: 1, section: "PHYSICS", type: "single_correct", chapter: "Units and Measurements", topic: "Dimensional analysis", difficulty: "easy", answer: { correctKeys: ["A"] } },
    { id: "u2", number: 2, section: "PHYSICS", type: "single_correct", chapter: "Units and Measurements", topic: "Error propagation", difficulty: "tough", answer: { correctKeys: ["B"] } },
    { id: "u3", number: 3, section: "PHYSICS", type: "integer_numerical", chapter: "Kinematics", topic: "Vertical motion", difficulty: "moderate", answer: { value: 9, tolerance: 0 } },
  ];
  const responses = {
    u1: { selectedKeys: ["A"], timeSpentSec: 42 },
    u2: { selectedKeys: ["A"], timeSpentSec: 65 },
  };
  api.setAnswerKeyInput(qs, responses, "PHYSICS");
  api.renderAnswerKeyTable();
  const rows = elements["r-answerkey-tbody"].innerHTML;
  assert.match(rows, /Units and Measurements<\/strong><small class="answer-key-qtype">\(Single Choice\)/);
  assert.match(rows, /Dimensional analysis/);
  assert.match(rows, /difficulty-tag-easy/);
  assert.match(rows, /<strong>\+4<\/strong>/);
  assert.match(rows, /<strong>-1<\/strong>/);
  assert.match(rows, /<strong>0<\/strong>/);
  const answerKeyHeaders = html.slice(html.indexOf('class="report-table answer-key-table"'), html.indexOf("</thead>", html.indexOf('class="report-table answer-key-table"')));
  assert.doesNotMatch(answerKeyHeaders, /<th>Result<\/th>/);
  assert.match(html, /<th>Correct Answer<\/th>/);
  assert.match(html, /<th>Chapter \(Question Type\)<\/th>/);
  assert.match(rows, /data-qid="u1"/);
  assert.match(rows, /Not Answered/);
  assert.match(rows, /42s/);
  assert.equal((rows.match(/<tr>/g) || []).length, 3);
});

test("confetti thresholds retain the exact 90 / UR cutoff / 99 boundaries", () => {
  const { api } = createHarness();
  const cutoff = api.JEE_MAIN_2026_UR_CUTOFF;
  for (const [pct, tier] of [
    [NaN, ""], [89.9999, ""], [90, "white"], [cutoff - 0.0000001, "white"],
    [cutoff, "colourful"], [98.9999, "colourful"], [99, "golden"], [100, "golden"],
  ]) assert.equal(api.getConfettiTier(pct), tier, `percentile ${pct}`);
});

test("subject card, shift ranges, perfect score and confetti update together", () => {
  const { api, elements: el, shifts } = createHarness();
  const paper = questions(25, "MATHEMATICS");
  const render = (score, shift = "moderate") => {
    api.setResult(paper, score, 100, shift);
    api.renderJeeStandingCard();
  };
  render(30);
  assert.equal(el["r-jee-standing-card"].hidden, false);
  assert.equal(el["r-jee-card-title"].textContent, "Mathematics Percentile & Rank");
  assert.equal(el["r-jee-subject-pill"].textContent, "MATHEMATICS · 30/100");
  assert.equal(el["r-jee-subject-note"].hidden, false);
  assert.match(el["r-jee-pool-pill"].textContent, /reference pool/);
  assert.match(el["r-jee-rank-lbl-text"].textContent, /Mathematics Rank/);
  assert.match(el["r-jee-percentile"].textContent, /^91\.50/);
  assert.match(el["r-jee-beaten"].textContent, /reference pool/);
  assert.equal(api.getActiveTier(), "white");
  assert.equal(el["confetti-canvas"].hidden, false);
  assert.equal(shifts[1].classList.contains("active"), true);

  render(30, "easy");
  assert.match(el["r-jee-percentile"].textContent, /^80\.54/);
  assert.equal(api.getActiveTier(), "");
  assert.equal(el["confetti-canvas"].hidden, true);
  assert.equal(shifts[2].classList.contains("active"), true);
  render(30, "tough");
  assert.match(el["r-jee-percentile"].textContent, /^95\.60/);
  assert.equal(api.getActiveTier(), "colourful");
  assert.match(el["r-jee-cutoff-badge"].textContent, /reference/);
  render(55);
  assert.equal(api.getActiveTier(), "golden");
  render(100);
  assert.equal(el["r-jee-percentile"].textContent, "100.0000 %ile");
  assert.equal(el["r-jee-rank"].textContent, "#1");
  assert.match(el["r-jee-rank-range"].textContent, /Model maximum/);
  assert.match(el["r-jee-percentile-range"].textContent, /Full marks/);
});

test("full and ineligible results reset subject UI and confetti", () => {
  const { api, elements: el } = createHarness();
  api.setResult(questions(25, "Chemistry"), 80, 100);
  api.renderJeeStandingCard();
  assert.equal(api.getActiveTier(), "golden");
  api.setResult(fullMock(), 175, 300);
  api.renderJeeStandingCard();
  assert.equal(el["r-jee-standing-card"].hidden, false);
  assert.equal(el["r-jee-card-title"].textContent, "Expected Percentile & Rank");
  assert.equal(el["r-jee-rank-lbl-text"].textContent, "Predicted AIR (CRL)");
  assert.equal(el["r-jee-pool-pill"].textContent, "15,38,468 Competitors");
  assert.equal(el["r-jee-subject-pill"].hidden, true);
  assert.equal(el["r-jee-subject-note"].hidden, true);
  assert.equal(el["r-jee-percentile"].textContent, "99.03 %ile");
  assert.equal(api.getActiveTier(), "golden");
  api.setResult(fullMock(), 300, 300);
  api.renderJeeStandingCard();
  assert.equal(el["r-jee-rank"].textContent, "#1");
  assert.equal(el["r-jee-rank-range"].textContent, "All India Topper (AIR 1)");
  assert.equal(el["r-jee-percentile-range"].textContent, "Top shift score (100 %ile)");
  api.setResult(questions(24, "Chemistry"), 80, 96);
  api.renderJeeStandingCard();
  assert.equal(el["r-jee-standing-card"].hidden, true);
  assert.equal(el["confetti-canvas"].hidden, true);
  assert.equal(api.getActiveTier(), "");
});

test("subject tests stay local and ignore an earlier full-mock API response", async () => {
  let resolveFetch;
  let requests = 0;
  const fetchImpl = () => {
    requests++;
    return new Promise((resolve) => { resolveFetch = resolve; });
  };
  const { api, elements: el } = createHarness(fetchImpl);
  api.setResult(fullMock(), 175, 300);
  api.renderJeeStandingCard();
  assert.equal(requests, 1);
  api.setResult(questions(25, "Physics"), 60, 100);
  api.renderJeeStandingCard();
  assert.equal(requests, 1, "subject rank must not call the overall AIR API");
  const subjectRank = el["r-jee-rank"].textContent;
  resolveFetch({ ok: true, json: async () => ({ result: { primaryValue: "1,234" } }) });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(el["r-jee-rank"].textContent, subjectRank);
  assert.match(el["r-jee-source-status"].textContent, /Physics estimate/);
});
