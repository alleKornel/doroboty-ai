import { describe, expect, it } from "vitest";
import { initialState } from "./model";
import {
  MAX_IMPORT_BYTES,
  parseState,
  readState,
  saveState,
  serializeState,
  STORAGE_KEY,
} from "./storage";
function memory(raw: string | null = null) {
  const values = new Map(raw === null ? [] : [[STORAGE_KEY, raw]]);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
describe("browser persistence and recovery", () => {
  it("round-trips a complete valid scenario", () => {
    const storage = memory();
    const s = initialState();
    saveState(storage, s);
    expect(readState(storage).state).toEqual(s);
    expect(parseState(serializeState(s))).toEqual(s);
  });
  it("adds the prepared applications to an older save without replacing its records", () => {
    const state = initialState();
    const [existing] = state.applications;
    const legacy = {
      ...state,
      demoApplicationsVersion: undefined,
      people: state.people.filter(
        ({ id }) => !id.startsWith("candidate-demo-") && id !== "employer-plain-sight",
      ),
      applications: [{ ...existing, answer: "Existing saved application preserved after update." }],
      contributionCards: state.contributionCards.slice(0, 1),
      activePersonId: "candidate-marek",
    };
    const storage = memory(serializeState(legacy));
    const loaded = readState(storage).state;
    expect(loaded.activePersonId).toBe(legacy.activePersonId);
    expect(loaded.applications[0]).toEqual(legacy.applications[0]);
    expect(loaded.contributionCards[0]).toEqual(legacy.contributionCards[0]);
    for (const job of loaded.jobs)
      expect(
        loaded.applications.filter((application) => application.jobId === job.id).length,
      ).toBeGreaterThanOrEqual(2);
    saveState(storage, loaded);
    expect(readState(storage).state).toEqual(loaded);
  });
  it("protects incompatible/corrupt original saves", () => {
    for (const raw of ["{", JSON.stringify({ ...initialState(), version: 2 })]) {
      const storage = memory(raw);
      const loaded = readState(storage);
      expect(loaded.blocked).toBe(true);
      expect(loaded.original).toBe(raw);
      expect(storage.getItem(STORAGE_KEY)).toBe(raw);
    }
  });
  it("does not fail startup when storage access is denied", () => {
    expect(readState(null).state.jobs.length).toBeGreaterThan(0);
    expect(
      readState({
        getItem() {
          throw new Error("Denied");
        },
        setItem() {},
      }).blocked,
    ).toBe(true);
  });
  it("reports quota/write failure without altering the original", () => {
    const old = "old";
    const storage = {
      getItem: () => old,
      setItem() {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => saveState(storage, initialState())).toThrow("Wyeksportuj");
    expect(storage.getItem()).toBe(old);
  });
  it("rejects invalid references and oversized files", () => {
    const s = initialState();
    s.saved = [{ candidateId: "missing", jobId: s.jobs[0].id }];
    expect(() => parseState(JSON.stringify(s))).toThrow("Dotychczasowy stan");
    expect(() => parseState(" ".repeat(MAX_IMPORT_BYTES + 1))).toThrow("za duży");
  });
  it("accepts legacy appearance preferences without changing scenario data", () => {
    const state = initialState();
    for (const theme of ["dark", "system", "light"]) {
      expect(parseState(JSON.stringify({ ...state, theme }))).toEqual(state);
    }
  });
  it("migrates a version-one export without study fields", () => {
    const legacy = { ...initialState(), contributionCards: undefined, studyReviews: undefined };
    const imported = parseState(JSON.stringify(legacy));
    expect(imported.contributionCards).toEqual([]);
    expect(imported.studyReviews).toEqual([]);
    expect(imported.applications).toEqual(legacy.applications);
  });
});
