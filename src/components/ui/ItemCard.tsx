import ItemPhoto from './ItemPhoto'
import WashBadge from './WashBadge'
import type { Item } from '@/types'

interface Props {
  item: Item
  onClick: () => void
}

/** One item in the wardrobe grid: the photograph, then its name, brand and wash state. No box. */
export default function ItemCard({ item, onClick }: Props) {
  return (
    <button type="button" onClick={onClick} className="block w-full text-left">
      <ItemPhoto src={item.image_url} colors={item.color} className="w-full aspect-[3/4]" />
      <p className="font-semibold text-[17px] leading-[1.15] mt-2 line-clamp-2">{item.name}</p>
      <div className="flex items-center justify-between gap-2 mt-1">
        <span className="text-[15px] text-ink2 truncate min-w-0">{item.brand ?? ''}</span>
        <WashBadge state={item.wash_state} />
      </div>
    </button>
  )
}
