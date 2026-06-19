"use client"

import { useMemo, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useUser } from "@/firebase/auth/use-user"
import { useRouter } from "next/navigation"
import { BottomNav } from "@/components/layout/BottomNav"
import { Button } from "@/components/ui/button"
import { 
  ChevronRight, 
  Copy, 
  Check, 
  BadgeCheck, 
  Headphones, 
  Pencil,
  CircleDollarSign,
  Gem,
  Loader2,
  Trophy,
  User,
  Shield,
  Settings
} from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useToast } from "@/hooks/use-toast"

interface UserProfile {
  id: string
  name: string
  photo_url: string
  match_flow_id?: string
  is_verified?: boolean
  is_admin?: boolean
  is_coin_seller?: boolean
  is_agent?: boolean
}

// Session cache to prevent profile blinking
let globalProfileCache: UserProfile | null = null;

/**
 * @fileOverview High-fidelity Profile Page using Supabase.
 * Features Real-time balance updates and session caching.
 */
export default function MePage() {
  const router = useRouter()
  const { user, loading: authLoading, isInitialized } = useUser()
  const { toast } = useToast()
  
  const [profile, setProfile] = useState<UserProfile | null>(globalProfileCache)
  const [loading, setLoading] = useState(!globalProfileCache)
  const [copied, setCopied] = useState(false)
  const [balances, setBalances] = useState({ coins: 0, diamonds: 0 })

  useEffect(() => {
    if (isInitialized && !authLoading && !user) router.replace("/welcome")
  }, [user, authLoading, isInitialized, router])

  useEffect(() => {
    if (!user?.id) return

    // 1. Fetch Profile
    supabase.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => {
      if (data) {
        setProfile(data)
        globalProfileCache = data
        setLoading(false)
      }
    })

    // 2. Fetch & Subscribe to Balances
    supabase.from('balances').select('*').eq('user_id', user.id).single().then(({ data }) => {
      if (data) setBalances({ coins: data.coins, diamonds: data.diamonds })
    })

    const balanceSub = supabase
      .channel(`balance_${user.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'balances', filter: `user_id=eq.${user.id}` }, (payload) => {
        setBalances({ coins: payload.new.coins, diamonds: payload.new.diamonds })
      })
      .subscribe()

    return () => { supabase.removeChannel(balanceSub) }
  }, [user?.id])

  const handleCopyId = () => {
    if (profile?.match_flow_id) { 
      navigator.clipboard.writeText(profile.match_flow_id); 
      setCopied(true); 
      toast({ title: "Copied!" }); 
      setTimeout(() => setCopied(false), 2000); 
    }
  }

  if (loading && isInitialized && !authLoading) {
    return <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-[#F8F9FA]"><Loader2 className="w-8 h-8 animate-spin text-[#00A2FF]" /></div>
  }

  if (!user && isInitialized) return null;

  return (
    <div className="flex-1 pb-24 bg-[#F8F9FA] min-h-screen relative select-none">
      <div className="absolute top-0 left-0 w-full h-[280px] bg-[#00A2FF] z-0" />
      <div className="relative z-10">
        <header className="relative pt-12 pb-10 px-6 flex flex-col items-center text-center">
          <div className="absolute top-6 right-6">
            <div className="bg-white/20 backdrop-blur-md px-4 py-1.5 rounded-full border border-white/10 flex items-center gap-1.5">
              <span className="text-[9px] font-bold text-white uppercase">
                {profile?.is_admin ? "ADMIN" : (profile?.is_agent ? "AGENT" : "USER")}
              </span>
            </div>
          </div>
          <div className="relative mb-4">
            <div className="relative w-28 h-28 rounded-full shadow-2xl overflow-hidden bg-muted">
              {profile?.photo_url ? (
                <Image src={profile.photo_url} alt={profile.name || "User"} fill className="object-cover" priority />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-100"><User className="w-12 h-12 text-gray-300" /></div>
              )}
            </div>
            <button className="absolute bottom-1 right-1 bg-white p-3 rounded-full shadow-xl border border-black/5 active:scale-90 transition-transform" onClick={() => router.push('/edit-profile')}>
              <Pencil className="w-4 h-4 text-[#00A2FF]" />
            </button>
          </div>
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <h2 className="text-xl font-bold text-white tracking-tight">{profile?.name || '...'}</h2>
            {(profile?.is_verified || profile?.is_admin) && <BadgeCheck className="w-4 h-4 text-white fill-blue-50" />}
          </div>
          <div className="inline-flex items-center gap-1.5 cursor-pointer" onClick={handleCopyId}>
            <p className="text-white/70 font-semibold text-[9px] uppercase">ID: {profile?.match_flow_id || '---'}</p>
            {copied ? <Check className="w-2.5 h-2.5 text-green-300" /> : <Copy className="w-2.5 h-2.5 text-white/50" />}
          </div>
        </header>
        
        <main className="px-6 space-y-6">
          <div className="grid grid-cols-2 gap-4 relative z-20 -mt-6">
            <Button className="h-20 bg-white rounded-2xl shadow-xl flex flex-col items-center justify-center gap-1 text-[#00A2FF] active:scale-95 transition-transform" onClick={() => router.push("/recharge")}>
              <div className="flex items-center gap-1.5"><CircleDollarSign className="w-5 h-5" /><span className="text-sm font-bold">{balances.coins}</span></div>
              <span className="text-[8px] font-bold uppercase opacity-60">Recharge</span>
            </Button>
            <Button className="h-20 bg-white rounded-2xl shadow-xl flex flex-col items-center justify-center gap-1 text-black active:scale-95 transition-transform" onClick={() => router.push("/income")}>
              <div className="flex items-center gap-1.5"><Gem className="w-5 h-5 text-[#4285F4]" /><span className="text-sm font-bold">{balances.diamonds.toFixed(0)}</span></div>
              <span className="text-[8px] font-bold uppercase opacity-60">Income</span>
            </Button>
            
            {!profile?.is_verified && !profile?.is_admin && (
              <Button onClick={() => router.push("/verify-identity")} className="h-20 bg-white rounded-2xl shadow-xl flex flex-col items-center justify-center gap-1 text-indigo-600 col-span-2 mt-2 active:scale-95 transition-transform">
                <div className="flex items-center gap-2"><Shield className="w-6 h-6" /><span className="text-sm font-bold uppercase tracking-widest">Verify Identity</span></div>
              </Button>
            )}
            
            {(profile?.is_admin || profile?.is_coin_seller) && (
              <Button onClick={() => router.push("/award-coins")} className="h-20 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-2xl shadow-xl flex flex-col items-center justify-center gap-1 text-white col-span-2 mt-4 active:scale-95 transition-transform">
                <div className="flex items-center gap-2"><Trophy className="w-6 h-6" /><span className="text-sm font-bold uppercase tracking-widest">Award Coins</span></div>
              </Button>
            )}
          </div>

          <div className="bg-white rounded-3xl p-2 shadow-sm border border-black/5 flex flex-col">
            <Button variant="ghost" className="h-16 justify-between px-5 rounded-none" asChild>
              <Link href="/support">
                <div className="flex items-center gap-4">
                  <div className="bg-blue-50 p-2.5 rounded-xl"><Headphones className="w-5 h-5 text-blue-600" /></div>
                  <span className="font-semibold text-xs text-black">Support Center</span>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300" />
              </Link>
            </Button>
            <Button variant="ghost" className="h-16 justify-between px-5 rounded-none" asChild>
              <Link href="/settings">
                <div className="flex items-center gap-4">
                  <div className="bg-gray-50 p-2.5 rounded-xl"><Settings className="w-5 h-5 text-gray-600" /></div>
                  <span className="font-semibold text-xs text-black">Settings</span>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300" />
              </Link>
            </Button>
          </div>
        </main>
      </div>
      <BottomNav />
    </div>
  )
}
