window.__ModuleLoader__.load({
  id: 'dsh-archive-cleaner-updater',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React
    const NS = 'archiveCleanerUpdater'
    const PROTOCOL_HEADER = 'x-dsh-archive-cleaner'

    const DICT = {
      zh: {
        'detail.title': '插件更新',
        'detail.subtitle': '检查 GitHub 新版本，供源码安装更新；npm 安装请用 DSH 内置的版本与更新按钮。',
        'detail.current': '当前版本 v{version}',
        'detail.available': '可更新到 v{latest}',
        'detail.upToDate': '已是最新',
        'detail.confirmTitle': '发现新版本 v{latest}',
        'detail.confirmBody': '当前版本 v{current}。是否现在更新到 v{latest}？更新期间请保持 DSH 开启。',
        'detail.notes': '发布说明',
        'detail.cancel': '暂不更新',
        'detail.confirmUpdate': '立即更新',
        'detail.check': '检查更新',
        'detail.checking': '检查中…',
        'detail.recheck': '重新检查',
        'detail.updateTo': '更新到 v{latest}',
        'detail.updating': '正在更新，请稍候…',
        'detail.done': '更新完成：v{from} → v{to}。',
        'detail.doneRestart': '请重启或重载 DSH 以加载新版本。',
        'detail.failed': '更新失败：{message}',
        'detail.retry': '重试',
        'detail.checkedAt': '最近检查：{time}',
        'detail.log': '更新输出',
        'error.timeout': '请求超时，请稍后重试。',
        'error.network': '无法连接到 DSH 服务，请确认窗口仍在运行。',
        'error.generic': '操作失败：{message}',
      },
      en: {
        'detail.title': 'Plugin update',
        'detail.subtitle': 'Check GitHub for source installs. For npm installs, use DSH\'s built-in version and update controls.',
        'detail.current': 'Installed v{version}',
        'detail.available': 'v{latest} available',
        'detail.upToDate': 'Up to date',
        'detail.confirmTitle': 'New version v{latest} available',
        'detail.confirmBody': 'You have v{current}. Update to v{latest} now? Keep DSH open while it runs.',
        'detail.notes': 'Release notes',
        'detail.cancel': 'Not now',
        'detail.confirmUpdate': 'Update now',
        'detail.check': 'Check for updates',
        'detail.checking': 'Checking…',
        'detail.recheck': 'Check again',
        'detail.updateTo': 'Update to v{latest}',
        'detail.updating': 'Updating, please wait…',
        'detail.done': 'Update finished: v{from} → v{to}.',
        'detail.doneRestart': 'Restart or reload DSH to load the new version.',
        'detail.failed': 'Update failed: {message}',
        'detail.retry': 'Retry',
        'detail.checkedAt': 'Last checked: {time}',
        'detail.log': 'Update output',
        'error.timeout': 'The request timed out. Try again later.',
        'error.network': 'Could not reach the DSH host. Check that the window is still running.',
        'error.generic': 'Operation failed: {message}',
      },
    }

    const CSS = `
.dsh-acu-card {
  --dsh-acu-ok: color-mix(in srgb, var(--dsw-alias-state-success-primary) 72%, var(--dsw-alias-label-primary));
  --dsh-acu-error: color-mix(in srgb, var(--dsw-alias-state-error-primary) 74%, var(--dsw-alias-label-primary));
  display: flex; flex-direction: column; gap: 10px;
  margin: 12px 0 0; padding: 16px;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary);
  font-size: 13px; line-height: 20px;
}
.dsh-acu-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.dsh-acu-title { margin: 0; font-size: 14px; font-weight: 600; }
.dsh-acu-sub { margin: 2px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dsh-acu-versions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-acu-version { color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-acu-badge { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 12px; font-weight: 500; color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-interactive-bg-hover); }
.dsh-acu-badge.is-ok { color: var(--dsh-acu-ok); }
.dsh-acu-checked { color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-acu-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.dsh-acu-btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 14px; border-radius: 8px; border: 1px solid transparent; background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); font-size: 13px; font-weight: 500; cursor: pointer; }
.dsh-acu-btn:hover { background: var(--dsw-alias-button-primary-hover); }
.dsh-acu-link { flex: none; padding: 2px 0; border: 0; background: transparent; color: var(--dsw-alias-brand-primary); font-size: 12px; cursor: pointer; }
.dsh-acu-link:disabled, .dsh-acu-btn:disabled { opacity: 0.55; cursor: default; }
.dsh-acu-state { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.dsh-acu-state.is-ok { color: var(--dsh-acu-ok); }
.dsh-acu-state.is-error { color: var(--dsh-acu-error); }
.dsh-acu-log { flex-basis: 100%; margin: 2px 0 0; padding: 8px 10px; max-height: 120px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); font-size: 11px; line-height: 16px; }
.dsh-acu-spinner { width: 16px; height: 16px; box-sizing: border-box; border-radius: 50%; border: 2px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-brand-primary); animation: dsh-acu-spin 0.9s linear infinite; display: inline-block; flex: none; }
@keyframes dsh-acu-spin { to { transform: rotate(360deg); } }
.dsh-acu-overlay { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 24px; }
.dsh-acu-mask { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.48); }
.dsh-acu-dialog { position: relative; width: min(440px, 100%); max-height: 80vh; overflow: auto; display: flex; flex-direction: column; gap: 12px; padding: 20px 22px; border-radius: 14px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); box-shadow: 0 18px 48px rgba(0, 0, 0, 0.4); outline: none; }
.dsh-acu-dialogTitle { margin: 0; font-size: 16px; font-weight: 600; line-height: 24px; }
.dsh-acu-dialogBody { margin: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
.dsh-acu-notes { margin: 0; padding: 10px 12px; max-height: 200px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; border-radius: 8px; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dsh-acu-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 2px; }
.dsh-acu-action { height: 32px; padding: 0 14px; border-radius: 8px; border: 1px solid var(--dsw-alias-border-l1); background: transparent; color: var(--dsw-alias-label-primary); font-size: 13px; cursor: pointer; }
.dsh-acu-action.is-primary { border-color: transparent; background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); font-weight: 500; }
.dsh-acu-action.is-primary:hover { background: var(--dsw-alias-button-primary-hover); }
@media (prefers-reduced-motion: reduce) { .dsh-acu-spinner { animation: none; } }
`

    function SuccessIcon({ size = 18 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M8.5 12.2l2.4 2.4 4.6-5' }))
    }
    function ErrorIcon({ size = 18 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M9 9l6 6M15 9l-6 6' }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'archive-cleaner-updater: locale dictionaries')
        const t = ctx.locale.bind(NS)
        const useLocale = () => useSyncExternalStore(
          listener => ctx.locale.subscribe(listener),
          () => ctx.locale.getSnapshot(),
          () => ctx.locale.getSnapshot(),
        )

        async function api(path, init = {}) {
          const { timeoutMs = 30000, headers = {}, ...rest } = init
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), timeoutMs)
          let response
          try {
            response = await fetch(new URL(path, window.location.origin).toString(), {
              ...rest,
              cache: 'no-store',
              credentials: 'same-origin',
              signal: controller.signal,
              headers: { accept: 'application/json', ...headers },
            })
          } catch {
            clearTimeout(timer)
            throw Object.assign(new Error(controller.signal.aborted ? 'timeout' : 'network'), {
              code: controller.signal.aborted ? 'timeout' : 'network',
            })
          }
          try {
            const text = await response.text()
            let data = null
            if (text !== '') {
              try { data = JSON.parse(text) } catch { data = null }
            }
            if (!response.ok) {
              throw Object.assign(new Error(data?.message || data?.error || `${response.status} ${response.statusText}`), {
                code: data?.error || 'http-error', status: response.status,
              })
            }
            if (data === null) throw new Error('The host returned an empty response.')
            return data
          } catch (error) {
            if (error && error.code) throw error
            if (controller.signal.aborted) throw Object.assign(new Error('timeout'), { code: 'timeout' })
            throw error
          } finally {
            clearTimeout(timer)
          }
        }

        function UpdaterSection({ subject }) {
          useLocale()
          const pkg = subject !== null && subject !== undefined && subject.kind === 'bundle' ? subject.pkg : undefined
          const isOurs = pkg !== undefined && pkg.name === 'dsh-archive-cleaner-luowen'
          const installedVersion = typeof pkg?.version === 'string' ? pkg.version : ''
          const [state, setState] = useState({ phase: 'idle', info: null, result: null, error: null, log: '', checkedAt: null })
          const run = useRef(0)
          const confirmRef = useRef(null)

          const callUpdater = useCallback(async (check) => {
            if (!isOurs) return
            const mine = ++run.current
            setState((prev) => ({ ...prev, phase: check ? 'checking' : 'updating', result: null, error: null, log: '' }))
            let payload
            try {
              payload = await api('/archive-cleaner/standalone-update', {
                method: 'POST',
                timeoutMs: 330000,
                headers: { 'content-type': 'application/json', [PROTOCOL_HEADER]: '1' },
                body: JSON.stringify(check ? { check: true } : {}),
              })
            } catch (error) {
              if (mine !== run.current) return
              const message = error && error.code === 'timeout' ? t('error.timeout')
                : error && error.code === 'network' ? t('error.network')
                  : t('error.generic', { message: error instanceof Error ? error.message : String(error) })
              setState((prev) => ({ ...prev, phase: 'error', result: null, error: message, log: '', checkedAt: new Date().toLocaleTimeString([], { hour12: false }) }))
              return
            }
            if (mine !== run.current) return
            const checkedAt = new Date().toLocaleTimeString([], { hour12: false })
            if (payload?.ok !== true) {
              const message = typeof payload?.message === 'string' && payload.message !== '' ? payload.message : String(payload?.error ?? 'updater-failed')
              setState((prev) => ({
                ...prev, phase: 'error', result: null, error: message,
                log: typeof payload?.log === 'string' ? payload.log : '', checkedAt,
              }))
              return
            }
            if (check) {
              setState({
                phase: payload.updateAvailable === true ? 'confirm' : 'current', info: payload, result: null,
                error: null, log: '', checkedAt,
              })
            } else if (payload.updated === true) {
              setState({ phase: 'done', info: null, result: payload, error: null, log: '', checkedAt })
            } else {
              setState({
                phase: 'current',
                info: { currentVersion: installedVersion, latestVersion: payload.latestVersion ?? payload.currentVersion ?? installedVersion, updateAvailable: false },
                result: payload, error: null, log: '', checkedAt,
              })
            }
          }, [isOurs, installedVersion, t])

          useEffect(() => {
            if (isOurs) void callUpdater(true)
          }, [isOurs, installedVersion])

          useEffect(() => () => { run.current += 1 }, [])

          useEffect(() => {
            if (state.phase === 'confirm' && confirmRef.current !== null) {
              try { confirmRef.current.focus() } catch { /* not focusable yet */ }
            }
          }, [state.phase])

          if (!isOurs) return null

          const info = state.info ?? {}
          const result = state.result ?? {}
          const latest = info.latestVersion
          const current = installedVersion || info.currentVersion || ''
          const busy = state.phase === 'checking' || state.phase === 'updating' || state.phase === 'confirm'
          const linkLabel = state.phase === 'checking'
            ? t('detail.checking')
            : state.phase === 'available' || state.phase === 'confirm' || state.phase === 'current' || state.phase === 'error'
              ? t('detail.recheck')
              : t('detail.check')

          return h('section', {
            className: 'dsh-acu-card',
            'data-dsh-archive-cleaner': 'detail-updater',
            'aria-label': t('detail.title'),
          },
          h('style', { 'data-dsh-archive-cleaner-updater-style': 'detail' }, CSS),
          h('div', { className: 'dsh-acu-head' },
            h('div', null,
              h('h3', { className: 'dsh-acu-title' }, t('detail.title')),
              h('p', { className: 'dsh-acu-sub' }, t('detail.subtitle'))),
            h('button', {
              type: 'button',
              className: 'dsh-acu-link',
              disabled: busy,
              onClick: () => void callUpdater(true),
            }, linkLabel)),
          h('div', { className: 'dsh-acu-versions' },
            h('span', { className: 'dsh-acu-version' }, t('detail.current', { version: current === '' ? '—' : current })),
            state.phase === 'available' || state.phase === 'confirm' ? h('span', { className: 'dsh-acu-badge' }, t('detail.available', { latest })) : null,
            state.phase === 'current' ? h('span', { className: 'dsh-acu-badge is-ok' }, t('detail.upToDate')) : null,
            state.checkedAt ? h('span', { className: 'dsh-acu-checked' }, t('detail.checkedAt', { time: state.checkedAt })) : null),
          state.phase === 'available' ? h('div', { className: 'dsh-acu-row' },
            h('button', {
              type: 'button',
              className: 'dsh-acu-btn',
              'data-ac-detail-run': '',
              onClick: () => void callUpdater(false),
            }, t('detail.updateTo', { latest }))) : null,
          state.phase === 'updating' ? h('div', { className: 'dsh-acu-state', role: 'status' },
            h('span', { className: 'dsh-acu-spinner' }),
            h('span', null, t('detail.updating'))) : null,
          state.phase === 'done' ? h('div', { className: 'dsh-acu-state is-ok', role: 'status' },
            h(SuccessIcon, { size: 18 }),
            h('span', null, `${t('detail.done', { from: result.fromVersion ?? '', to: result.toVersion ?? '' })} ${t('detail.doneRestart')}`)) : null,
          state.phase === 'error' ? h('div', { className: 'dsh-acu-state is-error', role: 'alert' },
            h(ErrorIcon, { size: 18 }),
            h('span', null, t('detail.failed', { message: state.error ?? '' })),
            h('button', {
              type: 'button',
              className: 'dsh-acu-link',
              onClick: () => void callUpdater(!(state.info?.updateAvailable === true)),
            }, t('detail.retry')),
            state.log ? h('pre', { className: 'dsh-acu-log', 'aria-label': t('detail.log') }, state.log.slice(-2000)) : null) : null,
          state.phase === 'confirm' ? h('div', { className: 'dsh-acu-overlay' },
            h('div', { className: 'dsh-acu-mask', 'aria-hidden': 'true' }),
            h('div', {
              ref: confirmRef,
              className: 'dsh-acu-dialog',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': 'dsh-acu-upd-title',
              tabIndex: -1,
              onKeyDown: (event) => {
                if (event.key === 'Escape') {
                  event.preventDefault()
                  event.stopPropagation()
                  setState((prev) => ({ ...prev, phase: 'available' }))
                }
              },
            },
            h('h3', { id: 'dsh-acu-upd-title', className: 'dsh-acu-dialogTitle' }, t('detail.confirmTitle', { latest })),
            h('p', { className: 'dsh-acu-dialogBody' }, t('detail.confirmBody', { current: current === '' ? '—' : current, latest })),
            info.notes ? h('pre', { className: 'dsh-acu-notes', 'aria-label': t('detail.notes') }, String(info.notes).slice(0, 4000)) : null,
            h('div', { className: 'dsh-acu-actions' },
              h('button', {
                type: 'button',
                className: 'dsh-acu-action',
                onClick: () => setState((prev) => ({ ...prev, phase: 'available' })),
              }, t('detail.cancel')),
              h('button', {
                type: 'button',
                className: 'dsh-acu-action is-primary',
                'data-ac-upd-confirm': '',
                onClick: () => void callUpdater(false),
              }, t('detail.confirmUpdate'))))) : null)
        }

        ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
          name: 'plugins.detail.section',
          id: 'dsh-archive-cleaner-updater',
          order: 80,
        }, UpdaterSection))
      },
    }
  },
})
