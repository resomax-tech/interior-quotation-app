// Rooms used only by the tests. Not part of the app.
import { uid } from "../lib/samples";
import type { Room, RoomType } from "../lib/types";

export function sampleRooms(): Room[] {
  const r = (
    type: RoomType,
    name: string,
    w: number,
    l: number,
    door: Room["door"]["wall"],
    off: number,
    win: [Room["door"]["wall"], number, number][],
  ): Room => ({
    id: uid(),
    type,
    name,
    w,
    l,
    door: { wall: door, offset: off, width: 3 },
    windows: win.map(([wall, offset, width]) => ({ wall, offset, width })),
  });
  return [
    r("living", "Living area", 12, 16, "S", 1, [["N", 3.5, 5]]),
    r("dining", "Dining area", 10, 10, "W", 3, [["E", 3, 4]]),
    r("kitchen", "Kitchen", 8, 10, "S", 0.5, [["N", 2, 4]]),
    r("master", "Master bedroom", 12, 14, "S", 0.5, [["N", 3.5, 5]]),
    r("children", "Children's bedroom", 10, 11, "W", 0.5, [["N", 2.5, 5]]),
    r("guest", "Guest bedroom", 10, 11, "W", 0.5, [["N", 2.5, 5]]),
    r("entrance", "Entrance", 6, 6, "S", 1.5, []),
  ];
}
