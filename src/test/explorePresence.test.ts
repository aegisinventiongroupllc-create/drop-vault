import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => {
  const state = { sync: () => undefined, status: (_value: string) => undefined, rows: {} as Record<string, unknown[]> };
  const channel = { on: vi.fn(), subscribe: vi.fn(), track: vi.fn(async () => "ok"), presenceState: () => state.rows };
  return { state, channel, db: { channel: vi.fn((_topic: string, _options: unknown) => channel), removeChannel: vi.fn(async (_channel: unknown) => "ok") } };
});
vi.mock("@supabase/supabase-js", () => ({ createClient: () => mock.db }));
import { watchExplorers } from "@/lib/dogfightSupabase";

beforeEach(() => {
  vi.clearAllMocks(); mock.state.rows = {};
  mock.channel.on.mockImplementation((_type, _event, fn) => { mock.state.sync = fn; return mock.channel; });
  mock.channel.subscribe.mockImplementation(fn => { mock.state.status = fn; return mock.channel; });
});

describe("anonymous explore occupancy", () => {
  it("counts only the current sector's live visits and shrinks on departure", () => {
    const count = vi.fn(), leave = watchExplorers("CA", count);
    expect(mock.db.channel.mock.calls[0][0]).toBe("explore:CA");
    mock.state.rows = { a: [{ exploring: true }], b: [{ exploring: true }], c: [{ exploring: true }] };
    mock.state.sync(); expect(count).toHaveBeenLastCalledWith(3);
    mock.state.rows = { a: [{ exploring: true }] };
    mock.state.sync(); expect(count).toHaveBeenLastCalledWith(1); leave();
  });

  it("tracks no names, faces, account ids or free text", async () => {
    const leave = watchExplorers("JP", vi.fn()); mock.state.status("SUBSCRIBED");
    await Promise.resolve(); expect(mock.channel.track).toHaveBeenCalledWith({ exploring: true }); leave();
  });

  it("removes the room and ignores late events after leaving", () => {
    const count = vi.fn(), leave = watchExplorers("CA", count);
    leave(); count.mockClear(); mock.state.sync(); mock.state.status("SUBSCRIBED");
    expect(mock.db.removeChannel).toHaveBeenCalledWith(mock.channel);
    expect(count).not.toHaveBeenCalled(); expect(mock.channel.track).not.toHaveBeenCalled();
  });

  it("uses a compact local galaxy when a connection fails, not invented visitors", () => {
    const count = vi.fn(), leave = watchExplorers("CA", count);
    mock.state.rows = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [i, []])); mock.state.sync();
    expect(count).toHaveBeenLastCalledWith(50);
    mock.state.status("CHANNEL_ERROR"); expect(count).toHaveBeenLastCalledWith(1); leave();
  });
});