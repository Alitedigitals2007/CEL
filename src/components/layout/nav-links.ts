export interface NavLink {
  href: string;
  label: string;
  description?: string;
}

export const PRIMARY_LINKS: NavLink[] = [
  { href: "/seasons", label: "Seasons" },
  { href: "/games", label: "Games" },
  { href: "/schedule", label: "Schedule" },
  { href: "/results", label: "Results" },
  { href: "/standings", label: "Standings" },
  { href: "/brackets", label: "Brackets" },
];

export const MORE_LINKS: NavLink[] = [
  { href: "/players", label: "Registered Players", description: "Active game entries per season" },
  { href: "/champions", label: "Champions", description: "Individual and overall title holders" },
  { href: "/leaderboard", label: "Overall Leaderboard", description: "Overall championship standings" },
  { href: "/announcements", label: "Announcements", description: "Official league notices" },
  { href: "/rules", label: "Competition Rules", description: "Format, scoring and fair play" },
  { href: "/faq", label: "FAQ", description: "Answers for players and fans" },
  { href: "/about", label: "About CEL", description: "The league and its mission" },
  { href: "/contact", label: "Contact", description: "Reach the organising team" },
];

export const FOOTER_SECTIONS: { title: string; links: NavLink[] }[] = [
  {
    title: "Compete",
    links: [
      { href: "/seasons", label: "Seasons" },
      { href: "/games", label: "Games" },
      { href: "/register", label: "Register" },
      { href: "/schedule", label: "Schedule" },
      { href: "/results", label: "Official Results" },
    ],
  },
  {
    title: "Season",
    links: [
      { href: "/standings", label: "Group Standings" },
      { href: "/brackets", label: "Knockout Brackets" },
      { href: "/champions", label: "Champions" },
      { href: "/leaderboard", label: "Overall Leaderboard" },
      { href: "/my-fixtures", label: "My Fixtures" },
    ],
  },
  {
    title: "League",
    links: [
      { href: "/about", label: "About CEL" },
      { href: "/rules", label: "Competition Rules" },
      { href: "/faq", label: "FAQ" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms & Conditions" },
    ],
  },
  {
    title: "Admin",
    links: [{ href: "/admin/login", label: "Admin console" }],
  },
];
