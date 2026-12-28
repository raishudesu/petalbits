import { type Bouquet, DEFAULT_AVATAR, parseAvatar, type Scene } from "../scene/scene";

/** Players pick a greeting and never write one, so a gift can never hurt anybody. The database knows the same IDs. */
export const GREETINGS = [
  { id: "just-because", name: "Just because." },
  { id: "thinking", name: "Thinking of you." },
  { id: "thanks", name: "Thank you!" },
  { id: "birthday", name: "Happy birthday!" },
  { id: "love", name: "With love." },
  { id: "congratulations", name: "Congratulations!" },
  { id: "good-luck", name: "Good luck!" },
  { id: "get-well", name: "Get well soon!" },
  { id: "miss-you", name: "I miss you." },
  { id: "sorry", name: "I am sorry." },
];

export type Gift = Pick<Bouquet, "wrap" | "slots"> & {
  id: string;
  /** Null when the sender has no name yet. */
  from: string | null;
  /** The sender's look on that day, unchecked. */
  avatar: unknown;
  background: string;
  greeting: string;
};

export const senderOf = (gift: Gift) => gift.from ?? "a secret friend";

export const greetingOf = (gift: Pick<Gift, "greeting">) => GREETINGS.find(({ id }) => id === gift.greeting)?.name;

export const sceneOf = ({ avatar, background, wrap, slots }: Gift): Scene => ({
  background, avatar: parseAvatar(avatar) ?? DEFAULT_AVATAR, bouquet: { version: 1, wrap, slots },
});
