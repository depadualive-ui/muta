import {createServer} from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {onRequest} from '../demo-pages/_worker.js';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'../demo-pages');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.txt':'text/plain'};
const address='http://127.0.0.1:4711';
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,address);
    if(url.pathname.startsWith('/api/')){
      const request=new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})});
      const answer=await onRequest({request});
      res.writeHead(answer.status,Object.fromEntries(answer.headers.entries()));
      return res.end(Buffer.from(await answer.arrayBuffer()));
    }
    const name=url.pathname.slice(1)||'index.html';
    if (!/^(index\.html|launch\.js|(?:assets|fonts|islas)\/[a-z0-9._-]+)$/i.test(name) || name.includes('..') || !mime[path.extname(name)])
       return res.writeHead(404).end();
    const data=await fs.promises.readFile(path.join(root,name));
    res.writeHead(200,{'Content-Type':mime[path.extname(name)],'Cache-Control':'no-store'});
    res.end(data);
  }catch{res.writeHead(404).end();}
}).listen(4711,'127.0.0.1',()=>console.log(address+'/?demo=company'));