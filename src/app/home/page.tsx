"use client"

import { useMemo, useState, useEffect, useCallback } from "react"
import { supabase } from "@/lib/supabase"
import { useUser } from "@/firebase/auth/use-user"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { BottomNav } from "@/components/layout/BottomNav"
import { Target, RotateCw, FileText, ChevronDown, BadgeCheck, Loader2 } from "lucide-react"
import Image from "next/image"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface UserProfile {
  id: string
  name: string
  photo_url: string
  country: string
  gender: string
  dob: string
  onboarding_complete: boolean
  is_verified?: boolean
  match_flow_id?: string
}

// Session Cache to prevent blinking and maintain scroll position
let globalUserCache: UserProfile[] = [];
let globalScrollY = 0;

function calculateAge(dob: string) {
  if (!dob) return 22
  const birthDate = new Date(dob)
  const today = new Date()
  let age = today.getFullYear() - birthDate.getFullYear()
  const m = today.getMonth() - birthDate.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--
  return age
}

/**
 * @fileOverview High-fidelity Home Page using Supabase Database.
 * Features persistent scroll memory and native zero-blink caching.
 */
export default function HomePage() {
  const router = useRouter()
  const { user: currentUser, loading: authLoading, isInitialized } = useUser()
  
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [users, setUsers] = useState<UserProfile[]>(globalUserCache)
  const [initialLoading, setInitialLoading] = useState(globalUserCache.length === 0)
  
  // If we have cache, show everything to avoid "Show More" friction and jumping
  const [displayLimit, setDisplayLimit] = useState(globalUserCache.length > 0 ? 1000 : 12)
  const [activeTab, setActiveTab] = useState<'Recommend' | 'Nearby'>('Recommend')
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null)

  // Onboarding Guard
  useEffect(() => {
    if (isInitialized && !authLoading) {
      if (!currentUser) {
        router.replace("/welcome")
      } else {
        supabase.from('profiles').select('*').eq('id', currentUser.id).single().then(({ data }) => {
          if (data) {
            setMyProfile(data)
            if (!data.onboarding_complete) router.replace("/fastonboard")
          }
        })
      }
    }
  }, [isInitialized, authLoading, currentUser, router])

  // Scroll Restoration Logic
  useEffect(() => {
    if (!initialLoading && users.length > 0) {
      // Restore scroll position after a tiny delay to ensure DOM has rendered cards
      const timer = setTimeout(() => {
        window.scrollTo({ top: globalScrollY, behavior: 'instant' });
      }, 50);
      return () => clearTimeout(timer);
    }

    const handleScroll = () => {
      globalScrollY = window.scrollY;
    }

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [initialLoading, users.length]);

  const fetchUsers = useCallback(async (isManual = false) => {
    if (!currentUser?.id) return
    
    if (isManual) {
      setIsRefreshing(true);
      globalScrollY = 0; // Reset scroll on manual refresh
    }
    else if (users.length === 0) setInitialLoading(true)

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('onboarding_complete', true)
        .neq('id', currentUser.id)
        .limit(60)

      if (error) throw error
      
      const shuffled = (data as UserProfile[]).sort(() => Math.random() - 0.5)
      setUsers(shuffled)
      globalUserCache = shuffled
      
      // If we just manually refreshed, reset the limit. If not, we use the huge limit for smooth scrolling.
      if (isManual) setDisplayLimit(12);
      else setDisplayLimit(1000);
      
    } catch (err) {
      console.error(err)
    } finally {
      setIsRefreshing(false)
      setInitialLoading(false)
    }
  }, [currentUser?.id, users.length])

  useEffect(() => {
    if (isInitialized && !authLoading && currentUser) {
      if (users.length === 0) fetchUsers()
    }
  }, [isInitialized, authLoading, fetchUsers, currentUser, users.length])

  const handleRefresh = () => { 
    fetchUsers(true); 
  }

  const filteredUsers = useMemo(() => {
    if (activeTab === 'Nearby' && myProfile) return users.filter(u => u.country === myProfile.country)
    return users
  }, [users, activeTab, myProfile])

  const paginatedUsers = useMemo(() => filteredUsers.slice(0, displayLimit), [filteredUsers, displayLimit])
  const hasMore = paginatedUsers.length < filteredUsers.length

  if (initialLoading && users.length === 0 && isInitialized) {
    return <div className="flex-1 bg-white min-h-screen flex items-center justify-center"><Loader2 className="animate-spin text-[#00A2FF] w-8 h-8" /></div>
  }

  return (
    <div className="flex-1 pb-24 bg-[#F9FAFB] min-h-screen relative select-none">
      <div className="absolute top-0 left-0 right-0 z-0 flex flex-col">
        <div className="h-[72px] bg-[#00A2FF]" />
        <div className="h-[120px] bg-white shadow-sm" />
      </div>

      <div className="relative z-10">
        <div className="px-4 pt-4 pb-2">
          <div className="grid grid-cols-2 gap-4">
            <div onClick={() => router.push('/mystery-note')} className="bg-gradient-to-br from-[#00A2FF] to-[#0081CC] p-4 flex flex-col justify-between h-28 rounded-2xl shadow-lg cursor-pointer active:scale-95 transition-transform">
              <div className="bg-white/30 p-2 rounded-2xl w-fit"><FileText className="w-5 h-5 text-white" /></div>
              <div className="space-y-0.5">
                <h3 className="text-white font-semibold text-sm">Mystery Note</h3>
                <p className="text-white/80 text-[8px] font-bold uppercase tracking-widest">Send a note</p>
              </div>
            </div>
            <div onClick={() => router.push('/tasks')} className="bg-gradient-to-br from-[#A88CFF] to-[#7B61FF] p-4 flex flex-col justify-between h-28 rounded-2xl shadow-lg cursor-pointer active:scale-95 transition-transform">
              <div className="bg-white/30 p-2 rounded-2xl w-fit"><Target className="w-5 h-5 text-white" /></div>
              <div className="space-y-0.5">
                <h3 className="text-white font-semibold text-sm">Task Center</h3>
                <p className="text-white/80 text-[8px] font-bold uppercase tracking-widest">Earn rewards</p>
              </div>
            </div>
          </div>
        </div>

        <div className="sticky top-0 z-40 bg-[#F9FAFB]/90 backdrop-blur-md px-5 pt-3 pb-3 border-b border-black/5 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button onClick={() => setActiveTab('Recommend')} className={cn("text-sm font-semibold transition-colors", activeTab === 'Recommend' ? "text-[#00A2FF]" : "text-gray-400")}>Recommend</button>
            <button onClick={() => setActiveTab('Nearby')} className={cn("text-sm font-semibold transition-colors", activeTab === 'Nearby' ? "text-[#00A2FF]" : "text-gray-400")}>Nearby</button>
          </div>
          <button onClick={handleRefresh} disabled={isRefreshing} className={cn("p-1.5 text-[#00A2FF] hover:bg-blue-50 rounded-full transition-all", isRefreshing && "animate-spin opacity-50")}>
            <RotateCw className="w-5 h-5" />
          </button>
        </div>

        <main className="px-4 pt-3">
          <div className="grid grid-cols-2 gap-3">
            {paginatedUsers.map((user) => (
              <Card key={user.id} className="relative overflow-hidden border-none aspect-[1/1.2] rounded-2xl shadow-xl bg-white group cursor-pointer" onClick={() => router.push(`/users/${user.id}`)}>
                <Image src={user.photo_url} alt={user.name} fill className="object-cover transition-transform duration-500 group-hover:scale-110" sizes="(max-width: 768px) 50vw, 33vw" />
                <div className="absolute top-2.5 right-2.5 bg-[#00A2FF] px-4 py-1.5 rounded-full z-30 text-white font-bold text-[12px] uppercase shadow-lg active:scale-90 transition-transform" onClick={(e) => { e.stopPropagation(); router.push(`/chats?startWith=${user.id}`); }}>CHAT</div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-90" />
                <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                  <div className="flex items-center gap-1.5"><h4 className="font-bold text-sm truncate">{user.name}</h4>{user.is_verified && <BadgeCheck className="w-4 h-4 text-[#00A2FF] fill-white" />}</div>
                  <div className="flex items-center gap-1.5 mt-1"><span className="bg-[#006400] text-white font-bold text-[10px] px-2 py-0.5 rounded-full">{calculateAge(user.dob)}</span><span className="bg-white/10 backdrop-blur-md px-2 py-0.5 rounded-full text-white font-medium text-[10px] border border-white/20">{user.country || "KE"}</span></div>
                </div>
              </Card>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pb-8 pt-4">
              <Button variant="ghost" className="text-gray-400 text-[9px] font-black uppercase tracking-widest gap-2" onClick={() => setDisplayLimit(prev => prev + 24)}>
                <ChevronDown className="w-3.5 h-3.5" />Show more
              </Button>
            </div>
          )}
        </main>
      </div>

      <BottomNav />
    </div>
  )
}
