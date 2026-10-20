// What people say about EzJobs, shown on the landing page.
//
// Only real, consented quotes belong in `testimonials`, each with the person's permission to
// show their name and role. The section stays hidden while it is empty. `sampleTestimonials`
// exists only to review the design (open the landing page with ?preview=testimonials); samples
// are always labelled as samples and never shown otherwise.
export type FeedKind = "x" | "google" | "appstore";
export interface Testimonial {
  kind: FeedKind;
  name: string;
  role: string;
  handle?: string;
  title?: string;
  text: string;
  rating?: number;
  when: string;
}
export const testimonials: Testimonial[] = [];
export const sampleTestimonials: Testimonial[] = [
  { kind: "x", name: "Sample person", handle: "@sample", role: "Product designer", text: "Found three studios hiring within a walk of my flat that I had never heard of. The map makes London feel smaller in the best way.", when: "2h" },
  { kind: "google", name: "Sample reviewer", role: "Data analyst", rating: 5, text: "Filtering by hybrid and team took seconds, and the tracker kept my next steps in one place instead of five tabs.", when: "1 week ago" },
  { kind: "appstore", name: "Sample user", role: "Backend engineer", title: "Finally, a job search with a sense of place", rating: 5, text: "Top pick sends the role straight into my tracker with a next step. I stopped losing applications.", when: "Oct 2026" },
  { kind: "x", name: "Sample person", handle: "@another", role: "Engineering manager", text: "The globe intro is a flex, but the hiring pulse is the feature. Fresh roles light up and I check them first.", when: "5h" },
  { kind: "google", name: "Sample reviewer", role: "Marketing lead", rating: 5, text: "Company pages, logos and pay ranges in one view. It feels premium and calm.", when: "3 days ago" },
  { kind: "appstore", name: "Sample user", role: "Student", title: "Clean and quick", rating: 4, text: "I like dragging roles to set my own order. Saved views mean the map opens where I left it.", when: "Oct 2026" },
];
