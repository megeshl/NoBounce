import React from 'react';

interface DataLabelProps {
  kind: 'REAL' | 'SIMULATED';
  detail?: string;
  className?: string;
}

/**
 * Quiet inline origin label distinguishing real map/routing data from simulated clinical/traffic data.
 */
export const DataLabel: React.FC<DataLabelProps> = ({ kind, detail, className = '' }) => {
  const isReal = kind === 'REAL';
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.06em] whitespace-nowrap shrink-0 select-none ${
        isReal ? 'text-sky-300/90' : 'text-amber-300/90'
      } ${className}`}
      title={
        isReal
          ? 'Real geographic data (OpenStreetMap / OSRM road geometry)'
          : 'Simulated operational data (hospital capacity, acceptance history, traffic, flood zones)'
      }
    >
      <span
        className={`inline-block w-1.5 h-1.5 rounded-sm ${
          isReal ? 'bg-sky-400' : 'bg-amber-400'
        }`}
        aria-hidden="true"
      />
      <span>{kind}</span>
      {detail && <span className="text-slate-400 font-sans tracking-normal">· {detail}</span>}
    </span>
  );
};
