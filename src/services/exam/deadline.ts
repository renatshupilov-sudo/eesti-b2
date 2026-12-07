type DeadlineSession = { deadline: number; submittedAt: number | null };
export function remainingMs(s: DeadlineSession, now = Date.now()): number {
  return s.submittedAt !== null ? 0 : Math.max(0, s.deadline - now);
}
export function isExpired(s: DeadlineSession, now = Date.now()): boolean {
  return now >= s.deadline;
}
export function submit<T extends DeadlineSession>(s: T, now = Date.now()): T {
  return s.submittedAt !== null ? s : { ...s, submittedAt: Math.min(now, s.deadline) };
}
