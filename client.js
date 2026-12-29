// SPDX-License-Identifier: LicenseRef-MITNC-1.1
// Rights-Reserved: TDM reserved under EU 2019/790 Art. 4(3), subject to LICENSE

/**
 * Browser half of dsh-server-temperature.
 *
 * A compact, collapsible card is anchored to the right edge of the Web page
 * through the additive `shell.overlay` seat. It never takes the bottom layout
 * seat, so the chat composer stays clear and the Inspector panel is untouched.
 */

window.__ModuleLoader__.load({
  id: 'dsh-server-temperature',
  factory(require) {
    const React = require('react');
    const { useEffect, useId, useMemo, useRef, useState } = React;
    const h = React.createElement;

    const NS = 'dshServerTemp';
    const ROUTE = '/dsh-server-temperature/data';
    const COLLAPSED_KEY = 'dsh-server-temperature.collapsed.v2';
    const CHART_WIDTH = 240;
    const CHART_HEIGHT = 58;
    const MIN_CHART_SPAN = 5;

    const zh = {
      title: '服务器温度',
      live: '实时',
      reading: '读取中…',
      failed: '读取失败',
      noSensor: '未找到温度传感器',
      sensorCount: '{count} 个测点',
      peak: '最高 {name}',
      chartLabel: '最近 {minutes} 分钟',
      chartAlt: '服务器最近 {minutes} 分钟的温度曲线，当前 {temp}°C',
      collapse: '收起温度卡片',
      expand: '展开温度卡片',
      miniLabel: '服务器温度 {temp}°C，{status}。{action}',
      sensorAcpitz: 'ACPI 热区',
      sensorNvme: 'NVMe 硬盘',
      sensorMlx5: 'Mellanox 网卡',
      sensorWifi: '无线网卡',
      sensorCoretemp: 'CPU 封装',
      sensorAmd: 'CPU（AMD）',
      sensorCpuPackage: 'CPU 封装',
      sensorCpuZone: 'CPU 热区',
      sensorSoc: 'SoC 热区',
    };

    const en = {
      title: 'Server temperature',
      live: 'Live',
      reading: 'Reading…',
      failed: 'Read failed',
      noSensor: 'No temperature sensor found',
      sensorCount: '{count} readings',
      peak: 'Hottest {name}',
      chartLabel: 'Last {minutes} min',
      chartAlt: 'Server temperature over the last {minutes} minutes, currently {temp}°C',
      collapse: 'Collapse temperature card',
      expand: 'Expand temperature card',
      miniLabel: 'Server temperature {temp}°C, {status}. {action}',
      sensorAcpitz: 'ACPI thermal zone',
      sensorNvme: 'NVMe drive',
      sensorMlx5: 'Mellanox NIC',
      sensorWifi: 'Wireless NIC',
      sensorCoretemp: 'CPU package',
      sensorAmd: 'CPU (AMD)',
      sensorCpuPackage: 'CPU package',
      sensorCpuZone: 'CPU thermal zone',
      sensorSoc: 'SoC thermal zone',
    };

    const STYLES = `
.dshst-root {
  box-sizing: border-box;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.3;
  -webkit-font-smoothing: antialiased;
  text-align: left;
}
.dshst-root *, .dshst-root *::before, .dshst-root *::after { box-sizing: border-box; }
.dshst-root--side {
  position: absolute;
  top: clamp(56px, 10vh, 112px);
  right: 12px;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 232px;
  max-width: calc(100vw - 24px);
  padding: 12px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 16px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 94%, transparent);
  box-shadow: 0 10px 30px var(--dsw-alias-bg-mask-2);
  backdrop-filter: blur(14px);
  pointer-events: auto;
}
.dshst-root--side[data-collapsed] {
  width: 68px;
  padding: 0;
  border-radius: 16px;
}
.dshst-head {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
.dshst-glyph {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
}
.dshst-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.dshst-title {
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dshst-subline {
  overflow: hidden;
  color: var(--dsw-alias-label-caption);
  font-size: 11px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dshst-toggle {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dshst-toggle:hover {
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
}
.dshst-toggle:focus-visible {
  outline: 2px solid var(--dsw-alias-border-selected);
  outline-offset: 1px;
}
.dshst-reading {
  display: flex;
  align-items: baseline;
  gap: 3px;
  margin-top: -2px;
  white-space: nowrap;
}
.dshst-temp {
  font-size: 32px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.04em;
}
.dshst-unit {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.dshst-chart {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.dshst-chart-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--dsw-alias-label-caption);
  font-size: 11px;
  line-height: 1;
}
.dshst-live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--dsw-alias-label-tertiary);
  white-space: nowrap;
}
.dshst-live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-success-primary);
  animation: dshst-pulse 2s ease-in-out infinite;
}
.dshst-root[data-stale] .dshst-live { color: var(--dsw-alias-state-error-primary); }
.dshst-root[data-stale] .dshst-live-dot {
  background: var(--dsw-alias-state-error-primary);
  animation: none;
}
.dshst-root[data-stale] .dshst-mini-glyph {
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);
}
.dshst-root[data-stale] .dshst-mini-temp { color: var(--dsw-alias-state-error-primary); }
.dshst-plot {
  position: relative;
  height: ${CHART_HEIGHT}px;
  min-height: ${CHART_HEIGHT}px;
}
.dshst-plot svg {
  display: block;
  width: 100%;
  height: ${CHART_HEIGHT}px;
  overflow: visible;
}
.dshst-grid {
  stroke: var(--dsw-alias-border-l1);
  stroke-width: 0.5;
  stroke-dasharray: 2 3;
  vector-effect: non-scaling-stroke;
}
.dshst-line {
  fill: none;
  stroke: var(--dsw-alias-chart-messages);
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.dshst-point {
  position: absolute;
  left: 100%;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dsw-alias-chart-messages);
  transform: translate(-50%, -50%);
}
.dshst-point::after {
  position: absolute;
  inset: -2px;
  border: 1px solid var(--dsw-alias-chart-messages);
  border-radius: 50%;
  content: '';
  animation: dshst-ring 2.2s ease-out infinite;
}
.dshst-empty {
  display: grid;
  place-items: center;
  height: ${CHART_HEIGHT}px;
  border-top: 0.5px dashed var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-caption);
  font-size: 11px;
}
.dshst-peak {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-caption);
  font-size: 11px;
  white-space: nowrap;
}
.dshst-peak span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.dshst-peak strong {
  flex: none;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.dshst-mini {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: 100%;
  padding: 10px 5px 8px;
  border: 0;
  border-radius: inherit;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.dshst-mini:hover { background: var(--dsw-alias-bg-layer-2); }
.dshst-mini:focus-visible {
  outline: 2px solid var(--dsw-alias-border-selected);
  outline-offset: -2px;
}
.dshst-mini-glyph {
  position: relative;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: var(--dsw-alias-state-warn-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);
}
.dshst-mini-alert {
  position: absolute;
  top: -4px;
  right: -4px;
  display: grid;
  place-items: center;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-label-on-color);
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
}
.dshst-mini-temp {
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.04em;
}
.dshst-mini-unit {
  margin-top: -3px;
  color: var(--dsw-alias-label-caption);
  font-size: 10px;
}
.dshst-mini-chevron {
  margin-top: 1px;
  color: var(--dsw-alias-label-tertiary);
}
@media (max-width: 760px) {
  .dshst-root--side {
    top: clamp(56px, 9vh, 96px);
    right: 8px;
    width: 208px;
  }
  .dshst-root--side[data-collapsed] { width: 62px; }
}
@keyframes dshst-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.8); }
}
@keyframes dshst-ring {
  0% { opacity: 0.75; transform: scale(0.65); }
  100% { opacity: 0; transform: scale(2.4); }
}
@media (prefers-reduced-motion: reduce) {
  .dshst-live-dot, .dshst-point::after { animation: none; }
}
`;

    function readStoredCollapsed() {
      try {
        const stored = window.localStorage.getItem(COLLAPSED_KEY);
        if (stored === '1') return true;
        if (stored === '0') return false;
      } catch {
        // A browser may deny storage; follow the viewport instead.
      }
      return null;
    }

    function viewportPrefersCollapsed() {
      return window.innerWidth < 1500 || window.innerHeight < 760;
    }

    function sensorLabel(sensor, t) {
      const id = String(sensor.id || '').toLowerCase();
      const label = String(sensor.label || sensor.id || '');
      if (id === 'acpitz') return t('sensorAcpitz');
      if (id === 'nvme') return t('sensorNvme');
      if (id === 'mlx5') return t('sensorMlx5');
      if (id.startsWith('mt7925') || id.includes('wifi') || id.includes('wlan')) return t('sensorWifi');
      if (id === 'coretemp') return t('sensorCoretemp');
      if (id === 'k10temp' || id === 'zenpower') return t('sensorAmd');
      if (id === 'x86_pkg_temp') return t('sensorCpuPackage');
      if (id === 'cpu_thermal') return t('sensorCpuZone');
      if (id === 'soc_thermal') return t('sensorSoc');
      return label || id;
    }

    function smoothLine(points) {
      if (points.length === 1) return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
      let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
      for (let index = 0; index < points.length - 1; index++) {
        const p0 = points[index - 1] || points[index];
        const p1 = points[index];
        const p2 = points[index + 1];
        const p3 = points[index + 2] || p2;
        const c1x = p1.x + (p2.x - p0.x) / 6;
        const c1y = p1.y + (p2.y - p0.y) / 6;
        const c2x = p2.x - (p3.x - p1.x) / 6;
        const c2y = p2.y - (p3.y - p1.y) / 6;
        d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
      }
      return d;
    }

    function buildChart(history) {
      const values = [];
      for (const point of Array.isArray(history) ? history : []) {
        if (point && Number.isFinite(point.v)) values.push(point.v);
      }
      if (values.length === 0) return null;

      let low = Math.min(...values);
      let high = Math.max(...values);
      if (high - low < MIN_CHART_SPAN) {
        const middle = (high + low) / 2;
        low = middle - MIN_CHART_SPAN / 2;
        high = middle + MIN_CHART_SPAN / 2;
      } else {
        const pad = (high - low) * 0.12;
        low -= pad;
        high += pad;
      }

      const span = high - low || 1;
      const points = values.map((value, index) => ({
        x: values.length === 1 ? CHART_WIDTH / 2 : (index / (values.length - 1)) * CHART_WIDTH,
        y: 3 + (1 - (value - low) / span) * (CHART_HEIGHT - 6),
      }));
      const line = smoothLine(points);
      const area = points.length > 1
        ? `${line} L ${CHART_WIDTH} ${CHART_HEIGHT} L 0 ${CHART_HEIGHT} Z`
        : undefined;
      return { line, area, last: points[points.length - 1] };
    }

    function useTemperature() {
      const [state, setState] = useState({ loading: true, data: null, error: null });
      useEffect(() => {
        let cancelled = false;
        let inflight = false;
        let timer;
        let delay = 2000;

        function schedule() {
          if (cancelled) return;
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            if (document.hidden) {
              delay = Math.max(delay, 5000);
              schedule();
              return;
            }
            void load();
          }, delay);
        }

        async function load() {
          if (cancelled || inflight) return;
          inflight = true;
          try {
            const response = await fetch(ROUTE, {
              cache: 'no-store',
              credentials: 'same-origin',
              headers: { accept: 'application/json' },
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            if (!data || !Array.isArray(data.sensors) || !Array.isArray(data.history)) {
              throw new Error('invalid response');
            }
            if (cancelled) return;
            delay = Number.isFinite(data.intervalMs) && data.intervalMs >= 1000 ? data.intervalMs : 2000;
            setState({ loading: false, data, error: null });
          } catch (error) {
            if (cancelled) return;
            const message = error instanceof Error ? error.message : String(error);
            setState(previous => ({ loading: false, data: previous.data, error: message }));
            delay = 5000;
          } finally {
            inflight = false;
            if (!cancelled) schedule();
          }
        }

        function onVisibilityChange() {
          if (document.hidden) return;
          window.clearTimeout(timer);
          void load();
        }

        void load();
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
          cancelled = true;
          window.clearTimeout(timer);
          document.removeEventListener('visibilitychange', onVisibilityChange);
        };
      }, []);
      return state;
    }

    function ThermometerIcon() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': true, fill: 'none',
      },
      h('path', {
        d: 'M12 3.5a3 3 0 0 0-3 3v7.1a5.5 5.5 0 1 0 6 0V6.5a3 3 0 0 0-3-3Z',
        stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      }),
      h('path', { d: 'M12 8.5v7.2', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
      h('circle', { cx: 12, cy: 16.8, r: 2.2, fill: 'currentColor' }));
    }

    function Chevron({ collapsed }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, fill: 'none',
      }, h('path', {
        d: collapsed ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
      }));
    }

    function TemperatureCard({ t }) {
      const state = useTemperature();
      const [manualCollapsed, setManualCollapsed] = useState(readStoredCollapsed);
      const [compactViewport, setCompactViewport] = useState(viewportPrefersCollapsed);
      const collapsed = manualCollapsed === null ? compactViewport : manualCollapsed;
      const miniRef = useRef(null);
      const toggleRef = useRef(null);
      const moveFocus = useRef(false);
      const gradientId = `dshst-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

      useEffect(() => {
        const onResize = () => setCompactViewport(viewportPrefersCollapsed());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
      }, []);

      useEffect(() => {
        if (manualCollapsed === null) return;
        try {
          window.localStorage.setItem(COLLAPSED_KEY, manualCollapsed ? '1' : '0');
        } catch {
          // A browser may deny storage; the toggle still works for this visit.
        }
      }, [manualCollapsed]);

      useEffect(() => {
        if (!moveFocus.current) return;
        moveFocus.current = false;
        const target = collapsed ? miniRef.current : toggleRef.current;
        target?.focus();
      }, [collapsed]);

      const data = state.data;
      const samplingError = state.error
        || (data && data.ok === false ? String(data.error || t('failed')) : null);
      const primary = data && data.primary;
      const hottest = data && data.hottest;
      const history = data && Array.isArray(data.history) ? data.history : [];
      const chart = useMemo(() => buildChart(history), [history]);
      const minutes = data && Number.isFinite(data.windowMin) ? Math.round(data.windowMin) : 5;
      const tempText = primary ? primary.temp.toFixed(1) : '--';
      const sensorText = primary
        ? sensorLabel(primary, t)
        : state.loading && !data
          ? t('reading')
          : samplingError
            ? t('failed')
            : t('noSensor');
      const subline = primary
        ? `${sensorText} · ${t('sensorCount', { count: primary.count })}`
        : sensorText;
      const statusText = samplingError
        ? t('failed')
        : data && (data.available === false || !primary)
          ? t('noSensor')
          : state.loading && !data
            ? t('reading')
            : t('live');
      const unavailable = Boolean(samplingError || (data && (data.available === false || !primary)));
      const chartAria = t('chartAlt', { minutes, temp: tempText });
      const toggleLabel = collapsed ? t('expand') : t('collapse');
      const miniLabel = t('miniLabel', { temp: tempText, status: statusText, action: toggleLabel });

      function toggleCollapsed(next) {
        moveFocus.current = true;
        setManualCollapsed(next);
      }

      return h('section', {
        className: 'dshst-root dshst-root--side',
        'data-dsh-server-temperature': 'side',
        'data-collapsed': collapsed ? '' : undefined,
        'data-stale': unavailable ? '' : undefined,
        'aria-label': t('title'),
        title: samplingError || undefined,
      },
      h('style', null, STYLES),
      collapsed
        ? h('button', {
          ref: miniRef,
          type: 'button',
          className: 'dshst-mini',
          'aria-expanded': false,
          'aria-label': miniLabel,
          title: samplingError || toggleLabel,
          onClick: () => toggleCollapsed(false),
        },
        h('span', { className: 'dshst-mini-glyph' },
          h(ThermometerIcon),
          unavailable
            ? h('span', { className: 'dshst-mini-alert', 'aria-hidden': true }, '!')
            : null),
        h('span', { className: 'dshst-mini-temp' }, tempText),
        h('span', { className: 'dshst-mini-unit' }, '°C'),
        h('span', { className: 'dshst-mini-chevron' }, h(Chevron, { collapsed: true })))
        : h(React.Fragment, null,
          h('div', { className: 'dshst-head' },
            h('span', { className: 'dshst-glyph' }, h(ThermometerIcon)),
            h('div', { className: 'dshst-copy' },
              h('span', { className: 'dshst-title' }, t('title')),
              h('span', { className: 'dshst-subline', title: subline }, subline)),
            h('button', {
              ref: toggleRef,
              type: 'button',
              className: 'dshst-toggle',
              'aria-expanded': true,
              'aria-label': toggleLabel,
              title: toggleLabel,
              onClick: () => toggleCollapsed(true),
            }, h(Chevron, { collapsed: false }))),
          h('div', { className: 'dshst-reading' },
            h('span', { className: 'dshst-temp' }, tempText),
            primary ? h('span', { className: 'dshst-unit' }, '°C') : null),
          h('div', { className: 'dshst-chart' },
            h('div', { className: 'dshst-chart-head' },
              h('span', null, t('chartLabel', { minutes })),
              h('span', { className: 'dshst-live' },
                h('span', { className: 'dshst-live-dot', 'aria-hidden': true }),
                statusText)),
            chart
              ? h('div', { className: 'dshst-plot' },
                h('svg', {
                  viewBox: `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`,
                  preserveAspectRatio: 'none',
                  role: 'img',
                  'aria-label': chartAria,
                },
                h('defs', null,
                  h('linearGradient', { id: gradientId, x1: 0, y1: 0, x2: 0, y2: 1 },
                    h('stop', {
                      offset: '0%', stopColor: 'var(--dsw-alias-chart-messages)', stopOpacity: 0.22,
                    }),
                    h('stop', {
                      offset: '100%', stopColor: 'var(--dsw-alias-chart-messages)', stopOpacity: 0,
                    }))),
                [14, 29, 44].map(y => h('line', {
                  key: y, className: 'dshst-grid', x1: 0, x2: CHART_WIDTH, y1: y, y2: y,
                })),
                chart.area ? h('path', { d: chart.area, fill: `url(#${gradientId})` }) : null,
                h('path', { d: chart.line, className: 'dshst-line' })),
                h('span', {
                  className: 'dshst-point',
                  style: { top: `${chart.last.y}px` },
                }))
              : h('div', { className: 'dshst-empty' }, statusText)),
          hottest && primary && hottest.id !== primary.id
            ? h('div', { className: 'dshst-peak' },
              h('span', { title: t('peak', { name: sensorLabel(hottest, t) }) },
                t('peak', { name: sensorLabel(hottest, t) })),
              h('strong', null, `${hottest.temp.toFixed(1)}°C`))
            : null));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-server-temperature: locale');
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-server-temperature',
          order: 30,
          locale: NS,
        }, TemperatureCard));
      },
    };
  },
});
