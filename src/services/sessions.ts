import type { Session } from '../core/types';
import { readJson, writeJson } from './storage';

/**
 * Session history, newest first. Kept as one JSON value: a session is ~200 bytes,
 * so years of daily practice stay well under a megabyte.
 */
const KEY = 'sessions.v1';

export const loadSessions = () => readJson<Session[]>(KEY, []);

export async function addSession(s: Session): Promise<Session[]> {
  const all = [s, ...(await loadSessions())];
  await writeJson(KEY, all);
  return all;
}

export async function clearSessions(): Promise<void> {
  await writeJson(KEY, []);
}
