import { Card, Header, Tag, XRayButton } from '@beroun/ui';
import { Logo } from '../../shell/Logo';
import styles from '../../shell/Placeholder.module.css';
import { SurfaceLayout } from '../../shell/SurfaceLayout';
import { ThemeToggle } from '../../shell/ThemeToggle';
import { guideSurfaceXRay } from '../../xray/surfaces';

/** `/pruvodce`: tourist guide to the whole district. Content comes from package 11. */
export default function GuideSurface() {
  return (
    <SurfaceLayout xray={guideSurfaceXRay}>
      <Header
        title={<Logo name="Průvodce Berounskem" to="/pruvodce" compact />}
        actions={
          <>
            <ThemeToggle />
            <XRayButton />
          </>
        }
      />
      <main className={styles.main}>
        <section className={styles.hero}>
          <h1>Průvodce okresem</h1>
          <p>Hrady, jeskyně, vyhlídky a akce celého Berounska na jednom místě.</p>
        </section>
        <Card title="Zatím prázdno">
          <p className={styles.muted}>Místa, trasy a tipy přibudou s balíkem průvodce.</p>
          <p>
            <Tag tone="warn">kostra bez obsahu</Tag>
          </p>
        </Card>
      </main>
    </SurfaceLayout>
  );
}
