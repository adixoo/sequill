import { describe, expect, test } from "bun:test";
import { handOffFile, takeHandedOffFile } from "./pending-file";

describe("handOffFile", () => {
  test("hands the file over exactly once", () => {
    const file = new File([new Uint8Array(4)], "notes.sqlite");
    handOffFile(file);
    expect(takeHandedOffFile()).toBe(file);
    expect(takeHandedOffFile()).toBeNull();
  });

  test("a later file replaces one not yet taken", () => {
    handOffFile(new File([], "a.sqlite"));
    handOffFile(new File([], "b.sqlite"));
    expect(takeHandedOffFile()?.name).toBe("b.sqlite");
  });
});
