import { z } from "zod";

const PHONE_RE = /^[+0-9][0-9\s().-]{6,24}$/;
const CEL_PLAYER_ID_RE = /^CEL-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

const phone = z
  .string()
  .trim()
  .min(7, "Enter a valid phone number")
  .max(30, "Phone number is too long")
  .regex(PHONE_RE, "Enter a valid phone number");

export const gameSelectionSchema = z.object({
  gameKey: z.string().trim().min(1, "Choose a game").max(60),
  gamingUsername: z
    .string()
    .trim()
    .min(2, "Enter your in-game username")
    .max(48, "In-game username is too long"),
});
export type GameSelectionInput = z.infer<typeof gameSelectionSchema>;

export const registrationSchema = z
  .object({
    seasonId: z.string().trim().min(1, "Season is required"),
    fullName: z.string().trim().min(2, "Enter your full name").max(120, "Name is too long"),
    email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254),
    phone,
    whatsapp: phone,
    games: z
      .array(gameSelectionSchema)
      .min(1, "Select at least one game")
      .max(20, "Too many games selected"),
    termsAccepted: z
      .boolean()
      .refine((value) => value === true, "You must accept the competition terms to register"),
  })
  .superRefine((value, ctx) => {
    const seenGames = new Set<string>();
    const seenUsernames = new Map<string, string>();
    value.games.forEach((game, index) => {
      if (seenGames.has(game.gameKey)) {
        ctx.addIssue({
          code: "custom",
          path: ["games", index, "gameKey"],
          message: "Each game can only be selected once",
        });
      }
      seenGames.add(game.gameKey);

      const usernameKey = `${game.gameKey}:${game.gamingUsername.toLowerCase()}`;
      if (seenUsernames.has(usernameKey)) {
        ctx.addIssue({
          code: "custom",
          path: ["games", index, "gamingUsername"],
          message: "Duplicate gaming username for this game",
        });
      }
      seenUsernames.set(usernameKey, game.gameKey);
    });
  });
export type RegistrationInput = z.infer<typeof registrationSchema>;

export const celPlayerIdSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase().replace(/\s+/g, ""))
  .refine((value) => CEL_PLAYER_ID_RE.test(value), "Enter a valid CEL Player ID (CEL-XXXX-XXXX-XXXX)");
export type CelPlayerIdInput = z.infer<typeof celPlayerIdSchema>;

export const playerLookupSchema = z.object({
  celPlayerId: celPlayerIdSchema,
});

export const playerRecoverySchema = z.object({
  identifier: z.string().trim().min(5, "Enter your email or phone number").max(254),
});

export const mockPaymentOutcomeSchema = z.object({
  reference: z.string().trim().min(6).max(120),
  outcome: z.enum(["success", "failed"]),
});
