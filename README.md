# Computer Based Test

Guest test-taking requires no account or backend. The optional username/password flow runs on a Cloudflare Worker with D1; see [local setup and Free-plan testing](docs/cloudflare-accounts.md). Accounts are disabled by default for remote deployments pending a Free-plan trial. Attempt saving is not implemented yet.

## JEE Main 2026 standing estimates

The result screen shows the existing overall percentile/AIR estimate for a
75-question PCM mock (25 questions per subject). A 25-question test whose
sections all identify the same Physics, Chemistry or Mathematics subject gets
the same card with a separate subject-specific curve, using the app's +4/−1
marking and a maximum of 100 marks. Generic section labels such as “Section A”
can also be used when another section or the exam title identifies one
unambiguous subject. The shift buttons show illustrative easy, moderate and
tough alternatives; they do **not** identify an actual 2026 shift.

The subject curves are **estimates, not official NTA conversion tables**.
NTA calculates subject percentiles within each shift; the underlying full
marks distributions needed to reproduce those percentiles are not public.
Published estimates disagree, especially on the relative difficulty of
Physics and Chemistry. The model follows the general Chemistry–Physics–Maths
scoring order requested for the app, although the order can reverse in a real
shift. Its hand-chosen moderate anchors and monotone interpolation imply
approximately these marks out of 100:

| Subject | 90 percentile | 95 percentile | 99 percentile |
| --- | ---: | ---: | ---: |
| Physics | 35 | 49 | 66 |
| Chemistry | 40 | 52 | 69 |
| Mathematics | 28 | 38 | 54 |

The easy/tough curves are synthetic envelopes around the moderate curve, not
measured distributions. Values between and outside the published estimates are
modelled; apparent decimal precision does not imply that accuracy. Mock tests
also differ from an actual three-subject exam, particularly in time allocation.

The displayed subject rank is a **hypothetical percentile-derived position**
in a reference pool of 15,38,468 candidates: approximately
`round((100 - percentile) / 100 * 1538468) + 1`, bounded to the pool.
It is not an official subject rank or predicted overall AIR; shift composition,
ties and the best-of-two-sessions process are not modelled. The 93.4123549
percentile reference is the 2026 **overall** UR JEE Advanced cutoff, not a
subject cutoff. It is reused only for the same confetti thresholds and visual
reference; a subject score cannot establish JEE Advanced eligibility.

### Sources consulted

- [Infinity Learn: expected April 2026 subject marks](https://infinitylearn.com/iit-jee-exam/jee-main-april-session-result) — expected 99th-percentile ranges of 55–62 (Physics), 63–68 (Chemistry) and 47–50 (Mathematics); also provides 90th/95th-percentile estimates.
- [Zollege: April 2026 shift-wise subject estimates](https://zollege.in/news/e-301-jee-main-2026-session-2-shift-wise-marks-required-for-99-percentile) — illustrates much wider, sometimes reversed Physics/Chemistry ranges across shifts. These are expert and student-feedback predictions, not official score distributions.
- [eSaral: 8 April 2026 Shift 2 analysis](https://www.esaral.com/jee-main-april-8-shift-2-paper-analysis-2026/) — estimated 99th-percentile ranges of 65–70 in Physics/Chemistry and 50–55 in Mathematics for that shift.
- [Shiksha: 2026 marks, percentile and rank](https://www.shiksha.com/engineering/articles/jee-main-marks-vs-percentile-blogId-28413) — describes separate subject percentiles and that rank is based on overall percentile.
- [Indian Express: 2026 results and cutoffs](https://indianexpress.com/article/education/jee-main-2026-results-cut-off-announced-jee-advanced-competition-gets-stiff-cutoff-increases-jeemain-nta-nic-in-10646872/) — reports the 15,38,468 unique candidates and the 93.4123549 UR cutoff from the result announcement.

## Tests

Run the dependency-free regression tests with Node.js:

```sh
node --test tests/*.test.js
```
