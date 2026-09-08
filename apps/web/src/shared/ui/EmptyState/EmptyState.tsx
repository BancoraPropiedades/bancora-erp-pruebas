import type { ComponentType, ReactNode, SVGProps } from 'react';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  description: ReactNode;
}

export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <Icon />
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}
