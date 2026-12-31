Absolutely. I'll provide the complete **Campus Esports League (CEL) website blueprint in Markdown text**, so you can copy it directly into a `.md` file.

I'll also incorporate your two important architectural requirements:

1.  **Database: Neon PostgreSQL.** Neon is the primary database, not just an optional recommendation.

2.  **Season-based competition management.** The platform must support multiple seasons. You should be able to create a new season, launch a guided Season Setup Wizard, configure its rules and settings, and manage the entire competition independently.

# **CAMPUS ESPORTS LEAGUE (CEL)**

## **Complete Website Design, Frontend, Backend, Motion, Security, Brand Identity and Technical Architecture Blueprint**

**Project:** Campus Esports League
**Abbreviation:** CEL
**Product type:** Multi-game esports competition platform
**Platform:** Responsive web application with a mobile-app-like experience
**Database:** Neon PostgreSQL
**Payment provider:** Paystack
**Primary competition games:**

-   eFootball

-   Dream League Soccer (DLS)

-   Call of Duty Mobile (CODM)

-   Free Fire

**Document purpose:** Complete product specification and development blueprint.

# **1\. PRODUCT VISION**

Campus Esports League (CEL) is an online, multi-game individual esports competition platform designed to organise competitive gaming tournaments through an automated, transparent and professionally managed system.

The platform should not look like an ordinary tournament registration website. It should feel like a modern esports application, with a premium interface, smooth interactions, intelligent competition management and a powerful administrative backend.

The platform must support:

-   Multiple competition seasons.

-   Season creation and configuration.

-   Guided season setup wizard.

-   Multi-game registration.

-   Online payment processing.

-   Automatic group allocation.

-   Automatic fixture generation.

-   Daily fixture publishing.

-   Opponent coordination.

-   Result submission and confirmation.

-   Evidence uploads.

-   Complaints and dispute management.

-   Automatic standings calculation.

-   Knockout draws and brackets.

-   Individual game champions.

-   Overall CEL champion.

-   Multiple administrators and permission management.

-   Historical season records and archives.

The system must be designed to support future seasons without requiring a complete redevelopment.

# **2\. SEASON-BASED ARCHITECTURE**

This is one of the most important architectural requirements.

CEL must be a season-based platform rather than a website that is permanently tied to one competition.

Every competition must belong to a season.

Examples:

-   CEL Season 1

-   CEL Season 2

-   CEL Season 3

-   CEL 2027 Championship

-   CEL 2028 Championship

Each season must have its own independent:

-   Registration period.

-   Games.

-   Competition rules.

-   Registration fees.

-   Participant records.

-   Game capacities.

-   Groups.

-   Fixtures.

-   Results.

-   Complaints.

-   Knockout brackets.

-   Champions.

-   Overall leaderboard.

-   Announcements.

-   Competition settings.

Previous seasons must remain accessible as historical records.

## **2.1 Season management dashboard**

Create a dedicated **Seasons** section in the admin dashboard.

It should display:

-   Season name.

-   Season number.

-   Season status.

-   Registration opening date.

-   Registration closing date.

-   Competition start date.

-   Competition end date.

-   Number of registered participants.

-   Number of active games.

-   Competition progress.

-   Season creation date.

Season statuses:

| Status | Meaning |
| --- | --- |
| Draft | Season has been created but not configured or published |
| Setup | Season setup wizard is in progress |
| Ready | Configuration is complete and ready for publication |
| Upcoming | Season has been published but registration has not opened |
| Registration Open | Participants can register |
| Registration Closed | Registration has ended |
| Preparation | Groups and fixtures are being prepared |
| Live | Competition is ongoing |
| Completed | All competition activities are concluded |
| Archived | Season is preserved as historical data |

Only authorised administrators should be able to change season status.

## **2.2 Create a new season**

When an administrator clicks **Create New Season**, the system should open the Season Setup Wizard.

The wizard should guide the administrator through the entire configuration process.

It should not simply create an empty season.

It should help the administrator configure all the important competition settings before publishing.

# **3\. SEASON SETUP WIZARD**

Core administrative feature

The Season Setup Wizard should be a polished, multi-step experience with a progress indicator, clear instructions, validation and a final review screen.

The administrator should be able to save progress and continue later.

## **Step 1: Season Identity**

Fields:

-   Season name.

-   Season number.

-   Season description.

-   Season logo or banner.

-   Competition edition.

-   Public season URL/slug.

-   Organising team information.

Example:

-   Name: Campus Esports League

-   Season: Season 1

-   Edition: 2027

-   Slug: `season-1-2027`

The system should automatically generate a unique season identifier.

## **Step 2: Games and Competition Categories**

Allow the administrator to select the games available in the season.

Default games:

-   eFootball.

-   DLS.

-   CODM.

-   Free Fire.

Each game should have independent settings:

-   Enable or disable game.

-   Maximum participants.

-   Registration fee.

-   Minimum participants.

-   Match format.

-   Scoring format.

-   Number of groups.

-   Group-stage duration.

-   Qualification format.

-   Knockout structure.

For the initial season:

| Game | Capacity | Registration fee |
| --- | --- | --- |
| eFootball | 30 | ₦500 |
| DLS | 30 | ₦500 |
| CODM | 30 | ₦500 |
| Free Fire | 30 | ₦500 |

The administrator should be able to modify these values for future seasons.

## **Step 3: Registration Settings**

Configure:

-   Registration opening date.

-   Registration closing date.

-   Registration availability.

-   Participant eligibility.

-   Maximum entries per game.

-   Payment provider.

-   Payment currency.

-   Registration fee per game.

-   Unpaid reservation expiry.

-   Registration terms.

-   Required participant information.

Allow participants to select multiple games during registration.

The system calculates the total registration fee automatically.

## **Step 4: Competition Calendar**

Configure:

-   Competition start date.

-   Competition end date.

-   Group-stage duration.

-   Knockout-stage duration.

-   Daily fixture release time.

-   Daily match deadline.

-   Timezone.

-   Buffer days.

Initial configuration:

| Setting | Value |
| --- | --- |
| Registration and preparation window | Approximately 15 days |
| Group stage | 20 days |
| Knockout stage | 10 days |
| Total competition period | 30 days |
| Daily result deadline | 10:00 p.m. |
| Timezone | Africa/Lagos |

Allow the administrator to change the fixture release time.

For example, fixtures scheduled for tomorrow may be released at 8:00 p.m. today.

The release time must be configurable.

## **Step 5: Group and Fixture Configuration**

Configure:

-   Number of groups.

-   Group allocation method.

-   Group balance rules.

-   Round-robin format.

-   Matches per participant per day.

-   Fixture distribution period.

-   Fixture release rules.

Initial configuration:

-   Four groups per game.

-   One meeting per pair.

-   No home-and-away rematches.

-   Maximum five scheduled matches per participant per day across all games.

-   Fixtures generated automatically.

-   Daily fixture release.

The system must validate whether the available dates and daily limits can accommodate all fixtures before allowing the administrator to proceed.

## **Step 6: Knockout Configuration**

Configure:

-   Qualification threshold.

-   Round of 16 availability.

-   Quarter-finals.

-   Semi-finals.

-   Third-place match.

-   Final.

-   Random draw settings.

Initial qualification rules:

| Participants per game | Qualification |
| --- | --- |
| 20–24 | Top 2 from each group |
| 25–30 | Top 4 from each group |

The draw must be completely random.

No seeding or protection against same-group matchups.

The administrator initiates the draw, and the system generates and records the bracket.

## **Step 7: Results and Dispute Settings**

Configure:

-   Evidence requirement.

-   Opponent confirmation requirement.

-   Automatic approval deadline.

-   Complaint availability.

-   Administrative result handling.

-   Walkover rules.

-   Withdrawal rules.

-   Result correction permissions.

Initial rules:

-   Screenshot evidence is compulsory.

-   Opponent confirmation immediately approves a submitted result.

-   No response by 10:00 p.m. triggers automatic approval unless a complaint is open.

-   If neither player submits a score and no complaint is filed, the system records an administrative 0–0 with no points.

-   Admin can override automatic decisions.

-   All overrides must be audited.

The exact automatic walkover trigger and disconnection retry interpretation must be configured before the season is launched.

## **Step 8: Overall Championship Settings**

Configure:

-   Overall champion eligibility.

-   Championship points.

-   Overall score calculation.

-   Tie-breakers.

-   Disqualification and withdrawal treatment.

Initial eligibility:

A participant must enter at least two games to qualify for the Overall Champion title.

Calculation:

`Overall Score = Total Championship Scores Across All Entered Games / Number of Games Entered`

Every game entered must count.

For example:

| Player | Game scores | Overall score |
| --- | --- | --- |
| Daniel | 100, 90 | 95 |
| Michael | 100, 80, 90 | 90 |
| Samuel | 100, 90, 80, 70 | 85 |

Do not calculate using only the best two results.

## **Step 9: Branding and Public Presentation**

Allow administrators to configure season-specific:

-   Season banner.

-   Season logo.

-   Hero image.

-   Primary accent colour.

-   Competition description.

-   Announcement banner.

-   Featured game.

-   Public season visibility.

This allows future seasons to have their own visual identity while retaining the CEL brand.

## **Step 10: Administrator and Operational Settings**

Configure:

-   Admin permissions.

-   Competition managers.

-   Results managers.

-   Complaint managers.

-   Payment managers.

-   Fixture managers.

-   Notification preferences.

-   Official WhatsApp group information.

-   Support contact information.

## **Step 11: Final Review and Validation**

Display a complete summary of all configured settings.

The system should validate:

-   Season information.

-   Games and capacities.

-   Registration settings.

-   Payment configuration.

-   Competition dates.

-   Fixture constraints.

-   Knockout qualification rules.

-   Result and dispute policies.

-   Champion calculations.

-   Required legal documents.

Display errors and warnings clearly.

The administrator should be able to return to any step and make corrections.

Final actions:

-   Save as Draft.

-   Mark as Ready.

-   Publish Season.

Publishing should not automatically open registration unless the administrator has explicitly configured that behaviour.

# **4\. SEASON OPERATIONS AFTER SETUP**

Once a season has been created, it should have its own dedicated management workspace.

The administrator should be able to open a season and see its overview.

## **Season overview**

Display:

-   Season status.

-   Registration statistics.

-   Game participation.

-   Payment statistics.

-   Fixture progress.

-   Pending results.

-   Open complaints.

-   Competition timeline.

-   Current champions or leaders.

-   Recent administrative activities.

## **Season actions**

-   Edit permitted settings.

-   Open or close registration.

-   Pause competition.

-   Resume competition.

-   Publish announcements.

-   Generate groups.

-   Generate fixtures.

-   Release daily fixtures.

-   Generate knockout draws.

-   Manage results.

-   Resolve complaints.

-   Complete season.

-   Archive season.

Important: once a season becomes live, changes to critical settings such as scoring, fixtures or qualification rules should require explicit confirmation and be recorded in the audit log.

# **5\. USER ROLES AND PERMISSIONS**

The platform must support different administrative roles.

Initially, there will be one Super Admin.

The Super Admin can add administrators and assign permissions.

| Role | Responsibilities |
| --- | --- |
| Super Admin | Complete platform access |
| Season Manager | Create and manage seasons |
| Player Manager | Manage registrations and participants |
| Payment Manager | Manage and reconcile payments |
| Fixture Manager | Generate and reschedule fixtures |
| Results Manager | Review and approve results |
| Complaint Manager | Manage disputes and complaints |
| Competition Manager | Manage groups, draws, brackets and standings |
| Content Manager | Manage public content and announcements |
| Auditor | Read-only access to authorised records |

Administrators should be able to receive multiple permissions.

For example, one administrator may be both a Results Manager and Complaint Manager.

All permissions must be enforced on the backend.

# **6\. WEBSITE PAGE STRUCTURE**

## **Public pages**

1.  Home.

2.  About CEL.

3.  Seasons.

4.  Current Season.

5.  Games.

6.  Individual Game Details.

7.  Registration.

8.  Registration Success.

9.  Registered Players.

10.  Competition Rules.

11.  Schedule.

12.  Daily Fixtures.

13.  Match Centre.

14.  Official Results.

15.  Group Standings.

16.  Knockout Brackets.

17.  Champions.

18.  Overall Leaderboard.

19.  Announcements.

20.  FAQ.

21.  Contact.

22.  Privacy Policy.

23.  Terms and Conditions.

## **Participant pages**

1.  My Fixtures.

2.  Fixture Details.

3.  Contact Opponent.

4.  Submit Result.

5.  Review Opponent Result.

6.  Report Match Issue.

7.  Participant Match History.

## **Admin pages**

1.  Admin Login.

2.  Admin Dashboard.

3.  Season Management.

4.  Create Season.

5.  Season Setup Wizard.

6.  Season Overview.

7.  Player Management.

8.  Registration Management.

9.  Payment Management.

10.  Game Management.

11.  Group Management.

12.  Fixture Generator.

13.  Fixture Calendar.

14.  Daily Fixture Release.

15.  Random Draw Manager.

16.  Bracket Manager.

17.  Results Management.

18.  Result Evidence Viewer.

19.  Complaint Management.

20.  Walkover Management.

21.  Withdrawal Management.

22.  Standings Management.

23.  Champions Management.

24.  Announcement Management.

25.  Admin Users.

26.  Roles and Permissions.

27.  Audit Logs.

28.  Reports and Exports.

29.  Platform Settings.

# **7\. FRONTEND DESIGN AND BRAND IDENTITY**

## **7.1 Visual direction**

CEL should look like a premium esports platform with a modern mobile application experience.

Design characteristics:

-   Dark-first interface.

-   Deep navy or charcoal backgrounds.

-   Electric accent colours.

-   Strong typography.

-   High-quality game artwork.

-   Smooth transitions.

-   Modern cards and panels.

-   Clean data visualisation.

-   Excellent score presentation.

-   Distinctive navigation.

Avoid generic tournament templates.

Avoid excessive neon effects, unnecessary gradients and visual clutter.

## **7.2 Brand identity**

Brand name: Campus Esports League.

Short name: CEL.

Brand personality:

-   Competitive.

-   Modern.

-   Energetic.

-   Fair.

-   Inclusive.

-   Professional.

Recommended brand assets:

-   Main CEL logo.

-   Compact logo icon.

-   Favicon.

-   App icon.

-   Dark and light logo versions.

-   Season banner templates.

-   Social media templates.

-   Game card artwork.

-   Colour palette.

-   Typography system.

The logo must remain clear at small sizes.

## **7.3 Mobile-first interface**

The website should feel like an installed mobile application.

Mobile navigation:

-   Home.

-   Fixtures.

-   Results.

-   Brackets.

-   More.

Use:

-   Bottom navigation.

-   Sticky action buttons where appropriate.

-   Mobile-friendly forms.

-   Bottom sheets.

-   Compact cards.

-   Touch-friendly controls.

-   Smooth navigation transitions.

On desktop, use a full navigation system.

The admin dashboard should have a collapsible sidebar.

# **8\. MOTION DESIGN AND ANIMATION**

Animation must be handled professionally, with the mindset of a senior frontend engineer and motion designer.

The objective is not to animate everything. The objective is to make every interaction feel deliberate and polished.

## **8.1 Motion principles**

-   Smooth.

-   Fast.

-   Consistent.

-   Purposeful.

-   Performance-conscious.

-   Accessible.

-   Mobile-optimised.

Use animations primarily for:

-   Feedback.

-   Navigation.

-   State changes.

-   Visual hierarchy.

-   Progress indication.

-   Celebration.

## **8.2 Home page animations**

-   Animated hero entrance.

-   Subtle moving background elements.

-   Smooth game-card reveals.

-   Hover elevation on desktop.

-   Press feedback on mobile.

-   Smooth section transitions.

-   Animated competition statistics where appropriate.

## **8.3 Registration animations**

-   Smooth game selection.

-   Animated fee calculation.

-   Form section transitions.

-   Payment processing indicator.

-   Success animation.

## **8.4 Fixture animations**

-   Fixture cards reveal smoothly.

-   Match status transitions.

-   Deadline progress indication.

-   Smooth filters.

-   Animated empty states.

## **8.5 Result animations**

-   Score entry feedback.

-   Evidence upload progress.

-   Confirmation success state.

-   Approved-result transition.

-   Dispute status change.

## **8.6 Bracket animations**

-   Stage-by-stage reveal.

-   Smooth bracket progression.

-   Winner advancement animation.

-   Short draw reveal.

The actual random draw must happen on the server before any visual shuffle animation.

## **8.7 Champion animations**

-   Winner reveal.

-   Champion badge animation.

-   Short celebration effect.

-   Optional confetti.

-   Animated championship statistics.

All celebration effects must be brief and respect reduced-motion preferences.

## **8.8 Loading system**

Create a branded CEL loading experience.

Use:

-   CEL emblem.

-   Animated ring or progress indicator.

-   Subtle loading text.

-   Skeleton loaders for content.

-   Upload progress indicators.

-   Button-level loading states.

Do not use one full-screen loader for every request.

Use local skeleton loading for dashboards, tables and cards.

Every loader must resolve into a success, error or retry state.

Respect `prefers-reduced-motion`.

# **9\. FRONTEND TECHNICAL ARCHITECTURE**

Recommended frontend:

-   Next.js.

-   TypeScript.

-   Tailwind CSS.

-   Reusable component system.

-   Framer Motion or Motion for animation.

-   React Hook Form.

-   Zod for form validation.

-   TanStack Query where client-side server-state management is needed.

-   Accessible component primitives.

Use server rendering or static generation for public season pages where appropriate.

Keep private participant data and admin data out of public client-side bundles.

Create a central design system with reusable:

-   Buttons.

-   Inputs.

-   Selects.

-   Cards.

-   Modals.

-   Drawers.

-   Bottom sheets.

-   Tables.

-   Badges.

-   Tabs.

-   Toasts.

-   Skeletons.

-   Loaders.

-   Fixture cards.

-   Score panels.

-   Bracket components.

# **10\. BACKEND TECHNICAL ARCHITECTURE**

The backend must own all competition rules and important calculations.

Recommended backend:

-   TypeScript.

-   Next.js server-side API routes or a separate Node.js API.

-   Neon PostgreSQL.

-   Prisma or Drizzle ORM.

-   Background jobs and scheduled tasks.

-   Private object storage for evidence.

-   Paystack integration.

Keep business logic in independent services rather than putting everything inside frontend components or route handlers.

Recommended backend modules:

1.  Season Service.

2.  Season Setup Service.

3.  Registration Service.

4.  Payment Service.

5.  Participant Service.

6.  Game Service.

7.  Group Allocation Service.

8.  Fixture Generation Service.

9.  Fixture Release Service.

10.  Opponent Contact Service.

11.  Result Submission Service.

12.  Evidence Storage Service.

13.  Result Approval Service.

14.  Complaint Service.

15.  Walkover Service.

16.  Withdrawal Service.

17.  Standings Service.

18.  Knockout Draw Service.

19.  Bracket Progression Service.

20.  Championship Calculation Service.

21.  Admin Permission Service.

22.  Audit Log Service.

23.  Announcement Service.

24.  Reporting Service.

# **11\. NEON POSTGRESQL DATABASE ARCHITECTURE**

Neon PostgreSQL is the primary database.

The database must support multiple seasons independently.

## **11.1 Core database entities**

### **Season tables**

-   `seasons`

-   `season_settings`

-   `season_games`

-   `season_rules`

-   `season_admin_assignments`

-   `season_announcements`

-   `season_setup_progress`

### **Participant tables**

-   `participants`

-   `participant_game_entries`

-   `registrations`

-   `slot_reservations`

### **Payment tables**

-   `payment_transactions`

-   `payment_webhook_events`

-   `payment_reconciliations`

### **Competition tables**

-   `groups`

-   `group_members`

-   `fixtures`

-   `fixture_schedule_versions`

-   `fixture_releases`

-   `result_submissions`

-   `result_evidence`

-   `official_results`

-   `complaints`

-   `complaint_evidence`

-   `walkover_decisions`

-   `withdrawals`

### **Knockout tables**

-   `knockout_draws`

-   `bracket_stages`

-   `bracket_matches`

### **Championship tables**

-   `championship_scores`

-   `individual_champions`

-   `overall_leaderboards`

### **Administration tables**

-   `admins`

-   `admin_roles`

-   `permissions`

-   `admin_role_permissions`

-   `admin_user_roles`

-   `admin_audit_logs`

### **System tables**

-   `competition_settings`

-   `background_job_runs`

-   `system_events`

-   `file_upload_records`

## **11.2 Multi-season database rule**

Every competition-specific record must belong to a season.

For example:

-   A fixture belongs to a season.

-   A result belongs to a season.

-   A complaint belongs to a season.

-   A group belongs to a season.

-   A bracket belongs to a season.

-   A championship score belongs to a season.

Use `season_id` foreign keys consistently.

Do not mix data from different seasons when calculating standings or displaying match histories.

## **11.3 Historical records**

When a season is completed:

-   Preserve all participants.

-   Preserve all results.

-   Preserve all complaints and resolutions.

-   Preserve all standings.

-   Preserve all champions.

-   Preserve all fixture history.

-   Preserve the final season configuration.

Archiving a season must not delete its data.

## **11.4 Neon implementation considerations**

-   Use Neon PostgreSQL connection pooling for application traffic where appropriate.

-   Keep database connection strings server-side.

-   Use separate development, staging and production database environments or branches.

-   Apply schema migrations through a controlled deployment process.

-   Use database transactions for payments, result approvals, withdrawals and other critical operations.

-   Add indexes for season ID, game ID, participant ID, fixture date and result status.

-   Enforce important uniqueness constraints at database level.

-   Test backup and restore procedures.

# **12\. REGISTRATION AND PAYSTACK**

Registration form fields:

-   Full name.

-   Email.

-   Phone number.

-   Active WhatsApp number.

-   Selected games.

-   Gaming username for each selected game.

Fee calculation:

`Number of selected games × ₦500`

The backend must:

1.  Validate the registration.

2.  Check available game capacity.

3.  Create a temporary slot reservation.

4.  Initialise Paystack payment.

5.  Verify payment server-side.

6.  Activate registration.

7.  Generate a private random CEL Player ID.

8.  Create the selected game entries.

9.  Display registration success.

Security requirements:

-   Never trust the frontend payment redirect.

-   Validate Paystack webhook signatures.

-   Verify amount and currency.

-   Use idempotent payment processing.

-   Prevent duplicate registrations.

-   Prevent overbooking.

-   Release expired unpaid reservations.

-   Never store card details.

# **13\. FIXTURE GENERATION ENGINE**

The fixture engine must automatically generate the group-stage schedule.

Rules:

-   Four groups per game.

-   Balanced groups.

-   Every pair plays once.

-   No duplicate pairings.

-   Maximum five matches per participant per day across all games.

-   Distribute fixtures across 20 group-stage days.

-   Respect the season's calendar.

-   Save the full schedule.

-   Release fixtures according to the configured time.

The scheduler must check the workload of every participant across all four games.

If a valid schedule cannot be produced, the system must explain the constraint causing the failure rather than silently violating the rules.

The administrator must be able to preview the schedule before publishing it.

# **14\. RESULT MANAGEMENT**

Result submission workflow:

1.  Participant enters CEL Player ID.

2.  Selects game.

3.  Selects fixture.

4.  Enters scores.

5.  Uploads screenshot evidence.

6.  Submits result.

7.  Result becomes pending.

8.  Opponent receives the result details through the website.

9.  Opponent confirms or raises a complaint.

10.  Confirmed results are immediately approved.

11.  Unanswered results are automatically approved at 10 p.m. if no complaint exists.

12.  Disputed results enter the admin queue.

If neither player submits a result and no complaint exists by the deadline, record administrative 0–0 with no points.

Only approved results become publicly visible.

Maintain a complete result history so an admin correction never destroys the original record.

# **15\. COMPLAINTS AND WALKOVERS**

Complaint categories:

-   Opponent unresponsive.

-   Opponent refused to play.

-   Score disagreement.

-   Technical disconnection.

-   Suspected manipulated evidence.

-   Other.

Complaint submission requires:

-   CEL Player ID.

-   Game.

-   Fixture.

-   Category.

-   Explanation.

-   Supporting evidence.

The complaint must be stored on the website before offering the WhatsApp notification link.

Walkover:

-   Automatic decision according to the approved no-show policy.

-   Admin can override.

-   Winning player receives 3–0 and three standings points.

-   CODM and Free Fire use 3–0 as three rounds won.

The exact automatic walkover trigger and disconnection retry count must be confirmed before coding.

# **16\. OVERALL CHAMPION SYSTEM**

Each game produces an individual champion.

CEL also awards an Overall Champion title.

Eligibility:

\- Must enter at least two games.

Calculation:

`Overall Score = Sum of all game championship scores / Number of games entered`

Every entered game counts.

Suggested championship points:

| Position | Points |
| --- | --- |
| 1st | 100 |
| 2nd | 90 |
| 3rd | 80 |
| 4th | 75 |
| 5th–8th | 65 |
| 9th–12th | 50 |
| 13th–16th | 35 |
| 17th–20th | 20 |
| 21st–30th | 10 |

The points scale must be reviewed for games with fewer than 30 participants before final implementation.

# **17\. SECURITY AND COMPLIANCE**

Security must be designed into the platform from the beginning.

## **Application security**

-   HTTPS.

-   Secure admin sessions.

-   Strong admin authentication.

-   MFA or passkeys.

-   Server-side role-based permissions.

-   CSRF protection where applicable.

-   Input validation.

-   SQL injection protection.

-   XSS protection.

-   Rate limiting.

-   Brute-force protection.

-   Secure HTTP headers.

-   Content Security Policy.

-   Dependency scanning.

-   Secret management.

-   Separate development and production environments.

-   Regular backups.

-   Tested recovery process.

## **CEL Player ID security**

CEL Player IDs must be random and unguessable.

They must not be sequential.

They should not appear on public pages.

Apply rate limiting to lookup and submission endpoints.

An ID is an identifier, not strong proof of identity. Sensitive actions should have fixture-specific validation and additional verification where appropriate.

## **Privacy**

The system processes personal information including names, email addresses, phone numbers, WhatsApp numbers, gaming usernames and match evidence.

Implement:

-   Privacy Notice.

-   Data minimisation.

-   Restricted access to personal data.

-   Data retention policy.

-   Deletion/correction request process.

-   Private evidence storage.

-   Public-safe player listings.

-   Data breach response plan.

Assess compliance with the Nigeria Data Protection Act 2023 and applicable NDPC guidance. Obtain appropriate local legal advice on the organisation's obligations.

## **Competition integrity**

-   Compulsory evidence.

-   No public pending scores.

-   Immutable audit history.

-   Logged admin overrides.

-   Random draw records.

-   Duplicate fixture prevention.

-   Duplicate result prevention.

-   Protected standings calculations.

-   Controlled withdrawals.

-   Documented complaint decisions.

# **18\. ADMIN DASHBOARD DESIGN**

The admin dashboard should look like a professional competition management application.

## **Dashboard overview**

Display:

-   Active season.

-   Total participants.

-   Entries per game.

-   Available slots.

-   Verified payments.

-   Fixtures today.

-   Pending results.

-   Disputed matches.

-   Open complaints.

-   Completed matches.

-   Competition progress.

-   Recent activities.

## **Season selector**

A prominent season selector should allow administrators to switch between seasons they are authorised to manage.

The active season should be clearly identified.

All admin pages must be scoped to the selected season.

## **Admin quick actions**

-   Create Season.

-   Continue Season Setup.

-   Open Registration.

-   Close Registration.

-   Generate Groups.

-   Generate Fixtures.

-   Release Fixtures.

-   Generate Knockout Draw.

-   Review Results.

-   Resolve Complaints.

-   Publish Announcement.

-   Complete Season.

-   Archive Season.

High-impact actions must require confirmation.

# **19\. NOTIFICATIONS AND COMMUNICATION**

Official communication:

-   One CEL WhatsApp group for general notices.

-   Players contact opponents privately.

-   Website is the official source of truth for fixtures, scores and complaints.

Use WhatsApp deep links to prefill messages.

Do not claim a message has been sent merely because WhatsApp opened.

Do not publicly expose participant phone numbers.

# **20\. PERFORMANCE AND ACCESSIBILITY**

The platform must perform well on:

-   Low-end Android devices.

-   Mid-range Android devices.

-   iPhones.

-   Tablets.

-   Desktop browsers.

-   Slower mobile networks.

Requirements:

-   Responsive image optimisation.

-   Lazy loading.

-   Efficient database queries.

-   Pagination.

-   Fast route loading.

-   Lightweight animations.

-   Skeleton loading.

-   No unnecessary background video.

-   No horizontal overflow on mobile.

-   Keyboard navigation.

-   Visible focus indicators.

-   Accessible form labels.

-   Sufficient colour contrast.

-   Screen-reader support.

-   Reduced-motion support.

Target WCAG 2.2 AA accessibility standards.

# **21\. DEVELOPMENT PHASES**

## **Phase 1: Foundation**

-   Project architecture.

-   Neon database setup.

-   Authentication.

-   Admin permissions.

-   Design system.

-   Brand identity.

-   Responsive application shell.

## **Phase 2: Season management**

-   Season dashboard.

-   Create season.

-   Season Setup Wizard.

-   Season settings.

-   Season publishing.

-   Season archive.

-   Season switching.

## **Phase 3: Public website**

-   Home.

-   About.

-   Games.

-   Rules.

-   Seasons.

-   Schedule.

-   Public players.

-   Public results.

-   Brackets.

-   Champions.

## **Phase 4: Registration and payments**

-   Registration.

-   Game selection.

-   Slot reservation.

-   Paystack.

-   Payment verification.

-   CEL Player ID generation.

-   Registration management.

## **Phase 5: Competition engine**

-   Group allocation.

-   Fixture generation.

-   Daily scheduling.

-   Fixture release.

-   My Fixtures.

-   Opponent contact.

## **Phase 6: Results and disputes**

-   Score submission.

-   Evidence upload.

-   Opponent confirmation.

-   Auto-approval.

-   Complaint management.

-   Walkovers.

-   Withdrawals.

## **Phase 7: Knockouts and champions**

-   Qualification.

-   Random draws.

-   Brackets.

-   Third-place matches.

-   Individual champions.

-   Overall champion calculation.

## **Phase 8: Security and launch**

-   Security testing.

-   Payment testing.

-   Privacy review.

-   Responsive testing.

-   Accessibility testing.

-   Performance testing.

-   Backup testing.

-   Production deployment.

# **22\. IMPORTANT DEVELOPMENT RULES**

1.  Build the platform around seasons from the beginning.

2.  Never hard-code competition dates or game settings into frontend components.

3.  All season-specific settings must be stored in Neon.

4.  All fixtures, results and complaints must be associated with a season.

5.  Previous seasons must remain accessible.

6.  All important competition calculations must happen on the backend.

7.  Payment verification must happen server-side.

8.  All admin permissions must be enforced server-side.

9.  Evidence files must be stored privately.

10.  Pending results must never appear as official public results.

11.  Random draws must be generated and persisted on the server.

12.  Every important admin action must be logged.

13.  All pages must be mobile responsive.

14.  Motion must be performant and accessible.

15.  Build reusable components instead of duplicating UI.

16.  The Season Setup Wizard must validate configuration before allowing publication.

17.  Critical settings changes after a season goes live must be audited.

18.  Never delete completed season records when creating a new season.

# **23\. FINAL PRODUCT STANDARD**

The finished Campus Esports League platform should combine three qualities:

**1\. A premium esports experience**

The frontend should be visually impressive, modern, mobile-first, animated with purpose and designed like a professional mobile application.

**2\. A powerful competition management system**

The backend should automate registration, payments, groups, fixtures, results, complaints, standings, brackets and champions.

**3\. A scalable season management platform**

The system should allow the organiser to create Season 1, complete it, archive it and start Season 2 through the same Season Setup Wizard without rebuilding the application.

The frontend makes CEL exciting. The backend makes it fair. The season architecture makes it sustainable.

**Final engineering principle: Build CEL as a permanent esports competition platform, not as a one-season tournament website.**