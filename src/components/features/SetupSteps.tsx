const GUIDE = 'https://github.com/sheikahamed17/worn/blob/master/SELF-HOSTING.md'

const STEPS: Array<{ title: string; body: string }> = [
  {
    title: 'Put this Worker behind Cloudflare Access',
    body: 'Cloudflare dashboard → Workers & Pages → this Worker → Settings → Domains & Routes → workers.dev → turn on Cloudflare Access, allowing your email.',
  },
  {
    title: 'Copy two values from Access',
    body: 'The application’s AUD tag (Zero Trust → Access → Applications → the app → Additional settings) and your team domain, https://<team>.cloudflareaccess.com (Zero Trust → Settings).',
  },
  {
    title: 'Set three secrets on this Worker',
    body: 'Settings → Variables and Secrets: ACCESS_AUD, ACCESS_TEAM_DOMAIN, and ALLOWED_EMAILS (the emails that may use Worn, comma-separated).',
  },
  {
    title: 'Reload this page',
    body: 'Access asks for your email and a one-time code, then Worn opens. Your wardrobe stays locked to the emails you listed.',
  },
]

/**
 * What a fresh deploy still needs before anyone can sign in. Shown instead of an error
 * when the Worker reports code 'setup': the one-click deploy can't create the Access
 * application, so these are the steps it leaves to the owner.
 */
export default function SetupSteps() {
  return (
    <div className="mt-10 pt-5 border-t-2 border-ink">
      <h2 className="font-display text-[32px] leading-tight">Almost there</h2>
      <p className="text-[16px] text-ink2 mt-2">
        Worn is deployed, but no one can sign in until Cloudflare Access guards it. Until then it lets nobody in.
      </p>
      <ol className="mt-6">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex gap-4 py-4 border-t border-ink/20">
            <span className="font-display text-[24px] leading-none w-6 shrink-0">{i + 1}</span>
            <div>
              <p className="text-[16px] font-semibold">{step.title}</p>
              <p className="text-[14px] text-ink2 mt-1 break-words">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <button onClick={() => window.location.reload()} className="btn btn-solid w-full mt-4">I’ve done this, reload</button>
      <a href={GUIDE} target="_blank" rel="noopener noreferrer" className="link relative tap-target inline-block mt-5 text-[16px]">
        The full self-hosting guide
      </a>
    </div>
  )
}
