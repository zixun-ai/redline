import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { sampleDoc } from "../lib/sample";
import { ResumePage } from "./ResumePage";

it("keeps two blank paragraphs and their source offsets", () => {
  const doc = sampleDoc();
  doc.resume.sections = [{ id: "s", title: "Text", kind: "text", body: { id: "body", text: "A\n\n\nB" } }];
  const html = renderToStaticMarkup(<ResumePage {...doc} />);
  expect(html).toContain('<p><br/></p><p><br/></p><p><span data-source-start="4" data-source-end="5">B</span>');
});

it("places the right sidebar before the main text in reading order", () => {
  const doc = sampleDoc();
  doc.design.template = "sidebar-right";
  const html = renderToStaticMarkup(<ResumePage {...doc} />);
  expect(html).toMatch(/<aside>[\s\S]*<h1[\s\S]*<\/aside><main>/);
});
