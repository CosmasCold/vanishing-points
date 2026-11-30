const fs=require('fs'),path=require('path'),ts=require('typescript');
const root=path.join(__dirname,'..','..','components/case06'); const result=[];
for(const name of fs.readdirSync(root).filter(n=>/\.tsx?$/.test(n)).sort()){
 const content=fs.readFileSync(path.join(root,name),'utf8');
 const parsed=ts.createSourceFile(name,content,ts.ScriptTarget.Latest,true,name.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
 const output=ts.transpileModule(content,{fileName:name,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX},reportDiagnostics:true});
 const problems=[...parsed.parseDiagnostics,...output.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error)];
 result.push({name,bytes:Buffer.byteLength(content),errors:problems.map(d=>ts.flattenDiagnosticMessageText(d.messageText,' '))});
}
console.log(JSON.stringify({files:result.length,pass:result.every(x=>!x.errors.length),results:result},null,2));
if(result.some(x=>x.errors.length))process.exit(1);
