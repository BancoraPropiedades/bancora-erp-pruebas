import clsx from 'clsx';
import type { HTMLAttributes, ReactNode } from 'react';
import styles from './Card.module.css';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
}

/** Contenedor de superficie genérico — la unidad de composición de las pantallas del CRM. */
export function Card({ className, title, children, ...props }: CardProps) {
  return (
    <div className={clsx(styles.card, className)} {...props}>
      {title ? <div className={styles.title}>{title}</div> : null}
      {children}
    </div>
  );
}
