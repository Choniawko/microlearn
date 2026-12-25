import { useState, type ReactNode } from 'react';
import type { FigureId } from '@/domain/visuals';
import { pwmCurrent } from '@/physics/circuits';
import { Arrow, num, path, sample, Slider, Svg } from '@/sims/kit';

/** Statyczne schematy i ilustracje. Rysowane w układzie 360 × 230, kolory wyłącznie z tokenów. */
const TAU = 2 * Math.PI;
const W = { stroke: 'var(--ink)', strokeWidth: 2.2, fill: 'none' } as const;
const FAINT = { stroke: 'var(--faint)', strokeWidth: 1.5, fill: 'none' } as const;

const T = ({ x, y, children, a = 'middle', b, m, s, c }: { x: number; y: number; children: ReactNode; a?: 'start' | 'middle' | 'end'; b?: boolean; m?: boolean; s?: number; c?: string }) => (
  <text x={x} y={y} textAnchor={a} fontWeight={b ? 650 : 450} className={m ? 'm' : undefined} style={{ ...(s ? { fontSize: s } : {}), ...(c ? { fill: c } : {}) }}>{children}</text>
);
const Box = ({ x, y, w, h, children, sub, fill = 'var(--faint)' }: { x: number; y: number; w: number; h: number; children: ReactNode; sub?: string; fill?: string }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx="7" fill={fill} />
    <T x={x + w / 2} y={y + h / 2 + (sub ? -2 : 4)} b>{children}</T>
    {sub && <T x={x + w / 2} y={y + h / 2 + 14} m s={11}>{sub}</T>}
  </g>
);
const Res = ({ x, y, v, l }: { x: number; y: number; v?: boolean; l: string }) => (
  <g><rect x={x - (v ? 9 : 24)} y={y - (v ? 24 : 9)} width={v ? 18 : 48} height={v ? 48 : 18} fill="var(--panel)" stroke="var(--ink)" strokeWidth="2.2" /><T x={v ? x + 15 : x} y={v ? y + 4 : y - 14} a={v ? 'start' : 'middle'} b>{l}</T></g>
);
const Dot = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="4" fill="var(--ink)" />;
const Earth = ({ x, y }: { x: number; y: number }) => <path d={`M${x} ${y}v8M${x - 13} ${y + 8}h26M${x - 8} ${y + 13}h16M${x - 3} ${y + 18}h6`} {...W} />;
const Coil = ({ x, y, n = 4, r = 7, color = 'var(--ink)' }: { x: number; y: number; n?: number; r?: number; color?: string }) => (
  <path d={`M${x} ${y}${`a${r} ${r} 0 0 1 ${2 * r} 0`.repeat(n)}`} stroke={color} strokeWidth="3" fill="none" />
);

function Fourier() {
  const [n, setN] = useState(3);
  const orders = Array.from({ length: n }, (_, k) => 2 * k + 1);
  const f = (a: number) => (4 / Math.PI) * orders.reduce((s, h) => s + Math.sin(h * a) / h, 0);
  const curve = (g: (a: number) => number, y0: number, amp: number) => path(sample(260, (k) => ({ x: 14 + k * 332, y: y0 - amp * g(k * 2 * TAU) })));
  return (
    <div className="flex flex-col gap-2">
      <Svg title="Suma harmonicznych przybliżająca przebieg prostokątny">
        <path d="M14 78H346" {...FAINT} />
        <path d="M14 24H97V132H180V24H263V132H346" {...FAINT} strokeWidth="2" />
        <path d={curve(f, 78, 54)} stroke="var(--u)" strokeWidth="3" fill="none" />
        {orders.map((h) => <path key={h} d={curve((a) => ((4 / Math.PI) * Math.sin(h * a)) / h, 188, 24)} stroke="var(--ink)" strokeWidth="1.5" opacity={0.25 + 0.75 / h} fill="none" />)}
        <T x={14} y={152} a="start" m>składowe</T>
      </Svg>
      <Slider label="Najwyższa harm." min={1} max={12} value={n} onChange={setN} format={(v) => String(2 * v - 1)} />
    </div>
  );
}

function Pwm() {
  const [d, setD] = useState(0.6);
  const n = 7;
  const w = 320 / n;
  const Y = (v: number, y0: number, h: number) => y0 - v * h;
  const pulses = path(Array.from({ length: n }, (_, k) => [
    { x: 20 + k * w, y: Y(1, 104, 74) }, { x: 20 + (k + d) * w, y: Y(1, 104, 74) }, { x: 20 + (k + d) * w, y: 104 }, { x: 20 + (k + 1) * w, y: 104 },
  ]).flat());
  const cur = sample(280, (k) => ({ x: 20 + k * 320, y: Y(pwmCurrent((k * n) % 1, d, 1.5), 206, 74) }));
  return (
    <div className="flex flex-col gap-2">
      <Svg title="Impulsy napięcia PWM i wygładzony prąd w cewce">
        <path d="M20 104H340M20 206H340" {...FAINT} />
        <path d={pulses} stroke="var(--u)" strokeWidth="2.5" fill="none" />
        <path d={`M20 ${Y(d, 104, 74)}H340`} stroke="var(--ink)" strokeWidth="2" strokeDasharray="6 4" />
        <path d={path(cur)} stroke="var(--i)" strokeWidth="3" fill="none" />
        <T x={20} y={20} a="start" b>napięcie, kreską wartość średnia</T><T x={20} y={126} a="start" b>prąd w cewce</T>
      </Svg>
      <Slider label="Wypełnienie" min={0.05} max={0.95} step={0.05} value={d} onChange={setD} format={(v) => `${num(v * 100, 0)}%`} />
    </div>
  );
}

const phasor = (cx: number, cy: number, r: number, deg: number, color: string, label?: string, w = 4) => {
  const a = (deg * Math.PI) / 180;
  return (
    <g key={`${label}${deg}${cx}${cy}`}>
      <Arrow x1={cx} y1={cy} x2={cx + r * Math.cos(a)} y2={cy - r * Math.sin(a)} color={color} w={w} />
      {label && <T x={cx + (r + 13) * Math.cos(a)} y={cy - (r + 13) * Math.sin(a) + 4} b>{label}</T>}
    </g>
  );
};
const L = ['var(--l1)', 'var(--l2)', 'var(--l3)'] as const;
const sine = (x0: number, w: number, y0: number, amp: number, ph: number, turns: number) =>
  path(sample(120, (k) => ({ x: x0 + k * w, y: y0 - amp * Math.sin(k * turns * TAU - ph) })));

/** Front aparatu modułowego. */
const Device = ({ x, w, children }: { x: number; w: number; children: ReactNode }) => (
  <g>
    <path d={`M${x} 40h${w}v36h10v78h-10v36h${-w}v-36h-10v-78h10z`} fill="var(--faint)" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" />
    {children}
  </g>
);

export const FIGURES: Record<FigureId, () => ReactNode> = {
  complex: () => (
    <Svg title="Mnożenie przez j obraca wektor o 90 stopni">
      <path d="M60 176H320M180 216V14" {...FAINT} /><T x={320} y={194} a="end" m>oś rzeczywista</T><T x={188} y={22} a="start" m>oś urojona</T>
      {phasor(180, 176, 110, 25, 'var(--u)', 'z', 5)}{phasor(180, 176, 110, 115, 'var(--i)', 'j·z', 5)}
      <path d={path(sample(20, (k) => { const a = ((25 + 90 * k) * Math.PI) / 180; return { x: 180 + 44 * Math.cos(a), y: 176 - 44 * Math.sin(a) }; }))} {...W} /><T x={196} y={122} b a="start">90°</T>
    </Svg>
  ),
  fourier: Fourier,
  thevenin: () => (
    <Svg title="Dzielnik napięcia i jego układ zastępczy Thévenina" h={200}>
      <path d="M30 86V30H100V54M100 102V118M100 166V180H30V100M100 110H140M100 180H140" {...W} /><path d="M16 86H44M22 100H38" stroke="var(--ink)" strokeWidth="3" />
      <T x={42} y={76} a="start" b>12 V</T><Res x={100} y={78} v l="100 Ω" /><Res x={100} y={142} v l="100 Ω" /><circle cx="143" cy="110" r="3.5" {...W} /><circle cx="143" cy="180" r="3.5" {...W} />
      <Arrow x1={176} y1={106} x2={212} y2={106} color="var(--ink)" />
      <path d="M244 96V60H276M324 60H340M244 110V166H340" {...W} /><path d="M230 96H258M236 110H252" stroke="var(--ink)" strokeWidth="3" /><T x={262} y={108} a="start" b>6 V</T><Res x={300} y={60} l="50 Ω" />
      <circle cx="343" cy="60" r="3.5" {...W} /><circle cx="343" cy="166" r="3.5" {...W} />
    </Svg>
  ),
  'wire-field': () => (
    <Svg title="Koncentryczne linie pola wokół przewodu z prądem">
      {[28, 48, 72, 100].map((r, k) => <g key={r}><circle cx="180" cy="115" r={r} fill="none" stroke="var(--b)" strokeWidth={4.5 - k} opacity={1 - k * 0.17} /><path d={`M${180 + r} ${115}m-7 6l7 -12l7 12z`} fill="var(--b)" opacity={1 - k * 0.17} /></g>)}
      <circle cx="180" cy="115" r="15" fill="var(--l1)" /><circle cx="180" cy="115" r="5" fill="var(--panel)" />
      <T x={4} y={14} a="start" b>prąd płynie</T><T x={4} y={30} a="start" b>do Ciebie</T><T x={4} y={208} a="start" m>im bliżej, tym</T><T x={4} y={224} a="start" m>silniejsze pole</T>
    </Svg>
  ),
  phasors: () => (
    <Svg title="Dodawanie wskazów napięć w obwodzie RL">
      <Arrow x1={60} y1={180} x2={250} y2={180} color="var(--p)" w={5} /><Arrow x1={250} y1={180} x2={250} y2={50} color="var(--b)" w={5} /><Arrow x1={60} y1={180} x2={250} y2={50} color="var(--u)" w={5} />
      <T x={155} y={202} b>na rezystorze: w fazie z prądem</T><T x={260} y={110} a="start" b>na cewce:</T><T x={260} y={126} a="start" b>o 90° dalej</T><T x={136} y={104} a="end" b>napięcie źródła</T>
      <path d={path(sample(12, (k) => { const a = k * Math.atan2(130, 190); return { x: 60 + 52 * Math.cos(a), y: 180 - 52 * Math.sin(a) }; }))} {...W} /><T x={122} y={168} b>φ</T>
    </Svg>
  ),
  'power-triangle': () => (
    <Svg title="Trójkąt prostokątny o bokach 4, 3 i 5">
      <path d="M50 180H270V30Z" fill="var(--p)" opacity="0.2" />
      <Arrow x1={50} y1={180} x2={270} y2={180} color="var(--p)" w={5} /><Arrow x1={270} y1={180} x2={270} y2={30} color="var(--b)" w={5} /><Arrow x1={50} y1={180} x2={270} y2={30} color="var(--ink)" w={5} />
      <T x={160} y={204} b s={15}>P = 4 kW</T><T x={282} y={104} a="start" b s={15}>Q = 3</T><T x={282} y={122} a="start" m>kvar</T><T x={142} y={92} a="end" b s={15}>S = 5 kVA</T>
      <path d="M270 166H256V180" {...W} /><T x={104} y={170} b>φ</T>
    </Svg>
  ),
  compensation: () => (
    <Svg title="Kondensator wymienia moc bierną z silnikiem">
      <Box x={10} y={84} w={66} h={48}>Sieć</Box><path d="M76 108H232" stroke="var(--ink)" strokeWidth="4" /><Dot x={176} y={108} />
      <circle cx="270" cy="108" r="37" fill="var(--faint)" /><T x={270} y={106} b s={16}>M</T><T x={270} y={122} s={11} m>silnik</T>
      <path d="M176 108V150M176 164V186" {...W} /><path d="M156 150H196M156 164H196" stroke="var(--ink)" strokeWidth="3.4" /><Earth x={176} y={186} />
      <Arrow x1={92} y1={88} x2={158} y2={88} color="var(--p)" w={6} /><T x={126} y={74} b>moc czynna P</T>
      <path d="M200 156C236 176 262 168 268 152" stroke="var(--b)" strokeWidth="5" fill="none" /><Arrow x1={262} y1={166} x2={270} y2={149} color="var(--b)" w={5} /><Arrow x1={212} y1={162} x2={199} y2={154} color="var(--b)" w={5} />
      <T x={240} y={196} a="start" b>moc bierna Q</T><T x={240} y={212} a="start" m>krąży lokalnie</T>
    </Svg>
  ),
  'three-phase': () => (
    <Svg title="Trzy sinusoidy przesunięte o 120 stopni i ich wskazy">
      <path d="M150 110H350" {...FAINT} />
      {[0, 1, 2].map((k) => <path key={k} d={sine(150, 200, 110, 70, (k * TAU) / 3, 1.5)} stroke={L[k]} strokeWidth="3" fill="none" />)}
      {[0, 1, 2].map((k) => phasor(66, 110, 46, 90 - k * 120, L[k] as string, `L${k + 1}`))}
      <T x={250} y={214} m>w każdej chwili suma wynosi zero</T>
    </Svg>
  ),
  'star-delta': () => (
    <Svg title="Połączenie uzwojeń w gwiazdę i w trójkąt">
      <g transform="translate(90 112)">{[90, 210, 330].map((d, k) => (
        <g key={d} transform={`rotate(${-d})`}><path d="M0 0H16M60 0H78" {...W} /><Coil x={16} y={0} n={4} r={5.5} color={L[k] as string} /></g>
      ))}<Dot x={0} y={0} /><T x={0} y={-86} b>L1</T><T x={-80} y={56} b>L2</T><T x={80} y={56} b>L3</T><T x={12} y={22} a="start" m>N</T></g>
      <g transform="translate(270 118)">
        {[[0, -78, 68, 40], [68, 40, -68, 40], [-68, 40, 0, -78]].map(([x1, y1, x2, y2], k) => {
          const [a, b, c, d] = [x1 as number, y1 as number, x2 as number, y2 as number];
          const len = Math.hypot(c - a, d - b);
          return <g key={k} transform={`translate(${a} ${b}) rotate(${(Math.atan2(d - b, c - a) * 180) / Math.PI})`}><path d={`M0 0H${len / 2 - 28}M${len / 2 + 28} 0H${len}`} {...W} /><Coil x={len / 2 - 28} y={0} n={4} r={7} color={L[k] as string} /></g>;
        })}<Dot x={0} y={-78} /><Dot x={68} y={40} /><Dot x={-68} y={40} /><T x={14} y={-80} a="start" b>L1</T><T x={-76} y={60} b>L2</T><T x={76} y={60} b>L3</T>
      </g>
      <T x={90} y={212} b s={15}>gwiazda</T><T x={270} y={212} b s={15}>trójkąt</T>
    </Svg>
  ),
  harmonics: () => (
    <Svg title="Impulsowy prąd zasilacza i widmo jego harmonicznych">
      <path d="M20 66H340" {...FAINT} /><path d={sine(20, 320, 66, 46, 0, 2)} stroke="var(--u)" strokeWidth="2.5" fill="none" />
      <path d={path(sample(300, (k) => { const s = Math.sin(k * 2 * TAU); return { x: 20 + k * 320, y: 66 - 52 * Math.sign(s) * Math.max(0, (Math.abs(s) - 0.82) / 0.18) }; }))} stroke="var(--i)" strokeWidth="3" fill="none" />
      <T x={134} y={14} b c="var(--i)">prąd</T><T x={100} y={34} a="start" b c="var(--u)">napięcie</T>
      {[[1, 100], [3, 78], [5, 50], [7, 26], [9, 10]].map(([h, v], i) => <g key={h}><rect x={44 + i * 62} y={200 - (v as number) * 0.6} width="26" height={(v as number) * 0.6} rx="3" fill="var(--i)" /><T x={57 + i * 62} y={216} m>{(h as number) * 50} Hz</T></g>)}
      <T x={344} y={150} a="end" m>typowe widmo, przykład</T>
    </Svg>
  ),
  laminations: () => (
    <Svg title="Prądy wirowe w litym rdzeniu i w pakiecie blach">
      <rect x="28" y="44" width="124" height="130" rx="4" fill="var(--faint)" />
      {[46, 32, 18].map((r) => <ellipse key={r} cx="90" cy="109" rx={r} ry={r * 1.1} fill="none" stroke="var(--i)" strokeWidth="4" />)}
      {Array.from({ length: 8 }, (_, k) => <g key={k}><rect x={208 + k * 16} y="44" width="13" height="130" rx="1.5" fill="var(--faint)" /><ellipse cx={214.5 + k * 16} cy="109" rx="3.6" ry="50" fill="none" stroke="var(--i)" strokeWidth="1.4" /></g>)}
      <T x={90} y={198} b>lity blok: duże prądy</T><T x={270} y={198} b>blachy: małe pętle</T><T x={180} y={26} m>strumień prostopadły do ekranu</T>
    </Svg>
  ),
  nameplate: () => (
    <Svg title="Tabliczka znamionowa silnika" h={210}>
      <rect x="24" y="16" width="312" height="178" rx="10" fill="var(--faint)" stroke="var(--ink)" strokeWidth="2.5" />
      {[[36, 28], [324, 28], [36, 182], [324, 182]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill="var(--mute)" />)}
      <T x={180} y={44} b s={17}>Silnik indukcyjny 3~</T>
      {[['400/690 V  Δ/Y', '50 Hz'], ['5,5 kW', 'cos φ 0,76'], ['960 obr./min', 'IP55'], ['klasa izol. F', 'praca S1']].map(([a, b], k) => (
        <g key={a}><path d={`M44 ${58 + k * 32}H316`} stroke="var(--mute)" strokeWidth="1" /><T x={52} y={80 + k * 32} a="start" b s={15}>{a}</T><T x={308} y={80 + k * 32} a="end" s={15}>{b}</T></g>
      ))}
    </Svg>
  ),
  'grid-levels': () => (
    <Svg title="Poziomy napięć od elektrowni do odbiorcy">
      {[['400 kV', 'przesył', 300], ['110 kV', 'sieć WN', 226], ['15 kV', 'sieć SN', 152], ['0,4 kV', 'gniazdko', 84]].map(([v, n, w], k) => (
        <g key={v}><rect x="20" y={12 + k * 54} width={w as number} height="34" rx="6" fill="var(--u)" opacity={[1, 0.85, 0.5, 0.3][k]} /><T x={32} y={34 + k * 54} a="start" b s={16} c={k < 2 ? '#fff' : 'var(--ink)'}>{v}</T><T x={(w as number) + 30} y={34 + k * 54} a={k === 0 ? 'end' : 'start'} m={k !== 0} {...(k === 0 ? { c: '#fff' } : {})}>{k === 0 ? '' : n}</T>{k === 0 && <T x={306} y={34} a="end" c="#fff">{n}</T>}
          {k < 3 && <g><circle cx="46" cy={55 + k * 54} r="7" {...W} /><circle cx="56" cy={55 + k * 54} r="7" {...W} /></g>}</g>
      ))}
    </Svg>
  ),
  'short-circuit': () => (
    <Svg title="Droga prądu zwarciowego przez kolejne impedancje oraz jego przebieg">
      <circle cx="32" cy="50" r="17" {...W} /><path d="M22 50q5 -10 10 0t10 0" {...W} />
      <path d="M49 50H312" stroke="var(--i)" strokeWidth="4" /><Res x={102} y={50} l="system" /><Res x={180} y={50} l="transf." /><Res x={258} y={50} l="linia" />
      <path d="M312 50l-10 18h14l-10 20" stroke="var(--i)" strokeWidth="4" fill="none" strokeLinejoin="round" /><Earth x={307} y={86} />
      <path d="M20 170H340" {...FAINT} />
      <path d={path(sample(300, (k) => { const t = k * 6; return { x: 20 + 320 * k, y: 170 - 26 * (Math.sin(TAU * t - Math.PI / 2) + Math.exp(-t / 1.4)) }; }))} stroke="var(--i)" strokeWidth="3" fill="none" />
      <path d={path(sample(60, (k) => ({ x: 20 + 320 * k, y: 170 - 26 * Math.exp((-k * 6) / 1.4) })))} {...W} strokeDasharray="4 4" />
      <T x={66} y={120} a="start" b>pierwszy szczyt</T><T x={340} y={222} a="end" m>kreską: składowa nieokresowa</T>
    </Svg>
  ),
  selectivity: () => (
    <Svg title="Trzy zabezpieczenia o stopniowanych czasach">
      <path d="M20 70H318" stroke="var(--ink)" strokeWidth="4" /><rect x="14" y="40" width="7" height="60" fill="var(--ink)" />
      {[[70, '0,9 s'], [160, '0,5 s'], [250, '0,1 s']].map(([x, t], k) => (
        <g key={t}><rect x={(x as number) - 14} y="56" width="28" height="28" rx="4" fill={k === 2 ? 'var(--i)' : 'var(--panel)'} stroke="var(--ink)" strokeWidth="2.5" />{k === 2 && <path d={`M${(x as number) - 7} 63l14 14m0-14l-14 14`} stroke="#fff" strokeWidth="3" />}
          <T x={x as number} y={44} b s={15}>{t}</T><rect x="90" y={130 + (2 - k) * 24} width={[225, 125, 25][k]} height="14" rx="4" fill={k === 2 ? 'var(--i)' : 'var(--mute)'} opacity={k === 2 ? 1 : 0.45} /><T x={82} y={142 + (2 - k) * 24} a="end">{['rezerwa 2', 'rezerwa 1', 'wyłącza'][k]}</T></g>
      ))}
      <path d="M318 70l-8 16h12l-9 18" stroke="var(--i)" strokeWidth="4" fill="none" /><T x={296} y={116} a="end" b c="var(--i)">zwarcie</T><T x={90} y={220} a="start" m>czas od zwarcia →</T>
    </Svg>
  ),
  symmetrical: () => (
    <Svg title="Składowa zgodna, przeciwna i zerowa">
      {[0, 1, 2].map((k) => phasor(66, 104, 46, 90 - k * 120, L[k] as string, 'ABC'[k]))}
      {[0, 1, 2].map((k) => phasor(186, 104, 34, 90 + k * 120, L[k] as string, 'ABC'[k]))}
      {[0, 1, 2].map((k) => <g key={k}><Arrow x1={284 + k * 20} y1={118} x2={284 + k * 20} y2={78} color={L[k] as string} w={4} /><T x={284 + k * 20} y={68} b>{'ABC'[k]}</T></g>)}
      <T x={126} y={108} s={22}>+</T><T x={250} y={108} s={22}>+</T>
      <T x={66} y={188} b>zgodna</T><T x={186} y={188} b>przeciwna</T><T x={304} y={188} b>zerowa</T><T x={66} y={206} m>A, B, C</T><T x={186} y={206} m>A, C, B</T><T x={304} y={206} m>razem</T>
    </Svg>
  ),
  frequency: () => (
    <Svg title="Waga: wytwarzanie i pobór mocy">
      <g transform="rotate(7 180 88)"><path d="M60 88H300" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" /><rect x="66" y="50" width="56" height="35" rx="5" fill="var(--b)" /><rect x="232" y="36" width="66" height="49" rx="5" fill="var(--i)" /></g>
      <path d="M180 92l26 56h-52z" fill="var(--ink)" /><T x={92} y={34} b>wytwarzanie</T><T x={272} y={34} b>pobór</T>
      <path d="M50 186H310" stroke="var(--faint)" strokeWidth="10" strokeLinecap="round" /><path d="M180 176v20" {...W} /><circle cx="118" cy="186" r="9" fill="var(--ink)" />
      <T x={50} y={214} m>49,8</T><T x={180} y={214} m>50 Hz</T><T x={310} y={214} m>50,2</T><T x={118} y={170} b>zwalnia</T>
    </Svg>
  ),
  'tn-c-s': () => (
    <Svg title="Rozdział przewodu PEN na PE i N">
      {[30, 48, 66].map((y, k) => <g key={y}><path d={`M46 ${y}H340`} stroke={L[k]} strokeWidth="4" /><T x={40} y={y + 4} a="end" b>L{k + 1}</T></g>)}
      <path d="M46 100H176" stroke="var(--pe)" strokeWidth="5" /><path d="M46 100H176" stroke="var(--n)" strokeWidth="5" strokeDasharray="10 10" /><T x={40} y={104} a="end" b>PEN</T>
      <Dot x={176} y={100} /><path d="M176 100H340" stroke="var(--n)" strokeWidth="4" /><path d="M176 100V130H340" stroke="var(--pe)" strokeWidth="4" fill="none" />
      <T x={344} y={92} a="end" b>N</T><T x={344} y={148} a="end" b>PE</T><path d="M176 130V150" stroke="var(--pe)" strokeWidth="4" /><Earth x={176} y={150} />
      <path d="M176 14V80" stroke="var(--mute)" strokeWidth="1.5" strokeDasharray="4 5" /><T x={106} y={200} b>TN-C</T><T x={264} y={200} b>TN-S</T><T x={176} y={196} m>podział</T>
      <rect x="236" y="156" width="56" height="26" rx="4" fill="var(--faint)" stroke="var(--ink)" strokeWidth="2" /><path d="M250 66V156" stroke={L[2]} strokeWidth="2.5" /><path d="M264 100V156" stroke="var(--n)" strokeWidth="2.5" /><path d="M278 130V156" stroke="var(--pe)" strokeWidth="2.5" />
    </Svg>
  ),
  'dev-rcd': () => (
    <Svg title="Aparat modułowy z przyciskiem TEST">
      <Device x={116} w={128}><T x={180} y={94} b s={15}>40 A</T><rect x="132" y="104" width="42" height="26" rx="4" fill="var(--panel)" stroke="var(--ink)" strokeWidth="2" /><T x={153} y={122} b>TEST</T><rect x="192" y="100" width="36" height="34" rx="4" fill="var(--u)" /><T x={210} y={122} b c="#fff">I</T><T x={180} y={150} b s={15}>I∆n 0,03 A</T></Device>
      {[140, 220].map((x) => <g key={x}><circle cx={x} cy="58" r="8" fill="var(--mute)" /><circle cx={x} cy="172" r="8" fill="var(--mute)" /></g>)}
    </Svg>
  ),
  'dev-mcb': () => (
    <Svg title="Jednobiegunowy aparat modułowy z napisem B16">
      <Device x={146} w={68}><T x={180} y={98} b s={22}>B16</T><rect x="164" y="106" width="32" height="28" rx="4" fill="var(--ink)" /><rect x="156" y="140" width="48" height="16" fill="var(--panel)" stroke="var(--ink)" strokeWidth="1.5" /><T x={180} y={153} b>6000</T></Device>
      <circle cx="180" cy="58" r="8" fill="var(--mute)" /><circle cx="180" cy="174" r="8" fill="var(--mute)" />
    </Svg>
  ),
  'sym-contactor': () => (
    <Svg title="Symbol z cewką A1 A2 i trzema zestykami">
      <rect x="50" y="94" width="56" height="42" {...W} /><path d="M78 60V94M78 136V170" {...W} /><T x={92} y={72} a="start" b>A1</T><T x={92} y={166} a="start" b>A2</T>
      <path d="M106 115H292" {...W} strokeDasharray="7 6" />
      {[176, 232, 288].map((x, k) => <g key={x}><path d={`M${x} 60V92M${x} 170V134L${x - 18} 98`} {...W} /><path d={`M${x} 92a6 6 0 0 1 0 -12`} {...W} /><T x={x + 8} y={70} a="start" b>{2 * k + 1}</T><T x={x + 8} y={166} a="start" b>{2 * k + 2}</T></g>)}
    </Svg>
  ),
  'sym-disconnector': () => (
    <Svg title="Symbol łącznika z poprzeczną kreską przy zestyku">
      <path d="M180 24V80M180 206V146L148 88" {...W} strokeWidth="4" /><path d="M160 80H200" {...W} strokeWidth="4" />
    </Svg>
  ),
  tcc: () => {
    // Osie logarytmiczne: krotność prądu 1..30, czas 0,01..3600 s
    const X = (m: number) => 44 + (Math.log(m) / Math.log(30)) * 300;
    const Y = (t: number) => 196 - (Math.log(t / 0.01) / Math.log(360000)) * 176;
    const thermal = (m: number) => 60 / Math.max(0.02, (m / 1.13) ** 2 - 1);
    const pts = [...sample(60, (k) => { const m = 1.16 * (4 / 1.16) ** k; return { x: X(m), y: Y(Math.min(3600, thermal(m))) }; }), { x: X(4), y: Y(0.015) }, { x: X(30), y: Y(0.012) }];
    return (
      <Svg title="Charakterystyka czasowo-prądowa z pasmami B, C i D">
        <path d="M44 14V196H346" {...FAINT} />
        {([['B', 3, 5], ['C', 5, 10], ['D', 10, 20]] as const).map(([n, a, b], k) => <g key={n}><rect x={X(a) + 1} y="60" width={X(b) - X(a) - 2} height="136" fill="var(--i)" opacity={0.42 - k * 0.12} /><T x={(X(a) + X(b)) / 2} y={52} b s={17}>{n}</T></g>)}
        <path d={path(pts)} stroke="var(--ink)" strokeWidth="3.5" fill="none" strokeLinejoin="round" />
        {[1, 3, 5, 10, 20].map((m) => <T key={m} x={X(m)} y={213} m>{m}×</T>)}<T x={40} y={Y(3600) + 6} a="end" m>1 h</T><T x={40} y={Y(1) + 4} a="end" m>1 s</T><T x={40} y={Y(0.01) + 2} a="end" m>10 ms</T>
        <T x={X(1.7)} y={Y(600)} a="start" b>bimetal</T><T x={344} y={228} a="end" m>krotność prądu znamionowego</T>
      </Svg>
    );
  },
  'fault-loop': () => (
    <Svg title="Pętla zwarcia: transformator, faza, obudowa, przewód ochronny">
      <Box x={10} y={70} w={62} h={84}>trafo</Box><rect x="252" y="64" width="104" height="96" rx="7" fill="var(--faint)" /><T x={282} y={110} a="start" b>pralka</T><T x={282} y={126} a="start" m s={11}>obudowa</T>
      <path d="M72 88H252" stroke="var(--l1)" strokeWidth="4" /><path d="M72 140H252" stroke="var(--pe)" strokeWidth="4" /><rect x="118" y="74" width="34" height="28" rx="4" fill="var(--ink)" /><T x={135} y={93} b c="var(--panel)">B16</T>
      <path d="M252 88l14 10l-10 12l12 12l-16 18" stroke="var(--i)" strokeWidth="5" fill="none" strokeLinejoin="round" />
      <Arrow x1={170} y1={70} x2={228} y2={70} color="var(--i)" w={5} /><Arrow x1={228} y1={160} x2={170} y2={160} color="var(--i)" w={5} />
      <T x={200} y={56} b>L</T><T x={200} y={184} b>PE</T><Earth x={42} y={154} /><T x={180} y={216} m>mała impedancja, duży prąd, szybkie wyłączenie</T>
    </Svg>
  ),
  rcd: () => (
    <Svg title="Przekładnik sumujący w wyłączniku różnicowoprądowym">
      <path d="M20 84H310" stroke="var(--l1)" strokeWidth="5" /><path d="M20 128H310" stroke="var(--n)" strokeWidth="5" />
      <ellipse cx="130" cy="106" rx="26" ry="60" fill="none" stroke="var(--mute)" strokeWidth="13" />
      <path d="M130 84H310" stroke="var(--l1)" strokeWidth="5" /><path d="M130 128H310" stroke="var(--n)" strokeWidth="5" />
      <Arrow x1={176} y1={70} x2={236} y2={70} color="var(--i)" w={5} /><Arrow x1={222} y1={146} x2={176} y2={146} color="var(--i)" w={3.5} />
      <T x={206} y={56} b>5,00 A</T><T x={202} y={166} b>4,97 A</T><T x={24} y={74} a="start" b>L</T><T x={24} y={148} a="start" b>N</T>
      <circle cx="296" cy="40" r="10" fill="var(--ink)" /><path d="M296 50V108M296 62L278 84M296 62L316 74M296 108L282 176M296 108L310 176" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" />
      <path d="M262 180H344" stroke="var(--mute)" strokeWidth="3" /><Arrow x1={326} y1={110} x2={326} y2={164} color="var(--i)" w={3} /><T x={350} y={206} a="end" b>30 mA do ziemi</T><T x={130} y={196} m>różnica: 0,03 A</T>
    </Svg>
  ),
  'self-hold': () => (
    <Svg title="Układ start-stop z podtrzymaniem stycznika">
      <path d="M20 40H66M94 40H140M140 40H160M194 40H246M302 40H344M140 40V104H160M194 104H220V40" {...W} />
      <T x={20} y={28} a="start" b>L</T><T x={344} y={28} a="end" b>N</T>
      {/* STOP rozwierny */}<path d="M66 40L98 48M94 40V52M80 44V22M70 22H90" {...W} /><T x={80} y={14} b>STOP</T>
      {/* START zwierny */}<path d="M160 40L190 26M176 33V14M166 14H186" {...W} /><circle cx="160" cy="40" r="2.5" fill="var(--ink)" /><circle cx="194" cy="40" r="2.5" fill="var(--ink)" /><T x={214} y={18} b>START</T>
      <path d="M160 104L190 90" stroke="var(--i)" strokeWidth="3" /><circle cx="160" cy="104" r="2.5" fill="var(--ink)" /><circle cx="194" cy="104" r="2.5" fill="var(--ink)" /><T x={178} y={128} b>styk K1</T><T x={178} y={144} m>podtrzymanie</T>
      <Dot x={140} y={40} /><Dot x={220} y={40} /><rect x="246" y="24" width="56" height="32" fill="var(--faint)" stroke="var(--ink)" strokeWidth="2.2" /><T x={274} y={45} b>K1</T>
      <path d="M274 56V170H210" stroke="var(--mute)" strokeWidth="1.6" strokeDasharray="5 5" fill="none" /><path d="M178 86V80" stroke="var(--mute)" strokeWidth="1.6" strokeDasharray="5 5" />
      <circle cx="180" cy="184" r="24" {...W} /><T x={180} y={189} b s={16}>M</T><T x={286} y={134} a="start" m>styki</T><T x={286} y={150} a="start" m>główne</T>
    </Svg>
  ),
  'plc-scan': () => (
    <Svg title="Cykl pracy sterownika PLC">
      <path d={path(sample(60, (k) => ({ x: 180 + 78 * Math.cos(-k * TAU), y: 116 + 78 * Math.sin(-k * TAU) })))} stroke="var(--faint)" strokeWidth="12" fill="none" />
      <Box x={122} y={14} w={116} h={44} fill="var(--b)" ><tspan style={{ fill: '#fff' }}>1. Wejścia</tspan></Box><Box x={214} y={134} w={128} h={44} fill="var(--ink)"><tspan style={{ fill: 'var(--panel)' }}>2. Program</tspan></Box><Box x={18} y={134} w={128} h={44} fill="var(--i)"><tspan style={{ fill: '#fff' }}>3. Wyjścia</tspan></Box>
      <T x={180} y={108} b s={15}>1–20 ms</T><T x={180} y={124} m>typowy cykl</T>
      <Arrow x1={248} y1={74} x2={260} y2={122} color="var(--ink)" /><Arrow x1={204} y1={192} x2={156} y2={192} color="var(--ink)" /><Arrow x1={100} y1={122} x2={112} y2={74} color="var(--ink)" />
    </Svg>
  ),
  'pid-loop': () => (
    <Svg title="Pętla sprzężenia zwrotnego" h={200}>
      <T x={8} y={74} a="start" b>cel</T><Arrow x1={8} y1={86} x2={52} y2={86} color="var(--ink)" /><circle cx="68" cy="86" r="15" {...W} /><T x={68} y={91} b s={16}>−</T>
      <Arrow x1={84} y1={86} x2={112} y2={86} color="var(--ink)" /><T x={98} y={54} m>uchyb</T><Box x={114} y={62} w={84} h={48}>regulator</Box><Arrow x1={200} y1={86} x2={226} y2={86} color="var(--ink)" /><Box x={228} y={62} w={76} h={48} sub="np. piec">obiekt</Box>
      <Arrow x1={306} y1={86} x2={352} y2={86} color="var(--ink)" /><T x={352} y={72} a="end" b>wynik</T><path d="M326 86V156H210M150 156H68V106" stroke="var(--i)" strokeWidth="3" fill="none" /><path d="M68 102l-6 11h12z" fill="var(--i)" /><Box x={140} y={138} w={78} h={36}>pomiar</Box>
    </Svg>
  ),
  scada: () => (
    <Svg title="Warstwy automatyki: SCADA, sterowniki, urządzenia polowe">
      <path d="M180 10L232 68H128Z" fill="var(--b)" /><path d="M124 73H236L284 126H76Z" fill="var(--b)" opacity="0.72" /><path d="M72 131H288L340 190H20Z" fill="var(--b)" opacity="0.45" />
      <T x={180} y={56} b c="#fff">SCADA</T><T x={180} y={105} b s={15}>PLC, sterowniki</T><T x={180} y={166} b s={15}>czujniki, łączniki, napędy</T>
      <T x={350} y={48} a="end" m>sekundy</T><T x={350} y={104} a="end" m>10 ms</T><T x={350} y={146} a="end" m>1 ms</T><T x={180} y={216} m>im niżej, tym szybciej i bardziej samodzielnie</T>
    </Svg>
  ),
  bridge: () => {
    const D = ({ x, y, rot, on }: { x: number; y: number; rot: number; on?: boolean }) => <g transform={`translate(${x} ${y}) rotate(${rot})`}><path d="M-8 -9L8 0L-8 9Z" fill={on ? 'var(--i)' : 'var(--panel)'} stroke="var(--ink)" strokeWidth="2" /><path d="M8 -9V9" stroke="var(--ink)" strokeWidth="3" /></g>;
    return (
      <Svg title="Mostek prostowniczy i napięcie wyjściowe">
        <path d="M100 18L166 84L100 150L34 84Z" {...W} /><path d="M34 84H10M166 84H206M206 84V40M100 18V6H190M100 150V162H190" {...W} />
        <D x={67} y={51} rot={-45} on /><D x={133} y={51} rot={-135} /><D x={67} y={117} rot={-135} /><D x={133} y={117} rot={-45} on />
        <T x={14} y={74} a="start" b>~</T><T x={214} y={52} a="start" b>~</T><T x={200} y={11} a="start" b>+</T><T x={200} y={167} a="start" b>−</T>
        <path d="M232 150H350" {...FAINT} />
        <path d={path(sample(160, (k) => ({ x: 232 + 118 * k, y: 150 - 60 * Math.abs(Math.sin(k * TAU * 1.5)) })))} stroke="var(--u)" strokeWidth="3" fill="none" />
        <T x={291} y={76} b>na wyjściu</T><T x={291} y={172} m>100 impulsów/s</T><T x={100} y={200} b>czerwone diody: dodatnia połówka</T>
      </Svg>
    );
  },
  pwm: Pwm,
  'pv-iv': () => {
    const I = (v: number) => Math.max(0, 1 - 1e-9 * (Math.exp(v / 0.04826) - 1));
    const V = 1;
    const pts = sample(140, (k) => ({ x: 44 + k * 280, y: 190 - 150 * I(k * V) }));
    const pw = sample(140, (k) => ({ x: 44 + k * 280, y: 190 - 150 * k * I(k * V) }));
    const best = Array.from({ length: 141 }, (_, k) => k / 140).reduce((a, b) => (b * I(b) > a * I(a) ? b : a), 0);
    return (
      <Svg title="Charakterystyka prądowo-napięciowa panelu i punkt mocy maksymalnej">
        <path d="M44 16V190H340" {...FAINT} /><rect x="44" y={190 - 150 * I(best)} width={280 * best} height={150 * I(best)} fill="var(--p)" opacity="0.25" />
        <path d={path(pts)} stroke="var(--i)" strokeWidth="3.5" fill="none" /><path d={path(pw)} stroke="var(--p)" strokeWidth="3.5" fill="none" />
        <circle cx={44 + 280 * best} cy={190 - 150 * I(best)} r="7" fill="var(--ink)" /><T x={44 + 280 * best + 4} y={190 - 150 * I(best) - 12} b>MPP</T>
        <T x={60} y={32} a="start" b>prąd</T><T x={190} y={150} b>moc</T><T x={340} y={208} a="end" m>napięcie</T>
      </Svg>
    );
  },
  bess: () => (
    <Svg title="Budowa bateryjnego magazynu energii">
      <Box x={12} y={92} w={86} h={64} sub="ogniwa">bateria</Box><Box x={136} y={92} w={88} h={64} sub="falownik">PCS</Box><circle cx="262" cy="124" r="15" {...W} /><circle cx="280" cy="124" r="15" {...W} /><T x={330} y={128} b>sieć</T>
      <path d="M98 124H136" stroke="var(--i)" strokeWidth="5" /><path d="M224 124H247M295 124H312" stroke="var(--u)" strokeWidth="5" /><T x={117} y={114} b>DC</T><T x={236} y={106} b>AC</T>
      <Box x={12} y={184} w={86} h={34} fill="var(--b)"><tspan style={{ fill: '#fff' }}>BMS</tspan></Box><Box x={136} y={14} w={88} h={34} fill="var(--ink)"><tspan style={{ fill: 'var(--panel)' }}>EMS</tspan></Box>
      <path d="M55 184V156M180 48V92M55 92V31H136" stroke="var(--mute)" strokeWidth="2" strokeDasharray="5 5" fill="none" /><T x={106} y={205} a="start" m>pilnuje ogniw</T><T x={232} y={35} a="start" m>decyduje, kiedy i ile</T>
    </Svg>
  ),
  droop: () => (
    <Svg title="Zależność mocy magazynu od częstotliwości">
      <path d="M30 112H336M180 18V206" {...FAINT} /><path d="M30 46H76L284 178H336" stroke="var(--b)" strokeWidth="4.5" fill="none" strokeLinejoin="round" />
      <T x={76} y={36} b>oddaje moc</T><T x={284} y={198} b>ładuje się</T><path d="M76 107v10M284 107v10" {...W} /><T x={76} y={132} m>49,8 Hz</T><T x={284} y={104} m>50,2 Hz</T><T x={186} y={222} a="start" m>50 Hz</T><circle cx="180" cy="112" r="6" fill="var(--ink)" />
    </Svg>
  ),
};
