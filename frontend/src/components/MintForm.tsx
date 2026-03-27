import { useState, useEffect } from 'react'
import { Input, Button, ConfirmModal } from './UI'
import { useDebounce } from '../hooks/useDebounce'
import { useTos } from '../context/TosContext'
import { useStellarContext } from '../context/StellarContext'
import { useWalletContext } from '../context/WalletContext'
import { useToast } from '../context/ToastContext'
import type { TokenInfo } from '../types'

// Base fee in stroops (0.01 XLM = 100_000 stroops)
const BASE_FEE_STROOPS = '100000'
const ESTIMATED_FEE_DISPLAY = '0.01' // XLM

interface MintFormProps {
  tokenAddress?: string
  onSuccess?: () => void
}

export const MintForm: React.FC<MintFormProps> = ({ tokenAddress: initialAddress = '', onSuccess }) => {
  const { stellarService } = useStellarContext()
  const { wallet } = useWalletContext()
  const { addToast } = useToast()
  const { requireTos } = useTos()

  const [tokenAddress, setTokenAddress] = useState(initialAddress)
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null)
  const [pending, setPending] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const debouncedAddress = useDebounce(tokenAddress, 300)

  useEffect(() => {
    if (!debouncedAddress) { setTokenInfo(null); return }
    stellarService.getTokenInfo(debouncedAddress).then(setTokenInfo).catch(() => setTokenInfo(null))
  }, [debouncedAddress, stellarService])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!wallet.isConnected) { addToast('Connect your wallet first', 'error'); return }
    requireTos(() => setPending(true))
  }

  const handleConfirm = async () => {
    setPending(false)
    setIsSubmitting(true)
    try {
      await stellarService.mintTokens({
        tokenAddress,
        to: recipient,
        amount,
        feePayment: BASE_FEE_STROOPS,
      })
      addToast('Tokens minted successfully', 'success')
      setAmount('')
      setRecipient('')
      onSuccess?.()
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Mint failed', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Token Address"
          value={tokenAddress}
          onChange={(e) => setTokenAddress(e.target.value)}
          placeholder="C..."
          required
          disabled={!!initialAddress}
        />
        {tokenInfo && (
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {tokenInfo.name} ({tokenInfo.symbol}) · {tokenInfo.decimals} decimals
          </p>
        )}
        <Input
          label="Recipient Address"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          placeholder="G..."
          required
        />
        <Input
          label="Amount"
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0"
          min="1"
          required
        />
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Estimated fee: {ESTIMATED_FEE_DISPLAY} XLM
        </p>
        <Button type="submit" variant="primary" loading={isSubmitting} disabled={isSubmitting}>
          Mint Tokens
        </Button>
      </form>

      <ConfirmModal
        isOpen={pending}
        title="Confirm Mint"
        description="You are about to mint tokens to the recipient address. This action cannot be undone."
        details={[
          { label: 'Token', value: tokenInfo ? `${tokenInfo.name} (${tokenInfo.symbol})` : tokenAddress },
          { label: 'Recipient', value: recipient },
          { label: 'Amount', value: amount },
          { label: 'Estimated Fee', value: `${ESTIMATED_FEE_DISPLAY} XLM` },
        ]}
        onConfirm={handleConfirm}
        onCancel={() => setPending(false)}
        confirmLabel="Mint Tokens"
      />
    </>
  )
}
