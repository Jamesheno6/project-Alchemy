import { Link } from './bits.tsx'
export default function Policies({ privacy }: { privacy: boolean }) {
  return <article class="document">
    <h1>{privacy ? 'Privacy Policy' : 'Terms and Conditions'}</h1>
    <p class="fine">Effective 31 December 2026 · Project Alchemy · Australia</p>
    {privacy ? <>
      <h2>Studying as a guest</h2>
      <p>Guest progress, preferences and code drafts stay in browser storage. The app caches lessons and, when requested, a Python runtime for offline use. Clearing site data removes local copies. Backups you export remain wherever you save them. Other projects on the same web origin may share browser storage access.</p>
      <h2>When you create an account</h2>
      <p>Supabase Auth processes your email and password for sign-in and verification. It stores a password hash. Our study database uses an account identifier, an adult confirmation, the accepted terms version and a timestamp. We do not ask for or store your age or date of birth. We check your email against a private invitation list.</p>
      <p>To resume on another device we save your learning activity, attempts, review schedule, preferences, progress and code drafts in Supabase’s Sydney region. Guest work is only transferred if you import a backup while signed in. Never put secrets or private information in exercises.</p>
      <h2>Hosting and access</h2>
      <p><a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub Pages</a> logs IP addresses for security. <a href="https://supabase.com/privacy">Supabase</a> and its service providers process authentication, email delivery and security logs, which may include IP and device information. Processing can occur outside Australia. The operator can access account records to administer the service. We use no advertising or analytics trackers and do not sell your information.</p>
      <h2>Your choices</h2>
      <p>Account sessions and the current working copy use tab storage. Sign out before leaving a shared device. Wait for sync before closing a tab. Offline changes may be lost if you close it first.</p>
      <p>We keep cloud progress until you delete your account. Export it from Settings or delete the account from Account. Deletion removes the active login record and linked study data. An invitation may remain until withdrawn. Provider logs and backup copies may persist under provider retention schedules. To request access, correction, invitation removal or a privacy review, contact the maintainer below.</p>
      <p>If a privacy concern remains unresolved, you can contact the <a href="https://www.oaic.gov.au/privacy/privacy-complaints">Office of the Australian Information Commissioner</a>.</p>
    </> : <>
      <h2>Who can use an account</h2>
      <p>Project Alchemy is an Australian educational project. Guest lessons are available without registration. Accounts are for invited team members aged 18 or older. Confirm eligibility truthfully, use your own email address and keep your password private.</p>
      <h2>Using the course</h2>
      <p>Use the service for lawful study. Respect other users’ data and avoid disrupting the service. Run only code you understand. The Python worker is not a security boundary. Exercises and simulated results may contain mistakes.</p>
      <p>You retain your rights in original submissions and allow us to store, process and transmit them to provide sync. Only submit work you are entitled to share. The software and examples use MIT terms. The course material uses CC BY-NC-SA 4.0. Branding and third-party materials have separate terms in <Link to="settings">Settings</Link>. These service terms do not limit rights granted under those licences.</p>
      <h2>Availability and account closure</h2>
      <p>We may change lessons, interrupt service for maintenance or suspend accounts for misuse. Export important work regularly. You can delete your account from Account. Nothing in these terms excludes rights or remedies that cannot lawfully be excluded, including under Australian Consumer Law where applicable.</p>
      <p>Read the <Link to="privacy">Privacy Policy</Link> for how your data is handled.</p>
    </>}
    <h2>Contact</h2>
    <p>Contact <a href="https://github.com/Jamesheno6">Jamesheno6 on GitHub</a> to request a private way to discuss your concern. Do not post email addresses, passwords, backups or personal details in public issues.</p>
    <Link to="">Return to Project Alchemy</Link>
  </article>
}
