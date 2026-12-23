/* Where this copy lives, said once; everything else asks here. site: the
   published address (may carry a path); on it or below it the page is a reader
   until the write service confirms the owner. api: the write service (worker/);
   empty means read-only for everybody. repo: owner/name the site is published
   from. data: where the chart is kept, owner/name/path/chart.json@branch; empty
   means src/chart.json in `repo` on main. This one keeps it elsewhere, so a
   checkout draws the empty chart and the suite its fixture. A fork gets its own values from CI
   (tools/where.py, site_config in build.py), so it edits nothing here.
   worker/wrangler.toml repeats `repo` and the origin of `site`;
   tests/build_guard.py keeps them equal. One plain string per line: build.py
   and the suite read it as text. */
const SITE_CONFIG = {
  site: 'https://encyclopediarizomatica.github.io',
  api: 'https://rizomatica-api.wowwodptr2.workers.dev',
  repo: 'encyclopediarizomatica/encyclopediarizomatica.github.io',
  data: 'cccarrrottt/encyclopediarizomatica_data/src/chart.json@main',
};
