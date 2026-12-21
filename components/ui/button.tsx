import { cva, type VariantProps } from 'class-variance-authority'
import { twMerge } from 'tailwind-merge'
import { clsx } from 'clsx'
const variants = cva('btn', {
  variants: {
    variant: { default: '', primary: 'primary', ghost: 'ghost' },
    size: { default: '', icon: 'icon' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
})
export function Button({
  variant,
  size,
  className,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof variants>) {
  return (
    <button
      type="button"
      className={twMerge(clsx(variants({ variant, size }), className))}
      {...props}
    />
  )
}
