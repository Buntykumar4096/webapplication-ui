const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."), limit=1000, files=[];
const excluded=new Set(["node_modules",".next","target","test-results","playwright-report","uploads"]);
function walk(directory){for(const entry of fs.readdirSync(directory,{withFileTypes:true})){if(excluded.has(entry.name))continue;const file=path.join(directory,entry.name);if(entry.isDirectory())walk(file);else if(/\.(tsx?|jsx?|java|css|sql)$/.test(entry.name)){const lines=fs.readFileSync(file,"utf8").split(/\r?\n/).length;files.push({file:path.relative(root,file),lines})}}}
for(const directory of ["frontend","backend/src","backend/sql_ddl"])walk(path.join(root,directory));
const oversized=files.filter(file=>file.lines>limit);if(oversized.length){for(const file of oversized)console.error(file.file+": "+file.lines+" lines (limit "+limit+")");process.exitCode=1}else{const largest=files.sort((a,b)=>b.lines-a.lines)[0];console.log("Checked "+files.length+" maintained frontend/backend code files: all <= "+limit+" lines. Largest: "+largest.file+" ("+largest.lines+"). Generated build files and dependencies are excluded.")}
