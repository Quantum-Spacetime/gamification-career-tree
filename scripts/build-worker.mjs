import { build } from 'vite';
import { readdir,readFile,writeFile,mkdir,rm } from 'node:fs/promises';
import { join, extname } from 'node:path';

await rm('dist',{recursive:true,force:true});
await build({build:{outDir:'dist/client'}});
const assets=Object.create(null);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml'};
async function walk(directory,prefix=''){
  for(const item of await readdir(directory,{withFileTypes:true})){
    const path=join(directory,item.name),url=prefix+'/'+item.name;
    if(item.isDirectory()) await walk(path,url);
    else assets[url]={type:types[extname(path)]??'application/octet-stream',body:(await readFile(path)).toString('base64')};
  }
}
await walk('dist/client');
await mkdir('.sites-runtime',{recursive:true});
await writeFile('.sites-runtime/embedded-assets.mjs','export default '+JSON.stringify(assets)+';\n');
await build({configFile:false,publicDir:false,build:{ssr:'worker/index.ts',outDir:'dist/server',rollupOptions:{output:{entryFileNames:'index.js',inlineDynamicImports:true}}}});
// Local builds do not need a Sites deployment identifier.
const hosting = await readFile('.openai/hosting.json').catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (hosting) {
  await mkdir('dist/.openai', { recursive: true });
  await writeFile('dist/.openai/hosting.json', hosting);
}
