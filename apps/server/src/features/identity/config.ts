/** Settings of the identity feature, read from the environment. See .env.example. */
export interface IdentityConfig {
  /** An anonymous identity that was not used for this long expires. */
  anonymousTtlSeconds: number;
  /** How often the expiry job runs. */
  expiryIntervalSeconds: number;
  /** Waiting period of recovery through friends. Production: 48 hours. */
  recoveryWaitSeconds: number;
  /** May the demo skip the waiting period with one tap? */
  recoveryAllowSkip: boolean;
  /** How long a friend code, an office code or a recovery code is valid. */
  friendCodeSeconds: number;
  verifyCodeSeconds: number;
}

function positive(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`Neplatná hodnota ${name}: ${raw}`);
  return value;
}

export function readIdentityConfig(env: NodeJS.ProcessEnv = process.env): IdentityConfig {
  return {
    anonymousTtlSeconds: positive(env, 'ANONYMOUS_IDENTITY_TTL_SECONDS', 30 * 24 * 3600),
    expiryIntervalSeconds: positive(env, 'ANONYMOUS_EXPIRY_INTERVAL_SECONDS', 3600),
    recoveryWaitSeconds: positive(env, 'RECOVERY_WAIT_SECONDS', 120),
    recoveryAllowSkip: env.RECOVERY_ALLOW_SKIP !== 'false',
    friendCodeSeconds: 120,
    verifyCodeSeconds: 900,
  };
}
