import { LandingNavbar } from '@/components/landing/LandingNavbar'
import { HeroSection } from '@/components/landing/HeroSection'
import { ScrollLaptopSection } from '@/components/landing/ScrollLaptopSection'
import { LandingFooter } from '@/components/landing/LandingFooter'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#060612] text-zinc-100 selection:bg-purple-500/40 selection:text-white">
      <LandingNavbar />
      <main>
        <HeroSection />
        <ScrollLaptopSection />
      </main>
      <LandingFooter />
    </div>
  )
}
