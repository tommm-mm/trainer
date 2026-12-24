import Link from "next/link";
import { PageShell } from "@/components/bottom-nav";
import { CoachInbox } from "@/components/coach-inbox";
import { btnSmall } from "@/components/ui";
import { addDays, formatDay, mondayOf, weekDays } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { readinessScore } from "@/lib/readiness";
import { TRAVEL_LABEL } from "@/lib/week-checks";
import { createClient } from "@/lib/supabase/server";
import { resolveFlag } from "../week/actions";
import { SyncButton } from "../week/sync-button";
import { FeedbackCard } from "../week/feedback-card";
import { QuickCheckin } from "../week/quick-checkin";
import { dayState, loadWeek, type WeekData } from "../week/load";
import { CallCard } from "../today/call-card";
import { LighterCard } from "../today/lighter-card";
import { Dials } from "../today/dials";
import { BAND_LOOK } from "@/components/dial";
import { DaySessions } from "@/components/day-sessions";
import { dayLoad, dayTotal, sessionEstimate } from "@/lib/day-load";
import { sessionKind } from "@/lib/sessions";
import { lighterVersion } from "@/lib/lighter";
import { LOW_SCORE, todayCall, type Call } from "@/lib/today-call";
import { LastSessionCard, WeekCard, type WeekBar } from "../today/more-cards";
import { InlineButton, NeedCard, ProposedSessions, type ProposedWeek } from "../today/needs-you";
import { approveTrip } from "../plan/travel-actions";

// Today: am I ready, what do I do, what needs me. The week lives on Plan.
export default async function TodayPage() {
  const supabase = await createClient();
  const [w, lastRes] = await Promise.all([
    loadWeek(undefined),
    // The last 3 sessions (any day), for the "Last session" card.
    supabase
      .from("activities")
      .select("id, date, type, name, distance_km, avg_pace, avg_hr, duration_min, rpe, feeling_score, run_detail")
      .neq("type", "other")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(3),
  ]);
  const { today, plans, templateName, seasonWeek, weekLoad, inbox, flags, pendingFeedback, nextFeedback } = w;

  const todayPlans = plans.filter((p) => p.day === today && p.status !== "proposed");
  const plan = w.action?.kind === "plan" ? (plans.find((p) => p.id === (w.action as { planId: string }).planId) ?? null) : null;
  const todaySessions = weekLoad?.sessions.filter((s) => s.date === today && s.type !== "other") ?? [];
  const load = weekLoad ? dayLoad(today, plans, weekLoad.sessions, weekLoad.athlete.calibration) : null;
  const readiness = readinessScore(w.wellness, today);
  const call = todayCall({
    readiness,
    action: w.action,
    hard: !!plan && lighterVersion(plan) !== null,
    kind: plan ? sessionKind(plan.session_type) : null,
    finished: todaySessions.length > 0 && todayPlans.every((p) => p.status === "completed"),
  });
  // A low score from last night and a big run today: offer its easier version (only a tap applies it).
  const low = readiness?.date === today && readiness.score < LOW_SCORE;
  const lighter = low && plan && w.action?.kind === "plan" ? lighterVersion(plan) : null;
  const cal = weekLoad?.athlete.calibration;
  const before = plan && cal ? sessionEstimate(plan, cal) : null;
  const after = lighter && cal ? sessionEstimate(lighter, cal) : null;
  const estimates: [number, number] | null = before && after ? [before, after] : null;
  const normalCard = (c: Call) => (
    <CallCard
      call={c}
      action={w.action}
      plan={plan}
      picker={w.picker}
      stale={!!readiness && readiness.date !== today}
      signals={w.recovery?.signals ?? []}
    />
  );
  // Proposed sessions of this week and next (the coach plans ahead).
  const proposedWeeks: ProposedWeek[] = w.picker.weeks
    .map((monday, i) => ({
      monday,
      title: i === 0 ? "This week" : i === 1 ? "Next week" : formatDay(monday),
      sessions: w.picker.slots.filter((s) => s.status === "proposed" && mondayOf(s.day) === monday),
      // Only this week's checks are loaded here.
      warnings: monday === w.monday ? w.checks : null,
    }))
    .filter((x) => x.sessions.length > 0);
  const proposedSessions = proposedWeeks.reduce((n, x) => n + x.sessions.length, 0);
  const changes = (inbox?.items.length ?? 0) + (inbox?.questions.length ?? 0);
  const proposals = changes + proposedSessions;
  const tripsProposed = w.trips.filter((t) => t.status === "proposed");
  const travelToday = w.travel.get(today);
  // A session of today waiting for feedback already asks about the calves.
  const askLegs = w.showQuickCheckin && !pendingFeedback.some((a) => a.date === today);
  const needs = (proposals > 0 ? 1 : 0) + (tripsProposed.length > 0 ? 1 : 0) + flags.length + (nextFeedback ? 1 : 0) + (askLegs ? 1 : 0);
  const blockLine = seasonWeek
    ? `${seasonWeek.block.name} · week ${seasonWeek.weekInBlock}/${seasonWeek.block.weeks.length}${seasonWeek.week.is_deload ? " · lighter" : ""}`
    : null;

  return (
    <PageShell active="/" tint={BAND_LOOK[readiness?.band ?? "unknown"].tint}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] text-neutral-300">{[formatDay(today), blockLine].filter(Boolean).join(" · ")}</p>
          <h1 className="text-3xl font-bold tracking-tight">Today</h1>
        </div>
        <Link
          href="/settings"
          aria-label="Settings"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-neutral-300"
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </Link>
      </header>

      <div className="mb-3">
        <SyncButton stale={w.syncWarning !== null} />
      </div>
      {w.syncWarning && (
        <Link
          href="/settings"
          className={`mb-4 block rounded-xl border px-4 py-3 text-sm ${
            w.syncWarning.level === "red" ? "border-red-500/40 bg-red-500/10 text-red-200" : "border-amber-500/40 bg-amber-500/10 text-amber-200"
          }`}
        >
          Garmin last synced {w.syncWarning.value}.{w.lastSyncError ? ` Last attempt failed: ${w.lastSyncError}` : ""}{" "}
          <span className="text-neutral-400">Settings →</span>
        </Link>
      )}
      {w.loadError && (
        <p className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">Couldn&apos;t load data: {w.loadError.message}</p>
      )}

      <Dials r={readiness} load={load} />

      {plan && lighter && readiness ? (
        <LighterCard
          call={call}
          plan={plan}
          lighter={lighter}
          loads={estimates}
          score={readiness.score}
          picker={w.picker}
          signals={w.recovery?.signals ?? []}
        >
          {normalCard({ title: "Keeping the plan", text: "Warm up slowly, and stop the hard part if it feels wrong." })}
        </LighterCard>
      ) : (
        normalCard(call)
      )}
      {travelToday && (
        <p className="mb-4 rounded-xl bg-sky-500/10 px-3 py-2 text-sm text-sky-200">
          ✈ Travel · {TRAVEL_LABEL[travelToday.kind].toLowerCase()} today{travelToday.note ? ` · ${travelToday.note}` : ""}
        </p>
      )}
      {(todayPlans.length > 0 || todaySessions.length > 0) && (
        <section className="mb-5">
          <h2 className="mb-2 flex items-baseline justify-between text-base font-semibold">
            Your day
            {load && load.left > 0 && (
              <span className="text-[13px] font-normal text-neutral-400">
                {load.done} of ~{dayTotal(load)} load
              </span>
            )}
          </h2>
          <DaySessions plans={todayPlans} sessions={todaySessions} calibration={weekLoad?.athlete.calibration ?? null} templateName={templateName} />
        </section>
      )}

      {needs > 0 && (
        <section className="mb-4 flex flex-col gap-2.5">
          <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-neutral-400">
            Needs you
            <span className="rounded-full bg-amber-400 px-1.5 font-bold tracking-normal text-neutral-950">{needs}</span>
          </p>

          {flags.map((f) => (
            <div key={f.id} className="flex items-start justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
              <div className="text-sm">
                <p className="font-medium text-amber-200">⚑ {f.type.replace(/_/g, " ")}</p>
                <p className="text-amber-100/80">{f.description}</p>
              </div>
              <InlineButton action={resolveFlag.bind(null, f.id)} className={`${btnSmall} h-10 px-4`}>
                Resolve
              </InlineButton>
            </div>
          ))}

          {proposals > 0 && (
            <NeedCard
              title="PT proposals"
              sub={[
                proposedSessions > 0 ? `${proposedSessions} session${proposedSessions === 1 ? "" : "s"}` : null,
                changes > 0 ? `${changes} change${changes === 1 ? "" : "s"}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            >
              <ProposedSessions weeks={proposedWeeks} />
              {inbox && <CoachInbox items={inbox.items} questions={inbox.questions} bare />}
            </NeedCard>
          )}

          {tripsProposed.length > 0 && (
            <NeedCard title="✈ Trip proposed by your PT" sub={`${tripsProposed.length} to approve`}>
              {tripsProposed.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">
                      {formatDay(t.start_date)}
                      {t.end_date !== t.start_date ? ` – ${formatDay(t.end_date)}` : ""} · {TRAVEL_LABEL[t.kind]}
                    </p>
                    {t.note && <p className="text-xs text-neutral-400">{t.note}</p>}
                  </div>
                  <InlineButton action={approveTrip.bind(null, t.id)} className="h-10 shrink-0 rounded-full bg-emerald-500 px-4 text-xs font-semibold text-neutral-950">
                    Approve
                  </InlineButton>
                </div>
              ))}
              <Link href="/plan#travel" className="text-sm font-semibold text-emerald-400">
                Reject or add trips on Plan ›
              </Link>
            </NeedCard>
          )}

          {nextFeedback && (
            <NeedCard
              key={nextFeedback.id}
              title={`How did it go? ${nextFeedback.name ?? (nextFeedback.type === "run" ? "Run" : "Strength")}`}
              sub={[
                formatDay(nextFeedback.date),
                nextFeedback.distance_km ? `${formatNumber(nextFeedback.distance_km)} km` : null,
                nextFeedback.avg_pace ? `${nextFeedback.avg_pace}/km` : null,
                !nextFeedback.distance_km && nextFeedback.duration_min ? `${formatNumber(nextFeedback.duration_min, 0)} min` : null,
                pendingFeedback.length > 1 ? `+${pendingFeedback.length - 1} more` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            >
              <FeedbackCard activityId={nextFeedback.id} />
            </NeedCard>
          )}

          {askLegs && (
            <NeedCard
              title="How are your legs today?"
              sub={`10-second check-in · ${w.daysSinceCheckin === null ? "none yet" : w.daysSinceCheckin === 1 ? "last one yesterday" : `last one ${w.daysSinceCheckin} days ago`}`}
            >
              <QuickCheckin />
            </NeedCard>
          )}
        </section>
      )}

      <LastSessionCard sessions={lastRes.data ?? []} />

      <WeekCard title={`This week · ${formatDay(w.monday)} – ${formatDay(addDays(w.monday, 6))}`} bars={weekBars(w)}>
        <WeekStrip w={w} />
      </WeekCard>
    </PageShell>
  );
}

/** One dot per day: done, planned, missed, rest (inside the week card). */
function WeekStrip({ w }: { w: WeekData }) {
  const days = weekDays(w.monday).map((day) => ({ day, state: day === w.today && dayState(w, day) !== "done" ? "today" : dayState(w, day) }));
  const dot: Record<string, string> = {
    done: "h-3.5 w-3.5 bg-emerald-400",
    today: "h-3.5 w-3.5 border-2 border-neutral-100",
    planned: "h-3.5 w-3.5 border-2 border-neutral-600",
    changed: "h-3.5 w-3.5 bg-amber-400",
    proposed: "h-3.5 w-3.5 border-2 border-dashed border-emerald-500",
    missed: "h-3.5 w-3.5 bg-red-400",
    rest: "h-1.5 w-1.5 bg-neutral-700",
  };
  return (
    <>
      <div className="grid grid-cols-7 text-center text-[11px] text-neutral-400">
        {days.map((d, i) => (
          <div key={d.day} className="flex flex-col items-center gap-1.5">
            <span>{"MTWTFSS"[i]}</span>
            <span className="flex h-3.5 items-center">
              <span className={`rounded-full ${dot[d.state]}`} />
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

/** Run km, gym sessions and sessions done vs this week's targets. */
function weekBars(w: WeekData): WeekBar[] {
  const planned = w.plans.filter((p) => p.status !== "proposed");
  const kmTarget = Number(w.seasonWeek?.week.run_km ?? w.plannedKm);
  const done = weekDays(w.monday).filter((d) => dayState(w, d) === "done").length;
  const days = new Set(planned.map((p) => p.day)).size;
  return [
    { label: "Run km", done: w.doneKm, target: kmTarget, text: `${Math.round(w.doneKm)} / ${Math.round(kmTarget)}`, color: "#34d399" },
    { label: "Gym", done: w.gymDates.length, target: w.gymTarget, text: `${w.gymDates.length} / ${w.gymTarget}`, color: "#60a5fa" },
    { label: "Training days", done, target: days, text: `${done} / ${days}`, color: "#a78bfa" },
  ];
}
