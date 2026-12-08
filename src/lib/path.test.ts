import { describe, expect, it } from "vitest";
import { normalizeRequestUri } from "./path";

describe("normalizeRequestUri", () => {
  it("splits path and query", () => {
    expect(normalizeRequestUri("/foo/bar?q=1")).toEqual({
      path: "/foo/bar",
      query: "?q=1",
    });
  });

  it("returns empty query when none is present", () => {
    expect(normalizeRequestUri("/foo/bar")).toEqual({
      path: "/foo/bar",
      query: "",
    });
  });

  it("decodes percent-encoded characters once", () => {
    expect(normalizeRequestUri("/foo%20bar")).toEqual({
      path: "/foo bar",
      query: "",
    });
  });

  it("merges repeated slashes", () => {
    expect(normalizeRequestUri("//foo///bar")).toEqual({
      path: "/foo/bar",
      query: "",
    });
  });

  it("throws on dot segments", () => {
    expect(() => normalizeRequestUri("/./foo")).toThrow("Path is not normalized.");
    expect(() => normalizeRequestUri("/foo/../bar")).toThrow("Path is not normalized.");
    expect(() => normalizeRequestUri("/foo/%2e./bar")).toThrow();
  });

  it("throws on backslashes and NUL", () => {
    expect(() => normalizeRequestUri("/foo\\bar")).toThrow("Path is not normalized.");
    expect(() => normalizeRequestUri("/foo%00bar")).toThrow("Path is not normalized.");
  });

  it("throws on malformed percent escapes", () => {
    expect(() => normalizeRequestUri("/foo%2")).toThrow("Path is malformed.");
    expect(() => normalizeRequestUri("/foo%ZZ")).toThrow("Path is malformed.");
  });

  it("throws on non-origin-form paths", () => {
    expect(() => normalizeRequestUri("foo/bar")).toThrow("Path is malformed.");
    expect(() => normalizeRequestUri("/foo#bar")).toThrow("Path is malformed.");
  });
});
