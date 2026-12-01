/* TxxT UI 原语（v1）
 * 契约：只读 --tx-* 令牌；类名 .tx-* 是唯一契约，React 组件与 innerHTML 模板共用。
 * 新增组件前先改 docs/设计系统-站点审查与方案-2026-11-30.md §6.3 的规格表。
 *
 * 只收「有消费方」的组件。2026-12-01 删掉 Card / Kbd / StatHud / Meter：
 * 首页两张下载卡与墨潮 HUD 都是自建结构，这四个原语从落地起就没有调用方，
 * 留在清单里只会让人以为站点有三套样式。要复活从 git 历史捡回。
 */
import './components.css';

export { Button, IconButton } from './Button';
export type { ButtonProps, ButtonSize, ButtonVariant, IconButtonProps } from './Button';

export { Tabs } from './Tabs';
export type { TabItem, TabsProps } from './Tabs';

export { Tag } from './Tag';
export type { TagProps } from './Tag';

export { cx } from './cx';
