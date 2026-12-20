import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { AVATARS, AvatarFace, useAvatar } from "./avatars";

const auth = vi.hoisted(() => ({ user: { user_metadata: { avatar: "" } } }));
vi.mock("./Auth", () => ({ useAuth: () => auth }));

function Profile() {
  return <AvatarFace avatar={useAvatar().avatar} initial="A" />;
}

it("offers exactly six different local portraits and restores each from the signed-in profile", () => {
  expect(new Set(AVATARS.map((a) => a.id)).size).toBe(6);
  expect(AVATARS).toHaveLength(6);
  expect(new Set(AVATARS.map((a) => a.bg)).size).toBe(6);
  expect(readFileSync("public/avatars/portraits.webp").toString("ascii", 8, 12)).toBe("WEBP");
  for (const { id, bg } of AVATARS) {
    auth.user.user_metadata.avatar = id;
    const html = renderToStaticMarkup(<Profile />);
    expect(html).toContain("/avatars/portraits.webp");
    expect(html).toContain(bg);
  }
});

it("keeps retired icons and falls back to initials for unknown or reset choices", () => {
  auth.user.user_metadata.avatar = "coffee";
  expect(renderToStaticMarkup(<Profile />)).toContain("<svg");
  for (const value of ["", "https://example.com/pic"]) {
    auth.user.user_metadata.avatar = value;
    expect(renderToStaticMarkup(<Profile />)).toContain(">A</i>");
  }
});
