import http from 'node:http';
import worker from '../dist/server/index.js';

const port=Number(process.env.ASTRA_PREVIEW_PORT||4183);
const origin='http://127.0.0.1:'+port;
http.createServer(async(req,res)=>{
  try{
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    const body=Buffer.concat(chunks);
    const request=new Request(origin+req.url,{method:req.method,headers:req.headers,body:body.length?body:undefined});
    const response=await worker.fetch(request,{OPENAI_API_KEY:process.env.ASTRA_EXAMINER_API_KEY,ASTRA_EXAMINER_MODEL:process.env.ASTRA_EXAMINER_MODEL});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end('Preview error');}
}).listen(port,'127.0.0.1',()=>console.log('ASTRA preview at '+origin));
