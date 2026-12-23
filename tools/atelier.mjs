// Draw each repeat at twice the texture resolution. Dyes, raised thread
// and sheen use the same pattern in the fitting room and on the 3D mesh.
import { weave } from './brocade.mjs'
import { mkdir } from 'node:fs/promises'
await mkdir('public/wild/cloth', { recursive: true })

const dyes = {
  rose: ['#460e30', '#c92e4d', '#781437', '#ff6982', '#ed8c44', '#ffdd86', '#fff5d3'],
  lunar: ['#141743', '#5c47af', '#2a236e', '#aa7de4', '#83a0ff', '#b1e2ff', '#fbf6ff'],
  cedar: ['#092b26', '#187056', '#11402d', '#58c28a', '#cc8426', '#fadd6b', '#fff8cc'],
}
for (const [id, [deep, tone, fold, bright, metal, light, silk]] of Object.entries(dyes)) {
  let ink =
    '<defs><linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' +
    deep +
    '"/><stop offset=".5" stop-color="' +
    tone +
    '"/><stop offset="1" stop-color="' +
    deep +
    '"/></linearGradient></defs>'
  ink += '<rect width="1024" height="256" fill="url(#ground)"/>'
  const group = (tr, draw) => {
    ink += '<g transform="' + tr + '">'
    draw()
    ink += '</g>'
  }
  const move = (x, y, fn) => group('translate(' + x + ' ' + y + ')', fn)
  const rotate = (a, fn) => group('rotate(' + a + ')', fn)
  const mirror = (fn) => {
    for (const d of [1, -1]) group('scale(' + d + ' 1)', fn)
  }
  const path = (d, c, w = 2, body = 'none', extra = '') => {
    ink +=
      '<path d="' +
      d +
      '" stroke="' +
      c +
      '" stroke-width="' +
      w +
      '" fill="' +
      body +
      '" ' +
      extra +
      '/>'
  }
  const disc = (x, y, r, c, edge = c, width = 1) => {
    ink +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      c +
      '" stroke="' +
      edge +
      '" stroke-width="' +
      width +
      '"/>'
  }
  const spark = (x, y, r) =>
    move(x, y, () =>
      group('scale(' + r / 10 + ')', () => {
        path('M0 -14 Q1 -2 10 0 Q1 1 0 14 Q-1 1 -10 0 Q-1 -2 0 -14', silk, 1, light)
      }),
    )
  const leaf = (size) =>
    group('scale(' + size + ')', () => {
      path('M0 0 Q-9 -13 -29 -11 Q-17 5 0 0', light, 1.4, metal)
      path('M0 0 Q-18 1 -29 -11 Q-15 -2 0 0', silk, 1, silk)
    })
  const petal = (x, y, r, a) =>
    move(x, y, () =>
      rotate(a, () =>
        group('scale(' + r + ')', () => {
          path(
            'M0 0 C-23 -15 -23 -41 -8 -43 Q-4 -44 0 -37 Q5 -45 10 -43 C25 -39 19 -13 0 0',
            light,
            2,
            bright,
          )
          path('M0 -2 Q-11 -19 -10 -34 Q-10 -24 -2 -14 Q1 -17 5 -38 Q7 -19 0 -2', silk, 1.3, light)
        }),
      ),
    )
  function bloom(x, y, r) {
    move(x, y, () =>
      group('scale(' + r + ')', () => {
        for (let i = 0; i < 5; i++) petal(0, 0, 1, 72 * i)
        disc(0, 0, 8, metal, fold, 2)
        for (let i = 0; i < 10; i++)
          rotate(i * 36, () => {
            path('M0 -3 L1 -14', silk, 1.4)
            disc(1, -14, 2, silk)
          })
        disc(0, 0, 4, silk)
      }),
    )
  }
  const fir = (x, y, sz) =>
    move(x, y, () =>
      group('scale(' + sz + ')', () => {
        path('M-1 -53 V40', light, 3)
        for (let i = 0; i < 4; i++)
          move(0, i * 18, () =>
            mirror(() => {
              path(
                'M0 -56 C-6 -34 -10 -37 -' + (15 + i * 7) + ' -26 Q-6 -30 0 -36 Z',
                light,
                1.45,
                i % 2 ? metal : bright,
              )
              path('M-1 -48 Q-4 -37 -' + (12 + i * 6) + ' -28', silk, 1)
            }),
          )
      }),
    )
  const moon = (x, y, sz) =>
    move(x, y, () =>
      group('scale(' + sz + ')', () => {
        path('M8 -68 A70 70 0 1 0 65 19 A54 54 0 0 1 8 -68Z', light, 2, silk)
        path(
          'M-10 -61 Q-75 -16 -35 44 Q-52 -16 -10 -61 M-35 45 Q6 73 56 32 Q5 56 -35 45',
          metal,
          1.3,
          light,
        )
        spark(21, -15, 21)
        spark(50, -50, 7)
        spark(-34, 25, 6)
      }),
    )

  // Faint overlapping under-weave with an embroidered selvedge on each side.
  for (const y of [0, 256])
    move(0, y, () =>
      group('scale(1 ' + (y ? '-1' : '1') + ')', () => {
        for (let k = -1; k <= 16; k++)
          move(k * 64, 0, () => {
            path('M-13 9 Q-5 87 32 108 Q66 89 78 9 M-8 26 Q5 78 32 95 Q59 77 72 26', fold, 3)
            path('M0 8 C6 35 21 22 32 44 C43 22 58 35 64 8', bright, 2)
            path('M0 16 Q28 15 32 34 Q37 15 64 16', metal, 2.1)
            disc(32, 36, 2.5, light)
            path('M0 15 Q4 29 14 29 Q6 31 0 37 Q-6 31 -14 29 Q-3 28 0 15', light, 1.2, metal)
          })
        path('M0 7 H1024', deep, 14)
        path('M0 7 H1024', light, 6)
        path('M0 5 H1024', silk, 2)
        path('M0 17 H1024', metal, 3.4, 'none', 'stroke-dasharray="6 6 1 3"')
      }),
    )

  for (const x of [256, 768])
    move(x, 128, () => {
      mirror(() => {
        path(
          'M0 -94 C118 -94 49 72 155 72 Q198 74 207 30 C209 4 177 -4 169 13 Q161 39 195 36 M0 94 C99 96 89 -18 159 -55 C213 -83 178 -15 167 -36',
          bright,
          3,
        )
        path('M0 -87 C112 -83 57 75 165 66 M0 90 C98 91 99 -18 163 -49', metal, 1.6)
        path(
          'M68 19 Q128 -87 211 -38 C251 -4 205 31 186 0 M60 -20 Q125 82 171 35 Q207 7 219 47',
          metal,
          6,
        )
        path(
          'M69 18 Q130 -84 210 -37 C243 -12 212 31 190 2 M60 -20 Q125 82 171 35 Q207 7 219 47',
          silk,
          1.6,
        )
        spark(215, -57, 6)
        spark(102, 5, 4)
        spark(121, -65, 5.4)
        if (id === 'rose') {
          for (const [x, y, a] of [
            [116, -32, 44],
            [140, -46, 75],
            [158, 41, -120],
            [119, 36, -44],
            [195, -45, 75],
            [110, 54, -32],
          ]) {
            move(x, y, () => rotate(a, () => leaf(0.83)))
          }
          bloom(168, -5, 0.66)
          petal(220, 27, 0.43, 63)
          petal(97, 27, 0.47, 116)
        }
        if (id === 'cedar') {
          fir(141, -8, 0.63)
          path('M63 21 L147 -47 L166 -28 L186 -51 L236 7', light, 2.8)
          path('M109 -11 L147 -47 L166 -28 L152 -34 L147 -29 L143 -36 L125 -22', silk, 1, silk)
          path('M121 19 Q166 4 216 22 M119 26 Q178 11 206 30', bright, 2)
          move(194, -8, () => rotate(45, () => leaf(0.68)))
          spark(148, 12, 9)
        }
        if (id === 'lunar') {
          path('M106 15 L122 -22 L162 -13 L187 -33 L208 2 L175 28 L162 -13', silk, 1.2)
          for (const [x, y] of [
            [106, 15],
            [122, -22],
            [187, -33],
            [175, 28],
            [208, 2],
          ])
            disc(x, y, 3.5, silk, metal, 1.8)
          spark(162, -13, 11)
          path('M99 15 Q135 34 175 29', metal, 2)
        }
      })
      if (id === 'lunar') moon(0, -1, 1.05)
      if (id === 'rose') {
        for (let i = 0; i < 5; i++) petal(0, 0, 1.85, i * 72 + 35)
        bloom(0, 0, 1.12)
      }
      if (id === 'cedar') {
        path('M0 -81 L68 4 L0 72 L-68 4Z', light, 2, fold)
        disc(0, -2, 50, tone, light, 2.2)
        fir(0, 6, 1.19)
        spark(0, -66, 8)
        spark(0, 58, 7)
        mirror(() => {
          spark(36, -6, 5)
          spark(55, 3, 4)
        })
      }
    })
  for (const x of [0, 512, 1024])
    move(x, 128, () => {
      path('M0 -64 Q11 -5 33 0 Q14 4 0 64 Q-13 5 -33 0 Q-12 -4 0 -64', light, 2, fold)
      if (id === 'rose') bloom(0, 0, 0.53)
      if (id === 'lunar') spark(0, 0, 16)
      if (id === 'cedar') fir(0, 0, 0.42)
    })
  await weave(ink, 'cloth/' + id, id === 'rose' ? 1 : 0)
}
