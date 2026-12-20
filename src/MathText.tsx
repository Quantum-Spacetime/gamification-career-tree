import katex from 'katex';
import 'katex/dist/katex.min.css';

export function MathText({value}:{value:string}){
  if(!value.trim()) return null;
  try {
    const html=katex.renderToString(value,{throwOnError:true,displayMode:true,trust:false});
    return <div className="math-render" dangerouslySetInnerHTML={{__html:html}}/>;
  } catch {
    return <div className="math-invalid">Formula preview unavailable. Check your LaTeX syntax.</div>;
  }
}
