/* TxxT UI 原语（v1）
 * 契约：只读 --tx-* 令牌；类名 .tx-* 是唯一契约，React 组件与 innerHTML 模板共用。
 * 新增组件前先改 docs/设计系统-站点审查与方案-2026-11-30.md §6.3 的规格表。
 */
import './components.css';

export { Button, IconButton } from './Button';
export type { ButtonProps, ButtonSize, ButtonVariant, IconButtonProps } from './Button';

export { Card } from './Card';
export type { CardProps } from './Card';

export { Tabs } from './Tabs';
export type { TabItem, TabsProps } from './Tabs';

export { Kbd, Tag } from './Tag';
export type { TagProps } from './Tag';

export { Meter, StatHud } from './StatHud';
export type { MeterProps, StatItem } from './StatHud';

export { cx } from './cx';
