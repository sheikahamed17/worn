import { cn } from '@/lib/utils'
import { swatchClass } from '@/lib/swatch'

interface Props {
  src?: string | null
  /** The item's colour words; they pick the swatch shown when there is no photo. */
  colors?: string[] | null
  className?: string
  alt?: string
}

/**
 * An item's photograph, laid over a swatch of the item's own colour. A missing or
 * broken photo simply leaves the swatch showing, so there is never a grey box.
 */
export default function ItemPhoto({ src, colors, className, alt = '' }: Props) {
  return (
    <div className={cn('relative overflow-hidden', swatchClass(colors), className)}>
      {src && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => { e.currentTarget.hidden = true }}
        />
      )}
    </div>
  )
}
