import { useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { cx } from './cx';

export type TabItem = {
  id: string;
  label: ReactNode;
  badge?: ReactNode;
  href?: string;
};

export type TabsProps = {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  /** tablist 的可读名称，例如「页面分区」 */
  label: string;
  className?: string;
};

/**
 * 页签。←/→/Home/End 切换并按 WAI-ARIA tablist 模式移动焦点；
 * 选中项 tabIndex=0，其余 -1，Tab 键只落在当前项上。
 */
export function Tabs({ items, value, onChange, label, className }: TabsProps) {
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const onKeyDown = (e: KeyboardEvent<HTMLAnchorElement>, index: number) => {
    let next = index;
    if (e.key === 'ArrowRight') next = (index + 1) % items.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else return;
    e.preventDefault();
    onChange(items[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div className={cx('tx-tabs', className)} role="tablist" aria-label={label}>
      {items.map((item, i) => {
        const selected = item.id === value;
        return (
          <a
            key={item.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`tab-${item.id}`}
            className="tx-tab"
            role="tab"
            href={item.href ?? `#${item.id}`}
            aria-selected={selected}
            aria-controls={item.id}
            tabIndex={selected ? 0 : -1}
            onKeyDown={(e) => onKeyDown(e, i)}
            onClick={() => onChange(item.id)}
          >
            {item.label}
            {item.badge != null && <b className="tx-tab__badge">{item.badge}</b>}
          </a>
        );
      })}
    </div>
  );
}
