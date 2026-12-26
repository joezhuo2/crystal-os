import { describe, expect, it } from "vitest";
import { vkFromCode, vkName } from "./format";

describe("quick key codes", () => {
  it("maps a key to its Windows virtual-key code and back", () => {
    expect(vkFromCode("KeyQ")).toBe(0x51);
    expect(vkFromCode("Digit7")).toBe(0x37);
    expect(vkFromCode("Numpad3")).toBe(0x63);
    expect(vkFromCode("F12")).toBe(0x7b);
    expect(vkFromCode("BracketLeft")).toBe(0xdb);
    expect(vkFromCode("NumpadEnter")).toBe(0x0d);
    expect(vkFromCode("IntlBackslash")).toBe(0xe2);
    expect(vkFromCode("ShiftLeft")).toBeNull();
    expect([0x51, 0x37, 0x63, 0x7b, 0xdb].map(vkName)).toEqual(["Q", "7", "Num 3", "F12", "["]);
    expect(vkName(0xff)).toBe("Key 0xFF");
  });
});
