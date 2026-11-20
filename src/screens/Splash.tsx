import { signOut, type AuthStatus } from '@/hooks/useAuth'
import SetupSteps from '@/components/features/SetupSteps'

interface Props {
  status: AuthStatus
}

const PROBLEMS: Partial<Record<AuthStatus, { message: string; action: string; onTap: () => void }>> = {
  error: {
    message: "Couldn't reach Worn. Check your connection and try again.",
    action: 'Try again',
    onTap: () => window.location.reload(),
  },
  denied: {
    message: "This account doesn't have access to Worn. Sign out and use the account you set it up with.",
    action: 'Sign out',
    onTap: () => void signOut(),
  },
}

/** Shown while the Worker confirms who Cloudflare Access signed in. */
export default function Splash({ status }: Props) {
  const problem = PROBLEMS[status]
  return (
    <div className="min-h-screen bg-paper flex flex-col justify-center px-5">
      <div className="w-full max-w-sm mx-auto">
        <h1 className="font-display font-bold text-[72px] leading-none tracking-[-0.02em]">Worn</h1>
        <p className="text-[18px] text-ink2 mt-3">Your wardrobe, remembered.</p>

        {status === 'setup' && <SetupSteps />}

        {problem && (
          <div className="mt-10 pt-5 border-t-2 border-ink">
            <p className="text-[18px] mb-5">{problem.message}</p>
            <button onClick={problem.onTap} className="btn btn-solid w-full">{problem.action}</button>
          </div>
        )}
      </div>
    </div>
  )
}
