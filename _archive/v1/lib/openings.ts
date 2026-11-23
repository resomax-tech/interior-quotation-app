/**
 * Helpers for placing doors and windows by clicking or dragging on the plan.
 * Pure functions: plan pixels in, wall and position in feet out.
 */

import { WALLS, wallLength, type Wall } from "./placement";

export interface PxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WallHit {
  wall: Wall;
  /** Distance along the wall in feet (from its start), not yet kept inside the wall. */
  at: number;
  /** How far the point is from that wall, in plan pixels. */
  dist: number;
}

/** The wall of a room closest to a point on the plan, and where along it the point falls. */
export function nearestWall(
  room: { ftW: number; ftH: number },
  rect: PxRect,
  p: { x: number; y: number },
): WallHit {
  const sx = rect.w / room.ftW;
  const sy = rect.h / room.ftH;
  let best: WallHit | null = null;

  for (const wall of WALLS) {
    const horizontal = wall === "top" || wall === "bottom";
    // Position of the wall line, and the point's position along and across it (plan pixels).
    const lineAt = wall === "top" ? rect.y : wall === "bottom" ? rect.y + rect.h : wall === "left" ? rect.x : rect.x + rect.w;
    const along = horizontal ? p.x - rect.x : p.y - rect.y;
    const across = (horizontal ? p.y : p.x) - lineAt;
    const lengthPx = horizontal ? rect.w : rect.h;
    // Distance to the wall segment: only the part beyond the ends counts along the wall.
    const beyond = along < 0 ? -along : along > lengthPx ? along - lengthPx : 0;
    const dist = Math.hypot(across, beyond);
    const at = along / (horizontal ? sx : sy);
    if (!best || dist < best.dist) best = { wall, at, dist };
  }
  return best as WallHit;
}

/** Keeps an opening of `width` feet fully inside its wall. */
export function clampAt(room: { ftW: number; ftH: number }, wall: Wall, at: number, width: number): number {
  const len = wallLength(room, wall);
  if (width >= len) return len / 2;
  return Math.round(Math.min(len - width / 2, Math.max(width / 2, at)) * 4) / 4;
}

/** The room whose wall is closest to the point, if any is within `maxDist` plan pixels. */
export function nearestRoomWall<T extends { ftW: number; ftH: number } & PxRect>(
  rooms: T[],
  p: { x: number; y: number },
  maxDist: number,
): { room: T; hit: WallHit } | null {
  let best: { room: T; hit: WallHit } | null = null;
  for (const room of rooms) {
    const hit = nearestWall(room, room, p);
    if (hit.dist <= maxDist && (!best || hit.dist < best.hit.dist)) best = { room, hit };
  }
  return best;
}
