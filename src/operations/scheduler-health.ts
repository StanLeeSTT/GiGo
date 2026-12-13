export type SchedulerHealthStatus = "ready" | "degraded" | "not_configured" | "unknown";

export interface SchedulerHealthInput {
  /** True only when the Worker can see the required server-side credential. Never pass its value. */
  credentialConfigured: boolean;
  /** True only after the health probe has read the private scheduler heartbeat table. */
  databaseProbeSucceeded: boolean;
  /** Timestamp of the last persisted scheduler heartbeat, or null when none exists. */
  lastHeartbeatAt: string | null;
  /** Outcome recorded by the last heartbeat. */
  lastOutcome: "success" | "failure" | null;
  /** Current time is injected to keep this function deterministic and testable. */
  now: Date;
  /** Maximum acceptable heartbeat age in milliseconds. Defaults to five minutes. */
  staleAfterMs?: number;
}

export interface SchedulerHealth {
  status: SchedulerHealthStatus;
  reason: string;
  last_heartbeat_at: string | null;
  heartbeat_age_ms: number | null;
}

/**
 * Derive scheduler health only from verified configuration and persisted runtime
 * evidence. A Cron declaration or an enabled schedule is not proof of execution.
 */
export function deriveSchedulerHealth(input: SchedulerHealthInput): SchedulerHealth {
  const staleAfterMs = input.staleAfterMs ?? 5 * 60 * 1000;
  if (!input.credentialConfigured) {
    return { status: "not_configured", reason: "SCHEDULER_CREDENTIAL_MISSING", last_heartbeat_at: input.lastHeartbeatAt, heartbeat_age_ms: null };
  }
  if (!input.databaseProbeSucceeded) {
    return { status: "not_configured", reason: "SCHEDULER_DATABASE_UNAVAILABLE", last_heartbeat_at: input.lastHeartbeatAt, heartbeat_age_ms: null };
  }
  if (!input.lastHeartbeatAt || !input.lastOutcome) {
    return { status: "unknown", reason: "NO_PERSISTED_HEARTBEAT", last_heartbeat_at: null, heartbeat_age_ms: null };
  }
  const heartbeatMs = Date.parse(input.lastHeartbeatAt);
  if (!Number.isFinite(heartbeatMs)) {
    return { status: "unknown", reason: "INVALID_HEARTBEAT_TIMESTAMP", last_heartbeat_at: input.lastHeartbeatAt, heartbeat_age_ms: null };
  }
  const nowMs = input.now.getTime();
  if (!Number.isFinite(nowMs)) {
    return { status: "unknown", reason: "INVALID_CURRENT_TIMESTAMP", last_heartbeat_at: input.lastHeartbeatAt, heartbeat_age_ms: null };
  }
  const age = nowMs - heartbeatMs;
  if (age < 0) {
    return { status: "unknown", reason: "HEARTBEAT_FROM_FUTURE", last_heartbeat_at: input.lastHeartbeatAt, heartbeat_age_ms: age };
  }
  if (input.lastOutcome !== "success") {
    return { status: "degraded", reason: "LAST_SCHEDULER_RUN_FAILED", last_heartbeat_at: input.lastHeartbeatAt, heartbeat_age_ms: age };
  }
  if (!Number.isFinite(staleAfterMs) || staleAfterMs <= 0 || age > staleAfterMs) {
    return { status: "degraded", reason: "HEARTBEAT_STALE", last_heartbeat_at: input.lastHeartbeatAt, heartbeat_age_ms: age };
  }
  return { status: "ready", reason: "RECENT_SUCCESSFUL_HEARTBEAT", last_heartbeat_at: input.lastHeartbeatAt, heartbeat_age_ms: age };
}
