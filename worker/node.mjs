/* The service, for Node: the tests and tools/chart_check.js.
 *
 * The MEGA picker's program and stylesheet are files of their own
 * (clouds/mega-picker.frame.js and .css), which the service takes in as
 * text — wrangler by the Text rule in wrangler.toml. Node has no such
 * rule, so this teaches it the same one before the service is loaded.
 * Use `(await import('worker/node.mjs')).default` where the service is
 * wanted; importing index.js directly fails on those two files. */
import {register} from 'node:module';
register('./node-text-hook.mjs', import.meta.url);
export default await import('./index.js');
