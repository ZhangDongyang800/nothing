import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 's' | 'm' | 'l';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 占满父级宽度 */
  block?: boolean;
  /** 文字前的图标（16px 线性图标或字符） */
  icon?: ReactNode;
};

/** 主按钮。四种语气、三档高度；文字最小 12px（令牌 --tx-fs-caption）。 */
export function Button({
  variant = 'secondary',
  size = 'm',
  block = false,
  icon,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={cx('tx-btn', `tx-btn--${variant}`, `tx-btn--${size}`, block && 'tx-btn--block', className)}
    >
      {icon}
      {children}
    </button>
  );
}

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** 必填：图标按钮没有可见文字，读屏依赖它 */
  label: string;
  size?: 'm' | 'l';
};

/** 只有图标的按钮。尺寸 32/44，必须给 label。 */
export function IconButton({ label, size = 'm', className, type = 'button', children, ...rest }: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      title={rest.title ?? label}
      className={cx('tx-icon-btn', size === 'l' && 'tx-icon-btn--l', className)}
    >
      {children}
    </button>
  );
}
