import { mkdir, readFile, writeFile } from 'node:fs/promises';
const here = path => new URL(path, import.meta.url);
const [shell,styles,content,identity,visuals,accounts,app] = await Promise.all(
  ['index.html','styles.css','content.js','identity.js','visuals.js','accounts.js','app.js'].map(name=>readFile(here('src/'+name),'utf8'))
);
const safeScript = script => script.replace(/<\/script/gi,'<\\/script');
const output = shell
  .replace('/* STYLES */',()=>styles)
  .replace('/* CONTENT */',()=>safeScript(content))
  .replace('/* IDENTITY */',()=>safeScript(identity))
  .replace('/* VISUALS */',()=>safeScript(visuals))
  .replace('/* ACCOUNTS */',()=>safeScript(accounts))
  .replace('/* APP */',()=>safeScript(app));
await mkdir(here('dist/'),{recursive:true});
await writeFile(here('dist/index.html'),output);
