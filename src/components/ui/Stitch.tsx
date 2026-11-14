/** The stitched red band that sews a lead photo to the label below it. Used there and nowhere else. */
export default function Stitch() {
  return (
    <div aria-hidden="true" className="h-[30px] bg-red flex flex-col justify-between py-1.5">
      <div className="border-t-2 border-dashed border-paper/85" />
      <div className="border-t-2 border-dashed border-paper/85" />
    </div>
  )
}
