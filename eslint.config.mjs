/* Three rules, and no more than three, on purpose.
 *
 * They are run against the ASSEMBLED program, not against the parts — see
 * tools/lint.py, and the ignores below.
 *
 * A linter's value here is not style — the file has a voice, and a tool that
 * argued with it would be switched off within a week. It is the small class
 * of mistakes that an 18,000-line single-scope program makes easy and that no
 * test can catch, because none of them is wrong at the point it is written:
 *
 *   no-unused-vars   the dead binding. A helper kept "for symmetry", a name
 *                    left behind by a refactor. Eight of these were cut by
 *                    hand in 0.9.20; the point of the rule is that the ninth
 *                    is found the day it appears rather than a year later.
 *   no-undef         the typo that becomes an implicit global — the one
 *                    failure mode of a program with no modules and no
 *                    bundler, and the one that shows up as a blank chart.
 *   no-redeclare     two declarations of one name in one scope. In a file
 *                    this long the second is never deliberate, and the first
 *                    silently stops existing.
 *
 * Everything else is off. Adding a fourth rule should take an argument about
 * a bug it would have caught.
 */

/* The browser surface this page actually touches, written out rather than
 * pulled from the `globals` package. One dependency fewer, and a list that
 * says something true: everything on it is reached for somewhere in app.js,
 * so a name arriving here is a note that the page learned a new trick. */
const BROWSER = {
  window: 'readonly', document: 'readonly', navigator: 'readonly',
  location: 'readonly', localStorage: 'readonly', indexedDB: 'readonly', sessionStorage: 'readonly',
  console: 'readonly', fetch: 'readonly',
  setTimeout: 'readonly', clearTimeout: 'readonly',
  setInterval: 'readonly', clearInterval: 'readonly',
  requestAnimationFrame: 'readonly', cancelAnimationFrame: 'readonly',
  Image: 'readonly', createImageBitmap: 'readonly', Blob: 'readonly', URL: 'readonly', URLSearchParams: 'readonly', FileReader: 'readonly',
  XMLSerializer: 'readonly', DOMParser: 'readonly', CSS: 'readonly',
  Event: 'readonly', MouseEvent: 'readonly', KeyboardEvent: 'readonly',
  HTMLCanvasElement: 'readonly', MediaRecorder: 'readonly',
  getComputedStyle: 'readonly', matchMedia: 'readonly', alert: 'readonly',
  performance: 'readonly', crypto: 'readonly', btoa: 'readonly', atob: 'readonly',
  MutationObserver: 'readonly', ResizeObserver: 'readonly', FontFace: 'readonly',
  NodeFilter: 'readonly', DOMPoint: 'readonly',
  /* Not everywhere yet: the custom-highlight API is feature-detected before
     use, which is exactly why it has to be declared — an undeclared name in
     a `typeof` guard reads to the linter like the typo it is guarding against. */
  Highlight: 'readonly'
};

/* The chart, as the program names it (01-store.js reads src/chart.json into
 * these). The program declares them itself; the tests and tools hand code
 * to page.evaluate that runs in the page's scope, where they are, and that
 * is what this tells the linter about those files. */
const CHART_DATA = {
  NODES: 'readonly', EDGE_STYLES: 'readonly',
  STICKERS: 'writable', MEDIA: 'writable', COMMENTS: 'writable',
  TAG_CATS: 'writable', REFS: 'writable', SETTINGS: 'writable'
};

const RULES = {
  /* `args: 'none'` — a handler that ignores its event still has to declare it.
     `caughtErrors: 'none'` — `catch(e){}` around storage and JSON is the
     house idiom for "this is allowed to fail", and naming the error is how
     the language spells that catch, not a claim that it will be read. */
  'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_'}],
  'no-undef': 'error',
  'no-redeclare': 'error'
};

export default [
  /* src/app/ is deliberately not linted where it lies: the parts are one
     scope assembled in order, and every one of these three rules asks a
     question that only has an answer about the whole program. tools/lint.py
     assembles it into .lint/app.js, lints that, and carries each message back
     to the part it came from — which is what `npm run lint` runs. */
  {ignores: ['dist/**', 'node_modules/**', 'src/app/**', '.backups/**']},
  {
    files: ['.lint/app.js'],
    languageOptions: {
      ecmaVersion: 2022, sourceType: 'script',
      globals: BROWSER
    },
    linterOptions: {reportUnusedDisableDirectives: true},
    rules: RULES
  },
  {
    /* The test runner and the benchmark are Node, but most of their bodies
       are callbacks handed to Playwright's page.evaluate — source that is
       compiled in the BROWSER, against the chart's own scope, which nothing
       here can see. no-undef would report every one of those as an error and
       mean nothing by it. */
    files: ['tests/**/*.js', 'tools/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022, sourceType: 'script',
      globals: {require: 'readonly', module: 'writable', process: 'readonly',
                __dirname: 'readonly', Buffer: 'readonly', console: 'readonly',
                setTimeout: 'readonly', ...BROWSER, ...CHART_DATA}
    },
    rules: {'no-unused-vars': RULES['no-unused-vars'], 'no-redeclare': 'error'}
  },
  {
    /* The write service: ES modules in a Worker (8.12: one file became
       fifteen, and an import left out or one too many is exactly what
       no-undef and no-unused-vars find; before, nothing linted it). */
    files: ['worker/**/*.js', 'worker/**/*.mjs', 'src/core/**/*.js'],
    ignores: ['worker/**/*.frame.js'],
    languageOptions: {
      ecmaVersion: 2024, sourceType: 'module',
      globals: {console: 'readonly', caches: 'readonly', fetch: 'readonly', crypto: 'readonly', Request: 'readonly', Response: 'readonly', ReadableStream: 'readonly',
                Headers: 'readonly', URL: 'readonly', URLSearchParams: 'readonly', TextEncoder: 'readonly', TextDecoder: 'readonly',
                TransformStream: 'readonly', btoa: 'readonly', atob: 'readonly', setTimeout: 'readonly'}
    },
    rules: RULES
  },
  {
    /* MEGA's picker: a plain script in the service's own page, beside the
       `conf` the page writes and the megajs it loads (worker/clouds/mega.js). */
    files: ['worker/**/*.frame.js'],
    languageOptions: {
      ecmaVersion: 2024, sourceType: 'script',
      globals: {...BROWSER, conf: 'readonly', mega: 'readonly', HTMLElement: 'readonly', URLSearchParams: 'readonly',
                IntersectionObserver: 'readonly'}
    },
    rules: {...RULES, 'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none', varsIgnorePattern: '^(_|megaStart|megaSay)$'}]}
  },
  {
    /* A scenario file is the body of an async function — tests/regression.js
       runs it by eval inside its main() — so it starts with `await`, which a
       script may not. Read as a module, where it may; nothing else about a
       module is asked of it. */
    files: ['tests/scenarios/*.js'],
    languageOptions: {sourceType: 'module'}
  }
];
