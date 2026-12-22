import { useInView } from "motion/react";
import { useRef } from "react";
import "./stage-art.css";
export function StageArt({ stage }: { stage: number }) {
  const art = useRef<SVGSVGElement>(null);
  const visible = useInView(art, { once: true, amount: 0.6 });
  return (
    <svg
      ref={art}
      data-visible={visible}
      viewBox="0 0 100 64"
      className="stage-art"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path stroke="#52525b" d="M5 13V6h7m76 0h7v7M5 51v7h7m76 0h7v-7" />
      {stage === 0 && (
        <>
          <g stroke="#52525b" strokeWidth="1">
            <circle cx="50" cy="32" r="17" />
            <circle cx="50" cy="32" r="9" />
            <path d="M21 32h58M50 3v58M32 14l36 36M32 50l36-36" />
          </g>
          <circle cx="50" cy="32" r="25" />
          <g className="sweep">
            <path
              d="M50 32V7a25 25 0 0 1 22 13Z"
              fill="currentColor"
              fillOpacity=".12"
              stroke="none"
            />
            <path d="m50 32 22-12" />
          </g>
          <g fill="currentColor">
            <circle cx="50" cy="32" r="1.5" />
            <circle cx="62" cy="22" r="2" />
            <circle cx="37" cy="39" r="1" />
          </g>
        </>
      )}
      {stage === 1 && (
        <>
          <rect x="15" y="9" width="70" height="46" rx="4" />
          <path
            stroke="#52525b"
            d="M15 19h70M27 19v36M21 27h1m-1 7h1m-1 7h1m-1 7h1M54 27h17M55 34h20M49 41h15M34 48h17"
          />
          <path d="M21 14h1m4 0h1m4 0h1M39 26l-6 6 6 6m6-12 6 6-6 6" />
          <path className="scan" d="M10 52h80" strokeWidth="2" />
        </>
      )}
      {stage === 2 && (
        <>
          <path
            stroke="#52525b"
            d="M50 4 76 14v16q0 19-26 30Q24 49 24 30V14ZM13 25h6m-9 7h9m-6 7h6m62-14h6m-6 7h9m-9 7h6"
          />
          <path d="M50 10 70 18v12q0 15-20 24Q30 45 30 30V18Z" />
          <path
            className="draw"
            pathLength={1}
            d="m40 31 7 7 14-15"
            strokeWidth="3"
          />
        </>
      )}
      {stage === 3 && (
        <>
          <path
            stroke="#52525b"
            strokeDasharray="2 4"
            d="M18 15h64M18 49h64M50 8v48"
          />
          <path
            className="draw"
            pathLength={1}
            d="M32 20v24M68 44V25q0-10-10-10H45m6-6-6 6 6 6"
          />
          <circle cx="32" cy="15" r="5" />
          <circle cx="32" cy="49" r="5" />
          <circle cx="68" cy="49" r="5" />
        </>
      )}
    </svg>
  );
}
