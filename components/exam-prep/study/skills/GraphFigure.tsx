"use client";

import { useId, type ReactNode } from "react";
import { axisTitle, figureTables, type Axis, type Figure, type Overlay, type Point } from "@/lib/study/graphSkills";
import styles from "./skills.module.css";

// One graph as inline SVG, drawn from a Figure. Gridlines at the axis's major and minor steps so a value can be read off with a ruler.
// Everything is drawn with site colour variables (through the CSS module) so it follows the light and dark themes. Colour is never
// the only signal: highlights are thick and soft, tangents dashed, areas hatched, candidate lines carry a letter.

const W = 440, H = 320, ML = 66, MR = 18, MT = 14, MB = 56;
const PW = W - ML - MR, PH = H - MT - MB;
const round = (value: number) => Math.round(value * 100) / 100;

function decimalsFor(step: number) {
  for (let places = 0; places <= 5; places++) if (Math.abs(step * 10 ** places - Math.round(step * 10 ** places)) < 1e-7) return places;
  return 5;
}
function gridValues(axis: Axis, step: number): number[] {
  const count = Math.round((axis.max - axis.min) / step);
  return Array.from({ length: count + 1 }, (_, index) => Number((axis.min + index * step).toPrecision(12)));
}
const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

export function GraphFigure({ figure, title }: { figure: Figure; title: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const clipId = `${uid}clip`, hatchId = `${uid}hatch`;
  const { x: xAxis, y: yAxis } = figure;
  const sx = (value: number) => round(ML + ((value - xAxis.min) / (xAxis.max - xAxis.min)) * PW);
  const sy = (value: number) => round(MT + PH - ((value - yAxis.min) / (yAxis.max - yAxis.min)) * PH);
  const at = (point: Point) => `${sx(point.x)} ${sy(point.y)}`;
  const path = (points: Point[]) => points.map((point, index) => `${index === 0 ? "M" : "L"}${at(point)}`).join(" ");
  const xTitle = axisTitle(xAxis), yTitle = axisTitle(yAxis);
  const xTitleSize = Math.min(14, Math.floor(PW / (xTitle.length * 0.6))), yTitleSize = Math.min(14, Math.floor(PH / (yTitle.length * 0.6)));
  const xDecimals = decimalsFor(xAxis.major), yDecimals = decimalsFor(yAxis.major);

  const shades = figure.overlays.filter((item): item is Extract<Overlay, { kind: "shade" }> => item.kind === "shade");
  const others = figure.overlays.filter((item) => item.kind !== "shade");
  const tables = figureTables(figure);
  const legend = legendItems(figure);

  return <figure className={styles.figure}>
    <svg className={styles.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${uid}t ${uid}d`} focusable="false">
      <title id={`${uid}t`}>{title}</title>
      <desc id={`${uid}d`}>{figure.caption}</desc>
      <defs>
        <clipPath id={clipId}><rect x={ML} y={MT} width={PW} height={PH} /></clipPath>
        <pattern id={hatchId} patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" className={styles.hatchLine} /></pattern>
      </defs>
      <rect className={styles.plotBg} x={ML} y={MT} width={PW} height={PH} />
      {gridValues(xAxis, xAxis.minor).map((value) => <line key={`xm${value}`} className={styles.gridMinor} x1={sx(value)} x2={sx(value)} y1={MT} y2={MT + PH} />)}
      {gridValues(yAxis, yAxis.minor).map((value) => <line key={`ym${value}`} className={styles.gridMinor} x1={ML} x2={ML + PW} y1={sy(value)} y2={sy(value)} />)}
      {gridValues(xAxis, xAxis.major).map((value) => <line key={`xM${value}`} className={styles.gridMajor} x1={sx(value)} x2={sx(value)} y1={MT} y2={MT + PH} />)}
      {gridValues(yAxis, yAxis.major).map((value) => <line key={`yM${value}`} className={styles.gridMajor} x1={ML} x2={ML + PW} y1={sy(value)} y2={sy(value)} />)}

      <g clipPath={`url(#${clipId})`}>
        {shades.map((shade, index) => <g key={`s${index}`}><polygon className={styles.shadeTint} points={shade.points.map(at).join(" ")} /><polygon className={styles.shadeFill} fill={`url(#${hatchId})`} points={shade.points.map(at).join(" ")} /></g>)}
        {others.map((item, index) => {
          if (item.kind === "guide") return item.axis === "x"
            ? <line key={`g${index}`} className={styles.guide} x1={sx(item.at)} x2={sx(item.at)} y1={MT} y2={MT + PH} />
            : <line key={`g${index}`} className={styles.guide} x1={ML} x2={ML + PW} y1={sy(item.at)} y2={sy(item.at)} />;
          if (item.kind === "segment") return <g key={`h${index}`}><path className={styles.highlight} d={path([item.from, item.to])} /><circle className={styles.highlightEnd} cx={sx(item.from.x)} cy={sy(item.from.y)} r="4.5" /><circle className={styles.highlightEnd} cx={sx(item.to.x)} cy={sy(item.to.y)} r="4.5" /></g>;
          return null;
        })}
        {figure.series.map((series, index) => series.style === "line"
          ? <path key={`l${index}`} className={cx(styles.curve, index > 0 && styles.curveSecond)} d={path(series.points)} />
          : <g key={`p${index}`}>{series.points.map((point, i) => <circle key={i} className={styles.dot} cx={sx(point.x)} cy={sy(point.y)} r="4.2" />)}</g>)}
        {others.map((item, index) => {
          if (item.kind === "tangent") return <g key={`t${index}`}><path className={styles.tangent} d={path([item.from, item.to])} /><circle className={styles.touch} cx={sx(item.at.x)} cy={sy(item.at.y)} r="4.5" /></g>;
          if (item.kind === "chord") return <path key={`c${index}`} className={styles.chord} d={path([item.from, item.to])} />;
          if (item.kind === "candidate") return <path key={`k${index}`} className={cx(styles.candidateLine, item.name === "B" && styles.candidateB, item.name === "C" && styles.candidateC)} d={path([item.from, item.to])} />;
          return null;
        })}
      </g>

      {figure.letters && figure.series[0]?.points.map((point, index) => <text key={`n${index}`} className={styles.letterText} x={sx(point.x)} y={sy(point.y) - 9} textAnchor="middle">{String.fromCharCode(65 + index)}</text>)}
      {others.map((item, index) => {
        if (item.kind === "candidate") return <g key={`kl${index}`}><rect className={styles.tagBox} x={sx(item.labelAt.x) - 10} y={sy(item.labelAt.y) - 24} width="20" height="19" rx="5" /><text className={styles.tagText} x={sx(item.labelAt.x)} y={sy(item.labelAt.y) - 10} textAnchor="middle">{item.name}</text></g>;
        if (item.kind === "tag") { const width = item.text.length * 8 + 12; return <g key={`tg${index}`}><rect className={styles.tagBox} x={sx(item.at.x) - width / 2} y={sy(item.at.y) - 11} width={width} height="19" rx="5" /><text className={styles.tagText} x={sx(item.at.x)} y={sy(item.at.y) + 3} textAnchor="middle">{item.text}</text></g>; }
        if (item.kind === "guide" && item.label) return item.axis === "x"
          ? <text key={`gl${index}`} className={styles.guideText} x={sx(item.at) + 4} y={MT + 13}>{item.label}</text>
          : <text key={`gl${index}`} className={styles.guideText} x={ML + 8} y={sy(item.at) - 6}>{item.label}</text>;
        return null;
      })}

      <path className={styles.axisLine} d={`M${ML} ${MT} V${MT + PH} H${ML + PW}`} />
      {gridValues(xAxis, xAxis.major).map((value) => <text key={`xt${value}`} className={styles.tick} x={sx(value)} y={MT + PH + 17} textAnchor="middle">{value.toFixed(xDecimals)}</text>)}
      {gridValues(yAxis, yAxis.major).map((value) => <text key={`yt${value}`} className={styles.tick} x={ML - 8} y={sy(value) + 4} textAnchor="end">{value.toFixed(yDecimals)}</text>)}
      <text className={styles.axisTitle} fontSize={xTitleSize} x={ML + PW / 2} y={H - 12} textAnchor="middle">{xTitle}</text>
      <text className={styles.axisTitle} fontSize={yTitleSize} transform={`translate(15 ${MT + PH / 2}) rotate(-90)`} textAnchor="middle">{yTitle}</text>
    </svg>

    {legend.length > 0 && <ul className={styles.legend} aria-label="What the marks on the graph mean">{legend.map((item) => <li key={item.text}>{item.swatch}<span>{item.text}</span></li>)}</ul>}

    <details className={styles.details}>
      <summary>Show the plotted values as a table</summary>
      <p className={styles.muted}>The same graph as numbers, for anyone who cannot use the picture. Read values from the graph where you can: this is the data it is drawn from{tables.some((table) => table.rows.length >= 13) ? ", shown at about a dozen evenly spaced points" : ""}.</p>
      {tables.map((table, index) => <div key={index} className={styles.tableWrap}>
        <table className={styles.table}>
          <caption>{table.name ?? "Plotted values"}</caption>
          <thead><tr>{figure.letters && table.rows.length === figure.series[index].points.length && <th scope="col">Point</th>}<th scope="col">{table.headers[0]}</th><th scope="col">{table.headers[1]}</th></tr></thead>
          <tbody>{table.rows.map((row, i) => <tr key={i}>{figure.letters && table.rows.length === figure.series[index].points.length && <th scope="row">{String.fromCharCode(65 + i)}</th>}<td>{row[0]}</td><td>{row[1]}</td></tr>)}</tbody>
        </table>
      </div>)}
    </details>
  </figure>;
}

function legendItems(figure: Figure): { text: string; swatch: ReactNode }[] {
  const kinds = new Set(figure.overlays.map((item) => item.kind));
  const items: { text: string; swatch: ReactNode }[] = [];
  const line = (className: string) => <svg width="34" height="12" viewBox="0 0 34 12" aria-hidden="true" focusable="false"><path className={className} d="M3 6 H31" /></svg>;
  if (kinds.has("segment")) items.push({ text: "Thick pale line: the part of the graph the question is about", swatch: line(styles.highlight) });
  if (kinds.has("shade")) items.push({ text: "Hatched area: the area the question is about", swatch: <svg width="34" height="14" viewBox="0 0 34 14" aria-hidden="true" focusable="false"><rect x="1" y="1" width="32" height="12" className={styles.shadeFill} fill="none" /><path className={styles.hatchLine} d="M4 13 L14 1 M12 13 L22 1 M20 13 L30 1 M26 13 L33 4" /></svg> });
  if (kinds.has("tangent")) items.push({ text: "Dashed line: the tangent, touching the curve at the dot", swatch: line(styles.tangent) });
  if (kinds.has("chord")) items.push({ text: "Dotted line: the straight line joining the two readings", swatch: line(styles.chord) });
  if (kinds.has("guide")) items.push({ text: "Dashed grey line: a guide, labelled on the graph", swatch: line(styles.guide) });
  if (kinds.has("candidate")) items.push({ text: "Lines A, B and C are the lines to choose from", swatch: line(styles.candidateLine) });
  if (figure.series.length > 1 && figure.series.every((series) => series.name)) {
    figure.series.forEach((series, index) => items.push({ text: `Curve ${series.name}${index > 0 ? " (dashed)" : " (solid)"}`, swatch: line(cx(styles.curve, index > 0 && styles.curveSecond)) }));
  }
  return items;
}
