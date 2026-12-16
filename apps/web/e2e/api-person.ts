/**
 * A person that talks to the server from the test itself (not from a browser):
 * its own key, identity and tier of a character. Used to put data in place
 * (events, a closure) that the screens then show.
 */
import {
  createRecord,
  createSignedCode,
  generateDeviceKey,
  identityIdForKey,
  signerFromKeyPair,
  type BodyOf,
  type RecordTypeKey,
} from '@beroun/records';
import { E2E_ACCESS_CODE } from '../playwright.config';

export async function apiPerson(baseURL: string, persona: string) {
  const login = await fetch(`${baseURL}/api/access`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: E2E_ACCESS_CODE }),
  });
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  const signer = await signerFromKeyPair(await generateDeviceKey());
  const identity = await identityIdForKey(signer.key);

  const sign = <K extends RecordTypeKey>(
    type: K,
    body: BodyOf<K>,
    options: { actingFor?: string; expiresAt?: string | null } = {},
  ) => createRecord(type, body, { instance: 'beroun', author: identity, signer, ...options });

  const post = async (record: unknown) => {
    const res = await fetch(`${baseURL}/api/records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(record),
    });
    if (!res.ok) throw new Error(`POST /api/records ${res.status}: ${await res.text()}`);
    return (await res.json()) as { hash: string };
  };

  const person = {
    identity,
    sign,
    post,
    async create<K extends RecordTypeKey>(
      type: K,
      body: BodyOf<K>,
      options: { actingFor?: string; expiresAt?: string | null } = {},
    ) {
      return post(await sign(type, body, options));
    },
  };
  await person.create('identity', { nickname: `Test ${persona}` });
  const code = await createSignedCode('session', { identity }, signer, { ttlSeconds: 300 });
  const setup = await fetch(`${baseURL}/api/identity/personas/setup`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
      Authorization: `Signed ${code}`,
    },
    body: JSON.stringify({ persona }),
  });
  if (!setup.ok) throw new Error(`personas/setup ${setup.status}: ${await setup.text()}`);
  const info = (await (
    await fetch(`${baseURL}/api/identities/${encodeURIComponent(identity)}`, {
      headers: { Cookie: cookie },
    })
  ).json()) as { memberships: { institution: string; role: string }[] };
  return { ...person, institution: info.memberships[0]?.institution ?? null };
}
