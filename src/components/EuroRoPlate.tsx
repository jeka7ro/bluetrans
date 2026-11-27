import React from 'react';

export type EuroRoPlateSize = 'compact' | 'micro' | 'xs' | 'md' | 'sm' | 'lg';

interface EuroRoPlateProps {
  plate: string;
  /** lg = carduri/antet mare · sm = rânduri tabel · md/xs/micro/compact = benzi și carduri dense */
  size?: EuroRoPlateSize;
}

const SIZE_SPECS: Record<
  EuroRoPlateSize,
  {
    height: number;
    radius: number;
    bandWidth?: number;
    bandPadX?: number;
    flagW: number;
    flagH: number;
    roFont: number;
    numFont: number;
    numPadX: number;
    tracking: string;
    borderColor: string;
    borderWidth: number;
  }
> = {
  lg: {
    height: 36,
    radius: 6,
    bandWidth: 26,
    flagW: 16,
    flagH: 10,
    roFont: 10,
    numFont: 20,
    numPadX: 10,
    tracking: '0.04em',
    borderColor: '#475569',
    borderWidth: 1.5,
  },
  sm: {
    height: 24,
    radius: 4,
    bandWidth: 18,
    flagW: 11,
    flagH: 7,
    roFont: 7,
    numFont: 12.5,
    numPadX: 7,
    tracking: '0.04em',
    borderColor: '#475569',
    borderWidth: 1.5,
  },
  md: {
    height: 20,
    radius: 4,
    bandPadX: 4,
    flagW: 11,
    flagH: 6.5,
    roFont: 6.5,
    numFont: 11,
    numPadX: 8,
    tracking: '0.02em',
    borderColor: 'rgba(100, 116, 139, 0.85)',
    borderWidth: 1,
  },
  xs: {
    height: 18,
    radius: 4,
    bandPadX: 3.5,
    flagW: 10,
    flagH: 6,
    roFont: 6,
    numFont: 10,
    numPadX: 6,
    tracking: '0.03em',
    borderColor: 'rgba(100, 116, 139, 0.85)',
    borderWidth: 1,
  },
  micro: {
    height: 17,
    radius: 4,
    bandPadX: 3,
    flagW: 9,
    flagH: 5.5,
    roFont: 5.5,
    numFont: 9.5,
    numPadX: 6,
    tracking: '0.02em',
    borderColor: 'rgba(100, 116, 139, 0.85)',
    borderWidth: 1,
  },
  compact: {
    height: 14,
    radius: 3.5,
    bandPadX: 2.5,
    flagW: 8,
    flagH: 4.5,
    roFont: 4.5,
    numFont: 7.8,
    numPadX: 3,
    tracking: '0.005em',
    borderColor: 'rgba(100, 116, 139, 0.85)',
    borderWidth: 1,
  },
};

/** Mini-tricolorul României (Albastru · Galben · Roșu) pentru banda stângă a plăcuței. */
export const RoTricolorFlag: React.FC<{ width?: number; height?: number }> = ({
  width = 16,
  height = 10,
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 15 10"
    aria-hidden="true"
    className="shrink-0 block"
    style={{
      borderRadius: 1,
      boxShadow: '0 0 0 0.5px rgba(255, 255, 255, 0.6)',
    }}
  >
    <rect x="0" y="0" width="5" height="10" fill="#002B7F" />
    <rect x="5" y="0" width="5" height="10" fill="#FCD116" />
    <rect x="10" y="0" width="5" height="10" fill="#CE1126" />
  </svg>
);

/** Plăcuță de înmatriculare românească (bandă albastră cu tricolorul României + „RO” + număr pe fond alb). */
export const EuroRoPlate: React.FC<EuroRoPlateProps> = ({ plate, size = 'lg' }) => {
  const s = SIZE_SPECS[size];
  return (
    <span
      className="euro-ro-plate inline-flex items-stretch overflow-hidden shrink-0 whitespace-nowrap select-none shadow-sm"
      style={{
        height: s.height,
        borderRadius: s.radius,
        border: `${s.borderWidth}px solid ${s.borderColor}`,
        backgroundColor: '#ffffff',
      }}
    >
      <span
        className="flex flex-col items-center justify-center font-extrabold leading-none shrink-0"
        style={{
          backgroundColor: '#003399',
          color: '#ffffff',
          width: s.bandWidth,
          paddingLeft: s.bandPadX,
          paddingRight: s.bandPadX,
          fontSize: s.roFont,
        }}
      >
        <RoTricolorFlag width={s.flagW} height={s.flagH} />
        <span style={{ color: '#ffffff', lineHeight: 1, marginTop: size === 'lg' ? 2 : 1 }}>RO</span>
      </span>
      <span
        className="euro-ro-plate-num flex items-center font-black tabular-nums leading-none whitespace-nowrap"
        style={{
          backgroundColor: '#ffffff',
          color: '#0f172a',
          fontSize: s.numFont,
          letterSpacing: s.tracking,
          padding: `0 ${s.numPadX}px`,
        }}
      >
        {plate}
      </span>
    </span>
  );
};
