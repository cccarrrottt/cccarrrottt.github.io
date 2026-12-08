/* Node's half of wrangler.toml's Text rule (see node.mjs): a *.frame.js or
 * *.frame.css file is a module whose default export is its text. */
import {readFile} from 'node:fs/promises';
export async function load(url, context, next){
  if(/\.frame\.(js|css)$/.test(url)){
    const text = await readFile(new URL(url), 'utf8');
    return {format: 'module', source: 'export default ' + JSON.stringify(text) + ';\n', shortCircuit: true};
  }
  return next(url, context);
}
