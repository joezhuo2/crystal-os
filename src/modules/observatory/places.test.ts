import { beforeEach, expect, it } from "vitest";
import { enterPlace, goBack, goForward, here, replacePlace, resetPlaces } from "./places";

beforeEach(() => {
  resetPlaces();
});

it("goes back and forward through the places visited", () => {
  enterPlace({ section: "courses", code: "MATH117", tab: "Resources" });
  enterPlace({ section: "courses", code: "MATH117", tab: "Resources", pdf: "a.pdf" });
  expect(goBack().pdf).toBeUndefined();
  expect(goBack().code).toBeUndefined();
  expect(goBack()).toBe(here());
  expect(goForward()).toMatchObject({ code: "MATH117", tab: "Resources" });
  expect(goForward().pdf).toBe("a.pdf");
  expect(goForward().pdf).toBe("a.pdf");
});

it("drops the forward places once something else is opened", () => {
  enterPlace({ section: "courses", code: "MATH117" });
  goBack();
  enterPlace({ section: "courses", code: "ECE105" });
  expect(goForward().code).toBe("ECE105");
  goBack();
  replacePlace({ section: "deepsky" });
  expect(goForward().section).toBe("deepsky");
});
