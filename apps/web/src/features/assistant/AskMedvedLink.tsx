import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { medvedHref } from './api';
import { Bear } from '../../visual/Bear';
import styles from './assistant.module.css';

/**
 * "Zeptej se Medvěda" for other surfaces (city website, guide, display).
 * Opens /app/medved and, with `question`, asks it right away.
 *
 *   <AskMedvedLink question="Kdy jede vlak na Karlštejn?" />
 *   <AskMedvedLink>Zeptej se Medvěda</AskMedvedLink>
 */
export function AskMedvedLink({
  question,
  children,
  className,
}: {
  question?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Link to={medvedHref(question)} className={className ?? styles.link} data-testid="ask-medved">
      {children ?? (
        <>
          <Bear size={28} /> Zeptej se Medvěda
        </>
      )}
    </Link>
  );
}
