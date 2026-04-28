import { useState } from 'react'
import { motion } from 'framer-motion'
import { signIn, signUp } from '@/hooks/useAuth'
import toast from 'react-hot-toast'

export default function Auth() {
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      if (isSignUp) {
        await signUp(email, password)
        toast.success('Account created! Check your email to confirm.')
      } else {
        await signIn(email, password)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center px-5">
      <motion.div
        className="w-full max-w-sm"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {/* Logo */}
        <div className="text-center mb-12">
          <h1 className="font-display font-light text-[48px] text-text1 tracking-[-0.02em] leading-none mb-2">Worn</h1>
          <p className="font-body text-[13px] text-text2 italic">Your wardrobe, remembered.</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="bg-surface2 border border-border rounded-xl px-4 py-3.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none transition-colors"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            required
            minLength={6}
            className="bg-surface2 border border-border rounded-xl px-4 py-3.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none transition-colors"
          />
          <motion.button
            type="submit"
            disabled={loading}
            whileTap={{ scale: 0.97 }}
            className="h-[52px] bg-accent text-bg font-body font-medium text-[15px] rounded-xl mt-2 disabled:opacity-50"
          >
            {loading ? 'Please wait...' : isSignUp ? 'Create account' : 'Sign in'}
          </motion.button>
        </form>

        <button
          onClick={() => setIsSignUp(!isSignUp)}
          className="w-full text-center mt-5 font-body text-[13px] text-text2"
        >
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <span className="text-accent">{isSignUp ? 'Sign in' : 'Sign up'}</span>
        </button>
      </motion.div>
    </div>
  )
}
