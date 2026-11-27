// Ask: multi-turn autonomous AI Data Analyst thread.
// Supports direct verified SQL, autonomous self-repair, multi-step SQL+Python
// investigations, auto-charting, cell-bound verified narratives, and inline disambiguation.

import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AutoChart } from '../components/AutoChart'
import { DatabasePicker } from '../components/DatabasePicker'
import { LevelBadge, ReasonChip } from '../components/LevelBadge'
import { Receipt } from '../components/Receipt'
import { ResultTable, SqlBlock } from '../components/ResultTable'
import { api, ApiError, notifyChanged } from '../lib/api'
import { useDatabase } from '../lib/useDatabase'
import { describeError } from '../lib/errors'
import { download, downloadThreadBrief } from '../lib/export'
import { formatCell, formatDate, seconds, timeAgo } from '../lib/format'
import { useSession } from '../lib/useSession'
import type { AskResponse, AskStageEvent, AskSummary, Level, MeaningOption, VerifiedCitation } from '../lib/types'

const TRY: Record<string, string[]> = {
  olist: [
    'What were sales in Sao Paulo in August 2018?',
    'What was our revenue in 2017?',
    'What was our advertising ROI in 2018?',
    'How many orders were delivered late in 2018?',
  ],
}

const HEADLINE: Record<Level, string> = {
  trusted: 'Trusted answer',
  review: 'Needs review',
  reject: 'Rejected',
}

const LEVEL_BORDER: Record<Level, string> = {
  trusted: 'border-lv-green/50',
  review: 'border-lv-yellow/50',
  reject: 'border-lv-red/50',
}

export default function Ask() {
  const [params, setParams] = useSearchParams()
  const dbParam = params.get('db')
  const qParam = params.get('q')
  const [question, setQuestion] = useState(() => qParam ?? '')
  const [prevQParam, setPrevQParam] = useState<string | null>(qParam)
  if (qParam !== prevQParam) {
    setPrevQParam(qParam)
    if (qParam) setQuestion(qParam)
  }
  const [followUp, setFollowUp] = useState('')
  const [pendingQuestion, setPendingQuestion] = useState('')
  const [mode, setMode] = useState<'auto' | 'direct' | 'investigation'>('auto')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ title: string; text: string } | null>(null)
  const [noCredits, setNoCredits] = useState<string | null>(null)
  const [stages, setStages] = useState<AskStageEvent[]>([])
  const { me } = useSession()
  const { current: db, databases, choose } = useDatabase()
  const [thread, setThread] = useState<AskResponse[]>([])
  const [recent, setRecent] = useState<AskSummary[]>([])
  const [receiptFor, setReceiptFor] = useState<AskResponse | null>(null)

  useEffect(() => {
    api.recentAsks().then(setRecent).catch(() => setRecent([]))
  }, [])

  useEffect(() => {
    if (dbParam) choose(dbParam)
  }, [dbParam, choose])

  const idParam = params.get('id')
  const threadParam = params.get('thread')
  useEffect(() => {
    if (threadParam) {
      api
        .thread(threadParam)
        .then((turns) => {
          if (turns[0]) choose(turns[0].database_id)
          setThread(turns)
          setError(null)
        })
        .catch((e) => setError({ title: 'Could not open that thread', text: e instanceof Error ? e.message : '' }))
      return
    }
    if (!idParam) return
    api
      .getAsk(idParam)
      .then(async (a) => {
        choose(a.database_id)
        if (a.thread_id) {
          const turns = await api.thread(a.thread_id).catch(() => [a])
          setThread(turns)
        } else {
          setThread([a])
        }
      })
      .catch((e) => setError({ title: 'Could not open that question', text: e instanceof Error ? e.message : '' }))
  }, [idParam, threadParam, choose])

  async function submit(q: string, isFollowUp = false) {
    const text = q.trim()
    if (!text || loading || !db) return
    if (isFollowUp) setFollowUp('')
    else setQuestion(text)
    setPendingQuestion(text)
    setStages([])
    setLoading(true)
    setError(null)
    setNoCredits(null)
    if (idParam || threadParam || dbParam || qParam) setParams({}, { replace: true })

    const lastTurn = thread[thread.length - 1]
    const threadId = isFollowUp ? (lastTurn?.thread_id ?? lastTurn?.ask_id) : undefined
    const parentAskId = isFollowUp ? lastTurn?.ask_id : undefined

    try {
      const res = await api.askStream(text, db.id, {
        threadId,
        parentAskId,
        mode,
        onStage: (ev) => setStages((prev) => [...prev, ev]),
      })
      setThread((prev) => (isFollowUp ? [...prev, res] : [res]))
      setRecent(await api.recentAsks())
      notifyChanged()
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) setNoCredits(e.message)
      else setError(describeError(e))
      notifyChanged()
    } finally {
      setPendingQuestion('')
      setStages([])
      setLoading(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void submit(question, false)
  }

  function onFollowUpSubmit(e: FormEvent) {
    e.preventDefault()
    void submit(followUp, true)
  }

  async function open(id: string) {
    setError(null)
    try {
      const a = await api.getAsk(id)
      choose(a.database_id)
      if (a.thread_id) {
        const turns = await api.thread(a.thread_id).catch(() => [a])
        setThread(turns)
      } else {
        setThread([a])
      }
    } catch (e) {
      setError({ title: 'Could not open that question', text: e instanceof Error ? e.message : '' })
    }
  }

  const latest = thread[thread.length - 1] ?? null

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_20rem]">
      <div className="min-w-0">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="mb-1 text-3xl font-bold">Ask</h1>
            <p className="text-muted">
              Autonomous AI data analyst: profiles your schema read-only, self-repairs queries, runs statistical checks, and binds every finding to verified data cells.
            </p>
          </div>
          {thread.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {thread.length >= 2 && (
                <button
                  type="button"
                  onClick={() => downloadThreadBrief(thread)}
                  className="rounded-full border border-line px-4 py-1.5 text-xs text-ink hover:border-brand"
                >
                  Download Thread Brief (.md)
                </button>
              )}
              <button
                onClick={() => {
                  setThread([])
                  setQuestion('')
                  setFollowUp('')
                  setError(null)
                }}
                className="rounded-full border border-line px-4 py-1.5 text-xs text-muted hover:border-brand hover:text-ink"
              >
                New thread
              </button>
            </div>
          )}
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <DatabasePicker disabled={loading} />
          <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-0.5 text-xs">
            {(['auto', 'direct', 'investigation'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                disabled={loading}
                className={`rounded-full px-3 py-1 ${mode === m ? 'bg-brand text-on-brand' : 'text-muted hover:text-ink'}`}
              >
                {m === 'auto' ? 'Auto' : m === 'direct' ? 'Direct SQL' : 'Investigation'}
              </button>
            ))}
          </div>
        </div>

        {/* primary question box */}
        <form onSubmit={onSubmit} className="mb-3 flex gap-3 rounded-2xl border border-brand/40 bg-surface p-3 focus-within:border-brand">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="What were sales in Sao Paulo in August 2018?"
            aria-label="Your question"
            className="min-w-0 flex-1 bg-transparent px-3 text-lg text-ink placeholder:text-muted/60 focus:outline-none"
          />
          <button type="submit" disabled={loading || !question.trim() || !db} className="rounded-xl bg-brand px-7 py-3 font-bold text-on-brand disabled:opacity-50">
            {loading ? 'Analyzing...' : 'Ask'}
          </button>
        </form>

        {me && me.user.role === 'admin' && <p className="mb-3 text-xs text-muted">Your own questions are free (provider account).</p>}
        {me && me.user.role !== 'admin' && (
          <p className={`mb-3 text-xs ${me.credits.balance < me.prices.ask ? 'text-lv-yellow' : 'text-muted'}`}>
            Each question uses {me.prices.ask} {me.prices.ask === 1 ? 'credit' : 'credits'}. You have {me.credits.balance.toLocaleString('en-US')} left.{' '}
            <Link to="/account" className="text-brand-text hover:underline">See usage</Link>
          </p>
        )}
        {db && TRY[db.id] && (
          <div className="mb-8 flex flex-wrap items-center gap-2 text-xs text-muted">
            Try:
            {TRY[db.id].map((t) => (
              <button key={t} onClick={() => void submit(t, false)} disabled={loading} className="rounded-full border border-line bg-surface-2 px-3 py-1 text-ink hover:border-brand disabled:opacity-50">
                {t}
              </button>
            ))}
          </div>
        )}
        {databases && !db && <p className="mb-8 text-sm text-muted">Pick a database to ask a question.</p>}

        {noCredits && (
          <div className="mb-6 rounded-2xl border border-lv-yellow/50 bg-lv-yellow-tint p-5">
            <div className="mb-1 font-bold text-lv-yellow">No credits left</div>
            <p className="text-sm text-ink">
              {noCredits}{' '}
              <Link to="/account" className="text-brand-text hover:underline">See your usage</Link>
            </p>
          </div>
        )}
        {error && (
          <div className="mb-6 rounded-2xl border border-lv-red/50 bg-lv-red-tint p-5">
            <div className="mb-1 font-bold text-lv-red">{error.title}</div>
            <p className="text-sm text-ink">{error.text}</p>
          </div>
        )}

        <div className="space-y-6">
          {thread.map((turn, idx) => (
            <VerdictCard
              key={turn.ask_id}
              ask={turn}
              turnNumber={idx + 1}
              onReceipt={() => setReceiptFor(turn)}
              onApproved={(askId, chosenIdx, opt) => {
                const scalar =
                  opt.rows.length === 1 && opt.columns.length === 1 && opt.rows[0][0] !== null
                    ? String(opt.rows[0][0])
                    : turn.answer_text
                const updated: AskResponse = {
                  ...turn,
                  review_status: 'approved',
                  chosen_option: chosenIdx,
                  sql: opt.sql,
                  columns: opt.columns,
                  rows: opt.rows,
                  answer_text: opt.answer_text ?? scalar,
                }
                setThread((prev) => prev.map((t) => (t.ask_id === askId ? updated : t)))
                setReceiptFor((cur) => (cur?.ask_id === askId ? updated : cur))
              }}
            />
          ))}
        </div>

        {loading && (
          <div className={thread.length > 0 ? 'mt-6' : ''}>
            <Loading question={pendingQuestion || question} stages={stages} />
          </div>
        )}

        {thread.length > 0 && !loading && latest?.suggested_followups && latest.suggested_followups.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">Suggested follow-ups:</span>
            {latest.suggested_followups.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void submit(q, true)}
                className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink hover:border-brand"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {thread.length > 0 && !loading && (
          <form onSubmit={onFollowUpSubmit} className="mt-6 flex gap-3 rounded-2xl border border-line bg-surface p-3 focus-within:border-brand">
            <input
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              placeholder="Ask a follow-up question in this thread..."
              aria-label="Follow-up question"
              className="min-w-0 flex-1 bg-transparent px-3 text-sm text-ink placeholder:text-muted/60 focus:outline-none"
            />
            <button type="submit" disabled={!followUp.trim() || !db} className="rounded-xl bg-brand px-5 py-2 text-sm font-bold text-on-brand disabled:opacity-50">
              Follow up
            </button>
          </form>
        )}

        {thread.length === 0 && !loading && !error && !noCredits && (
          <div className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">
            Your answer, chart, and cell-verified executive summary will appear here.
          </div>
        )}
      </div>

      {/* recent questions */}
      <aside className="min-w-0">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-muted">Recent questions</h2>
          <Link to="/history" className="text-xs text-brand-text hover:underline">All history</Link>
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">Nothing asked yet.</p>
        ) : (
          <ul className="space-y-2">
            {recent.slice(0, 8).map((r) => (
              <li key={r.ask_id}>
                <button
                  onClick={() => void open(r.ask_id)}
                  className={`w-full rounded-xl border bg-surface p-3 text-left hover:border-brand ${latest?.ask_id === r.ask_id ? 'border-brand' : 'border-line'}`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <LevelBadge level={r.level} />
                    <span className="text-[0.7rem] text-muted">{timeAgo(r.created_at)}</span>
                  </div>
                  <div className="text-sm leading-snug">{r.question}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {receiptFor && <Receipt ask={receiptFor} onClose={() => setReceiptFor(null)} />}
    </div>
  )
}

const STAGE_LABELS: { key: string; label: string }[] = [
  { key: 'profiling', label: 'Profiling schema' },
  { key: 'generating', label: 'Generating candidates' },
  { key: 'executing', label: 'Executing SQL' },
  { key: 'repairing', label: 'Self-repairing SQL' },
  { key: 'verifying', label: 'Verifying verdict' },
  { key: 'investigating', label: 'Multi-step analysis' },
  { key: 'narrating', label: 'Binding narrative' },
]

function Loading({ question, stages }: { question: string; stages: AskStageEvent[] }) {
  const seen = new Map(stages.map((s) => [s.stage, s.detail]))
  const latestStage = stages[stages.length - 1]
  return (
    <div className="rounded-2xl border border-brand/40 bg-surface p-6">
      <div className="mb-4 text-sm text-muted">"{question}"</div>
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 24 24" className="anim-spin h-5 w-5" fill="none" stroke="var(--color-accent)" strokeWidth={2.5}>
          <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
        </svg>
        <span className="font-semibold">{latestStage?.detail || 'Analyzing and verifying'}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {STAGE_LABELS.map((item) => {
          const isCurrent = latestStage?.stage === item.key
          const isDone = seen.has(item.key) && !isCurrent
          return (
            <span
              key={item.key}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${
                isCurrent
                  ? 'border-brand bg-brand/15 text-ink'
                  : isDone
                    ? 'border-lv-green/40 text-lv-green'
                    : 'border-line text-muted'
              }`}
            >
              {isDone ? 'Done: ' : isCurrent ? 'Active: ' : ''}
              {item.label}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function VerdictCard({
  ask,
  turnNumber,
  onReceipt,
  onApproved,
}: {
  ask: AskResponse
  turnNumber: number
  onReceipt: () => void
  onApproved: (askId: string, chosenIdx: number, opt: MeaningOption) => void
}) {
  const persistedIdx =
    ask.options && (ask.review_status === 'approved' || ask.review_status === 'fixed')
      ? typeof ask.chosen_option === 'number' && ask.chosen_option >= 0 && ask.chosen_option < ask.options.length
        ? ask.chosen_option
        : ask.sql
          ? ask.options.findIndex((o) => o.sql === ask.sql)
          : -1
      : -1
  const initialChosen = persistedIdx >= 0 ? persistedIdx : null

  const [chosen, setChosen] = useState<number | null>(initialChosen)
  const [approved, setApproved] = useState(persistedIdx >= 0)
  const [meaningTerm, setMeaningTerm] = useState('')
  const [flagOpen, setFlagOpen] = useState(false)
  const [flagNote, setFlagNote] = useState('')
  const [flagged, setFlagged] = useState(ask.flagged)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [activeCitation, setActiveCitation] = useState<VerifiedCitation | null>(null)
  const [stepsOpen, setStepsOpen] = useState(false)

  const effectiveChosen = chosen ?? (persistedIdx >= 0 ? persistedIdx : null)
  const effectiveApproved = approved || persistedIdx >= 0

  async function flag() {
    setBusy(true)
    try {
      await api.flagAsk(ask.ask_id, flagNote)
      setFlagged(true)
      setFlagOpen(false)
      notifyChanged()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not flag it')
    } finally {
      setBusy(false)
    }
  }

  async function approveChoice() {
    if (effectiveChosen === null || !ask.options) return
    setBusy(true)
    setErr(null)
    try {
      const term = meaningTerm.trim()
      const selected = ask.options[effectiveChosen]
      await api.chooseOption(ask.ask_id, effectiveChosen, term ? { term, definition: selected.label } : undefined)
      setApproved(true)
      onApproved(ask.ask_id, effectiveChosen, selected)
      notifyChanged()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save the choice')
    } finally {
      setBusy(false)
    }
  }

  const option = effectiveChosen !== null && ask.options ? ask.options[effectiveChosen] : null
  const showAnswer = option !== null || ask.answer_text !== null
  const highlightCell = activeCitation ? { row: activeCitation.row, col: activeCitation.col } : null

  return (
    <div className={`anim-pop rounded-3xl border bg-surface ${LEVEL_BORDER[ask.level]}`}>
      {/* header */}
      <div className="border-b border-line p-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="text-xs font-mono text-muted">#{turnNumber}</span>
          <span className="anim-stamp"><LevelBadge level={ask.level} big /></span>
          <span className="text-xl font-bold">{HEADLINE[ask.level]}</span>
          {ask.analysis_mode === 'investigation' && (
            <span className="rounded-full border border-brand/50 bg-brand/15 px-2.5 py-0.5 text-xs font-semibold text-brand-text">
              Multi-step investigation
            </span>
          )}
          <span className="ml-auto text-sm text-muted">"{ask.question}"</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ask.reasons.map((r) => <ReasonChip key={r.code + r.text}>{r.text}</ReasonChip>)}
          {(ask.repair_attempts ?? 0) > 0 && (
            <ReasonChip>Self-repaired ({ask.repair_attempts} pass{(ask.repair_attempts ?? 0) > 1 ? 'es' : ''})</ReasonChip>
          )}
        </div>

        {ask.repair_notes && ask.repair_notes.length > 0 && (
          <p className="mt-2 text-xs text-brand-text">
            Auto-repair: {ask.repair_notes.join('; ')}
          </p>
        )}

        {ask.sanity && !ask.sanity.ok && ask.sanity.warnings.length > 0 && (
          <p className="mt-2 text-xs text-lv-yellow">
            Sanity check warning: {ask.sanity.warnings.join(' ')}
          </p>
        )}
      </div>

      {/* inline disambiguation in thread */}
      {ask.options && (
        <div className="border-b border-line p-6">
          <p className="mb-3 text-sm">This question can mean two things. Pick the one you meant right here:</p>
          <div className="grid gap-3 md:grid-cols-2">
            {ask.options.map((o, i) => (
              <button
                key={o.label}
                onClick={() => !effectiveApproved && setChosen(i)}
                disabled={effectiveApproved}
                className={`rounded-2xl border p-4 text-left transition-colors ${effectiveChosen === i ? 'border-brand bg-brand/15' : 'border-line bg-surface-2 hover:border-brand/60'}`}
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-lv-violet-tint text-xs font-black text-lv-violet">{String.fromCharCode(65 + i)}</span>
                  <span className="font-semibold">{o.label}</span>
                </div>
                <div className="font-mono text-2xl font-bold">{o.answer_text}</div>
                <div className="mt-1 text-xs text-muted">{o.size} of {ask.n_attempts} attempts chose this</div>
              </button>
            ))}
          </div>
          {option && !effectiveApproved && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface-2 p-4">
              <span className="text-sm">Save "{option.label}" to the semantic catalog?</span>
              <input
                value={meaningTerm}
                onChange={(e) => setMeaningTerm(e.target.value)}
                placeholder='Optional term, e.g. "revenue"'
                className="min-w-[14rem] flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
              />
              <button onClick={() => void approveChoice()} disabled={busy} className="rounded-xl bg-accent px-5 py-2 text-sm font-bold text-on-accent disabled:opacity-50">
                Use & save meaning
              </button>
            </div>
          )}
          {effectiveApproved && option && (
            <p className="mt-4 text-sm text-lv-green">
              Saved "{option.label}" into the semantic catalog{meaningTerm.trim() ? ` as "${meaningTerm.trim()}"` : ''}.
            </p>
          )}
        </div>
      )}

      {/* unanswerable / missing columns */}
      {ask.level === 'reject' && (ask.reasons.some((r) => r.code === 'not_in_data') || ask.missing) && (
        <div className="border-b border-line p-6">
          <p className="mb-2">{ask.missing ? <>Your data does not contain <b>{ask.missing}</b>.</> : 'Your data does not seem to contain what this question needs.'}</p>
          {ask.tables_available && <p className="text-sm text-muted">Tables available: {ask.tables_available.join(', ')}.</p>}
          {ask.n_cannot_answer > 0 && <p className="mt-2 text-sm text-muted">{ask.n_cannot_answer} of {ask.n_attempts} attempts said this cannot be answered.</p>}
        </div>
      )}

      {/* cell-bound verified narrative */}
      {ask.narrative && !option && (
        <div className="border-b border-line bg-brand/[0.04] p-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-brand-text">Verified executive findings</span>
            <span className="text-xs text-muted">Click a cited cell to highlight its source</span>
          </div>
          <p className="text-base font-medium text-ink">{ask.narrative.summary}</p>
          {ask.narrative.bullets.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
              {ask.narrative.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}
          {ask.narrative.citations.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ask.narrative.citations.map((c) => {
                const isSel = activeCitation?.id === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const next = isSel ? null : c
                      setActiveCitation(next)
                      if (next && c.step_id !== 'main') setStepsOpen(true)
                    }}
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-xs ${isSel ? 'border-accent bg-accent text-on-accent font-bold' : 'border-line bg-surface text-muted hover:border-brand hover:text-ink'}`}
                    title={`Step ${c.step_id}, row ${c.row + 1}, col ${c.col}`}
                  >
                    [{c.id}] {c.col} = {formatCell(c.value)} (row {c.row + 1})
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* deterministic auto-chart */}
      {ask.chart && !option && (
        <div className="border-b border-line p-6">
          <AutoChart spec={ask.chart} />
        </div>
      )}

      {/* answer table and SQL */}
      {showAnswer && (
        <div className="grid gap-6 p-6 lg:grid-cols-2">
          <div className="min-w-0">
            <div className="mb-2 text-xs font-extrabold uppercase tracking-[0.14em] text-muted">
              Answer{option ? `: ${option.label}` : ''}
              {ask.level !== 'trusted' && !effectiveApproved && ' (unverified)'}
              {effectiveApproved && ' (approved by you)'}
            </div>
            <div className="mb-4 font-mono text-4xl font-bold">{option ? option.answer_text : ask.answer_text}</div>
            <ResultTable
              columns={option ? option.columns : ask.columns}
              rows={option ? option.rows : ask.rows}
              highlightCell={highlightCell}
            />
          </div>
          <div className="min-w-0">
            <div className="mb-2 text-xs font-extrabold uppercase tracking-[0.14em] text-muted">SQL used</div>
            <SqlBlock sql={(option ? option.sql : ask.sql) ?? ''} />
          </div>
        </div>
      )}

      {/* multi-step SQL / Python lineage */}
      {ask.steps && ask.steps.length > 1 && (
        <div className="border-t border-line px-6 py-4">
          <button
            type="button"
            onClick={() => setStepsOpen((v) => !v)}
            className="text-xs font-semibold text-brand-text hover:underline"
          >
            {stepsOpen ? 'Hide analytical steps' : `Show ${ask.steps.length} analytical steps (SQL + Python)`}
          </button>
          {stepsOpen && (
            <div className="mt-4 space-y-3">
              {ask.steps.map((st) => (
                <div key={st.step_id} className="rounded-xl border border-line bg-surface-2 p-4">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">
                      {st.step_id}: {st.title}
                    </span>
                    <span className="font-mono text-muted">
                      {st.kind.toUpperCase()} | {st.status} | {st.elapsed_ms} ms
                    </span>
                  </div>
                  {st.sql && <SqlBlock sql={st.sql} />}
                  {st.code && (
                    <pre className="mt-2 max-h-48 overflow-auto rounded-lg border border-line bg-bg p-3 font-mono text-xs text-muted">
                      {st.code}
                    </pre>
                  )}
                  {st.rows.length > 0 && (
                    <div className="mt-3">
                      <ResultTable
                        columns={st.columns}
                        rows={st.rows}
                        max={8}
                        highlightCell={activeCitation?.step_id === st.step_id ? highlightCell : null}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* actions */}
      <div className="flex flex-wrap items-center gap-3 border-t border-line p-5">
        <button onClick={onReceipt} className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-on-brand">
          Open the receipt
        </button>

        {(showAnswer || ask.narrative || (ask.steps && ask.steps.length > 0)) && (
          <button
            type="button"
            onClick={() => download(ask, 'brief')}
            className="rounded-full border border-line px-4 py-2 text-sm text-ink hover:border-brand"
          >
            Download Executive Brief (.md)
          </button>
        )}

        {ask.level === 'trusted' && !flagged && (
          <button onClick={() => setFlagOpen((v) => !v)} className="rounded-full border border-line px-5 py-2 text-sm text-ink hover:border-lv-red">
            Flag as wrong
          </button>
        )}
        {ask.level !== 'trusted' && !effectiveApproved && !ask.options && (
          <span className="text-sm text-muted">
            {ask.review_id ? <Link to={`/review/${ask.review_id}`} className="text-brand-text hover:underline">Inspect or override SQL</Link> : null}
          </span>
        )}
        {flagged && <span className="text-sm text-lv-yellow">Flagged for review.</span>}
        {err && <span className="text-sm text-lv-red">{err}</span>}

        <span className="ml-auto text-xs text-muted">
          {ask.cache_hit && ask.cached_at ? `Answered from cache, first checked at ${formatDate(ask.cached_at)}. ` : ''}
          {ask.model_label}, {seconds(ask.latency_ms)}
        </span>
      </div>

      {flagOpen && (
        <div className="border-t border-line p-5">
          <label className="mb-2 block text-sm">What looks wrong? (optional)</label>
          <div className="flex gap-3">
            <input
              value={flagNote}
              onChange={(e) => setFlagNote(e.target.value)}
              placeholder="For example: this should exclude cancelled orders"
              className="min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-4 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
            <button onClick={() => void flag()} disabled={busy} className="rounded-xl bg-lv-red px-5 py-2 text-sm font-bold text-bg disabled:opacity-50">
              Flag it
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
