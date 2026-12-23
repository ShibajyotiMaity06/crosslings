// Assemble the local review page after the tour and the two regional capture runs.
// Files stay in test-results, outside the game bundle and service worker.
import { access, writeFile } from 'node:fs/promises'
import { biomes } from '../shared/config.ts'
import { crest } from '../src/logo.ts'

const files = ['Crosslings.webm', 'tour/0-0.jpg']
const views = biomes.map((name) => {
  const paths = [
    'regions/chrome/' + name + '-wide.jpg',
    'regions/webkit/' + name + '-wide.jpg',
    '../docs/preview/' + name.toLowerCase() + '.jpg',
    'settlements/' + name + '-night.jpg',
  ]
  files.push(...paths)
  return paths
})
await Promise.all(files.map((path) => access('test-results/' + path)))
const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Crosslings · A field atlas</title>
<style>
@font-face{font-family:Marcellus;src:url('../node_modules/@fontsource/marcellus/files/marcellus-latin-400-normal.woff2')}
@font-face{font-family:Manrope;src:url('../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2');font-weight:200 800}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 64% -10%,#263e40,transparent 54%),#0a171b;color:#f8f0dc;font:500 15px/1.6 Manrope,Arial,sans-serif}
header,main,footer{width:min(1120px,92%);margin:auto}
header,footer,.row,.brand,.tabs,nav{display:flex;align-items:center;justify-content:space-between;gap:16px}
header{padding:22px 0;border-bottom:1px solid #ead2a33d}
.brand{font:22px Marcellus,Georgia,serif;letter-spacing:.09em;text-transform:uppercase}
.crest{width:54px}
a{color:#edce92;text-decoration:none}
a:hover{text-decoration:underline}
header a, .tabs button, .label{font-size:11px;font-weight:730;letter-spacing:.16em;text-transform:uppercase}
header a{padding:10px 18px;border:1px solid #d8be85ac;border-radius:3px;color:#fff0c7}
header a:hover{background:#f5d6971a;text-decoration:none}
h1,h2{font:400 clamp(31px,4.2vw,56px)/1.05 Marcellus,Georgia,serif;margin:9px 0 0}
h2{font-size:clamp(30px,3.7vw,47px)}
.label{color:#e9ca8e}
.row{align-items:flex-end;margin:38px 0 22px;flex-wrap:wrap}
video{width:100%;max-height:68vh;aspect-ratio:16/9;display:block;object-fit:contain;background:#041012;box-shadow:0 16px 40px #03091250}
video,figure{border:1px solid #e9ce952e;border-radius:4px}
p,footer{font-size:13px;color:#acc0bc}
aside{margin-top:50px;border-top:1px solid #dbc29444}
button{font:inherit;color:inherit;border:0;cursor:pointer;background:none}
button:focus-visible,a:focus-visible{outline:2px solid #f5c267;outline-offset:4px}
.tabs{gap:3px;padding:3px;background:#17292d;border-radius:4px}
.tabs button{letter-spacing:.08em;padding:12px 18px;border-radius:2px}
.tabs button[aria-pressed=true]{background:#ecd4a5;color:#172c2e}
nav{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:10px}
nav button{width:100%;color:#adc1c0;font-size:13px;line-height:1;padding:0 0 10px;border-bottom:1px solid #304043}
nav img{display:block;width:100%;aspect-ratio:1.91;object-fit:cover;opacity:.72;border-radius:2px;margin-bottom:10px}
nav button:hover img,nav button[aria-pressed=true] img{opacity:1}
nav button[aria-pressed=true]{color:#ffdd9e;border-color:currentColor}
figure{background:#061317;margin:16px 0 0}
figure img{display:block;width:100%;height:auto;max-height:74vh;object-fit:contain}
footer{border-top:1px solid #ceb27644;margin-top:48px;padding:22px 0 34px;flex-wrap:wrap}
@media(max-width:760px){
 header{padding:16px 0}
 .brand{font-size:16px;gap:7px}
 .crest{width:33px}
 header a{letter-spacing:.04em;font-size:10px;padding:9px}
 nav{grid-template-columns:repeat(4,minmax(0,1fr))}
 nav button{font-size:11px}
 .row{margin:28px 0 18px}
 aside{margin-top:28px}
 .tabs{width:100%}
 .tabs button{flex:1;padding:10px 3px;letter-spacing:.018em;font-size:10px}
}
</style>
</head>
<body>
<header><div class="brand">${crest('review')} Crosslings</div><a href="http://localhost:5173/">Play on this PC ↗</a></header>
<main>
<section aria-label="Camera tour">
<div class="row"><div><span class="label">01 &nbsp; / &nbsp; Camera tour</span><h1>Across the nine landscapes</h1></div>
<a href="#habitats">Compare the eight islands ↓</a></div>
<video preload="metadata" controls playsinline poster="tour/0-0.jpg" src="Crosslings.webm"></video>
<p>24 scenes from the game renderer · 96 seconds · Silent · Captured at a fixed 30 frames per second</p>
</section>
<aside id="habitats" aria-label="Island comparisons">
<div class="row">
<div><span class="label">02 &nbsp; / &nbsp; Island habitats</span><h2 id="place">Jungle</h2></div>
<div class="tabs" role="group" aria-label="View">${[
  'Trail · Day',
  'Trail · Night',
  'Camp · Day',
  'Camp · Night',
]
  .map((name) => '<button>' + name + '</button>')
  .join('')}</div></div>
<nav aria-label="Choose an island">${biomes
  .map((name, i) => '<button><img alt="" src="' + views[i][0] + '">' + name + '</button>')
  .join('')}</nav>
<figure><img id="still" src="${views[0][0]}" alt="Jungle in daylight from Pinewatch"></figure>
<p id="caption" aria-live="polite"></p>
</aside>
</main>
<footer><a href="../docs/preview/regions.jpg">Daylight gallery ↗</a><span>Local captures from example saves</span><a href="../docs/preview/twilight.jpg">Twilight gallery ↗</a></footer>
<script>
const locations=${JSON.stringify(views)}
const choices=[...document.querySelectorAll('nav button')]
const modes=[...document.querySelectorAll('.tabs button')]
let index=0,mode=0
function paint(){
 const name=choices[index].textContent
 choices.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
 modes.forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
 document.querySelector('#place').textContent=name
 const img=document.querySelector('#still')
 img.alt=name+' · '+modes[mode].textContent
 img.src=locations[index][mode]
 document.querySelector('#caption').textContent=name+' · '+[
   'Pinewatch in daylight, captured in Chrome',
   'Pinewatch at night, captured in desktop WebKit',
   'The island in daylight, captured in Chrome',
   'The same settlement by lantern light, captured in Chrome'
 ][mode]
}
choices.forEach((b,i)=>b.onclick=()=>{index=i;paint()})
modes.forEach((b,i)=>b.onclick=()=>{mode=i;paint()})
paint()
</script>
</body>
</html>`
await writeFile('test-results/Showcase.html', page + '\n')
console.log('Open test-results/Showcase.html')
