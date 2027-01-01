import type { ReactNode } from 'react'
import { ArrowRight, Calendar, Check, ChevronDown, CircleDollarSign, Compass, CreditCard, Gem, IdCard, Mail, Minus, QrCode, Sparkles, UserPlus, Users, Waves } from 'lucide-react'
import { BondBluePicker, JoinLink, PlanOptionProvider } from '@/components/membership/bond-blue-picker'
import { MembershipCard } from '@/components/membership/membership-card'
import { NotifyMeButton } from '@/components/locations/notify-me'
import { Eyebrow, focusRing } from '@/components/locations/primitives'
import { BOND_PHOTOS } from '@/lib/gallery'
import { MembershipNotice } from '@/components/membership/membership-notice'
import { PEARLS_LIVE, formatRupee, optionPrices, planPrice, planPriceLabel, type MembershipCatalogue, type MembershipPlan } from '@/lib/membership'
import { ROUTES, SITE_URL } from '@/lib/site'
import { ParallaxImage, Reveal, RevealGroup, RevealLines } from '@/components/motion/reveal'
import { HeroBackdrop } from '@/components/site/hero-backdrop'
import { SectionNav } from '@/components/site/section-nav'
import { HERO_IMAGES } from '@/lib/hero-images'

const gold = `inline-flex min-h-12 items-center justify-center rounded-full bg-sand px-7 text-sm font-semibold text-ink transition hover:bg-white ${focusRing}`

/** Opens the join page while the API says this plan can be joined online; otherwise it registers interest and nothing is activated. */
function JoinButton({ plan, variant = 'solid', label, className = '' }: { plan: MembershipPlan; variant?: 'solid' | 'outline' | 'ink'; label?: string; className?: string }) {
  if (plan.signupOpen) return <JoinLink code={plan.code} variant={variant} className={className}>{label ?? plan.cta}</JoinLink>
  const season = plan.type === 'season'
  return <NotifyMeButton name={season ? `the ${plan.name}` : plan.name} slug={`membership-${plan.code}`} event="opens for sign-up" title={season ? plan.name : `Join ${plan.name}`} label={label ?? plan.cta} variant={variant} className={`min-h-12 ${className}`} />
}

type Plans = { plans: MembershipPlan[] }
const joinable = (plans: MembershipPlan[]) => plans.some((plan) => plan.signupOpen)
const freePlan = (plans: MembershipPlan[]) => plans.find((plan) => plan.type === 'free' && !plan.comingSoon)
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six']
const count = (n: number) => COUNT[n] ?? String(n)
const listNames = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`)

export function MembershipHero({ plans }: Plans) {
  return (
    <section className="relative overflow-hidden bg-ink pb-16 pt-36 text-white lg:pb-20 lg:pt-44">
      <HeroBackdrop src={HERO_IMAGES.membership} soft />
      <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
        <div className="max-w-3xl">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.25em] text-teal-pale">Bond Safari Membership</p>
          <h1 className="font-display text-5xl font-black leading-[.95] tracking-tight sm:text-7xl"><RevealLines>More time on the water.<br /><span className="text-sand">More ways to belong.</span></RevealLines></h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-white/80 sm:text-lg">Join the Bond Safari community, unlock member benefits and make every adventure count.</p>
        </div>
        <Reveal delay={0.4} className="mt-12 grid border-t border-white/15 sm:grid-cols-3">
          {plans.map((plan) => (
            <a key={plan.code} href={`#${plan.code}`} className={`group flex items-center justify-between gap-4 border-b border-white/15 py-5 sm:border-b-0 sm:border-r sm:px-6 sm:first:pl-0 sm:last:border-r-0 ${focusRing}`}>
              <span><span className="block text-sm text-white/70">{plan.name}</span><span className="mt-1 block font-display text-2xl font-bold">{planPriceLabel(plan)}</span></span>
              <ArrowRight className="size-5 shrink-0 text-sand transition group-hover:translate-x-1" aria-hidden />
            </a>
          ))}
        </Reveal>
      </div>
    </section>
  )
}

const NAV = [
  { id: 'plans', label: 'Plans' },
  { id: 'compare', label: 'Compare' },
  ...(PEARLS_LIVE ? [{ id: 'pearls', label: 'Pearls' }, { id: 'tiers', label: 'Tiers' }] : []),
  { id: 'card', label: 'Your card' },
  { id: 'join', label: 'How to join' },
  { id: 'faq', label: 'FAQs' },
]

export function MembershipNav({ plans, comparison }: Pick<MembershipCatalogue, 'plans' | 'comparison'>) {
  const free = freePlan(plans)
  return (
    <div className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-2.5 lg:px-8">
        <SectionNav sections={comparison.length ? NAV : NAV.filter(({ id }) => id !== 'compare')} label="Membership sections" layoutId="membership-nav-pill" />
        {free && <div className="hidden shrink-0 lg:block"><JoinButton plan={free} label="Join free" className="min-h-11!" /></div>}
      </div>
    </div>
  )
}

function Benefit({ children, tone }: { children: ReactNode; tone: 'light' | 'dark' }) {
  return <li className="flex gap-3 text-sm leading-6"><Check className={`mt-0.5 size-4 shrink-0 ${tone === 'dark' ? 'text-sand' : 'text-success'}`} aria-hidden /><span>{children}</span></li>
}

/** The price line of a plan card; words ("Launching soon") are set smaller than an amount. */
function PlanPrice({ plan, dark }: { plan: MembershipPlan; dark?: boolean }) {
  const { text, unit } = planPrice(plan)
  const isWords = !unit && text !== 'Free'
  return <p className="mt-6"><span className={`font-display font-black ${isWords ? 'text-3xl' : 'text-5xl'}`}>{text}</span>{unit && <span className={`text-sm ${dark ? 'text-white/60' : 'text-slate'}`}> /{unit}</span>}</p>
}

const PLAN_ICONS = { free: Users, annual: Waves, season: Calendar }

function PlanCard({ plan }: { plan: MembershipPlan }) {
  const Icon = PLAN_ICONS[plan.type]
  const dark = plan.type === 'annual'
  const hasPicker = dark && !plan.comingSoon && plan.options.length > 1
  const card = (
    <article id={plan.code} className={`flex scroll-mt-20 flex-col rounded-3xl p-7 sm:p-8 ${dark ? 'bg-ink text-white' : 'border border-line bg-paper-bright'}`}>
      <div className="flex items-start justify-between gap-3">
        <Icon className={`size-7 ${dark ? 'text-sand' : 'text-teal-strong'}`} strokeWidth={1.4} aria-hidden />
        {dark && <span className="rounded-full bg-sand px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-ink">Annual membership</span>}
      </div>
      <h3 className="mt-6 font-display text-2xl font-bold tracking-tight">{plan.name}</h3>
      {plan.tagline && <p className={`mt-1 text-sm ${dark ? 'text-white/70' : 'text-slate'}`}>{plan.tagline}</p>}
      {hasPicker ? <BondBluePicker options={plan.options} planName={plan.name} /> : <PlanPrice plan={plan} dark={dark} />}
      {!hasPicker && !plan.comingSoon && plan.options.length > 1 && <p className="mt-1 text-sm text-slate">{optionPrices(plan)}</p>}
      {plan.season && <p className={`mt-1 text-sm font-semibold ${dark ? 'text-teal-pale' : 'text-teal-strong'}`}>Season: {plan.season}</p>}
      {plan.earlyBird && !plan.comingSoon && <p className="mt-3 rounded-xl bg-sand-soft p-3 text-sm font-bold text-sand-ink">Early-bird: {formatRupee(plan.earlyBird.price)}{plan.earlyBird.window && ` when bought ${plan.earlyBird.window}`}</p>}
      {!hasPicker && plan.description && <p className={`mt-4 text-sm leading-6 ${dark ? 'text-white/70' : 'text-slate-strong'}`}>{plan.description}</p>}
      <ul className={`mt-6 flex-1 space-y-2.5 border-t pt-6 ${dark ? 'border-white/10' : 'border-line text-ink'}`}>{[...plan.benefits, ...plan.features].map((b) => <Benefit key={b} tone={dark ? 'dark' : 'light'}>{b}</Benefit>)}</ul>
      <JoinButton plan={plan} variant={dark ? 'solid' : 'outline'} className="mt-8 w-full" />
    </article>
  )
  // The option picked on the card goes along to the join page.
  return hasPicker ? <PlanOptionProvider initial={(plan.options.find((item) => item.highlight) ?? plan.options[0]).id}>{card}</PlanOptionProvider> : card
}

export function PlanCards({ plans, comparison, source }: MembershipCatalogue) {
  const columns = plans.length === 1 ? 'max-w-xl' : plans.length === 2 || plans.length === 4 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
  return (
    <section id="plans" data-membership-source={source} className="mx-auto max-w-7xl scroll-mt-16 px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="plans-title">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <Eyebrow>Choose your membership</Eyebrow>
          <h2 id="plans-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>{`${count(plans.length)} ${plans.length === 1 ? 'way' : 'ways'} to paddle more.`}</RevealLines></h2>
        </div>
        {comparison.length > 0 && <a href="#compare" className="inline-flex w-fit items-center gap-1.5 border-b border-ink/25 pb-1 text-sm font-semibold transition hover:border-ink">Compare every benefit <ArrowRight className="size-4" aria-hidden /></a>}
      </div>

      <RevealGroup className={`mt-12 grid gap-5 lg:items-stretch ${columns}`}>{plans.map((plan) => <PlanCard key={plan.code} plan={plan} />)}</RevealGroup>
      <MembershipNotice source={source} />
      <p className="mt-6 text-xs leading-5 text-slate">{joinable(plans) ? 'Show your membership card at Bond Safari to use your benefits. They don’t apply to online bookings yet, and are subject to the membership terms.' : 'Membership sign-up and payment aren’t live yet. “Join” buttons let you register interest; we’ll tell you when sign-up opens. Benefits are subject to the membership terms.'}</p>
    </section>
  )
}

function Cell({ value }: { value?: string }) {
  if (!value) return <span className="inline-flex items-center text-slate"><Minus className="size-4" aria-label="Not stated" /></span>
  if (value === 'Yes') return <span className="inline-flex items-center gap-1.5 font-semibold text-success"><Check className="size-4" aria-hidden />Yes</span>
  if (value === 'No' || value === 'Not applicable') return <span className="inline-flex items-center gap-1.5 text-slate"><Minus className="size-4" aria-hidden />{value}</span>
  return <span>{value}</span>
}

export function ComparisonTable({ plans, comparison }: Pick<MembershipCatalogue, 'plans' | 'comparison'>) {
  if (!comparison.length) return null
  return (
    <section id="compare" className="scroll-mt-16 border-t border-line px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="compare-title">
      <div className="mx-auto max-w-7xl">
        <Eyebrow>Compare</Eyebrow>
        <h2 id="compare-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Find your fit.</RevealLines></h2>

        <div className="mt-12 hidden md:block">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Membership benefits compared</caption>
            <thead>
              <tr className="border-b border-ink">
                <th scope="col" className="w-1/4 py-4 pr-6 text-xs font-semibold uppercase tracking-wider text-slate">Benefit</th>
                {plans.map((plan) => <th key={plan.code} scope="col" className={`px-6 py-4 font-display text-lg font-bold ${plan.type === 'annual' ? 'rounded-t-2xl bg-mist' : ''}`}>{plan.name}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {comparison.map((row) => (
                <tr key={row.benefit} className="transition-colors hover:bg-paper-bright">
                  <th scope="row" className="py-4 pr-6 font-semibold">{row.benefit}</th>
                  {plans.map((plan) => <td key={plan.code} className={`px-6 py-4 ${plan.type === 'annual' ? 'bg-mist/60' : ''}`}><Cell value={row.values[plan.code]} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <RevealGroup className="mt-10 grid gap-4 md:hidden">{plans.map(({ code, name, type }) => (
            <section key={code} aria-label={name} className={`rounded-3xl p-5 ${type === 'annual' ? 'bg-ink text-white' : 'border border-line bg-paper-bright'}`}>
              <h3 className="font-display text-xl font-bold">{name}</h3>
              <dl className={`mt-3 divide-y text-sm ${type === 'annual' ? 'divide-white/10' : 'divide-line'}`}>
                {comparison.map((row) => <div key={row.benefit} className="flex justify-between gap-4 py-2.5"><dt className={type === 'annual' ? 'text-white/70' : 'text-slate'}>{row.benefit}</dt><dd className="text-right font-semibold">{row.values[code] ?? '—'}</dd></div>)}
              </dl>
            </section>
          ))}
        </RevealGroup>
      </div>
    </section>
  )
}

export function PearlsSection({ pearlRules }: Pick<MembershipCatalogue, 'pearlRules'>) {
  const steps = [
    { icon: Compass, title: 'Book an adventure', text: 'Paddle, learn or shop with participating Bond businesses.' },
    { icon: Gem, title: 'Earn Pearls', text: 'Collect Pearls on eligible purchases.' },
    { icon: Sparkles, title: 'Save on your next experience', text: 'Redeem Pearls for eligible discounts.' },
  ]
  return (
    <section id="pearls" className="scroll-mt-16 bg-ink px-5 py-24 text-white lg:px-8 lg:py-32" aria-labelledby="pearls-title">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <div>
            <Eyebrow tone="cyan">Bond Safari Pearls</Eyebrow>
            <h2 id="pearls-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Every adventure brings you<br /><span className="text-sand">closer to the next.</span></RevealLines></h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/70">Earn Pearls on eligible purchases and use them to save on future experiences with participating Bond businesses.</p>
          </div>
          <div className="border-l-2 border-sand pl-6">
            <p className="font-display text-5xl font-black">1 Pearl = ₹1</p>
            <p className="mt-2 text-sm text-white/70">discount when redeemed under the programme rules</p>
          </div>
        </div>

        <RevealGroup as="ol" className="mt-16 grid border-t border-white/15 md:grid-cols-3">{steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="border-b border-white/15 py-8 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
              <div className="flex items-center justify-between"><Icon className="size-7 text-sand" strokeWidth={1.3} aria-hidden /><span className="text-xs font-semibold tracking-[0.3em] text-white/50">0{i + 1}</span></div>
              <h3 className="mt-8 font-display text-2xl font-bold tracking-tight">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-white/65">{text}</p>
            </li>
          ))}
        </RevealGroup>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <h3 className="font-display text-lg font-bold">The rules</h3>
            <RevealGroup as="ul" className="mt-4 grid gap-2.5 sm:grid-cols-2">{pearlRules.map((rule) => <li key={rule} className="flex gap-3 text-sm leading-6 text-white/80"><CircleDollarSign className="mt-0.5 size-4 shrink-0 text-teal-pale" aria-hidden />{rule}</li>)}</RevealGroup>
          </div>
          <a href="#tiers" className={gold}>Discover your rewards <ArrowRight className="ml-2 size-4" aria-hidden /></a>
        </div>
      </div>
    </section>
  )
}

export function TierProgression({ plans, tiers }: Pick<MembershipCatalogue, 'plans' | 'tiers'>) {
  const columns = ['', 'sm:grid-cols-1', 'sm:grid-cols-2', 'sm:grid-cols-3'][tiers.length] ?? 'sm:grid-cols-2 lg:grid-cols-4'
  return (
    <section id="tiers" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="tiers-title">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <Eyebrow>Club tiers</Eyebrow>
          <h2 id="tiers-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Go deeper with every paddle.</RevealLines></h2>
        </div>
        <p className="max-w-md text-sm leading-6 text-slate">{freePlan(plans)?.name ?? 'Bond Safari membership'} has {count(tiers.length).toLowerCase()} {tiers.length === 1 ? 'tier' : 'tiers'}. How you move between them is set by the loyalty programme rules, which will be published here.</p>
      </div>
      <RevealGroup as="ol" className={`mt-12 grid gap-px overflow-hidden rounded-3xl bg-line ${columns}`}>{tiers.map((tier, i) => (
          <li key={tier.name} className="flex flex-col bg-paper-bright p-7">
            <div className="flex gap-1" aria-hidden>{tiers.map((_, step) => <span key={step} className={`h-1 flex-1 rounded-full ${step <= i ? 'bg-sand' : 'bg-line'}`} />)}</div>
            <span className="mt-6 text-xs font-semibold tracking-[0.3em] text-slate-light">TIER {i + 1}</span>
            <h3 className="mt-2 font-display text-3xl font-black tracking-tight">{tier.name}</h3>
            <p className="mt-2 flex-1 text-sm leading-6 text-slate-strong">{tier.description}</p>
            <p className="mt-6 text-xs text-slate">{tier.threshold ?? 'Criteria set by the programme rules'}</p>
          </li>
        ))}
      </RevealGroup>
    </section>
  )
}

const CARD_POINTS = [
  { icon: IdCard, title: 'Your own Member ID', text: 'It stays the same when you renew or move to another plan.' },
  { icon: QrCode, title: 'A QR code for staff', text: 'They scan it to check your membership. Anyone else who scans it sees only whether it’s valid.' },
  { icon: Mail, title: 'A private link', text: 'Open it on your phone whenever you visit. There’s no app to install.' },
]

/** The Digital Membership Card, shown with sample details. */
export function CardSection({ plans }: Plans) {
  const plan = plans.find((item) => item.type === 'annual') ?? plans[0]
  if (!plan) return null
  return (
    <section id="card" className="scroll-mt-16 border-t border-line bg-paper-bright px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="card-title">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <Eyebrow>Your membership card</Eyebrow>
          <h2 id="card-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Show it. Scan it.<br />Get on the water.</RevealLines></h2>
          <ul className="mt-8 space-y-5">
            {CARD_POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4"><Icon className="mt-0.5 size-6 shrink-0 text-teal-strong" strokeWidth={1.5} aria-hidden /><div><p className="font-semibold">{title}</p><p className="mt-0.5 text-sm leading-6 text-slate-strong">{text}</p></div></li>
            ))}
          </ul>
        </div>
        <Reveal><MembershipCard sample card={{ memberName: 'Your name', memberNumber: 'BSM-XXXXX-XXXXX', planName: plan.name, optionName: null, status: 'active', validFrom: null, validUntil: null, qrUrl: `${SITE_URL}/membership` }} /></Reveal>
      </div>
    </section>
  )
}

/** Shown only when an annual plan has a "family" option to describe. */
export function FamilySection({ plans }: Plans) {
  const plan = plans.find((item) => item.type === 'annual' && !item.comingSoon && item.options.some((option) => option.id === 'family'))
  const family = plan?.options.find((option) => option.id === 'family')
  if (!plan || !family) return null
  return (
    <section id="family" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="family-title">
      <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div className="relative">
          <ParallaxImage src={BOND_PHOTOS.sharingATandem.src} alt={BOND_PHOTOS.sharingATandem.alt} className="aspect-[3/2] rounded-3xl" strength={5} />
        </div>
        <div>
          <Eyebrow>Family & community</Eyebrow>
          <h2 id="family-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Bring your people.<br />Share the adventure.</RevealLines></h2>
          <p className="mt-5 text-base leading-7 text-slate-strong">Paddling is better together. {plan.name} {family.name} is an annual membership for your household at {formatRupee(family.price)} a year, with {plan.name} member benefits.</p>
          <p className="mt-3 text-sm text-slate">{family.coverage ?? 'Who a family membership covers will be confirmed in the membership terms. Ask us if you’d like the details before you join.'}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={`#${plan.code}`} className={`inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-ink-soft ${focusRing}`}>Explore family membership <ArrowRight className="size-4" aria-hidden /></a>
            <NotifyMeButton name={`${plan.name} ${family.name}`} slug="membership-family" event="details and sign-up are available" title="Family membership" label="Ask about family" className="min-h-12 px-6" />
          </div>
        </div>
      </div>
    </section>
  )
}

export function HowToJoin({ plans }: Plans) {
  const free = freePlan(plans)
  const steps = [
    { icon: Compass, title: 'Choose your membership', text: `Select ${listNames(plans.map((plan) => plan.name))}.` },
    { icon: UserPlus, title: 'Create your account', text: 'Use your email and a password. An Academy account works too.' },
    { icon: CreditCard, title: 'Get your card', text: 'Your digital card is ready as soon as you join. Paid memberships start once the payment is confirmed.' },
  ]
  return (
    <section id="join" className="scroll-mt-16 border-t border-line px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="join-title">
      <div className="mx-auto max-w-7xl">
        <Eyebrow>How to join</Eyebrow>
        <h2 id="join-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Three steps to the water.</RevealLines></h2>
        <RevealGroup as="ol" className="mt-12 grid border-t border-line md:grid-cols-3">{steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="border-b border-line py-8 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
              <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-ink font-display text-sm font-bold text-white">{i + 1}</span><Icon className="size-6 text-teal-strong" aria-hidden /></div>
              <h3 className="mt-6 font-display text-2xl font-bold tracking-tight">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate">{text}</p>
            </li>
          ))}
        </RevealGroup>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          {free && <JoinButton plan={free} label={`Join ${free.name} — free`} />}
          {!joinable(plans) && <p className="text-sm text-slate">Sign-up isn’t live yet; we’ll let you know when it opens.</p>}
        </div>
      </div>
    </section>
  )
}

const contact = <a href={`${ROUTES.contact}?type=Membership`} className="font-bold text-teal underline-offset-2 hover:underline">contact us</a>

type Faq = { id?: string; q: string; a: ReactNode }

/** Questions about the plans, answered with the plans' own names, prices and benefits. */
function planFaqs({ plans, builtIn }: MembershipCatalogue): Faq[] {
  const free = freePlan(plans)
  const annual = plans.find((plan) => plan.type === 'annual')
  const season = plans.find((plan) => plan.type === 'season')
  const cost = (plan: MembershipPlan) => (plan.comingSoon || !plan.options.length ? `${planPrice(plan).text}.` : `${optionPrices(plan)}.`)
  const includes = (plan: MembershipPlan) => (plan.benefits.length ? ` It includes: ${plan.benefits.join('; ')}.` : '')
  if (builtIn.includes('plans')) {
    return [
      { q: 'What is Bond Safari Club?', a: 'Our free membership. You get a member ID and a digital membership card.' },
      { q: 'What is the difference between Bond Safari Club and Bond Blue?', a: 'Bond Safari Club is free. Bond Blue is a paid annual membership that adds 15% off eligible activities and purchases, one free paddle hour per month (subject to availability and booking rules) and a digital membership card.' },
      ...(annual ? [{ q: 'How much does Bond Blue cost?', a: cost(annual) }] : []),
      ...(season ? [{ q: 'What is the Paddle Season Pass?', a: `A ${planPrice(season).text} pass for unlimited paddling at participating operating sites during the ${season.season} season, with reservations subject to capacity and fair-use rules.` }] : []),
    ]
  }
  return [
    ...(free ? [{ q: `What is ${free.name}?`, a: `Our free membership. ${free.description}${includes(free)}` }] : []),
    ...(free && annual ? [{ q: `What is the difference between ${free.name} and ${annual.name}?`, a: `${free.name} is free. ${annual.name} is a paid annual membership.${includes(annual)}` }] : []),
    ...(annual ? [{ q: `How much does ${annual.name} cost?`, a: cost(annual) }] : []),
    ...(season ? [{ q: `What is the ${season.name}?`, a: `${season.description || season.tagline} ${season.season ? `Season: ${season.season}. ` : ''}Price: ${planPriceLabel(season)}.` }] : []),
  ]
}

const pearlFaqs: Faq[] = [
  { q: 'How do Bond Safari Pearls work?', a: 'You earn Pearls on eligible purchases. Each Pearl is worth ₹1 of discount when redeemed under the programme rules. Earning rates, expiry and redemption limits are set by the approved programme rules and may vary by business.' },
  { q: 'Can I redeem Pearls for cash?', a: 'No. Pearls are not cash and cannot be exchanged or transferred for cash.' },
]

const programmeFaqs: Faq[] = [
  ...(PEARLS_LIVE ? pearlFaqs : []),
  { q: 'How do I use my membership?', a: 'Show your digital membership card at the counter. Staff scan it and apply your benefits to a booking made there. Benefits don’t apply to online bookings yet.' },
  { q: 'Do I need to reserve a session with my Season Pass?', a: 'Yes. Reserve your seat for each session; with the pass the session shows as ₹0. Reservations are subject to capacity and fair-use rules.' },
  { q: 'Can I use my membership at every Bond Safari location?', a: <>Benefits apply at participating Bond Safari locations. <a href={ROUTES.locations} className="font-bold text-teal">See our locations</a>, or {contact} to check a specific site.</> },
  { id: 'faq-manage', q: 'How do I renew or manage my membership?', a: <>Memberships don’t renew by themselves. When yours has ended, choose it again on this page and sign in with the same email: you keep your Member ID. To change your details or replace your card, please {contact}.</> },
  { q: 'What happens when my membership expires?', a: <>Your card shows as expired and its benefits stop. You can join again at any time. If you have a question, please {contact}.</> },
]

export function MembershipFAQ({ catalogue }: { catalogue: MembershipCatalogue }) {
  const faqs = [...planFaqs(catalogue), ...programmeFaqs]
  return (
    <section id="faq" className="scroll-mt-16 border-t border-line px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="faq-title">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <Eyebrow>FAQs</Eyebrow>
          <h2 id="faq-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Questions, answered.</RevealLines></h2>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate">Can’t find what you need? Please {contact}.</p>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {faqs.map(({ id, q, a }) => (
            <details key={q} id={id} className="group scroll-mt-20">
              <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-5 font-display text-lg font-bold transition hover:text-teal [&::-webkit-details-marker]:hidden ${focusRing}`}>{q}<span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line transition group-open:rotate-180 group-open:border-ink group-open:bg-ink group-open:text-white"><ChevronDown className="size-4" aria-hidden /></span></summary>
              <div className="pb-6 pr-12 text-sm leading-6 text-slate-strong">{a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export function MembershipFinalCTA({ plans }: Plans) {
  const free = freePlan(plans)
  return (
    <section className="bg-sand px-5 py-20 text-ink lg:px-8 lg:py-24">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-ink/60">Bond Safari Membership</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-black tracking-tight sm:text-6xl"><RevealLines>Your next adventure<br />starts with membership.</RevealLines></h2>
        </div>
        <div className="flex flex-wrap gap-3">
          {free && <JoinButton plan={free} label={`Join ${free.name} — free`} className="px-7" variant="ink" />}
          <a href="#plans" className={`inline-flex min-h-12 items-center rounded-full border border-ink/30 px-7 text-sm font-semibold transition hover:border-ink ${focusRing}`}>Explore paid memberships</a>
        </div>
      </div>
    </section>
  )
}

export function MembershipMobileBar() {
  return (
    <div className="fixed inset-x-4 bottom-4 z-30 flex gap-2 rounded-2xl border border-white/20 bg-ink/95 p-2 shadow-xl backdrop-blur-md sm:hidden">
      <a href="#plans" className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-sand text-sm font-semibold text-ink">See plans</a>
      <a href={ROUTES.locations} className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-white/10 text-sm font-semibold text-white">Book a paddle</a>
    </div>
  )
}
