import { cleanup, render, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Locations } from "@/components/site/More";
import { Categories, Projects } from "@/components/site/Projects";
import { BUILT_IN, SiteContext, type SiteData } from "@/lib/cms/site";

afterEach(cleanup);

function sections(site: SiteData) {
  return (
    <SiteContext.Provider value={site}>
      <Projects onOpen={() => {}} />
      <Categories onOpen={() => {}} />
      <Locations />
    </SiteContext.Provider>
  );
}

it("uses the Projects list in Our Domains and Locations and always includes the office", () => {
  const project = BUILT_IN.projects[0]!;
  const site = {
    ...BUILT_IN,
    docs: { ...BUILT_IN.docs, projects: { ...BUILT_IN.docs.projects, limit: 2 } },
    projects: [
      { ...project, id: "unfeatured", name: "Unfeatured project", featured: false },
      { ...project, id: "unmapped", name: "Project with map disabled", onMap: false },
      { ...project, id: "listed", name: "Listed project" },
      { ...project, id: "overflow", name: "Project beyond the limit" },
    ],
  };
  const { container, rerender } = render(sections(site));
  const projects = within(container.querySelector("#projects")!);
  const domains = within(container.querySelector("#categories")!);
  const locations = within(container.querySelector("#locations")!);
  const office = { name: new RegExp(site.docs.locations.officeName) };

  expect(projects.getAllByRole("article")).toHaveLength(2);
  expect(projects.getByRole("heading", { name: "Listed project" })).toBeInTheDocument();
  expect(domains.getAllByRole("button")).toHaveLength(2);
  expect(domains.getByRole("button", { name: /Listed project/ })).toBeInTheDocument();
  expect(domains.getByRole("button", { name: /Project with map disabled/ })).toBeInTheDocument();
  expect(locations.getAllByRole("button")).toHaveLength(2);
  expect(locations.getByRole("button", { name: /Listed project/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(locations.getByRole("button", office)).toBeInTheDocument();

  const layout = {
    ...site.docs.layout,
    sections: site.docs.layout.sections.map((section) =>
      section.id === "projects" ? { ...section, on: false } : section,
    ),
  };
  rerender(sections({ ...site, docs: { ...site.docs, layout } }));

  expect(container.querySelector("#projects")).toBeNull();
  expect(domains.queryAllByRole("button")).toHaveLength(0);
  expect(locations.getAllByRole("button")).toHaveLength(1);
  expect(locations.getByRole("button", office)).toHaveAttribute("aria-pressed", "true");
  expect(
    locations.getByTitle(new RegExp(`Map of ${site.docs.locations.officeName}`)),
  ).toBeInTheDocument();
});
