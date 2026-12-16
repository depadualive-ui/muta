// Optional, single-file version of the demo. No real API or external assets.
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const version = require('../package.json').version;
const read = file => readFileSync(path.join(root,file),'utf8');
function asset(file) {
  const type = file.endsWith('.woff2') ? 'font/woff2' : 'image/webp';
  return 'data:' + type + ';base64,' + readFileSync(path.join(root,'public',file)).toString('base64');
}
const artwork = Object.fromEntries(['mut','tuki','hero','cumulus'].map(key => [key,asset('islas/'+key+'.webp')]));
const workerId = 'pdfjs-dist/build/pdf.worker.min.mjs';
const plugin = {
  name:'muta-portable',
  enforce:'pre',
  resolveId(id) { if (id === workerId+'?url') return '\0portable-pdf'; },
  load(id) {
    if (id !== '\0portable-pdf') return;
    const source = readFileSync(require.resolve(workerId),'base64');
    return 'export default "data:text/javascript;base64,'+source+'";';
  },
  transform(code, id) {
    if (!id.endsWith('/Sky.tsx')) return;
    const result = code.replace("'/islas/'+art+'.webp'",'artwork[art]').replace("'/islas/cumulus.webp'",'artwork.cumulus');
    if (result.includes('/islas/')) throw Error('Hay imágenes sin integrar en Sky.tsx');
    return 'const artwork='+JSON.stringify(artwork)+';\n'+result;
  }
};
const result = await build({
  root, configFile:false, publicDir:false, plugins:[plugin,react()], logLevel:'error',
  build:{write:false,cssCodeSplit:false,rollupOptions:{input:path.join(root,'src/main.tsx'),output:{inlineDynamicImports:true}}}
});
const js = result.output.find(o => o.type==='chunk' && o.isEntry)?.code;
const style = result.output.find(o => o.fileName.endsWith('.css'))?.source;
if (!js || !style || result.output.length!==2) throw Error('La compilación tiene recursos pendientes de integrar.');
const css = style.replace(/url\((["']?)\/((?:islas|fonts)\/[\w.-]+)\1\)/g,(_,quote,file) => 'url("'+asset(file)+'")');
if (/url\(["']?\//.test(css)) throw Error('Hay estilos que dependen de la red.');
const worker = read('showcase/_worker.js').split('export default {')[0]
  .replace('export async function onRequest','async function onRequest')
  .replace("return (request.headers.get('cookie') || '').includes('muta_explore=1');","return document.documentElement.dataset.space!=='login';");
if (worker.includes('export ') || !worker.includes('dataset.space')) throw Error('Revisar el adaptador de la demo portátil.');
const setup = [
  read('showcase/launch.js'),
  '(()=>{',worker,
  'const nativeFetch=window.fetch.bind(window);',
  'window.fetch=(url,options={})=>typeof url==="string" && url.startsWith("/api/")',
  '? onRequest({request:new Request(new URL(url,"https://demo.invalid/"),options)}) : nativeFetch(url,options);',
  '})();'
].join('\n');
const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'; worker-src data:; form-action 'none'; base-uri 'none'";
const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><title>Muta · Demo interactiva</title><style>'+css+'</style></head><body><div id="root"></div><script type="module">'+(setup+'\n'+js).replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
const out = 'Muta-Demo-'+version+'.html';
writeFileSync(path.join(root,out),html);
console.log(out,Buffer.byteLength(html),'bytes');
