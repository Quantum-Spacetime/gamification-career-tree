import { examinerRoute } from './examiner';
import type { ExaminerEnv } from './examiner';
import assets from '../.sites-runtime/embedded-assets.mjs';

export default {
  async fetch(request:Request,env:ExaminerEnv){
    const pathname=new URL(request.url).pathname;
    if(pathname.startsWith('/api/examiner/')) return examinerRoute(request,env);
    if(request.method!=='GET'&&request.method!=='HEAD') return new Response('Method not allowed',{status:405});
    const asset=assets[pathname==='/'?'/index.html':pathname];
    if(!asset||!Object.hasOwn(assets,pathname==='/'?'/index.html':pathname)) return new Response('Not found',{status:404});
    const headers={'content-type':asset.type,'cache-control':pathname.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'};
    const bytes=Uint8Array.from(atob(asset.body),character=>character.charCodeAt(0));
    return new Response(request.method==='HEAD'?null:bytes,{headers});
  },
};
