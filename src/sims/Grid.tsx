import { useState } from 'react';
import { conductorResistance, lineLosses, RHO_AL, simulateHems } from '@/physics/grid';
import { Choice, Flow, num, path, Readout, SimFrame, Slider, Svg, useSimulation, type SimProps } from './kit';

const AMPACITY = 645; // A, orientacyjnie dla AFL-6 240 mm²

export function LossesSim({ active }: SimProps) {
  const [kv, setKv] = useState(110);
  const [mw, setMw] = useState(20);
  const [km, setKm] = useState(50);
  const res = lineLosses(mw * 1e6, kv * 1e3, 0.95, conductorResistance(RHO_AL, km * 1000, 240));
  const { state: o, clock } = useSimulation(() => 0, (s, dt) => s + Math.min(420, 12 + res.i * 0.35) * dt, active);
  const over = res.i > AMPACITY;
  const wire = [[84, 70], [180, 82], [276, 70]].map(([x, y]) => ({ x: x as number, y: y as number }));
  const pylon = (x: number) => <path d={`M${x - 14} 150L${x - 4} 62h8L${x + 14} 150M${x - 20} 74h40M${x - 11} 124L${x + 8} 98M${x + 11} 124L${x - 8} 98`} stroke="var(--ink)" strokeWidth="2.5" fill="none" />;
  const lossW = Math.max(0, res.share * 328);
  return (
    <SimFrame
      label="losses" clock={clock}
      picture={
        <Svg title="Linia przesyłowa i udział strat" h={222}>
          <path d="M8 150V96l22-14v14l22-14v68z" fill="var(--ink)" /><path d="M14 82l3-42h10l3 26z" fill="var(--mute)" />
          <path d="M296 150V104h18V84h20v66zM334 150v-34h20v34z" fill="var(--ink)" />
          {[[301, 112], [301, 126], [320, 92], [320, 106], [320, 120], [340, 124]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="6" height="7" fill="var(--p)" />)}
          <path d={path(wire)} stroke="var(--i)" strokeWidth={6 + Math.min(22, res.share * 60)} opacity={Math.min(0.55, 0.08 + res.share * 2)} fill="none" strokeLinecap="round" />
          <path d={path(wire)} stroke="var(--ink)" strokeWidth="2" fill="none" />
          {pylon(84)}{pylon(276)}
          <Flow points={wire} offset={o} gap={24} />
          <text x="180" y="62" textAnchor="middle" fontWeight="700" style={{ fontSize: 15 }}>{num(res.i, 0)} A</text>
          {over && <text x="180" y="44" textAnchor="middle" fontWeight="600" style={{ fill: 'var(--bad)' }}>za duży prąd dla przewodu 240 mm²</text>}
          <path d="M0 151H360" stroke="var(--faint)" strokeWidth="2" />
          <rect x="16" y="168" width="328" height="16" rx="3" fill="var(--p)" />
          {lossW > 1 && <><rect x={344 - lossW} y="168" width={lossW} height="16" rx="3" fill="var(--i)" /><rect x={343 - lossW} y="168" width="2" height="16" fill="var(--panel)" /></>}
          <text x="16" y="206"><tspan style={{ fill: 'var(--p)' }}>■</tspan> dostarczone {num(mw, 0)} MW</text><text x="170" y="206"><tspan style={{ fill: 'var(--i)' }}>■</tspan> ciepło {num(res.loss / 1e6, 2)} MW</text>
        </Svg>
      }
      readouts={<><Readout label="straty" value={`${num(res.share * 100, 1)}% wysłanej mocy`} color="var(--i)" /></>}
    >
      <Choice label="Napięcie linii" value={kv} onChange={setKv} options={[15, 110, 220, 400].map((v) => ({ value: v, label: `${v} kV` }))} />
      <Slider label="Moc" min={5} max={100} step={5} value={mw} onChange={setMw} format={(v) => `${v} MW`} />
      <Slider label="Długość" min={10} max={200} step={10} value={km} onChange={setKm} format={(v) => `${v} km`} />
    </SimFrame>
  );
}

export function HemsSim() {
  const [pv, setPv] = useState(6);
  const [bat, setBat] = useState(5);
  const r = simulateHems({ pvKwp: pv, batteryKwh: bat, loadKwh: 12 });
  const top = Math.max(2, ...r.hours.map((h) => Math.max(h.pv, h.load))) * 1.08;
  const X = (h: number) => 28 + h * 13.4;
  const Y = (v: number) => 128 - (v / top) * 108;
  const steps = (f: (h: (typeof r.hours)[number]) => number) => path(r.hours.flatMap((h, i) => [{ x: X(i), y: Y(f(h)) }, { x: X(i + 1), y: Y(f(h)) }]));
  const socY = (v: number) => 204 - (bat ? v / bat : 0) * 44;
  return (
    <SimFrame
      label="hems"
      picture={
        <Svg title="Dobowy profil produkcji, zużycia i stanu magazynu">
          <path d={`${steps((h) => h.pv)}L${X(24)} 128L${X(0)} 128Z`} fill="var(--p)" opacity="0.75" />
          <path d={steps((h) => h.load)} stroke="var(--ink)" strokeWidth="2.5" fill="none" />
          <path d="M28 128H350" stroke="var(--mute)" strokeWidth="1.5" />
          <text x={X(10.5)} y={Math.max(14, Y(r.hours[12]?.pv ?? 0) - 6)} textAnchor="middle" fontWeight="600">słońce</text>
          <text x={X(23.8)} y={Y(r.hours[19]?.load ?? 0) - 8} textAnchor="end" fontWeight="600">zużycie domu</text>
          <text x="24" y="24" textAnchor="end" className="m">kW</text>
          <path d={`${path([{ x: X(0), y: 204 }, ...r.hours.map((h, i) => ({ x: X(i + 1), y: socY(h.soc) })), { x: X(24), y: 204 }])}Z`} fill="var(--b)" opacity="0.8" />
          <path d="M28 204H350" stroke="var(--mute)" strokeWidth="1.5" />
          <text x="28" y="152" fontWeight="600">stan magazynu</text>
          {[0, 6, 12, 18, 24].map((h) => <text key={h} x={X(h)} y="222" textAnchor="middle" className="m">{h}</text>)}
        </Svg>
      }
      readouts={<>
        <Readout label="autokonsumpcja" value={`${num(r.selfConsumption * 100, 0)}%`} />
        <Readout label="samowystarczalność" value={`${num(r.selfSufficiency * 100, 0)}%`} />
        <Readout label="z sieci" value={`${num(r.imported, 1)} kWh`} />
      </>}
    >
      <Slider label="Panele" min={1} max={12} value={pv} onChange={setPv} format={(v) => `${v} kWp`} />
      <Slider label="Magazyn" min={0} max={20} value={bat} onChange={setBat} format={(v) => `${v} kWh`} />
    </SimFrame>
  );
}
