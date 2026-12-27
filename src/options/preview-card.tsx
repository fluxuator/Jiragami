import { JSX, Ref } from 'preact'

import styles from 'options/preview-card.module.scss'

export type PreviewWidth = 'standard' | 'narrow'

const Stroke = ({ d, className }: { d: string; className: string | undefined }): JSX.Element => (
  <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
)

/**
 * A made-up Jira board card: the title with its badges, one detail line, the epic, and the footer. Only the title is
 * real, the formatter of the board fills it.
 */
export function PreviewCard({
  width,
  cardRef,
  titleRef,
}: {
  width: PreviewWidth
  cardRef: Ref<HTMLDivElement>
  titleRef: Ref<HTMLDivElement>
}): JSX.Element {
  return (
    <div className={styles.column}>
      <div ref={cardRef} className={styles.card} data-width={width} role="figure" aria-label="Card preview">
        <div ref={titleRef} className={styles.title} />
        <span>Checkout</span>
        <span className={styles.epic}>
          <span className={styles['epic-color']} />
          <span className={styles['epic-name']}>ABC-7 Payments and billing</span>
          <Stroke d="M4 6l4 4 4-4" className={styles.glyph} />
        </span>
        <div className={styles.footer}>
          <Stroke d="M3 3h10v10H3zM8 5.5v5M5.5 8h5" className={`${styles.glyph} ${styles.type}`} />
          <span className={styles.key}>ABC-123</span>
          <Stroke
            d="M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8 5v3l2 1.5"
            className={`${styles.glyph} ${styles.age}`}
          />
          <span className={styles.days}>4d</span>
          <Stroke d="M3.5 6l4.5 4 4.5-4" className={`${styles.glyph} ${styles.priority}`} />
          <span className={styles.avatar} aria-hidden="true">
            AB
          </span>
        </div>
      </div>
    </div>
  )
}
