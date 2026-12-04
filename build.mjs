import { mkdir, readFile, writeFile } from 'node:fs/promises';
const here = path => new URL(path, import.meta.url);
const [shell,styles,content,app] = await Promise.all(
  ['index.html','styles.css','content.js','app.js'].map(name=>readFile(here('src/'+name),'utf8'))
);
const safeScript = script => script.replace(/<\/script/gi,'<\\/script');
const output = shell
  .replace('/* STYLES */',()=>styles)
  .replace('/* CONTENT */',()=>safeScript(content))
  .replace('/* APP */',()=>safeScript(app));
await mkdir(here('dist/'),{recursive:true});
await writeFile(here('dist/index.html'),output);
