import {
  EXTRA_MM,
  PIC_MIN_MM,
  PIC_USUAL_MAX_MM,
  photoSpec,
  picMaxMm,
  type Pointer as PointerSpec,
} from "@/lib/roomImages";
import type { RoomType, TierId } from "@/lib/types";

/**
 * The package pictures for a room, with pointers like the package PDF: a dot on the unit and a line out to its label.
 * Only the units the chosen package includes get a pointer.
 */
export default function RoomPhotos({
  type,
  tier,
  picMm,
  extraMm = EXTRA_MM,
  topGapMm = 0,
}: {
  /** extra space in mm above the picture, so blank space sits between plan and picture, not at the page bottom */
  topGapMm?: number;
  type: RoomType | "common";
  tier: TierId;
  /** width in mm of the main picture; the layout (lib/pdfLayout.ts) sizes it to fill the page */
  picMm?: number;
  /** height in mm of the row of extra pictures */
  extraMm?: number;
}) {
  const spec = photoSpec(type, tier);
  if (!spec) return null;
  const { set, pointers, pad } = spec;
  const padH = (pad.left + pad.right) / 100;
  const pic = Math.max(
    PIC_MIN_MM,
    Math.min(picMaxMm(pad.left + pad.right), picMm ?? 110),
  );
  const outerMm = pic / (1 - padH);
  return (
    <div
      className="avoid-break mt-5 [break-before:avoid]"
      style={topGapMm ? { marginTop: `${5.3 + topGapMm}mm` } : undefined}
      data-fit="photo"
      data-pad-h={padH}
      data-pic-min={PIC_MIN_MM}
      data-pic-use={Math.max(
        PIC_MIN_MM,
        Math.min(
          pointers.length === 0 ? 135 : PIC_USUAL_MAX_MM,
          picMaxMm(pad.left + pad.right),
        ),
      )}
      data-pic-cap={picMaxMm(pad.left + pad.right)}
    >
      <div
        data-fit="pic"
        className="mx-auto"
        style={{
          width: "100%",
          maxWidth: `${outerMm.toFixed(1)}mm`,
          paddingLeft: `${pad.left}%`,
          paddingRight: `${pad.right}%`,
          paddingTop: `${pad.top}%`,
          paddingBottom: `${pad.bottom}%`,
        }}
      >
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={set.main} alt="" className="block w-full" />
          {pointers.map((p) => (
            <Pointer key={p.item} p={p} />
          ))}
        </div>
      </div>
      {set.more.length > 0 && (
        <div
          data-fit="extrasrow"
          className="mx-auto mt-3 flex gap-3"
          style={{ maxWidth: `${Math.max(pic, 140).toFixed(1)}mm` }}
        >
          {set.more.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt=""
              data-fit="extra"
              className="min-w-0 flex-1 basis-0 object-cover"
              style={{ height: `${extraMm}mm` }}
            />
          ))}
        </div>
      )}
      <p className="mt-2 text-[9px] italic text-grey">
        Images shown are for illustration purposes only. Actual design may vary
        based on client requirements.
      </p>
    </div>
  );
}

const BLUE = "#1c3f94";

function Pointer({ p }: { p: PointerSpec }) {
  const x = `${p.x * 100}%`;
  const y = `${p.y * 100}%`;
  const dot = (
    <span
      className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
      style={{ left: x, top: y, background: BLUE }}
    />
  );
  const label = "absolute text-[10px] font-medium leading-tight text-ink";
  const drop = (p.drop ?? 0) * 6;
  if (p.side === "right")
    return (
      <>
        {dot}
        <span
          className="absolute h-px"
          style={{
            left: x,
            top: y,
            width: `calc(${(1 - p.x) * 100}% + 3%)`,
            background: BLUE,
          }}
        />
        <span
          className={label}
          style={{
            left: "calc(100% + 4%)",
            top: y,
            transform: "translateY(-50%)",
            width: "18%",
          }}
        >
          {p.label}
        </span>
      </>
    );
  if (p.side === "left")
    return (
      <>
        {dot}
        <span
          className="absolute h-px"
          style={{
            right: `${(1 - p.x) * 100}%`,
            top: y,
            width: `calc(${p.x * 100}% + 3%)`,
            background: BLUE,
          }}
        />
        <span
          className={`${label} text-right`}
          style={{
            right: "calc(100% + 4%)",
            top: y,
            transform: "translateY(-50%)",
            width: "18%",
          }}
        >
          {p.label}
        </span>
      </>
    );
  if (p.side === "top")
    return (
      <>
        {dot}
        <span
          className="absolute w-px"
          style={{
            left: x,
            bottom: `${(1 - p.y) * 100}%`,
            height: `calc(${p.y * 100}% + 5%)`,
            background: BLUE,
          }}
        />
        <span
          className={`${label} text-center`}
          style={{
            left: x,
            bottom: "calc(100% + 5.5%)",
            transform: "translateX(-50%)",
            width: "24%",
          }}
        >
          {p.label}
        </span>
      </>
    );
  return (
    <>
      {dot}
      <span
        className="absolute w-px"
        style={{
          left: x,
          top: y,
          height: `calc(${(1 - p.y) * 100}% + ${5 + drop}%)`,
          background: BLUE,
        }}
      />
      <span
        className={`${label} text-center`}
        style={{
          left: x,
          top: `calc(100% + ${5.5 + drop}%)`,
          transform: "translateX(-50%)",
          width: "24%",
        }}
      >
        {p.label}
      </span>
    </>
  );
}
