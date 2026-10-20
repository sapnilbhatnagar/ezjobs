// What people say about EzJobs, shown on the landing page.
//
// Only real, consented quotes belong in `testimonials`, each with the person's permission to
// show their name. The section stays hidden while it is empty. Never invent quotes.
export type FeedKind = "x" | "google" | "appstore" | "quote";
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
// Supplied by the founder on 20 October 2026 from early users, lightly edited for spelling and flow.
export const testimonials: Testimonial[] = [
  { kind: "quote", name: "Abhimanyu", role: "Early user", text: "Job searching is usually a dull, draining process. EzJobs makes it fun, and that was the selling point for me. It made finding jobs easy.", when: "October 2026" },
  { kind: "quote", name: "Pranjal", role: "Early user", text: "I like the interface and everything it can do. It was seamless to use, and I found jobs I didn’t know existed.", when: "October 2026" },
  { kind: "quote", name: "Ankita", role: "Early user", text: "I love the design. It feels seamless, and the sound effects kept me calm and engaged, so I could search for much longer.", when: "October 2026" },
  { kind: "quote", name: "Rebecca", role: "Early user", text: "It feels a little like a game. I found roles I liked and could prioritise them far better.", when: "October 2026" },
];
