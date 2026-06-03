import React from "react";
import { createRoot } from "react-dom/client";
import { descending, range, rollups, sum } from "d3-array";
import "./styles.css";

const dreamRows = [
  { type: "Negative emotions", category: "Emotion", prevalence: 80, sleepHours: 7.6, remMinutes: 94, recall: 81 },
  { type: "Familiar settings", category: "Setting", prevalence: 69, sleepHours: 7.5, remMinutes: 88, recall: 76 },
  { type: "Characters present", category: "People", prevalence: 57, sleepHours: 7.4, remMinutes: 86, recall: 74 },
  { type: "Indoor settings", category: "Setting", prevalence: 55, sleepHours: 7.3, remMinutes: 82, recall: 72 },
  { type: "Aggression or conflict", category: "Social event", prevalence: 45, sleepHours: 7.2, remMinutes: 79, recall: 69 },
  { type: "Physical aggression", category: "Action", prevalence: 43, sleepHours: 7.0, remMinutes: 75, recall: 66 },
  { type: "Friendliness", category: "Social event", prevalence: 40, sleepHours: 7.1, remMinutes: 78, recall: 68 },
  { type: "Friends", category: "People", prevalence: 35, sleepHours: 6.9, remMinutes: 72, recall: 63 },
  { type: "Misfortune", category: "Event", prevalence: 35, sleepHours: 6.8, remMinutes: 70, recall: 61 },
  { type: "Bodily misfortunes", category: "Body", prevalence: 32, sleepHours: 6.8, remMinutes: 68, recall: 59 },
  { type: "Failure", category: "Outcome", prevalence: 12, sleepHours: 6.6, remMinutes: 58, recall: 52 },
  { type: "Success", category: "Outcome", prevalence: 11, sleepHours: 6.5, remMinutes: 56, recall: 51 },
  { type: "Sexuality", category: "Intimacy", prevalence: 8, sleepHours: 6.4, remMinutes: 53, recall: 48 },
  { type: "Animals", category: "People/animals", prevalence: 5, sleepHours: 6.3, remMinutes: 49, recall: 44 }
];

const categoryColors = {
  Emotion: "#2F8DCC",
  Setting: "#7A5CFF",
  People: "#F45BB5",
  "Social event": "#B23BE0",
  Action: "#38B6C6",
  Event: "#E25D8E",
  Body: "#5A4FCF",
  Outcome: "#C86DF2",
  Intimacy: "#226AAE",
  "People/animals": "#FF8AC8"
};

const cols = 26;
const rows = 16;
const cell = 30;
const totalCells = cols * rows;
const inset = 6.4;
const pagePad = 36;
const artOffset = pagePad - inset;

function mulberry32(seed) {
  let value = seed;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function prepareData() {
  const totals = rollups(
    dreamRows,
    (items) => sum(items, (d) => d.prevalence),
    (d) => d.type
  );

  const records = totals
    .map(([type, prevalence]) => {
      const source = dreamRows.find((d) => d.type === type);
      return {
        type,
        prevalence,
        category: source.category,
        sleepHours: source.sleepHours,
        remMinutes: source.remMinutes,
        recall: source.recall,
        color: categoryColors[source.category]
      };
    })
    .sort((a, b) => descending(a.prevalence, b.prevalence));

  const totalPrevalence = sum(records, (d) => d.prevalence);
  const rawTargets = records.map((d) => ({
    ...d,
    exactCells: (d.prevalence / totalPrevalence) * totalCells
  }));

  const floors = rawTargets.map((d) => Math.max(8, Math.floor(d.exactCells)));
  let used = sum(floors);
  const order = range(records.length)
    .sort((a, b) => descending(rawTargets[a].exactCells % 1, rawTargets[b].exactCells % 1));

  for (let i = 0; used < totalCells; i += 1) {
    floors[order[i % order.length]] += 1;
    used += 1;
  }

  for (let i = order.length - 1; used > totalCells && i >= 0; i -= 1) {
    const index = order[i];
    if (floors[index] > 8) {
      floors[index] -= 1;
      used -= 1;
    }
  }

  return rawTargets.map((d, index) => ({
    ...d,
    targetCells: floors[index],
    percent: d.prevalence / totalPrevalence
  }));
}

function neighbors(x, y) {
  return [
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1]
  ].filter(([nx, ny]) => nx >= 0 && nx < cols && ny >= 0 && ny < rows);
}

function buildGrid(records) {
  const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));
  const random = mulberry32(20260527);
  const seeds = [
    [1, 1], [8, 1], [16, 1], [23, 1], [3, 5], [10, 5], [18, 5],
    [24, 6], [1, 10], [8, 10], [15, 10], [22, 11], [4, 14], [17, 14]
  ];

  const regions = records.map((record, index) => {
    const [x, y] = seeds[index];
    grid[y][x] = record.type;
    return { record, cells: new Set([`${x},${y}`]) };
  });

  const centerX = (cols - 1) / 2;
  const centerY = (rows - 1) / 2;

  function scoreCell(region, x, y) {
    const sameNeighbors = neighbors(x, y).filter(([nx, ny]) => grid[ny][nx] === region.record.type).length;
    const emptyNeighbors = neighbors(x, y).filter(([nx, ny]) => grid[ny][nx] === null).length;
    const seedIndex = regions.indexOf(region);
    const horizontalPull = seedIndex % 2 === 0 ? Math.abs(y - centerY) * -0.02 : Math.abs(x - centerX) * -0.006;
    const edgePressure = Math.abs(x - centerX) * 0.006 + Math.abs(y - centerY) * 0.018;
    const calmNoise = random() * 0.18;
    return sameNeighbors * 8.5 + emptyNeighbors * 0.25 + horizontalPull + calmNoise - edgePressure;
  }

  let active = true;
  while (active) {
    active = false;
    for (const region of regions) {
      if (region.cells.size >= region.record.targetCells) continue;

      const candidates = new Map();
      for (const key of region.cells) {
        const [x, y] = key.split(",").map(Number);
        for (const [nx, ny] of neighbors(x, y)) {
          if (grid[ny][nx] === null) candidates.set(`${nx},${ny}`, [nx, ny]);
        }
      }

      if (!candidates.size) continue;

      const [bestX, bestY] = [...candidates.values()].sort(
        (a, b) => scoreCell(region, b[0], b[1]) - scoreCell(region, a[0], a[1])
      )[0];

      grid[bestY][bestX] = region.record.type;
      region.cells.add(`${bestX},${bestY}`);
      active = true;
    }
  }

  for (let pass = 0; pass < cols * rows; pass += 1) {
    let changed = false;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        if (grid[y][x] !== null) continue;
        const options = neighbors(x, y)
          .map(([nx, ny]) => grid[ny][nx])
          .filter(Boolean);
        if (options.length) {
          const choice = rollups(options, (v) => v.length, (v) => v)
            .sort((a, b) => descending(a[1], b[1]))[0][0];
          grid[y][x] = choice;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  return grid;
}

function traceRegionPath(grid, type) {
  const edges = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (grid[y][x] !== type) continue;
      if (y === 0 || grid[y - 1][x] !== type) edges.push([[x, y], [x + 1, y]]);
      if (x === cols - 1 || grid[y][x + 1] !== type) edges.push([[x + 1, y], [x + 1, y + 1]]);
      if (y === rows - 1 || grid[y + 1][x] !== type) edges.push([[x + 1, y + 1], [x, y + 1]]);
      if (x === 0 || grid[y][x - 1] !== type) edges.push([[x, y + 1], [x, y]]);
    }
  }

  const outgoing = new Map();
  for (const [start, end] of edges) {
    const key = start.join(",");
    if (!outgoing.has(key)) outgoing.set(key, []);
    outgoing.get(key).push(end);
  }

  const loops = [];
  const used = new Set();
  for (const [start, end] of edges) {
    const edgeKey = `${start.join(",")}|${end.join(",")}`;
    if (used.has(edgeKey)) continue;

    const loop = [start];
    let current = start;
    let next = end;
    while (next) {
      used.add(`${current.join(",")}|${next.join(",")}`);
      loop.push(next);
      if (next[0] === start[0] && next[1] === start[1]) break;
      const options = outgoing.get(next.join(",")) || [];
      const found = options.find((option) => !used.has(`${next.join(",")}|${option.join(",")}`));
      current = next;
      next = found;
    }
    if (loop.length > 3) loops.push(loop);
  }

  return loops.map(loopToFluidPath).join(" ");
}

function loopToFluidPath(points) {
  let smoothed = points.slice(0, -1).map(([x, y]) => ({
    x: x * cell + inset + artOffset,
    y: y * cell + inset + artOffset
  }));

  if (smoothed.length < 4) return "";

  for (let pass = 0; pass < 3; pass += 1) {
    const next = [];
    for (let i = 0; i < smoothed.length; i += 1) {
      const current = smoothed[i];
      const following = smoothed[(i + 1) % smoothed.length];
      next.push({
        x: current.x * 0.72 + following.x * 0.28,
        y: current.y * 0.72 + following.y * 0.28
      });
      next.push({
        x: current.x * 0.28 + following.x * 0.72,
        y: current.y * 0.28 + following.y * 0.72
      });
    }
    smoothed = next;
  }

  const commands = [`M ${smoothed[0].x} ${smoothed[0].y}`];
  for (let i = 0; i < smoothed.length; i += 1) {
    const current = smoothed[i];
    const following = smoothed[(i + 1) % smoothed.length];
    const midpoint = {
      x: (current.x + following.x) / 2,
      y: (current.y + following.y) / 2
    };
    commands.push(`Q ${current.x} ${current.y} ${midpoint.x} ${midpoint.y}`);
  }
  commands.push("Z");
  return commands.join(" ");
}

function App() {
  const [hovered, setHovered] = React.useState(null);
  const [tooltip, setTooltip] = React.useState(null);

  const { records, paths, grid } = React.useMemo(() => {
    const records = prepareData();
    const grid = buildGrid(records);
    const paths = records.map((record) => ({
      ...record,
      path: traceRegionPath(grid, record.type)
    }));
    return { records, paths, grid };
  }, []);

  function showTooltip(event, record) {
    const rect = event.currentTarget.ownerSVGElement.getBoundingClientRect();
    setHovered(record.type);
    setTooltip({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      record
    });
  }

  return (
    <main className="page">
      <section className="editorial" aria-label="Dream content visualization">
        <header className="title-rail">
          <h1>Atlas of Dreams</h1>
        </header>

        <aside className="left-panel">
          <p className="dek">A visual study of how recurring dream themes drift through memory, mood, and sleep.</p>

          <div className="dream-note">
            <p>
              Dreams often feel private and impossible to measure, but recurring motifs leave patterns behind like
              places, people, conflict, emotion, and fragments of memory that repeat across many reports.
            </p>
            <p>
              This map transforms those recurring dream themes into soft, connected forms. Larger shapes emerge where
              certain ideas, emotions, and experiences appear more often, tracing the feelings and memories that
              quietly linger beneath the surface and return night after night.
            </p>
          </div>

          <p className="source-note">
            Data source: Hall/Van de Castle dream-content norms via UCSC DreamBank; sleep-recall context inspired
            by the DREAM sleep-mentation database.
          </p>
        </aside>

        <section className="visual-column" aria-label="Interactive dream map">
          <div className="viz-frame">
            <svg
              className="book-map"
              viewBox={`0 0 ${cols * cell + pagePad * 2} ${rows * cell + pagePad * 2}`}
              role="img"
              aria-label="Abstract connected rounded outline map of dream content categories"
              onPointerLeave={() => {
                setHovered(null);
                setTooltip(null);
              }}
            >
              <defs>
                <filter id="soft-glow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="5" result="blur" />
                  <feColorMatrix
                    in="blur"
                    type="matrix"
                    values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .85 0"
                  />
                  <feMerge>
                    <feMergeNode />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <pattern id="paper" width="72" height="72" patternUnits="userSpaceOnUse">
                  <rect width="72" height="72" fill="#261F40" />
                  <circle cx="12" cy="14" r="0.8" fill="#433a63" opacity="0.34" />
                  <circle cx="55" cy="34" r="0.7" fill="#5a4e78" opacity="0.26" />
                  <circle cx="28" cy="61" r="0.75" fill="#3b3358" opacity="0.3" />
                </pattern>
              </defs>

              <rect className="paper" x="0" y="0" width="100%" height="100%" rx="30" />

              {paths.map((record) => (
                <path
                  key={`${record.type}-halo`}
                  d={record.path}
                  stroke={record.color}
                  className={`halo ${hovered && hovered !== record.type ? "is-dimmed" : ""}`}
                />
              ))}

              {paths.map((record) => (
                <path
                  key={`${record.type}-stroke`}
                  d={record.path}
                  stroke={record.color}
                  className={`outline ${hovered && hovered !== record.type ? "is-dimmed" : ""}`}
                />
              ))}

              {paths.map((record) => (
                <path
                  key={`${record.type}-hit`}
                  d={record.path}
                  className="hit-area"
                  tabIndex="0"
                  aria-label={`${record.type}, ${record.prevalence} percent of norm dreams, ${record.category}`}
                  onPointerMove={(event) => showTooltip(event, record)}
                  onFocus={(event) => showTooltip(event, record)}
                  onBlur={() => {
                    setHovered(null);
                    setTooltip(null);
                  }}
                />
              ))}
            </svg>

            {tooltip && (
              <aside className="tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
                <strong>{tooltip.record.type}</strong>
                <span>{tooltip.record.category}</span>
                <span>{tooltip.record.prevalence}% of norm dreams</span>
                <span>{tooltip.record.sleepHours.toFixed(1)}h sleep window</span>
                <span>{tooltip.record.remMinutes} min REM estimate</span>
                <span>{tooltip.record.recall}% recall benchmark</span>
              </aside>
            )}
          </div>

          <footer className="legend" aria-label="Dream category color legend">
            {Object.entries(categoryColors).map(([category, color]) => (
              <React.Fragment key={category}>
                {category === "Intimacy" && <span className="legend-row-break" aria-hidden="true" />}
                <span>
                  <i style={{ background: color }} />
                  {category}
                </span>
              </React.Fragment>
            ))}
          </footer>

          <blockquote className="quote-card">
            <p>The most frequently reported dream element across studies is not a place or person, but feeling.</p>
            <cite>- Hall & Van de Castle, Content Analysis of Dreams, 1966</cite>
          </blockquote>
        </section>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
