'use client'

import { useId, useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { F7ArrowDown, F7ArrowUp } from '../icons'
import { compactNumber, lerpColor, niceScale, scaleFraction } from './scale'
import { tintVar, type Tint } from './tint'
import './charts.css'


/** The element's size, kept current with a ResizeObserver. Returns a callback ref and the size. */
export function useBoxSize<T extends HTMLElement>(): [(node: T | null) => void, { width: number; height: number }] {
  // A callback ref: a box that mounts later (after its data loads) is measured too.
  const [el, ref] = useState<T | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    if (!el) return
    const read = () => setSize((prev) => (prev.width === el.clientWidth && prev.height === el.clientHeight ? prev : { width: el.clientWidth, height: el.clientHeight }))
    const ro = new ResizeObserver(read)
    ro.observe(el)
    read()
    return () => ro.disconnect()
  }, [el])
  return [ref, size]
}

let measureCtx: CanvasRenderingContext2D | null = null
/** Width of [text] at [px] in the page font. */
export function textWidth(text: string, px: number, weight = 400): number {
  measureCtx ??= document.createElement('canvas').getContext('2d')
  if (!measureCtx) return text.length * px * 0.6
  measureCtx.font = `${weight} ${px}px ${getComputedStyle(document.body).fontFamily}`
  return measureCtx.measureText(text).width
}


/** Which way a change is good for. */
export type DeltaTone = 'positive' | 'negative' | 'neutral'

export interface DeltaChipProps {
  /** The change as text ("12%", "3 pt"). */
  text: string
  /** Which way the change is good for. Default `neutral`. */
  tone?: DeltaTone
  /** Shows an up (true) or down (false) arrow; omit for none. */
  up?: boolean
}

/** A change against the comparison period: "▲ 12%" in a soft chip, green when good, red when bad, grey when flat. */
export function DeltaChip({ text, tone = 'neutral', up }: DeltaChipProps) {
  return (
    <span className="lab-chart-delta" data-tone={tone}>
      {up === undefined ? null : up ? <F7ArrowUp size={11} /> : <F7ArrowDown size={11} />}
      {/* auto: a figure ("12%", "3 pt") has no strong letter and stays LTR; a sentence with counts ("6 منخفض · 2 نفد") reads in Arabic order */}
      <span dir="auto">{text}</span>
    </span>
  )
}

export interface SegmentMeterProps {
  /** Decided share, 0 to 1. */
  decided: number
  /** Still-open share, 0 to 1, drawn hatched after the decided part. */
  pending: number
  /** Bar height in px. Default 4. */
  height?: number
}

/** A two-part bar: the decided share solid, the still-open share hatched. */
export function SegmentMeter({ decided, pending, height = 4 }: SegmentMeterProps) {
  const d = Math.min(Math.max(decided, 0), 1)
  const p = Math.min(Math.max(pending, 0), 1)
  const pendEnd = Math.min(1, d + p)
  return (
    <div className="lab-chart-meter" style={{ height }}>
      <span className="lab-chart-meter-decided" style={{ width: `${d * 100}%` }} />
      <span className="lab-chart-meter-pending" style={{ insetInlineStart: `${d * 100}%`, width: `${(pendEnd - d) * 100}%` }} />
    </div>
  )
}

export interface SparklineProps {
  /** The series, oldest first (it follows the reading direction). */
  values: number[]
  /** A comparison series drawn dashed behind the line. */
  compare?: number[] | null
  /** Line color, any CSS color. Default `var(--chart-accent, var(--lab-ink))`. */
  color?: string
  /** Height in px. Default 28. */
  height?: number
}

/** A small trend line, latest value at the reading end; `compare` draws dashed behind it. */
export function Sparkline({ values, compare, color, height = 28 }: SparklineProps) {
  const { dir } = useI18n()
  const gradientId = `spark${useId().replace(/:/g, '')}`
  const [ref, { width }] = useBoxSize<HTMLDivElement>()
  const all = [...values, ...(compare ?? [])]
  let lines: ReactNode = null
  if (values.length >= 2 && width > 0) {
    const max = Math.max(...all)
    const top = max <= 0 ? 1 : max
    const path = (v: number[]) =>
      v
        .map((value, i) => {
          const t = i / (v.length - 1)
          const x = (dir === 'rtl' ? 1 - t : t) * width
          const y = height - 2 - (value / top) * (height - 4)
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`
        })
        .join(' ')
    const stroke = color ?? 'var(--chart-accent, var(--lab-ink))'
    const line = path(values)
    // The area under the line fades out downwards, in the line's colour.
    const startX = dir === 'rtl' ? width : 0
    const endX = dir === 'rtl' ? 0 : width
    lines = (
      <>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: stroke, stopOpacity: 0.28 }} />
            <stop offset="1" style={{ stopColor: stroke, stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <path d={`${line} L${endX} ${height} L${startX} ${height} Z`} fill={`url(#${gradientId})`} stroke="none" />
        {compare && compare.length >= 2 ? <path d={path(compare)} className="lab-chart-spark-compare" /> : null}
        <path d={line} className="lab-chart-spark-line" style={{ stroke }} />
      </>
    )
  }
  return (
    <div ref={ref} style={{ height }}>
      <svg width={width} height={height} aria-hidden className="lab-chart-svg">
        {lines}
      </svg>
    </div>
  )
}

export interface StatTileProps {
  /** The metric name. */
  label: string
  /** A small badge before the label, tinted with the tile's `--chart-accent`. */
  icon?: ReactNode
  /** This figure's own `--chart-accent` (its badge and chart), any CSS color. */
  hue?: string
  /** A content tint for `--chart-accent`; wins over `hue`. */
  tint?: Tint
  /** The figure, already formatted. */
  value: string
  /** Usually a `DeltaChip`, shown beside the figure. */
  delta?: ReactNode
  /** A `Sparkline` or any chart under the figure. */
  chart?: ReactNode
  /** Muted text under the chart, two lines at most. */
  footer?: string | null
  /** Makes the tile a button. */
  onTap?: () => void
  /** Outlines the tile. */
  selected?: boolean
  /** Draws the tile's own surface. Default true. */
  framed?: boolean
}

/**
 * A metric: label, big figure, a DeltaChip, then an optional chart and a muted footer. `framed` false drops the
 * tile's own surface, for tiles sharing one surface split by FadedRules.
 */
export function StatTile({
  label,
  icon,
  hue,
  tint,
  value,
  delta,
  chart,
  footer,
  onTap,
  selected = false,
  framed = true,
}: StatTileProps) {
  const body = (
    <>
      {icon ? (
        <span className="lab-chart-stat-head">
          <span className="lab-chart-stat-icon">{icon}</span>
          <span className="lab-chart-stat-label">{label}</span>
        </span>
      ) : (
        <span className="lab-chart-stat-label">{label}</span>
      )}
      <span className="lab-chart-stat-row">
        <span className="lab-chart-stat-value">{value}</span>
        {delta}
      </span>
      {chart}
      {footer ? <span className="lab-chart-stat-footer">{footer}</span> : null}
    </>
  )
  const cls = ['lab-chart-stat', framed && 'lab-chart-stat-framed', selected && 'lab-chart-stat-selected'].filter(Boolean).join(' ')
  const accent = tint ? tintVar(tint) : hue
  const style = accent ? ({ '--chart-accent': accent } as CSSProperties) : undefined
  if (onTap)
    return (
      <button type="button" className={`${cls} lab-chart-tappable`} style={style} aria-label={`${label} ${value}`} onClick={onTap}>
        {body}
      </button>
    )
  return (
    <div className={cls} style={style} aria-label={`${label} ${value}`}>
      {body}
    </div>
  )
}

export interface RankedRowProps {
  /** The item name. */
  label: string
  /** The count, already formatted. */
  value: string
  /** Share of the track filled, 0 to 1. */
  fraction: number
  /** A rate shown after the count ("62%"). */
  rate?: string | null
  /** Colors the rate as bad. */
  rateBad?: boolean
  /** Fills the bar solid instead of soft. */
  emphasis?: boolean
  /** Makes the row a button. */
  onTap?: () => void
}

/** One line of a ranked list: name, a bar for the share, the count and an optional rate flagged when bad. */
export function RankedRow({
  label,
  value,
  fraction,
  rate,
  rateBad = false,
  emphasis = false,
  onTap,
}: RankedRowProps) {
  const f = Math.min(Math.max(fraction, 0), 1)
  return (
    <div className={`lab-chart-ranked ${onTap ? 'lab-chart-tappable' : ''}`} onClick={onTap} role={onTap ? 'button' : undefined} tabIndex={onTap ? 0 : undefined} onKeyDown={onTap ? (e) => e.key === 'Enter' && onTap() : undefined}>
      <span className="lab-chart-ranked-label">{label}</span>
      <span className="lab-chart-ranked-track">{f > 0 ? <span className="lab-chart-ranked-fill" data-emphasis={emphasis || undefined} style={{ width: `${f * 100}%` }} /> : null}</span>
      <span className="lab-chart-ranked-value" dir="ltr">
        {value}
      </span>
      {rate == null ? null : (
        <span className="lab-chart-ranked-rate" data-bad={rateBad || undefined} dir="ltr">
          {rate}
        </span>
      )}
    </div>
  )
}

export interface ChartLegendProps {
  /** Entries as `[label, color, dashed]`. */
  items: [string, string, boolean][]
}

/** A color key for chart series. */
export function ChartLegend({ items }: ChartLegendProps) {
  return (
    <div className="lab-chart-legend">
      {items.map(([label, color, dashed]) => (
        <span key={label} className="lab-chart-legend-item">
          <span className="lab-chart-legend-swatch" style={dashed ? { border: `1px solid ${color}` } : { background: color }} />
          {label}
        </span>
      ))}
    </div>
  )
}

export interface FadedRuleProps {
  /** `vertical` stretches to its row's height. Default `vertical`. */
  axis?: 'vertical' | 'horizontal'
  /** Margin at both ends in px. */
  inset?: number
}

/** A hairline in the line colour fading toward both ends; vertical rules stretch to their row's height. */
export function FadedRule({ axis = 'vertical', inset = 0 }: FadedRuleProps) {
  return <span className={axis === 'vertical' ? 'lab-chart-rule-v' : 'lab-chart-rule-h'} style={axis === 'vertical' ? { marginBlock: inset } : { marginInline: inset }} aria-hidden />
}

/** One part of a ProportionBar or DonutChart. */
export type ProportionPart = { label: string; value: number; color: string }

export interface ProportionBarProps {
  /** The segments, in reading order. */
  parts: ProportionPart[]
  /** Bar height in px. Default 10. */
  height?: number
  /** Index of the part to keep; the others fade. */
  selected?: number | null
  /** Called with the tapped part index. */
  onTap?: (index: number) => void
  /** Accessible name; defaults to the parts listed. */
  semanticLabel?: string
}

/** Shares of a whole as one rounded bar of segments in reading order, 2px apart; a tap reports the part index. */
export function ProportionBar({
  parts,
  height = 10,
  selected,
  onTap,
  semanticLabel,
}: ProportionBarProps) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0)
  if (total <= 0) return <div className="lab-chart-proportion-empty" style={{ height, borderRadius: height / 2 }} />
  const shown = parts.map((_, i) => i).filter((i) => parts[i].value > 0)
  return (
    <div className="lab-chart-proportion" style={{ height, borderRadius: height / 2 }} aria-label={semanticLabel ?? shown.map((i) => `${parts[i].label} ${Math.round(parts[i].value)}`).join(', ')} role="img">
      {shown.map((i) => (
        <span
          key={i}
          className={`lab-chart-proportion-part ${onTap ? 'lab-chart-tappable' : ''}`}
          // Thin parts stay visible.
          style={{ flexGrow: Math.max(1, Math.round((parts[i].value / total) * 1000)), background: parts[i].color, opacity: selected != null && selected !== i ? 0.35 : 1 }}
          onClick={onTap ? () => onTap(i) : undefined}
        />
      ))}
    </div>
  )
}


/** One stacked layer of a BarChart (bottom first). */
export type BarSeries = { label: string; values: number[]; color: string }
/** A line drawn over the bars, e.g. the comparison period (dashed). */
export type LineSeries = { label: string; values: number[]; color: string; dashed?: boolean }

const LABEL = 11
const AXIS_GAP = 8
const BOTTOM = 20
const TOP = 8

export interface BarChartProps {
  /** One label per bucket (days, hours). */
  labels: string[]
  /** Stacked layers, bottom first. */
  bars?: BarSeries[]
  /** Lines drawn over the bars. */
  lines?: LineSeries[]
  /** Chart height in px. Default 200. */
  height?: number
  /** Formats axis values. Default `compactNumber`. */
  formatValue?: (v: number) => string
  /** The selected bucket; the others fade. Overrides hover. */
  selected?: number | null
  /** Called with the tapped bucket, or null to clear. */
  onSelect?: (index: number | null) => void
  /** Accessible name of the chart. */
  semanticLabel?: string
}

/**
 * Stacked bars over time with optional lines: the kit's daily chart. Time follows the reading direction, the value axis
 * sits on the start edge with round ticks (whole ones when every value is whole); tap or hover selects a bucket and the
 * others fade.
 */
export function BarChart({
  labels,
  bars = [],
  lines = [],
  height = 200,
  formatValue = compactNumber,
  selected,
  onSelect,
  semanticLabel,
}: BarChartProps) {
  const { dir } = useI18n()
  const rtl = dir === 'rtl'
  const [ref, { width }] = useBoxSize<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const active = selected ?? hover
  const n = labels.length

  let max = 0
  const whole = [...bars, ...lines].every((s) => s.values.every(Number.isInteger))
  for (let i = 0; i < n; i++) {
    let stack = 0
    for (const b of bars) stack += b.values[i] ?? 0
    max = Math.max(max, stack)
    for (const l of lines) if (i < l.values.length) max = Math.max(max, l.values[i])
  }
  const scale = niceScale(max * 1.04, 4, whole)
  const axisWidth = scale.ticks.reduce((w, t) => Math.max(w, textWidth(formatValue(t), LABEL)), 0)
  const plot = { left: axisWidth + AXIS_GAP, top: TOP, right: width, bottom: height - BOTTOM }
  const plotW = plot.right - plot.left
  const plotH = plot.bottom - plot.top
  const slot = n === 0 ? plotW : plotW / n
  const widest = labels.reduce((w, l) => Math.max(w, textWidth(l, LABEL)), 0)
  const every = slot <= 0 ? 1 : Math.max(1, Math.ceil((widest + 10) / slot))
  const X = (startX: number) => (rtl ? width - startX : startX)
  const Y = (v: number) => plot.bottom - scaleFraction(scale, v) * plotH

  const indexAt = (clientX: number, el: Element) => {
    if (n === 0) return null
    const local = clientX - el.getBoundingClientRect().left
    const dx = rtl ? width - local : local
    const i = Math.floor((dx - plot.left) / slot)
    return i >= 0 && i < n ? i : null
  }

  const barWidth = Math.min(slot * 0.64, 28)
  const content: ReactNode[] = []
  if (width > 0) {
    scale.ticks.forEach((t) => {
      const y = Y(t)
      const label = formatValue(t)
      content.push(<line key={`g${t}`} x1={X(plot.left)} x2={X(plot.right)} y1={y} y2={y} className={t === 0 ? 'lab-chart-grid-solid' : 'lab-chart-grid-dashed'} />)
      content.push(
        <text key={`t${t}`} x={rtl ? width - axisWidth : axisWidth} y={y} textAnchor={rtl ? 'start' : 'end'} dominantBaseline="middle" className="lab-chart-axis-text">
          {label}
        </text>,
      )
    })
    for (let i = 0; i < n; i++) {
      const cx = plot.left + (i + 0.5) * slot
      const faded = active != null && active !== i
      let base = 0
      bars.forEach((b, bi) => {
        const v = b.values[i] ?? 0
        if (v <= 0) return
        const y0 = Y(base)
        const y1 = Y(base + v)
        base += v
        const a = X(cx - barWidth / 2)
        const c = X(cx + barWidth / 2)
        content.push(<rect key={`b${i}-${bi}`} x={Math.min(a, c)} y={y1} width={Math.abs(c - a)} height={Math.max(0, y0 - 0.5 - y1)} rx={2} style={{ fill: b.color, fillOpacity: faded ? 0.35 : 1 }} />)
      })
      if (i % every === 0 || i === active) {
        const tw = textWidth(labels[i], LABEL, i === active ? 600 : 400)
        const x = Math.min(Math.max(X(cx) - tw / 2, 0), width - tw)
        content.push(
          <text key={`x${i}`} x={x} y={plot.bottom + 5} dominantBaseline="hanging" className={i === active ? 'lab-chart-axis-text-active' : 'lab-chart-axis-text'}>
            {labels[i]}
          </text>,
        )
      }
    }
    lines.forEach((line, li) => {
      const pts = line.values.slice(0, n).map((v, i) => `${X(plot.left + (i + 0.5) * slot).toFixed(2)},${Y(v).toFixed(2)}`)
      if (pts.length < 2) return
      content.push(<polyline key={`l${li}`} points={pts.join(' ')} className={line.dashed ? 'lab-chart-line-dashed' : 'lab-chart-line'} style={{ stroke: line.color }} />)
    })
  }

  return (
    <div ref={ref} style={{ height }} aria-label={semanticLabel} role="img">
      <svg
        width={width}
        height={height}
        className="lab-chart-svg"
        onPointerMove={(e) => {
          const i = indexAt(e.clientX, e.currentTarget)
          if (i !== hover) setHover(i)
        }}
        onPointerLeave={() => setHover(null)}
        onClick={
          onSelect
            ? (e) => {
                const i = indexAt(e.clientX, e.currentTarget)
                onSelect(i === selected ? null : i)
              }
            : undefined
        }
      >
        {content}
      </svg>
    </div>
  )
}


export interface DonutChartProps {
  /** The segments, clockwise from the top. */
  parts: ProportionPart[]
  /** Large text in the middle. */
  centerValue?: string
  /** Caption under the center value. */
  centerLabel?: string
  /** Ring thickness in px. Default 14. */
  thickness?: number
  /** Index of the part to keep; the others fade. */
  selected?: number | null
  /** Accessible name; defaults to the parts listed. */
  semanticLabel?: string
  /** The ring's side in px. */
  size: number
}

/** Shares of a whole as a ring, clockwise from the top, with an optional value and caption in the middle. */
export function DonutChart({
  parts,
  centerValue,
  centerLabel,
  thickness = 14,
  selected,
  semanticLabel,
  size,
}: DonutChartProps) {
  const r = (size - thickness) / 2
  const c = size / 2
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0)
  const arcs: ReactNode[] = []
  if (total > 0 && r > 0) {
    // A small gap between parts, in radians at this radius.
    const gap = parts.filter((p) => p.value > 0).length > 1 ? 3 / r : 0
    let start = -Math.PI / 2
    parts.forEach((p, i) => {
      const v = Math.max(0, p.value)
      if (v === 0) return
      const sweep = (v / total) * Math.PI * 2
      const a0 = start + gap / 2
      const a1 = a0 + Math.max(0.001, sweep - gap)
      const large = a1 - a0 > Math.PI ? 1 : 0
      const d = `M${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${c + r * Math.cos(a1)} ${c + r * Math.sin(a1)}`
      arcs.push(<path key={i} d={d} style={{ stroke: p.color, strokeWidth: thickness, strokeOpacity: selected != null && selected !== i ? 0.35 : 1 }} className="lab-chart-donut-arc" />)
      start += sweep
    })
  }
  return (
    <div className="lab-chart-donut" style={{ width: size, height: size }} role="img" aria-label={semanticLabel ?? parts.map((p) => `${p.label} ${Math.round(p.value)}`).join(', ')}>
      <svg width={size} height={size} className="lab-chart-svg" aria-hidden>
        {r > 0 ? <circle cx={c} cy={c} r={r} className="lab-chart-donut-track" style={{ strokeWidth: thickness }} /> : null}
        {arcs}
      </svg>
      <span className="lab-chart-donut-center" style={{ padding: thickness + 6 }}>
        {centerValue ? <span className="lab-chart-donut-value">{centerValue}</span> : null}
        {centerLabel ? <span className="lab-chart-donut-label">{centerLabel}</span> : null}
      </span>
    </div>
  )
}

export interface HeatmapProps {
  /** `values[row][column]`; columns run in reading order. */
  values: number[][]
  /** One label per row. */
  rowLabels: string[]
  /** The color of the strongest cell, any CSS color. */
  color: string
  /** Labels by column index. */
  columnLabels?: Record<number, string>
  /** Gap between cells in px. Default 2. */
  cellGap?: number
  /** Cell height in px. Default follows the cell width. */
  rowHeight?: number
  /** Accessible name of the chart. */
  semanticLabel?: string
}

/**
 * A grid of values shaded from the track colour to [color] (`values[row][column]`); columns run in reading order.
 */
export function Heatmap({
  values,
  rowLabels,
  color,
  columnLabels = {},
  cellGap = 2,
  rowHeight,
  semanticLabel,
}: HeatmapProps) {
  const [ref, { width }] = useBoxSize<HTMLDivElement>()
  const columns = values.length === 0 ? 0 : values[0].length
  const max = values.flat().reduce((a, v) => Math.max(a, v), 0)
  // Row labels take their widest width; cells share the rest.
  const labelWidth = rowLabels.reduce((w, l) => Math.max(w, textWidth(l, 11)), 0) + 8
  const grid = Math.max(0, width - labelWidth)
  const cell = columns === 0 ? 0 : (grid - cellGap * (columns - 1)) / columns
  const rh = rowHeight ?? Math.max(8, Math.min(cell, 18))
  const shade = (v: number) => {
    if (v <= 0) return 'var(--lab-surface-soft)'
    const t = max <= 0 ? 0 : (v / max) ** 0.75
    return lerpColor('var(--lab-surface-soft)', color, 0.15 + 0.85 * t)
  }
  return (
    <div ref={ref} className="lab-chart-heatmap" style={{ gap: cellGap }} aria-label={semanticLabel} role="img">
      {width > 0
        ? values.map((row, r) => (
            <div key={r} className="lab-chart-heat-row">
              <span className="lab-chart-heat-label" style={{ width: labelWidth }}>
                {rowLabels[r] ?? ''}
              </span>
              {row.map((v, col) => (
                <span key={col} className="lab-chart-heat-cell" style={{ width: Math.max(0, cell), height: rh, marginInlineStart: col > 0 ? cellGap : 0, background: shade(v) }} />
              ))}
            </div>
          ))
        : null}
      {width > 0 && Object.keys(columnLabels).length > 0 ? (
        <div className="lab-chart-heat-columns">
          {Object.entries(columnLabels).map(([col, text]) => (
            <span key={col} className="lab-chart-heat-label" style={{ insetInlineStart: labelWidth + Number(col) * (cell + cellGap) }}>
              {text}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
