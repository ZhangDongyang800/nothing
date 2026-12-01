import type { ReactNode } from 'react';
import { cx } from './cx';

export type TagProps = {
  children: ReactNode;
  /** 等宽小字，用于编号 / 版本 / 键位等元信息 */
  mono?: boolean;
  className?: string;
};

/** 事实条、标签、状态。12px，1px 边，纸底。 */
export function Tag({ children, mono = false, className }: TagProps) {
  return <span className={cx('tx-tag', mono && 'tx-tag--mono', className)}>{children}</span>;
}

/** 键帽：空格 / ESC / P。 */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="tx-kbd">{children}</kbd>;
}
