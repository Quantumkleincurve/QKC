// Assemble the static terminal before the separate Vite applications are built.
// Copy the original public assets without transforming their contents.
const fs=require('node:fs');
fs.mkdirSync('dist',{recursive:true});
fs.cpSync('public','dist',{recursive:true});
fs.copyFileSync('index.html','dist/index.html');
