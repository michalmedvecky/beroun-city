/** Reading the moderator's public state (/api/moderator): rules, queue, appeals. */
export interface ModerationRules {
  version: string;
  rules: { value: string; name: string; rule: string }[];
  mode: 'openai' | 'wordList' | 'none';
  model: string | null;
  agent: string;
}

export interface ModerationStatus {
  mode: ModerationRules['mode'];
  queue: { count: number; oldest: string | null; lastError: string | null };
}

export interface AppealView {
  appeal: { hash: string; text: string; createdAt: string; author: string };
  label: {
    hash: string;
    value: string;
    reason: string | null;
    model: string | null;
    byAgent: boolean;
  };
  subject: { hash: string; type: string; text: string; author: string } | null;
  decision: {
    hash: string;
    value: string;
    reason: string | null;
    cancels: boolean;
    createdAt: string;
  } | null;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`/api/moderator${path}`, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`Moderace teď neodpovídá (${res.status}).`);
  return (await res.json()) as T;
}

export const moderatorApi = {
  rules: () => get<ModerationRules>('/rules'),
  status: () => get<ModerationStatus>('/status'),
  appeals: (instance: string) =>
    get<{ appeals: AppealView[] }>(`/appeals?instance=${encodeURIComponent(instance)}`),
};
