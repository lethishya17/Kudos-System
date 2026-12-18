export type ModerationAction = 'HIDE_KUDOS' | 'UNHIDE_KUDOS' | 'DELETE_KUDOS';

export interface ModerationAuditEvent {
  action: ModerationAction;
  kudosId: string;
  moderatedBy: string;
  moderatedAt: string;
  reason: string | null;
}

export function logModerationEvent(event: ModerationAuditEvent): void {
  console.info(
    JSON.stringify({
      type: 'MODERATION_AUDIT',
      ...event,
    })
  );
}
