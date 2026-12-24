/**
 * Marigold toran: the flower string hung over a doorway to welcome someone.
 * The one decorative motif on the site. Never drape it around a person's photo (that reads as mourning in India).
 */
const SWAG = 120;
const SAG = 30;
const TONES = ['#FF9A1F', '#FFB23E', '#F58A0B'] as const;
const PETALS = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)].map((v) => (v * 4.6).toFixed(1)));

const swag = Array.from({ length: 11 }, (_, i) => {
  const t = (i + 0.5) / 11;
  return { x: +(t * SWAG).toFixed(1), y: +(8 + 4 * SAG * t * (1 - t)).toFixed(1), tone: i % 3 };
});

function Flower({ x, y, tone, id }: { x: number; y: number; tone: number; id: string }) {
  return <use href={`#${id}-${tone}`} x={x} y={y} />;
}

export function Toran({ swags = 4, id = 'toran', className = '' }: { swags?: number; id?: string; className?: string }) {
  const joints = Array.from({ length: swags + 1 }, (_, i) => i * SWAG);
  return (
    <svg viewBox={`0 0 ${swags * SWAG} 92`} className={className} aria-hidden focusable="false">
      <defs>
        {TONES.map((c, i) => (
          <g key={c} id={`${id}-${i}`}>
            {PETALS.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="3.4" fill={c} />)}
            <circle r="4.6" fill={c} /><circle r="3.6" fill="none" stroke="#C96A00" strokeOpacity=".55" strokeWidth=".9" strokeDasharray="1.6 1.2" /><circle r="1.4" fill="#C96A00" fillOpacity=".6" />
          </g>
        ))}
      </defs>
      {joints.slice(0, -1).map((jx) => swag.map((f) => <Flower key={`${jx}-${f.x}`} id={id} x={jx + f.x} y={f.y} tone={f.tone} />))}
      {joints.map((jx) => (
        <g key={jx}>
          <path d={`M${jx} 4c-9 6-13 16-11 27 8-6 12-15 11-27Zm0 0c9 6 13 16 11 27-8-6-12-15-11-27Z`} fill="#5C7A3A" />
          {[14, 27, 40, 53, 66].map((y, i) => <Flower key={y} id={id} x={jx} y={y} tone={(i + 1) % 3} />)}
          <path d={`M${jx} 72c-4 4-5 10 0 16 5-6 4-12 0-16Z`} fill="#5C7A3A" />
        </g>
      ))}
    </svg>
  );
}
