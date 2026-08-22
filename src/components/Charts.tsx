import { useEffect, useId, useMemo, useRef, useState } from "react";

/* ===========================================================================
   Two charts, both single-series, both with a table twin.
   Attendance is measured in one number over time and one number per
   department — neither needs a categorical palette, so neither gets one.
   Marks are thin, the grid is a recessive hairline, and only the endpoint
   carries a direct label.
   ======================================================================== */

const DAWN = "#2F6FED";

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    observer.observe(node);
    setWidth(node.getBoundingClientRect().width);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}

export interface TrendPoint {
  label: string;
  /** Short form for the x-axis; the full label goes in the tooltip. */
  tick: string;
  value: number;
  caption?: string;
}

/**
 * A single measure over time. Hover or arrow-key through it; every value is
 * also in the table twin, so the tooltip enhances rather than gates.
 */
export function TrendChart({
  points,
  format,
  yMax,
  yLabel,
}: {
  points: TrendPoint[];
  format: (value: number) => string;
  yMax?: number;
  yLabel: string;
}) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();

  const H = 208;
  const PAD = { top: 16, right: 60, bottom: 30, left: 46 };
  const W = Math.max(width, 320);
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const max = yMax ?? Math.max(1, ...points.map((p) => p.value));
  const ticks = useMemo(() => {
    const step = max / 4;
    return Array.from({ length: 5 }, (_, i) => Math.round(step * i));
  }, [max]);

  const x = (i: number) =>
    PAD.left + (points.length <= 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (value: number) => PAD.top + plotH - (value / max) * plotH;

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(p.value)}`).join(" ");
  const area = `${line} L ${x(points.length - 1)} ${PAD.top + plotH} L ${x(0)} ${
    PAD.top + plotH
  } Z`;

  const last = points[points.length - 1];
  const shown = active != null ? points[active] : null;

  const pick = (clientX: number, rect: DOMRect) => {
    const relative = clientX - rect.left - PAD.left;
    const index = Math.round((relative / plotW) * (points.length - 1));
    setActive(Math.max(0, Math.min(points.length - 1, index)));
  };

  return (
    <div className="chart">
      <div className="chart-plot" ref={wrapRef}>
        {width > 0 && (
          <svg
            width={W}
            height={H}
            role="img"
            aria-label={`${yLabel} across ${points.length} periods, from ${format(
              points[0]?.value ?? 0
            )} to ${format(last?.value ?? 0)}.`}
            tabIndex={0}
            onPointerMove={(event) =>
              pick(event.clientX, event.currentTarget.getBoundingClientRect())
            }
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(points.length - 1)}
            onBlur={() => setActive(null)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                event.preventDefault();
                setActive((i) => Math.min((i ?? points.length - 1) + 1, points.length - 1));
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                setActive((i) => Math.max((i ?? points.length - 1) - 1, 0));
              }
            }}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotW}
                  y1={y(tick)}
                  y2={y(tick)}
                  className="chart-grid"
                />
                <text x={PAD.left - 10} y={y(tick) + 4} className="chart-tick" textAnchor="end">
                  {tick}
                </text>
              </g>
            ))}

            <path d={area} fill={DAWN} fillOpacity={0.1} />
            <path
              d={line}
              fill="none"
              stroke={DAWN}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((p, i) => (
              <text key={p.label} x={x(i)} y={H - 10} className="chart-tick" textAnchor="middle">
                {p.tick}
              </text>
            ))}

            {shown && (
              <line
                x1={x(active!)}
                x2={x(active!)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                className="chart-crosshair"
              />
            )}

            {/* End marker, with a 2px surface ring so it survives the line. */}
            <circle cx={x(points.length - 1)} cy={y(last.value)} r={6} fill="var(--surface)" />
            <circle cx={x(points.length - 1)} cy={y(last.value)} r={4} fill={DAWN} />

            {shown && active !== points.length - 1 && (
              <>
                <circle cx={x(active!)} cy={y(shown.value)} r={6} fill="var(--surface)" />
                <circle cx={x(active!)} cy={y(shown.value)} r={4} fill={DAWN} />
              </>
            )}

            {/* Only the endpoint is directly labelled. */}
            <text
              x={x(points.length - 1) + 12}
              y={y(last.value) + 4}
              className="chart-endlabel"
            >
              {format(last.value)}
            </text>
          </svg>
        )}

        {shown && (
          <div
            className="chart-tip"
            role="status"
            style={{
              left: Math.min(Math.max(x(active!), 70), W - 70),
              top: Math.max(y(shown.value) - 12, 58),
            }}
          >
            <span className="chart-tip-label">{shown.label}</span>
            <span className="chart-tip-value">{format(shown.value)}</span>
            {shown.caption && <span className="chart-tip-caption">{shown.caption}</span>}
          </div>
        )}
      </div>

      <div className="chart-foot">
        <span className="meta">{yLabel}</span>
        <button
          className="link-quiet meta"
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? "Hide the table" : "Show as a table"}
        </button>
      </div>

      {showTable && (
        <div className="table-wrap" id={tableId} style={{ marginTop: 12 }}>
          <table className="table">
            <caption className="sr-only">{yLabel}, as a table</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="th-plain">Period</span>
                </th>
                <th scope="col" className="th-num">
                  <span className="th-plain">{yLabel}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.label}>
                  <td>{p.label}</td>
                  <td className="td-num">{format(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export interface BarDatum {
  label: string;
  value: number;
  caption?: string;
}

/** Magnitude across nominal categories: one series, one colour, value at the tip. */
export function BarList({
  data,
  format,
  valueLabel,
}: {
  data: BarDatum[];
  format: (value: number) => string;
  valueLabel: string;
}) {
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="chart">
      <ul className="bars">
        {data.map((datum) => (
          <li key={datum.label} className="bar-row">
            <span className="bar-label">{datum.label}</span>
            <span className="bar-track">
              <span
                className="bar-fill"
                style={{ width: `${Math.max(2, (datum.value / max) * 100)}%` }}
              />
            </span>
            <span className="bar-value">{format(datum.value)}</span>
          </li>
        ))}
      </ul>

      <div className="chart-foot">
        <span className="meta">{valueLabel}</span>
        <button
          className="link-quiet meta"
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? "Hide the table" : "Show as a table"}
        </button>
      </div>

      {showTable && (
        <div className="table-wrap" id={tableId} style={{ marginTop: 12 }}>
          <table className="table">
            <caption className="sr-only">{valueLabel}, as a table</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="th-plain">Category</span>
                </th>
                <th scope="col" className="th-num">
                  <span className="th-plain">{valueLabel}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((datum) => (
                <tr key={datum.label}>
                  <td>{datum.label}</td>
                  <td className="td-num">{format(datum.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
