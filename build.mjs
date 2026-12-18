import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
await build({entryPoints:['app.jsx'],bundle:true,format:'esm',minify:true,external:['./vendor/*'],define:{'process.env.NODE_ENV':'"production"'},outfile:'workbench.js',legalComments:'inline',jsx:'automatic',target:['es2022']})
writeFileSync('UI-LICENSES.txt',['react','react-dom','lucide-react'].map(lib=>lib+'\n'+readFileSync('node_modules/'+lib+'/LICENSE','utf8')).join('\n\n'))
await build({entryPoints:['Linked.jsx'],bundle:true,format:'esm',minify:true,define:{'process.env.NODE_ENV':'"production"'},outfile:'linked-ui.js',legalComments:'inline',jsx:'automatic',target:['es2022']})
