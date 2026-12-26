import { expect, it } from "vitest";
import { sharedTerms } from "./cv";

it("keeps technical names and shared phrases ahead of incidental matches", () => {
  const skills = "C# C++ .NET Node.js Power BI user research SQL";
  const cv = "London\n" + skills.replace("Power BI", "Power\nBI");
  expect(sharedTerms(cv, "London team with experience in " + skills + "."))
    .toEqual(["c#", "c++", ".net", "node.js", "power bi", "user research", "sql", "london"]);
});

it("avoids contact information, partial words and unsubstantiated matches", () => {
  expect(sharedTerms("python@example.invalid JavaScript C# AWS", "Python, Java, C++, Azure and AWS.")).toEqual(["aws"]);
  expect(sharedTerms("machine project learning", "Machine learning")).not.toContain("machine learning");
  expect(sharedTerms("", "Python")).toEqual([]);
});

it("shows at most ten distinct overlaps even in long postings", () => {
  const text = "PHP CSS SQL CRM B2B B2C SAP UX UI SEO SQL SQL HTML";
  expect(sharedTerms(text, text)).toHaveLength(10);
});
