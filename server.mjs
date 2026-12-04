import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { resolve } from 'node:path';
import { openStore } from './server/store.mjs';
import { createHandler } from './server/handler.mjs';

process.umask(0o077);
const port=Number(process.env.PORT||3000);
const origin=new URL(process.env.QUEST_ORIGIN||`http://localhost:${port}`);
const localhost=['localhost','127.0.0.1','[::1]'].includes(origin.hostname);
if(origin.origin!==origin.href.slice(0,-1)||origin.username||origin.password||
  !(origin.protocol==='https:'||(origin.protocol==='http:'&&localhost))) {
  throw new Error('Set QUEST_ORIGIN to the HTTPS address students will use, or localhost for development.');
}
const host=process.env.HOST||'127.0.0.1';
if(origin.protocol==='http:'&&!['127.0.0.1','localhost','::1'].includes(host)) {
  throw new Error('HTTP development mode only supports loopback.');
}
const db=openStore(resolve(process.env.QUEST_DB||'data/psychology-quest.sqlite'));
const html=readFileSync(new URL('./dist/index.html',import.meta.url),'utf8');
const handle=createHandler(db,{origin:origin.origin,html});
const server=createServer({requestTimeout:20000,headersTimeout:10000},async (req,res)=>{
  try {
    if(!req.url?.startsWith('/')||req.url.startsWith('//')) {
      res.writeHead(400).end();
      return;
    }
    const method=req.method||'GET';
    const body=method==='GET'||method==='HEAD'?undefined:Readable.toWeb(req);
    const request=new Request(origin.origin+req.url,{method,headers:req.headers,...(body?{body,duplex:'half'}:{})});
    const response=await handle(request,req.socket.remoteAddress);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    if(!res.headersSent) res.writeHead(400);
    res.end();
  }
});
server.listen(port,host,()=>console.log(`Psychology Quest · ${origin.origin}`));
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>db.close()));
