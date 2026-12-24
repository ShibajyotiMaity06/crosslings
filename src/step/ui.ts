import {
  createElement,
  Check,
  ChevronRight,
  Volume2,
  VolumeX,
  Expand,
  Minimize,
  Camera,
  MapPin,
  Heart,
  UsersRound,
  TentTree,
  Route,
  Footprints,
  Navigation,
  ChevronLeft,
  X,
  BookOpen,
  Sun,
  Moon,
  Compass,
  Send,
  Swords,
  Hand,
  Copy,
  Settings,
  Map,
  ArrowRight,
  Feather,
  PawPrint,
  Backpack,
  Download,
  Plus,
  Minus,
  Focus,
  LocateFixed,
  Play,
  LogOut,
  HeartHandshake,
  Image,
  Flag,
  Pause,
  UserRound,
  Leaf,
  Sparkles,
  RotateCcw,
} from 'lucide'
import { W } from '../../shared/config'
import { isMuted } from '../audio'
import type { Explorer } from '../../shared/step'
const icons = {
  Check,
  ChevronRight,
  Volume2,
  VolumeX,
  Expand,
  Minimize,
  Camera,
  MapPin,
  Heart,
  UsersRound,
  TentTree,
  Route,
  Footprints,
  Navigation,
  ChevronLeft,
  X,
  BookOpen,
  Sun,
  Moon,
  Compass,
  Send,
  Swords,
  Hand,
  Copy,
  Settings,
  Map,
  ArrowRight,
  Feather,
  PawPrint,
  Backpack,
  Download,
  Plus,
  Minus,
  Focus,
  LocateFixed,
  Play,
  LogOut,
  HeartHandshake,
  Image,
  Flag,
  Pause,
  UserRound,
  Leaf,
  Sparkles,
  RotateCcw,
}
type Symbol = keyof typeof icons
export const icon = (id: Symbol) => createElement(icons[id]).outerHTML
export function button(action: string, symbol: Symbol, label: string, round = false) {
  return (
    '<button data-do="' +
    action +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '" class="' +
    (round ? 'orb' : 'pill') +
    '">' +
    icon(symbol) +
    (round ? '' : label) +
    '</button>'
  )
}
export const $ = (id: string) => document.getElementById(id)!
export const esc = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export function sound() {
  return button(
    'sound',
    isMuted() ? 'VolumeX' : 'Volume2',
    isMuted() ? 'Turn on sound' : 'Mute sound',
    true,
  )
}
export const distanceText = (n: number) =>
  n < 1000 ? Math.floor(n) + ' m' : (n / 1000).toFixed(2) + ' km'
export function duration(n: number) {
  const s = Math.ceil(Math.max(0, n) / 1000)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
export function start(p: Explorer, saved: boolean) {
  return `<section class="opening">
 <div class="brand"><img src="/mark.svg" alt="">Wildstep</div>
 <div class="tools"><span id="sound">${sound()}</span>${button('screen', 'Expand', 'Full screen', true)}</div>
 <div class="setup">
 <div class="eyebrow"><i></i>${saved ? 'Welcome back' : 'Choose your starting point'}</div>
 <h1>${W.names[p.spawn]}</h1>
 <div class="places">${W.spawns.map((i) => `<button data-do="spawn-${i}" aria-label="${W.names[i]}" aria-pressed="${i === p.spawn}" title="${W.names[i]}"><img src="/step/b${i}.webp" alt="">${i === p.spawn ? icon('Check') : ''}</button>`).join('')}</div>
 <h3>Companion</h3>
 <div class="pets">${W.pets.map((name, i) => `<button data-do="pet-${i}" aria-pressed="${i === p.animal}"><img src="/step/a${i}.webp" alt="">${name}</button>`).join('')}</div>
 <div class="identity"><label><h3>Trail name</h3><input autocomplete="off" maxlength="16" id="name" spellcheck="false" value="${esc(p.name)}" placeholder="Your name"></label>
 <div><h3>Human avatar</h3><div class="pair">${W.avatars.map((a, i) => `<button aria-pressed="${p.avatar === i}" data-do="avatar-${i}">${a}</button>`).join('')}</div></div></div>
 <button class="gold embark" data-do="enter">${icon('Compass')}${saved ? 'Resume journey' : 'Begin journey'}${icon('ArrowRight')}</button>
 </div>
 <div class="turn">${icon('RotateCcw')} Drag to look around</div></section>`
}
export function hud(p: Explorer) {
  return `<section class="hud">
 <div class="status"><button data-do="profile"><img src="/step/a${p.animal}.webp" alt="Profile"></button><div><strong>${esc(p.name)}</strong><span id="state"></span>
 <div class="health">${icon('Heart')}<meter id="hp" max="100"></meter><b id="value"></b></div></div></div>
 <div class="place" id="place"></div>
 <div class="tools">${button('photo', 'Camera', 'Camera', true)}${button('options', 'Settings', 'Settings', true)}</div>
 <div class="context" id="context"></div>
 <div id="labels"></div><div class="info" id="info"></div>
 <div id="stick" aria-label="Move"><i></i></div>
 <nav>${button('gps', 'LocateFixed', 'GPS')}${button('trails', 'Route', 'Trails')}${button('camp', 'TentTree', 'Camp')}${button('social', 'UsersRound', 'Party')}</nav>
 <div class="run">${button('run', 'Footprints', 'Run', true)}</div>
 </section>`
}
