import { RecordTypes, type BodyOf } from '@beroun/records';
import { Tag } from '@beroun/ui';
import { Link } from 'react-router';
import { Cover } from '../../visual/Cover';
import { emojiFor } from '../../visual/emoji';
import { useMyInstitutions, styles, useInstitutions, useRecordList, bodyOf } from './shared';

export default function ClubList() {
  const beroun = useInstitutions('beroun');
  const kd = useInstitutions('kralovy-dvur');
  const mine = new Set(useMyInstitutions().map((m) => m.institution));
  const clubs = [...beroun, ...kd].filter((i) => i.kind === 'club' || mine.has(i.id));
  const pages = useRecordList(
    { type: RecordTypes.club.type, instance: ['beroun', 'kralovy-dvur'], limit: 100 },
    { watch: [RecordTypes.club.type] },
  );
  const recruiting = new Map<string, boolean>();
  for (const item of [...pages.items].reverse()) {
    const body = bodyOf<BodyOf<'club'>>(item);
    recruiting.set(body.institution, body.recruiting);
  }
  const sorted = [...clubs].sort(
    (a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)) || a.name.localeCompare(b.name, 'cs'),
  );

  return (
    <div className={styles.stack}>
      <h1 className={styles.title}>Spolky</h1>
      <p className={styles.lead}>
        Každý oddíl a spolek má svůj prostor: tréninky, docházku, kroužky a nábor. Spolek je
        instituce, nový založíš v <Link to="/app/identita/instituce">Já a ověření → Instituce</Link>
        .
      </p>
      {sorted.length === 0 ? <p className={styles.meta}>Načítám…</p> : null}
      <ul className={styles.list} data-testid="club-list">
        {sorted.map((club) => (
          <li key={club.id}>
            <Link
              to={`/app/spolky/${encodeURIComponent(club.id)}`}
              className={`${styles.link} ${styles.pictureLink}`}
              data-testid="club-link"
            >
              <Cover
                className={styles.cover}
                emoji={emojiFor(`${club.name} ${club.description ?? ''}`, '🤝')}
                fillKey={club.id}
              />
              <span className={styles.itemText}>
                <strong>{club.name}</strong>
                <span className={styles.meta}>
                  {club.members} členů{club.description ? ` · ${club.description}` : ''}
                </span>
              </span>
              <span className={styles.row}>
                {mine.has(club.id) ? <Tag tone="success">jsem členem</Tag> : null}
                {recruiting.get(club.id) ? <Tag tone="accent">nábor</Tag> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
