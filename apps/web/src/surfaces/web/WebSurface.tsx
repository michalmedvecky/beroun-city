import { Card, Header, Tag, XRayButton } from '@beroun/ui';
import { Logo } from '../../shell/Logo';
import { InstanceSwitcher } from '../../shell/InstanceSwitcher';
import styles from '../../shell/Placeholder.module.css';
import { SurfaceLayout } from '../../shell/SurfaceLayout';
import { ThemeToggle } from '../../shell/ThemeToggle';
import { webSurfaceXRay } from '../../xray/surfaces';

/** `/`: the new face of the city website. Content comes from package 13. */
export default function WebSurface() {
  return (
    <SurfaceLayout xray={webSurfaceXRay}>
      <Header
        title={<Logo name="Beroun" to="/" compact />}
        actions={
          <>
            <InstanceSwitcher />
            <ThemeToggle />
            <XRayButton />
          </>
        }
      />
      <main className={styles.main}>
        <section className={styles.hero}>
          <h1>Web města</h1>
          <p>Nová tvář webu města, neoficiálně a jen na ukázku.</p>
        </section>
        <Card title="Zatím prázdno">
          <p className={styles.muted}>
            Aktuality, úřední deska a vyhledávání přibudou s balíkem webu města.
          </p>
          <p>
            <Tag tone="warn">kostra bez obsahu</Tag>
          </p>
        </Card>
      </main>
    </SurfaceLayout>
  );
}
