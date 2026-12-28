import { useId } from 'react'

// A small landscape cut from a single palette, also used as the cover of each score.
const palettes = [
  ['#0a4138', '#278075', '#8dbfa6', '#f5d190', '#fff2ca'],
  ['#256257', '#77afa0', '#c6d7a8', '#f9cb83', '#fff3c9'],
  ['#1f3350', '#485886', '#989cc0', '#e8af9a', '#ffebbf'],
  ['#65332b', '#b35f46', '#dda275', '#fdd285', '#fff0c3'],
  ['#645021', '#af8236', '#d8c680', '#ffda82', '#fff6c8'],
  ['#1f4851', '#46858c', '#94bec0', '#dcd9b3', '#f0efce'],
  ['#4c3045', '#875773', '#c88990', '#f7bd92', '#ffe7c7'],
  ['#142c43', '#335382', '#799ab4', '#8bc3c5', '#fff3bc'],
]
const positions = [0, 1, 3, 4, 5]

function GrandPiano() {
  return (
    <g transform="translate(205 92)">
      <ellipse cx="204" cy="191" rx="172" ry="10" fill="#072622" opacity=".45" />
      <g fill="#091f20" stroke="#142a25" strokeLinejoin="round">
        <path d="M149 113l13-1-4 71-5 3-4-2zM256 122l15-3-4 79-6 1zM343 95l11-2-4 70-5 1z" />
        <path d="M199 116h17l1 51-5 3-10-2zM190 166l35-3 3 7-40 2z" />
        <path d="M191 129l14 36 2-1-12-37zM232 126l-19 39-2-1 16-40z" />
      </g>
      <g fill="#dda858">
        <path d="M151 171h8v5h-8zM260 186h8v5h-8zM344 154h6v4h-6zM195 171l-9 6 6 1 9-7zM204 171l-8 6 6 1 8-7zM214 171l-8 6 6 1 8-7z" />
        <circle cx="154" cy="186" r="3" />
        <circle cx="264" cy="200" r="3" />
        <circle cx="347" cy="165" r="3" />
      </g>
      <path
        d="M155 75L126 11Q125 5 134 6L254 13Q269 14 277 24C288 41 309 46 349 65L367 77 221 86Z"
        fill="#0a2526"
      />
      <path
        d="M128 11L249 18Q267 19 275 27C295 49 333 59 361 74"
        stroke="#c9975d"
        strokeWidth="1.4"
        fill="none"
      />
      <path d="M132 14l105 8-80 46z" fill="#29514a" opacity=".68" />
      <path d="M249 19l-12 65" fill="none" stroke="#edbc79" strokeWidth="3" />
      <path d="M247 20l-12 65" fill="none" stroke="#152624" strokeWidth="2" />
      <path d="M155 77L267 90 368 77Q356 66 317 70L170 67Z" fill="#a8663e" />
      <path d="M244 84L347 74M220 80L325 72M186 76L300 70" stroke="#efba6e" strokeWidth="1.5" />
      <path d="M143 77l119 11Q274 82 311 80L368 76 367 99Q300 105 275 133L258 140 140 119Z" fill="#0b2423" />
      <path d="M266 92Q308 82 366 80L364 94Q306 101 269 121Z" fill="#183e37" />
      <path d="M264 89Q304 78 368 77M269 127Q299 103 366 98" stroke="#f6cb80" strokeWidth="1.4" fill="none" />
      <path d="M145 76l111 13 3 22-116-16z" fill="#183831" />
      <path d="M144 76l116 13M145 92l111 16" stroke="#e1ac5d" strokeWidth="1.4" />
      <path d="M145 94l112 15 9 14-126-18z" fill="#ffefc6" />
      {Array.from({ length: 28 }, (_, i) => (
        <g key={i} transform={'translate(' + (146 + 3.98 * i) + ' ' + (95 + 0.535 * i) + ')'}>
          <path d="M0 0l-4 10" stroke="#594531" strokeWidth=".66" />
          {positions.includes(i % 7) && <path d="M0 0l-2.6 6.5 2.7.4L2.6 0z" fill="#102524" />}
        </g>
      ))}
      <path d="M136 102l124 18 8-12 6 1-3 24-9 6-128-21z" fill="#0b2320" />
      <path d="M138 105l120 18M138 116l121 19" stroke="#c19358" strokeWidth="1.5" />
      <path d="M172 79l3-28 49 6-4 27z" fill="#0c2925" />
      <path d="M176 76l2-22q11-2 22 5 12-2 21 1l-4 22-19-4z" fill="#fff3c8" />
      <path
        d="M198 78l2-19m-18 2l14 2m-14 1 13 2m-14 2 14 2m-14 1 13 2m9-9l14 1m-14 2 13 1m-14 3 14 1m-14 2 13 1"
        opacity=".56"
        stroke="#745237"
      />
      <path
        d="M68 142l9 1-2 49-5 1zm71 12 9 1-2 44-5 1zm18-5 8-5-3 39-4 1zm-75-10h8l-3 38-4 1z"
        fill="#0c2120"
      />
      <path d="M62 138l18-11 83 10q6 2 4 9l-18 13-85-11q-4-1-2-10" fill="#0e2825" />
      <path d="M63 136l17-9 84 10-18 11z" fill="#623e2c" />
      <path d="M65 136l18-8 80 9m-99 4 82 11 20-12" stroke="#eebe77" fill="none" />
    </g>
  )
}

export function ConcertArt({ index = 0, cover = false }: { index?: number; cover?: boolean }) {
  const id = useId()
  const [deep, mid, soft, glow, light] = palettes[index % palettes.length]
  return (
    <svg
      className={cover ? 'ks-cover' : 'ks-art'}
      viewBox={cover ? '200 5 320 320' : '0 0 630 325'}
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id + 'sky'} x2="0.35" y2="1">
          <stop stopColor={deep} />
          <stop offset=".45" stopColor={mid} />
          <stop offset=".72" stopColor={soft} />
          <stop offset="1" stopColor={glow} />
        </linearGradient>
        <linearGradient id={id + 'fade'}>
          <stop stopColor={deep} />
          <stop offset="1" stopColor={deep} stopOpacity="0" />
        </linearGradient>
        <filter id={id + 'noise'}>
          <feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch" />
        </filter>
      </defs>
      <path fill={'url(#' + id + 'sky)'} d="M0 0h630v325H0z" />
      {Array.from({ length: 39 }, (_, i) => (
        <circle
          key={i}
          cx={100 + ((i * 733) % 524)}
          cy={6 + ((i * i * 59) % 138)}
          r={i % 3 === 2 ? 1 : 0.6}
          fill={light}
          opacity={0.3 + 0.12 * (i % 5)}
        />
      ))}
      <circle cx={cover ? 360 : 473} cy="103" r={cover ? 71 : 65} fill={light} />
      <circle cx={cover ? 360 : 473} cy="103" r={cover ? 84 : 78} stroke={light} opacity=".36" fill="none" />
      <g fill="none" stroke={deep} strokeWidth="2" strokeLinecap="round">
        <path d="M316 63q9 1 12 6 3-8 12-10M350 46q7 1 9 5 3-6 10-7m-90 44q6-1 10 3 0-4 7-7" />
      </g>
      <path
        fill={soft}
        d="M0 163L137 98 191 125 240 103 299 135 375 103 404 116 486 138 555 98 601 109 630 89V217H0Z"
      />
      <path
        fill={mid}
        opacity=".82"
        d="M0 175L135 136 191 149 265 131 358 161 423 144 480 148 552 121 630 128V231H0Z"
      />
      <path fill={deep} opacity=".67" d="M0 80l132 28 45 20 25-1 70 31 108 31 154-12 96-54v91H0z" />
      <path d="M0 194h630v131H0z" fill={mid} />
      {Array.from({ length: 28 }, (_, i) => (
        <path
          key={i}
          stroke={i % 3 ? light : soft}
          opacity={0.18 + (i % 4) * 0.12}
          strokeWidth={i % 2 ? 1.5 : 1}
          d={'M' + (168 + ((i * i * 7) % 403)) + ' ' + (195 + 2.45 * i) + 'h' + (15 + ((i * 17) % 94))}
        />
      ))}
      <path fill={deep} d="M0 182Q173 210 275 241C380 263 490 210 630 236V325H0Z" />
      <path fill={soft} opacity=".42" d="M95 325L490 215Q564 210 630 216V286L337 325Z" />
      <path fill={deep} opacity=".54" d="M0 297L338 262 630 304V325H0Z" />
      <g transform={cover ? 'translate(48 23) scale(.73)' : ''}>
        <GrandPiano />
      </g>
      <g fill={deep}>
        {Array.from({ length: 16 }, (_, i) => (
          <path
            key={i}
            transform={'translate(' + (632 - i * 2.1) + ' 315) rotate(' + (-12 - 4 * i) + ')'}
            d={'M0 0Q-10 -36 0 -' + (69 + ((i * 17) % 62)) + 'Q7 -32 0 0'}
          />
        ))}
      </g>
      {!cover && <path d="M0 0h296v325H0z" fill={'url(#' + id + 'fade)'} />}
      <path d="M0 0h630v325H0z" opacity=".12" filter={'url(#' + id + 'noise)'} />
    </svg>
  )
}
