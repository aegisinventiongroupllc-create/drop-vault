import { describe, expect, it } from "vitest";
import { COCKPIT_CRAFT, HANDS, cockpitPose, haloPose, handSpot, type PilotAct } from "@/lib/cockpitLayout";

const still: PilotAct = { throttle: 0.5, boosting: false, braking: false, pitch: 0, yaw: 0, firing: false, launch: 0, t: 1 };

describe("the pilot's arms in the cockpit", () => {
  it("moves both halo hands in the steering direction", () => {
    for (const yaw of [-1, 1]) {
      const pose = haloPose({ ...still, yaw, pitch: yaw });
      expect(Math.sign(pose.left.x)).toBe(yaw); expect(pose.left.x).toBe(pose.right.x);
      expect(Math.sign(pose.left.y)).toBe(yaw); expect(pose.left.y).toBe(pose.right.y);
    }
  });
  it("reaches out with the left hand for STOP and uses a separate right-hand weapon button", () => {
    const stop = haloPose({ ...still, braking: true }), weapon = haloPose({ ...still, launch: 1 });
    expect(stop.left.pose).toBe(2); expect(stop.left.x).toBeGreaterThan(0.1); expect(stop.left.y).toBeGreaterThan(0.05);
    expect(stop.right.pose).toBe(0); expect(weapon.right.pose).toBe(2); expect(weapon.right.x).toBeLessThan(-0.1); expect(weapon.left.pose).toBe(0);
    expect(haloPose({ ...still, armed: true }).right.pose).toBe(2);
  });
  it("clenches both hands in the halos for laser fire even when a target is armed", () => {
    const pose = haloPose({ ...still, firing: true, armed: true });
    expect(pose.left.pose).toBe(1); expect(pose.right.pose).toBe(1); expect(pose.right.x).toBe(0);
  });
  it("rolls the hands together and makes a backflip lift both instead", () => {
    const roll = haloPose({ ...still, spin: -1 }), flip = haloPose({ ...still, flip: 1 });
    expect(roll.left.turn).toBeGreaterThan(0); expect(roll.left.turn).toBe(roll.right.turn); expect(roll.left.x).toBeLessThan(0);
    expect(flip.left.y).toBeGreaterThan(0.06); expect(flip.left.y).toBe(flip.right.y); expect(flip.left.turn).toBeCloseTo(0);
  });
  it("the throttle hand goes forward with speed, further with boost, and back when braking", () => {
    const slow = cockpitPose({ ...still, throttle: 0 }).left.y, fast = cockpitPose({ ...still, throttle: 1 }).left.y;
    const boost = cockpitPose({ ...still, throttle: 1, boosting: true }).left.y, brake = cockpitPose({ ...still, throttle: 1, braking: true }).left.y;
    expect(fast).toBeGreaterThan(slow); expect(boost).toBeGreaterThan(fast); expect(brake).toBeLessThan(slow);
  });

  it("the stick hand follows the turn, shudders while the guns fire and jabs as a missile leaves", () => {
    expect(cockpitPose({ ...still, yaw: 1 }).right.x).toBeGreaterThan(0); expect(cockpitPose({ ...still, yaw: -1 }).right.x).toBeLessThan(0);
    expect(cockpitPose({ ...still, pitch: 1 }).right.y).toBeGreaterThan(0);
    expect(cockpitPose(still).right).toEqual({ x: 0, y: 0 });
    const shots = [0.01, 0.02, 0.03, 0.04].map(t => cockpitPose({ ...still, firing: true, t }).right.y);
    expect(new Set(shots).size).toBeGreaterThan(1); expect(Math.min(...shots)).toBeLessThan(0);
    expect(cockpitPose({ ...still, launch: 1 }).right.y).toBeGreaterThan(0.01);
  });

  it("no hand ever slides further than a small part of the picture, and the lights answer to the engines", () => {
    for (const act of [{ ...still, throttle: 1, boosting: true, pitch: 1, yaw: 1, firing: true, launch: 1 }, { ...still, braking: true, pitch: -1, yaw: -1 }]) {
      const pose = cockpitPose(act);
      for (const value of [pose.left.x, pose.left.y, pose.right.x, pose.right.y]) expect(Math.abs(value)).toBeLessThan(0.035);
      expect(pose.drive).toBeGreaterThanOrEqual(0); expect(pose.drive).toBeLessThanOrEqual(1);
    }
    expect(cockpitPose({ ...still, throttle: 1, boosting: true }).drive).toBe(1); expect(cockpitPose({ ...still, braking: true }).drive).toBe(0);
  });

  it("every craft has its hands marked in both the wide and the upright cockpit", () => {
    for (const craft of COCKPIT_CRAFT) for (const portrait of [false, true]) {
      const hand = handSpot(craft, portrait);
      expect(HANDS[craft]).toBeTruthy(); expect(hand.x).toBeLessThan(0.5); expect(hand.y).toBeGreaterThan(0.6);
    }
  });
});
