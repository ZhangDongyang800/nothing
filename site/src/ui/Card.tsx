import type { ReactNode } from 'react';
import { cx } from './cx';
import { Tag } from './Tag';

export type CardProps = {
  /** 顶部媒体区（预览图 / 插画）。比例固定 4:3。 */
  media?: ReactNode;
  /** 眉标：分类、版本、机器编号 */
  eyebrow?: ReactNode;
  title: ReactNode;
  desc?: ReactNode;
  /** 事实条：2–4 个短标签 */
  facts?: ReactNode[];
  /** 底部动作区，永远贴底 */
  action?: ReactNode;
  size?: 's' | 'm' | 'l';
  /** 去掉硬阴影（用于已经嵌在面板里的卡） */
  flat?: boolean;
  className?: string;
};

/**
 * 卡片。槽位固定：媒体 / 眉标 / 标题 / 说明 / 事实 / 动作。
 * 不允许在卡内自由加层；需要新增槽位先改 DESIGN-SYSTEMS.md。
 */
export function Card({
  media,
  eyebrow,
  title,
  desc,
  facts,
  action,
  size = 'm',
  flat = false,
  className,
}: CardProps) {
  return (
    <article className={cx('tx-card', `tx-card--${size}`, flat && 'tx-card--flat', className)}>
      {media && <div className="tx-card__media">{media}</div>}
      {eyebrow && <span className="tx-card__eyebrow">{eyebrow}</span>}
      <h3 className="tx-card__title">{title}</h3>
      {desc && <p className="tx-card__desc">{desc}</p>}
      {facts && facts.length > 0 && (
        <div className="tx-card__facts">
          {facts.map((f, i) => (
            <Tag key={i}>{f}</Tag>
          ))}
        </div>
      )}
      {action && <div className="tx-card__action">{action}</div>}
    </article>
  );
}
