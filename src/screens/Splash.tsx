import { motion } from 'framer-motion'
import { signOut, type AuthStatus } from '@/hooks/useAuth'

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
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center px-5">
      <motion.div
        className="w-full max-w-sm text-center"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="font-display font-light text-[48px] text-text1 tracking-[-0.02em] leading-none mb-2">Worn</h1>
        <p className="font-body text-[13px] text-text2 italic">Your wardrobe, remembered.</p>

        {problem && (
          <div className="mt-12">
            <p className="font-body text-sm text-text2 mb-4">{problem.message}</p>
            <motion.button
              onClick={problem.onTap}
              whileTap={{ scale: 0.97 }}
              className="w-full h-[52px] bg-accent text-bg font-body font-medium text-[15px] rounded-xl"
            >
              {problem.action}
            </motion.button>
          </div>
        )}
      </motion.div>
    </div>
  )
}
