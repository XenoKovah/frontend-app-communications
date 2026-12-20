/**
 * "Don't send to" options.
 *
 * These live in the same `editor.emailRecipients` list as the "Send to" options and travel to the LMS through the
 * same `send_to` / `targets` payload, but the LMS subtracts them from the recipient list instead of adding to it.
 * Keeping them in one list means scheduling, editing and the task history all round-trip them for free.
 *
 * NOTE: exclusion values must not contain a hyphen. Scheduled emails come back from the API as `short_display()`
 * strings and BulkEmailScheduledEmailsTable turns every hyphen back into a colon when it reloads them into the
 * editor (that is how `cohort-<name>` becomes `cohort:<name>` again).
 */
export const EXCLUDE_COMPLETED = 'exclude_completed';

export const EXCLUSION_GROUPS = [EXCLUDE_COMPLETED];

/**
 * Returns true if the given recipient group suppresses recipients rather than adding them.
 * @param {string} group a value from `editor.emailRecipients`
 */
export const isExclusionGroup = (group) => EXCLUSION_GROUPS.includes(group);
