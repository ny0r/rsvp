// Front page wording the host can change. A blank value uses the default.
export const wordingFields = [
  { column: "invite_eyebrow", name: "inviteEyebrow", label: "Small top line", max: 80, fallback: "YOU'RE ON THE GUEST LIST" },
  { column: "invite_headline", name: "inviteHeadline", label: "Big headline", max: 60, fallback: "A little party." },
  { column: "invite_headline_accent", name: "inviteHeadlineAccent", label: "Headline, second line", max: 60, fallback: "A lot of love." },
  { column: "invite_message", name: "inviteMessage", label: "Invitation message", max: 200, fallback: "" },
  { column: "invite_note", name: "inviteNote", label: "Closing line", max: 100, fallback: "A day to remember, shared with you." }
] as const;

export type WordingColumn = (typeof wordingFields)[number]["column"];
export type Wording = Partial<Record<WordingColumn, string | null>>;

export const wordingColumns = wordingFields.map((field) => field.column).join(", ");
