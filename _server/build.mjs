import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for (const file of ['study.css','confirmation.js','_server/dashboard-actions.js']) {
  await copyFile(file,'dist/'+file.split('/').pop());
}
