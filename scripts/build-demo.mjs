// Run after the normal Muta build. Only public assets and the mock API belong here.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root,'dist'), out = path.join(root,'demo-pages');
const html = fs.readFileSync(path.join(source,'index.html'),'utf8');
if (!html.includes('</head>') || !html.includes('type="module"')) throw Error('Se necesita una compilación de Muta.');
fs.mkdirSync(out,{recursive:true});
for (const family of ['fonts','islas','assets']) {
  const dir = path.join(out, family);
  fs.mkdirSync(dir,{recursive:true});
  const generated = new Set(fs.readdirSync(path.join(source,family)));
  for(const name of generated) fs.writeFileSync(path.join(dir,name),fs.readFileSync(path.join(source,family,name)));
  if (family === 'assets') {
    // Drop bundles left by older builds, without touching unrelated files.
    for (const name of fs.readdirSync(dir)) {
      if (!generated.has(name) && /^(?:(?:index|pdf|pdf\.worker\.min)-[\w-]+\.(?:css|m?js)|muta\.js|theme\.css)$/.test(name)) {
        fs.unlinkSync(path.join(dir,name));
      }
    }
  }
}
for(const name of ['_worker.js','launch.js']) fs.writeFileSync(path.join(out,name),fs.readFileSync(path.join(root,'showcase',name)));
fs.writeFileSync(path.join(out,'index.html'),html
  .replace('<title>Muta</title>','<title>Muta · Demo interactiva</title>')
  .replace('</head>', '<script src="/launch.js"></script></head>'));
