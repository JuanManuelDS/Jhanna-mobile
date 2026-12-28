import Svg, { Line, Rect } from 'react-native-svg';

export default function RadiantLogo({ size, testID }) {
  const cx = size / 2;
  const cy = size / 2;
  const color = '#A0654A';
  const rayCount = 36;
  const innerR = size * 0.26;
  const outerR = size * 0.47;
  const barW = size * 0.34;
  const barH = size * 0.078;
  const barGap = size * 0.055;
  const barR = barH / 2;

  const rays = [];
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2 - Math.PI / 2;
    const x1 = cx + Math.cos(angle) * innerR;
    const y1 = cy + Math.sin(angle) * innerR;
    const x2 = cx + Math.cos(angle) * outerR;
    const y2 = cy + Math.sin(angle) * outerR;
    const sw = i % 3 === 0 ? 2.8 : i % 2 === 0 ? 2 : 1.3;
    rays.push(
      <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
        stroke={color} strokeWidth={sw} strokeLinecap="round" />
    );
  }

  return (
    <Svg testID={testID} viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      {rays}
      <Rect x={cx - barW / 2} y={cy - barGap - barH}
        width={barW} height={barH} rx={barR} fill={color} />
      <Rect x={cx - barW / 2} y={cy + barGap}
        width={barW} height={barH} rx={barR} fill={color} />
    </Svg>
  );
}
