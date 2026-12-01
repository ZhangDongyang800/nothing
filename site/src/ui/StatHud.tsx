import type { ReactNode } from 'react';
import { cx } from './cx';

export type StatItem = {
  label: ReactNode;
  value: ReactNode;
};

/**
 * 一行读数：标签 12px + 数值 16px 等宽数字。
 * 最多 4 组；超出换行，不缩字号（缩字号等于读不出来）。
 */
export function StatHud({ items, className }: { items: StatItem[]; className?: string }) {
  return (
    <div className={cx('tx-hud', className)}>
      {items.map((item, i) => (
        <span className="tx-hud__item" key={i}>
          <span className="tx-hud__label">{item.label}</span>
          <b className="tx-hud__value">{item.value}</b>
        </span>
      ))}
    </div>
  );
}

export type MeterProps = {
  /** 0–1 */
  value: number;
  label?: ReactNode;
  className?: string;
};

/** 进度槽：只改 transform，不触发布局。 */
export function Meter({ value, label, className }: MeterProps) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <div className={cx('tx-meter', className)}>
      {label}
      <div
        className="tx-meter__track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct * 100)}
      >
        <i className="tx-meter__fill" style={{ transform: `scaleX(${pct})` }} />
      </div>
    </div>
  );
}
