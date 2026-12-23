// Assemble the local review page after the tour and the two regional capture runs.
// Files stay in test-results, outside the game bundle and service worker.
import { access, mkdir, writeFile, stat } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { biomes } from '../shared/config.ts'
import { crest } from '../src/logo.ts'

// Some desktop WebKit builds advertise WebM support but cannot seek
// the VP9 capture on disk. Prefer a current, fast-start H.264 copy.
const film = 'Crosslings-tour.mp4'
const filmPath = 'test-results/' + film
const source = 'test-results/Crosslings.webm'
const existing = await stat(filmPath).catch(() => undefined)
let compatible = !!existing && existing.size > 0 && existing.mtimeMs >= (await stat(source)).mtimeMs
if (!compatible && process.argv.includes('--mp4')) {
  execFileSync(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-hide_banner',
      '-nostdin',
      '-v',
      'error',
      '-y',
      '-threads',
      '3',
      '-i',
      source,
      '-an',
      '-c:v',
      'libx264',
      '-threads',
      '5',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      filmPath,
    ],
    { windowsHide: true },
  )
  compatible = true
}
const files = [
  'Crosslings.webm',
  'tour/0-0.jpg',
  '../public/visit/journey.mp4',
  '../docs/preview/print.jpg',
  '../docs/preview/pace.jpg',
]
const comparisons = [
  ['Opening', 'range.png'],
  ['Daylight', 'regions.jpg'],
  ['Twilight', 'twilight.jpg'],
]
const previous = '0f7d468'
let hasPrevious = false
// A downloaded source archive can still show the current artwork. Use
// the earlier committed captures only if local Git history is available.
try {
  const buffers = comparisons.map(([, file]) =>
    execFileSync('git', ['show', previous + ':docs/preview/' + file], {
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  )
  await mkdir('test-results/previous', { recursive: true })
  for (const [i, [, file]] of comparisons.entries()) {
    await writeFile('test-results/previous/' + file, buffers[i])
  }
  hasPrevious = true
} catch {
  console.log('Comparison omitted because the earlier captures are unavailable.')
}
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
.film{position:relative;overflow:hidden;display:block;background:#07191c;box-shadow:0 16px 40px #03091250}
.film .cover,.film video{display:block;width:100%;max-height:68vh;aspect-ratio:16/9;object-fit:contain}
.film .cover{filter:brightness(.86)}
.film span{
 position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
 padding:14px 22px;border:1px solid #ffe9b4;background:#0b1d25df;color:#ffedc8;
 font-size:14px;line-height:1.3;white-space:nowrap;border-radius:4px;letter-spacing:.03em;
}
.film:hover span{background:#ffedc8;color:#0d2b2b}
@media(max-width:450px){.film span{padding:10px 15px;font-size:12px}}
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
.jump{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:13px}
.jump a{display:inline-block;border-bottom:1px solid #ddbe7c66;padding-block:7px}
.playRegion{font-size:14px;color:#eec788}
#compare,#habitats{scroll-margin-top:24px}
#comparison{
 position:relative;--at:50%;isolation:isolate;touch-action:pan-y;
 background:#061317;border:1px solid #eed8a65c
}
#comparison img{display:block;object-fit:contain;width:100%;height:auto;user-select:none}
#comparison #old{position:absolute;inset:0;height:100%;clip-path:inset(0 calc(100% - var(--at)) 0 0)}
#comparison::after{content:'';position:absolute;left:var(--at);top:0;bottom:0;width:2px;transform:translateX(-50%);background:#ffe9b1;pointer-events:none}
#comparison span{position:absolute;right:14px;top:14px;padding:5px 9px;border-radius:2px;background:#102228e6;color:#ffebc9;font-size:12px}
#comparison span:first-of-type{right:auto;left:14px}
#comparison i{display:grid;place-items:center;position:absolute;top:50%;left:var(--at);transform:translate(-50%,-50%);width:38px;height:38px;background:#f4d490;color:#132729;box-shadow:0 0 0 3px #0d1e218a;border-radius:50%;font:700 22px Georgia;z-index:1}
#divide{margin:0;position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;z-index:2;touch-action:pan-y}
#comparison:focus-within{outline:2px solid #ffcb74;outline-offset:4px}
#comparison .hide{visibility:hidden}
.examples{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin:32px auto}
.examples img{display:block;aspect-ratio:1.39;width:100%;object-fit:contain}
.examples p{margin-top:6px}
.examples h3{font:400 22px Marcellus,Georgia,serif;margin:18px 0 2px}
footer{border-top:1px solid #ceb27644;margin-top:48px;padding:22px 0 34px;flex-wrap:wrap}
@media(max-width:760px){
 .examples{grid-template-columns:1fr;gap:14px}
 #comparison span{font-size:10px;padding:4px 5px;right:6px;top:6px}
 #comparison span:first-of-type{left:6px}
 #comparison i{width:28px;height:28px;font-size:17px}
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
<div class="jump"><a href="#habitats">Island views ↓</a>${hasPrevious ? '<a href="#compare">Before and after ↓</a>' : ''}<a href="#inplay">In play ↓</a></div></div>
<a class="film" href="${compatible ? film : 'Crosslings.webm'}"><img class="cover" src="tour/0-0.jpg" alt=""><span>▶ &nbsp; Play the tour</span></a>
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
<a class="playRegion" id="playRegion" href="http://localhost:5173/?trail=jungle">Explore Jungle on this PC ↗</a>
</aside>
${
  hasPrevious
    ? `
<aside id="compare">
<div class="row">
<div><span class="label">03 &nbsp; / &nbsp; Studio notes</span><h2>Before and after</h2></div>
<div class="tabs compareModes" role="group" aria-label="Comparison scene">${comparisons.map(([name, file]) => '<button type="button" data-file="' + file + '">' + name + '</button>').join('')}</div>
</div>
<div id="comparison">
<img id="current" alt="Current opening" draggable="false" src="../docs/preview/range.png">
<img id="old" alt="Earlier opening" draggable="false" src="previous/range.png">
<span>Before</span><span>After</span><i aria-hidden="true">↔</i>
<input type="range" min="0" max="100" value="50" id="divide" aria-label="Show more of the earlier capture">
</div>
<p>Drag left for the current scene, right for the previous build. These are game captures. In the two galleries, some viewpoints and lighting differ.</p>
</aside>`
    : ''
}
<aside id="inplay">
<div class="row"><div><span class="label">${hasPrevious ? '04' : '03'} &nbsp; / &nbsp; In play</span><h2>Two screens, one crossing</h2></div>
<a href="http://localhost:5173/?view=camp">Open island camp ↗</a></div>
<a class="film" href="../public/visit/journey.mp4"><img class="cover" src="../public/visit/cross.webp" alt=""><span>▶ &nbsp; Watch the crossing</span></a>
<p>30 seconds · With sound · Recorded with separate game clients. The five-second lift warning is shortened in the film.</p>
<div class="examples">
 <div><a href="../docs/preview/print.jpg"><img loading="lazy" alt="Eight pictures kept in the travel album" src="../docs/preview/print.jpg"></a>
 <h3>Make a travel print</h3><p>From Landscapes, open a walk, tap the camera and choose Keep. Each picture fills a space in My travel print.</p>
 <a href="http://localhost:5173/?trail=sky">Start in Sky ↗</a></div>
 <div><a href="../docs/preview/pace.jpg"><img loading="lazy" alt="The split times and blue replay fox at two trail gates" src="../docs/preview/pace.jpg"></a>
 <h3>Race your best</h3><p>Choose Trail run and pass all six rings. Your quickest run sets the pace on your next attempt.</p>
 <a href="http://localhost:5173/">Start at Pinewatch ↗</a></div>
</div>
</aside>
</main>
<footer><a href="../docs/preview/regions.jpg">Daylight gallery ↗</a><span>Local captures from example saves</span><a href="../docs/preview/twilight.jpg">Twilight gallery ↗</a></footer>
<script>
for(const link of document.querySelectorAll('a.film')){
 link.addEventListener('click',event=>{
    if(event.ctrlKey||event.shiftKey||event.metaKey)return
    event.preventDefault()
    for(const movie of document.querySelectorAll('video'))movie.pause()
    const v=document.createElement('video')
    v.controls=v.playsInline=true
    v.poster=link.querySelector('img').src
    v.src=link.href
    link.replaceWith(v)
    v.play().catch(()=>{
       const fallback=document.createElement('a')
       fallback.href=v.src
       fallback.textContent='Open the local film ↗'
       v.after(fallback)
    })
 })
}
const locations=${JSON.stringify(views)}
const choices=[...document.querySelectorAll('nav button')]
const modes=[...document.querySelectorAll('#habitats .tabs button')]
let index=0,mode=0
function paint(){
 const name=choices[index].textContent
 choices.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
 modes.forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
 document.querySelector('#place').textContent=name
 const link=document.querySelector('#playRegion')
 link.textContent='Explore '+name+' on this PC ↗'
 link.href='http://localhost:5173/?trail='+name.toLowerCase()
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
const slider=document.querySelector('#divide')
if(slider){
 const frame=document.querySelector('#comparison')
 const labels=[...frame.querySelectorAll('span')]
 const options=[...document.querySelectorAll('[data-file]')]
 function reveal(){
    const at=slider.valueAsNumber
    frame.style.setProperty('--at',at+'%')
    slider.setAttribute('aria-valuetext',at+'% earlier, '+(100-at)+'% current')
    labels[0].classList.toggle('hide',at<17)
    labels[1].classList.toggle('hide',at>83)
 }
 function compare(chosen){
    options.forEach(b=>b.setAttribute('aria-pressed',String(b===chosen)))
    const a=document.querySelector('#old'),b=document.querySelector('#current')
    a.src='previous/'+chosen.dataset.file
    b.src='../docs/preview/'+chosen.dataset.file
    a.alt='Earlier '+chosen.textContent
    b.alt='Current '+chosen.textContent
    reveal()
 }
 slider.oninput=reveal
 options.forEach(btn=>btn.onclick=()=>compare(btn))
 compare(options[0])
}
</script>
</body>
</html>`
await writeFile('test-results/Showcase.html', page + '\n')
console.log('Open test-results/Showcase.html')
