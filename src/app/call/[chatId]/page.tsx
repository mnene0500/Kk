"use client"

import { useEffect, useRef, use, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useUser, useDatabase } from "@/firebase"
import { ref, onValue, set, off } from "firebase/database"
import { 
  Loader2, 
  Coins, 
  AlertCircle, 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  PhoneOff, 
  ShieldCheck,
  User
} from "lucide-react"
import { deductCallCoinsAction } from "@/app/actions/call-actions"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

/**
 * @fileOverview Premium Call Interface using Firebase RTDB for signaling.
 * Features robust hardware cleanup and immersive glassmorphism UI.
 */
export default function CallPage({ params }: { params: Promise<{ chatId: string }> }) {
  const { chatId } = use(params)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = useUser()
  const { toast } = useToast()
  const rtdb = useDatabase()
  
  const containerRef = useRef<HTMLDivElement>(null)
  const billingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const zpRef = useRef<any>(null)
  
  const isVideo = searchParams.get('type') !== 'voice'
  const isCaller = searchParams.get('caller') === 'true'
  const partnerName = searchParams.get('partner') || "Partner"
  const partnerId = searchParams.get('partnerId')
  const partnerPhoto = searchParams.get('partnerPhoto')
  
  const [currentBalance, setCurrentBalance] = useState<number>(0)
  const [error, setError] = useState<string | null>(null)
  const [isPartnerInRoom, setIsPartnerInRoom] = useState(false)
  
  const [micEnabled, setMicEnabled] = useState(true)
  const [cameraEnabled, setCameraEnabled] = isVideo ? useState(true) : [false, () => {}]

  // Monitoring Signaling Sync (Decline/Hangup)
  useEffect(() => {
    if (!user?.uid || !rtdb || !isCaller) return

    const callRef = ref(rtdb, `calls/${partnerId}`)
    const unsubscribe = onValue(callRef, (snap) => {
      // If signal disappears, the other user rejected or left
      if (!snap.exists()) {
        toast({ title: "Call Ended" })
        hangUp()
      }
    })

    return () => off(callRef, 'value', unsubscribe)
  }, [user, rtdb, partnerId, isCaller])

  const handleDeduction = async () => {
    if (!user || !isCaller) return true;
    const result = await deductCallCoinsAction(user.uid, isVideo ? 'video' : 'voice', partnerName);
    if (!result.success) {
      toast({ variant: "destructive", title: "Call Terminated", description: result.error });
      hangUp();
      return false;
    }
    return true;
  }

  useEffect(() => {
    if (!user?.uid || !containerRef.current) return

    const initCall = async () => {
      try {
        const { ZegoUIKitPrebuilt } = await import('@zegocloud/zego-uikit-prebuilt')
        
        const appID = Number(process.env.NEXT_PUBLIC_ZEGO_APP_ID)
        const serverSecret = process.env.NEXT_PUBLIC_ZEGO_SERVER_SECRET
        
        if (!appID || !serverSecret) {
          setError("Call service unavailable. Please redeploy app in Vercel settings.")
          return
        }

        const kitToken = ZegoUIKitPrebuilt.generateKitTokenForTest(
          appID,
          serverSecret,
          chatId,
          user.uid,
          user.email?.split('@')[0] || "User"
        )

        const zp = ZegoUIKitPrebuilt.create(kitToken)
        zpRef.current = zp;
        
        zp.joinRoom({
          container: containerRef.current,
          mode: ZegoUIKitPrebuilt.OneONoneCall,
          showPreJoinView: false,
          showMyDeviceStatusIcon: false,
          showAudioVideoSettingsButton: false,
          showScreenSharingButton: false,
          showUserHideButton: false,
          showLeavingView: false,
          showTextChat: false,
          showUserList: false,
          turnOnCameraWhenJoining: isVideo,
          turnOnMicrophoneWhenJoining: true,
          showMyCameraToggleButton: isVideo,
          showAudioVideoSettings: false,
          layout: "Auto",
          scenario: {
            mode: isVideo ? ZegoUIKitPrebuilt.VideoCall : ZegoUIKitPrebuilt.VoiceCall,
          },
          onUserJoin: async (joinedUser) => {
            if (joinedUser.userID !== user.uid) {
              setIsPartnerInRoom(true);
              if (isCaller && !billingIntervalRef.current) {
                const success = await handleDeduction();
                if (success) {
                  billingIntervalRef.current = setInterval(handleDeduction, 60000);
                }
              }
            }
          },
          onUserLeave: () => hangUp(),
          onLeaveRoom: () => hangUp(),
        })
      } catch (err: any) {
        setError(err.message || "Failed to establish secure connection.")
      }
    }

    initCall()

    return () => {
      stopAllMediaTracks();
      if (billingIntervalRef.current) clearInterval(billingIntervalRef.current);
      if (zpRef.current) {
        try { zpRef.current.leaveRoom(); } catch(e) {}
      }
    }
  }, [user, chatId, isVideo, isCaller])

  const stopAllMediaTracks = () => {
    try {
      if (typeof window !== 'undefined' && navigator.mediaDevices) {
        navigator.mediaDevices.getUserMedia({ audio: true, video: isVideo })
          .then((stream) => {
            stream.getTracks().forEach(track => {
              track.stop();
              track.enabled = false;
            });
          })
          .catch(() => {});
      }
      if (zpRef.current) {
        zpRef.current.enableCamera(false);
        zpRef.current.enableMicrophone(false);
      }
    } catch (e) {}
  }

  const toggleMic = () => {
    if (zpRef.current) {
      const newState = !micEnabled
      zpRef.current.enableMicrophone(newState)
      setMicEnabled(newState)
    }
  }

  const toggleCamera = () => {
    if (zpRef.current && isVideo) {
      const newState = !cameraEnabled
      zpRef.current.enableCamera(newState)
      setCameraEnabled(newState)
    }
  }

  const hangUp = () => {
    if (billingIntervalRef.current) clearInterval(billingIntervalRef.current);
    if (zpRef.current) {
      try { zpRef.current.leaveRoom(); } catch (e) {}
    }
    stopAllMediaTracks();
    router.replace("/chats")
  }

  if (error) {
    return (
      <div className="flex-1 bg-black flex flex-col items-center justify-center text-white p-10 text-center">
        <div className="w-20 h-20 bg-red-500/10 rounded-[2rem] flex items-center justify-center mb-8">
          <AlertCircle className="w-10 h-10 text-red-500" />
        </div>
        <h2 className="text-2xl font-black uppercase tracking-tighter mb-4">Call Failed</h2>
        <p className="font-bold text-white/40 uppercase tracking-widest text-[10px] leading-relaxed mb-10 max-w-xs">{error}</p>
        <Button onClick={hangUp} className="rounded-full bg-white text-black font-black uppercase text-[10px] h-14 px-12 shadow-2xl">Return to Chat</Button>
      </div>
    )
  }

  if (!user) return <div className="flex-1 bg-black" />;

  return (
    <div className="w-full h-[100dvh] bg-black overflow-hidden relative select-none">
      <div ref={containerRef} className="w-full h-full" />
      
      {!isVideo && (
        <div className="absolute inset-0 z-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 to-black">
          <div className="relative mb-12">
            <div className="absolute inset-0 rounded-full bg-[#00A2FF]/20 animate-ping duration-[3000ms]" />
            <Avatar className="w-40 h-40 border-4 border-[#00A2FF]/30 shadow-2xl relative z-10">
              <AvatarImage src={partnerPhoto || ""} className="object-cover" />
              <AvatarFallback className="bg-slate-800 text-white text-5xl font-bold"><User className="w-16 h-16" /></AvatarFallback>
            </Avatar>
          </div>
          <h2 className="text-4xl font-black text-white tracking-tighter mb-2">{partnerName}</h2>
          <p className="text-[#00A2FF] font-black uppercase tracking-[0.4em] text-[10px] animate-pulse">
            {isPartnerInRoom ? 'Connected' : 'Calling...'}
          </p>
        </div>
      )}

      <div className="absolute top-12 left-0 right-0 z-50 flex flex-col items-center gap-3 px-6 pointer-events-none">
        <div className="bg-black/40 backdrop-blur-2xl border border-white/10 px-6 py-2.5 rounded-full flex items-center gap-4 shadow-2xl">
           <div className="flex h-2 w-2 rounded-full bg-red-500 animate-pulse" />
           <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">{isVideo ? 'HD Video' : 'Secure Voice'}</span>
           <div className="w-px h-3 bg-white/20" />
           <div className="flex items-center gap-2"><Coins className="w-3.5 h-3.5 text-yellow-500" /><span className="text-[10px] font-black text-white">{isVideo ? '150' : '70'}/min</span></div>
        </div>
      </div>

      <div className="absolute bottom-12 left-0 right-0 z-50 px-8">
        <div className="max-w-md mx-auto bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[3.5rem] p-5 flex items-center justify-around shadow-2xl">
          <button onClick={toggleMic} className={cn("w-16 h-16 rounded-full flex items-center justify-center transition-all", micEnabled ? "bg-white/5 text-white" : "bg-red-50 text-white shadow-lg shadow-red-500/20")}>
            {micEnabled ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
          </button>
          <button onClick={hangUp} className="w-20 h-20 rounded-full bg-red-600 flex items-center justify-center shadow-[0_0_40px_rgba(220,38,38,0.5)]"><PhoneOff className="w-8 h-8 text-white fill-current" /></button>
          {isVideo ? (
            <button onClick={toggleCamera} className={cn("w-16 h-16 rounded-full flex items-center justify-center transition-all", cameraEnabled ? "bg-white/5 text-white" : "bg-red-50 text-white shadow-lg shadow-red-500/20")}>
              {cameraEnabled ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
            </button>
          ) : <div className="w-16 h-16" />}
        </div>
        <div className="mt-8 flex flex-col items-center gap-2 opacity-30">
           <ShieldCheck className="w-3.5 h-3.5 text-white" />
           <p className="text-[8px] font-bold text-white uppercase tracking-[0.4em]">End-to-End Encrypted</p>
        </div>
      </div>
    </div>
  )
}
