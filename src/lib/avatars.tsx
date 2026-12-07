// Profile avatars (founder request, 7 December 2026): people pick one of a small illustrated set
// while they search. Guests keep it in this browser; members keep it on their account (Supabase
// user metadata), so it follows them to every device. No uploads: nothing personal is stored.
import { useEffect, useState } from "react";
import {
  Bird,
  Briefcase,
  Cat,
  Coffee,
  Dog,
  Fish,
  Laptop,
  Lightbulb,
  Mountain,
  Origami,
  Palette,
  Rabbit,
  Rocket,
  Sprout,
  Squirrel,
  Turtle,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "./Auth";
import { getBackend } from "./backend";
import "../avatars.css";

export interface AvatarChoice {
  id: string;
  label: string;
  Icon: LucideIcon;
  /** Soft tile and its readable ink (every pair is at least 4.5:1). No generic blue. */
  bg: string;
  ink: string;
}

export const AVATARS: AvatarChoice[] = [
  { id: "cat", label: "Cat", Icon: Cat, bg: "#ffe1cc", ink: "#8a3b12" },
  { id: "dog", label: "Dog", Icon: Dog, bg: "#fff1b8", ink: "#6e5100" },
  { id: "bird", label: "Bird", Icon: Bird, bg: "#d4f6fb", ink: "#0b5c66" },
  { id: "rabbit", label: "Rabbit", Icon: Rabbit, bg: "#ebe0ff", ink: "#553891" },
  { id: "squirrel", label: "Squirrel", Icon: Squirrel, bg: "#f1e8da", ink: "#64492a" },
  { id: "turtle", label: "Turtle", Icon: Turtle, bg: "#d6f5e3", ink: "#1d6342" },
  { id: "fish", label: "Fish", Icon: Fish, bg: "#ffe3f1", ink: "#7a2e6e" },
  { id: "origami", label: "Paper crane", Icon: Origami, bg: "#e3ecd9", ink: "#465a29" },
  { id: "rocket", label: "Rocket", Icon: Rocket, bg: "#ebe0ff", ink: "#553891" },
  { id: "briefcase", label: "Briefcase", Icon: Briefcase, bg: "#f1e8da", ink: "#64492a" },
  { id: "coffee", label: "Coffee", Icon: Coffee, bg: "#ffe1cc", ink: "#8a3b12" },
  { id: "laptop", label: "Laptop", Icon: Laptop, bg: "#d4f6fb", ink: "#0b5c66" },
  { id: "sprout", label: "Sprout", Icon: Sprout, bg: "#d6f5e3", ink: "#1d6342" },
  { id: "mountain", label: "Mountain", Icon: Mountain, bg: "#e3ecd9", ink: "#465a29" },
  { id: "palette", label: "Palette", Icon: Palette, bg: "#ffe3f1", ink: "#7a2e6e" },
  { id: "lightbulb", label: "Light bulb", Icon: Lightbulb, bg: "#fff1b8", ink: "#6e5100" },
];

const KEY = "ezjobs.avatar";
const EVENT = "ezjobs:avatar";
const valid = (id: unknown): id is string => typeof id === "string" && AVATARS.some((a) => a.id === id);
const readLocal = () => {
  try {
    const id = localStorage.getItem(KEY);
    return valid(id) ? id : null;
  } catch {
    return null;
  }
};

/** The chosen avatar (or null for the initial) and a setter that saves it where it belongs. */
export function useAvatar() {
  const { user } = useAuth();
  const [local, setLocal] = useState<string | null>(readLocal);
  useEffect(() => {
    const sync = () => setLocal(readLocal());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const remote = user?.user_metadata?.avatar;
  // A member's choice lives on the account; until they pick one, a guest choice carries over.
  const id = user ? (valid(remote) ? remote : remote === "" ? null : local) : local;
  const avatar = AVATARS.find((a) => a.id === id) ?? null;
  const choose = async (next: string | null) => {
    if (next !== null && !valid(next)) return;
    try {
      if (next) localStorage.setItem(KEY, next);
      else localStorage.removeItem(KEY);
    } catch {
      /* Keep it for this visit. */
    }
    window.dispatchEvent(new Event(EVENT));
    if (user) {
      // The session's user updates through onAuthStateChange (USER_UPDATED).
      const { error } = await (await getBackend()).auth.updateUser({ data: { avatar: next ?? "" } });
      if (error) throw error;
    }
  };
  return { avatar, choose };
}

/** The avatar tile, or the email initial when none is chosen. */
export function AvatarFace({
  avatar,
  initial,
  size = 32,
  className,
}: {
  avatar: AvatarChoice | null;
  initial?: string | null;
  size?: number;
  className?: string;
}) {
  if (avatar) {
    const { Icon } = avatar;
    return (
      <i
        className={`avatar-tile ${className ?? ""}`}
        aria-hidden="true"
        style={{ width: size, height: size, background: avatar.bg, color: avatar.ink }}
      >
        <Icon size={Math.round(size * 0.56)} strokeWidth={2} />
      </i>
    );
  }
  return (
    <i className={`avatar-tile is-initial ${className ?? ""}`} aria-hidden="true" style={{ width: size, height: size }}>
      {initial ?? "G"}
    </i>
  );
}
