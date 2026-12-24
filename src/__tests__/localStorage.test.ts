import { getFromLocalStorage, saveInLocalStorage } from "@/utils/localStorage";

describe("recipe storage", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it("reads back what it saved", () => {
    saveInLocalStorage("recipes", "[]");
    expect(getFromLocalStorage("recipes")).toBe("[]");
  });

  it("keeps working when the browser storage is full", () => {
    const warn = jest
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);
    jest.spyOn(Storage.prototype, "setItem").mockImplementation((key) => {
      if (key === "recipes") throw new Error("QuotaExceededError");
    });

    expect(() => saveInLocalStorage("recipes", "[]")).not.toThrow();
    expect(warn).toHaveBeenCalled();
    expect(getFromLocalStorage("recipes")).toBeNull();
  });

  it("returns nothing when the browser blocks storage", () => {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    expect(getFromLocalStorage("recipes")).toBeNull();
  });
});
