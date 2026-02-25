'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import type { AIAgentResponse } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import { FiSend, FiCopy, FiDownload, FiRefreshCw, FiChevronDown, FiChevronUp, FiClock, FiHash, FiSearch, FiEdit3, FiImage, FiPlus, FiTrash2, FiCheck, FiX, FiMenu } from 'react-icons/fi'

// ─── Constants ───────────────────────────────────────────────────────────────

const MANAGER_AGENT_ID = '699f4639baa7d9b4a230cd55'
const GRAPHIC_AGENT_ID = '699f463a97aee2203700936b'

const PLATFORMS = ['Instagram', 'LinkedIn', 'Twitter', 'Facebook'] as const
const TONES = ['Professional', 'Casual', 'Witty', 'Inspirational', 'Educational', 'Persuasive'] as const

const STORAGE_KEY = 'marketing-content-engine-history'

// ─── Types ───────────────────────────────────────────────────────────────────

interface CampaignData {
  final_post_copy: string
  hashtags: string[]
  keywords: string[]
  seo_notes: string
  readability_score: string
  research_highlights: string[]
  platform: string
  tone: string
  meta_description: string
}

interface GraphicData {
  image_url: string
  image_description: string
  design_notes: string
}

interface CampaignHistory {
  id: string
  topic: string
  platform: string
  tone: string
  timestamp: string
  campaign: CampaignData
  graphic?: GraphicData
}

// ─── Sample Data ─────────────────────────────────────────────────────────────

const SAMPLE_CAMPAIGN: CampaignData = {
  final_post_copy: "**Unlock the Future of Remote Work** \n\nThe landscape of work has fundamentally shifted. In 2024, 58% of knowledge workers now have the option to work remotely at least part-time.\n\nHere's what the most successful remote teams are doing differently:\n\n- Async-first communication reduces meeting fatigue by 40%\n- Structured \"deep work\" blocks boost productivity by 25%\n- Virtual co-working sessions combat isolation without sacrificing flexibility\n\nThe companies thriving aren't just allowing remote work -- they're reimagining how work gets done entirely.\n\nWhat's one remote work practice that transformed your productivity?",
  hashtags: ['#RemoteWork', '#FutureOfWork', '#Productivity', '#WorkFromHome', '#DigitalNomad', '#AsyncWork'],
  keywords: ['remote work', 'productivity', 'async communication', 'future of work', 'distributed teams'],
  seo_notes: "Focus on long-tail keywords around 'remote work productivity tips' and 'async communication benefits'. The content targets mid-funnel awareness with actionable insights that encourage engagement. Consider adding internal links to related guides on workplace flexibility.",
  readability_score: "Grade 8 - Excellent readability for social media. Short paragraphs, clear structure, conversational tone.",
  research_highlights: [
    "Stanford study shows remote workers are 13% more productive than office counterparts",
    "Buffer's State of Remote Work 2024: 98% of respondents want to continue remote work",
    "Async communication reduces context switching by up to 40% according to Twist research",
    "Companies with flexible work policies see 25% lower turnover rates (Gallup)",
    "The global remote work market is projected to reach $1.2 trillion by 2026"
  ],
  platform: 'LinkedIn',
  tone: 'Professional',
  meta_description: "Discover the key practices that make remote teams thrive in 2024, from async-first communication to structured deep work blocks."
}

const SAMPLE_GRAPHIC: GraphicData = {
  image_url: '',
  image_description: "A modern, minimalist infographic showing a person working on a laptop in a cozy home office setting with warm sunset tones, featuring key statistics about remote work productivity overlaid in clean typography.",
  design_notes: "The design uses a warm color palette with sunset gradients to evoke comfort and productivity. Key statistics are highlighted in bold accent colors. The layout follows LinkedIn's recommended 1200x627 aspect ratio for optimal engagement."
}

const SAMPLE_HISTORY: CampaignHistory[] = [
  {
    id: 'sample-1',
    topic: 'Remote Work Productivity',
    platform: 'LinkedIn',
    tone: 'Professional',
    timestamp: '2024-12-15T10:30:00Z',
    campaign: SAMPLE_CAMPAIGN,
    graphic: SAMPLE_GRAPHIC
  },
  {
    id: 'sample-2',
    topic: 'AI in Healthcare',
    platform: 'Twitter',
    tone: 'Educational',
    timestamp: '2024-12-14T14:20:00Z',
    campaign: { ...SAMPLE_CAMPAIGN, platform: 'Twitter', tone: 'Educational', final_post_copy: 'AI is transforming healthcare diagnostics. Here are 5 breakthroughs you need to know about...' }
  },
  {
    id: 'sample-3',
    topic: 'Sustainable Fashion Trends',
    platform: 'Instagram',
    tone: 'Casual',
    timestamp: '2024-12-13T09:15:00Z',
    campaign: { ...SAMPLE_CAMPAIGN, platform: 'Instagram', tone: 'Casual', final_post_copy: 'Your wardrobe called -- it wants to be more sustainable! Here are the trends making eco-fashion actually cool...' }
  }
]

// ─── Markdown Renderer ──────────────────────────────────────────────────────

function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ─── Error Boundary ──────────────────────────────────────────────────────────

class InlineErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Skeleton Loader ─────────────────────────────────────────────────────────

function SkeletonLoader() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-6 bg-muted rounded-lg w-2/3" />
      <div className="space-y-3">
        <div className="h-4 bg-muted rounded w-full" />
        <div className="h-4 bg-muted rounded w-5/6" />
        <div className="h-4 bg-muted rounded w-4/5" />
        <div className="h-4 bg-muted rounded w-full" />
        <div className="h-4 bg-muted rounded w-3/4" />
      </div>
      <div className="flex gap-2 flex-wrap">
        {[1, 2, 3, 4, 5].map(idx => (
          <div key={idx} className="h-7 bg-muted rounded-full w-20" />
        ))}
      </div>
      <div className="h-32 bg-muted rounded-lg" />
    </div>
  )
}

function ImageSkeleton() {
  return (
    <div className="animate-pulse flex flex-col items-center justify-center h-64 bg-muted rounded-lg">
      <FiImage className="w-12 h-12 text-muted-foreground mb-3" />
      <p className="text-sm text-muted-foreground">Generating graphic...</p>
    </div>
  )
}

// ─── Glass Card ──────────────────────────────────────────────────────────────

function GlassCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`backdrop-blur-[16px] bg-white/75 border border-white/[0.18] shadow-md rounded-[0.875rem] ${className}`}>
      {children}
    </div>
  )
}

// ─── Collapsible Section ─────────────────────────────────────────────────────

function CollapsibleSection({ title, icon, children, defaultOpen = false }: {
  title: string
  icon: React.ReactNode
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <GlassCard className="overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/30 transition-colors"
      >
        <div className="flex items-center gap-2.5 font-medium text-sm tracking-tight text-foreground">
          {icon}
          {title}
        </div>
        {open ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && (
        <div className="px-5 pb-5 border-t border-border/40">
          <div className="pt-4">{children}</div>
        </div>
      )}
    </GlassCard>
  )
}

// ─── Platform Badge ──────────────────────────────────────────────────────────

function PlatformBadge({ platform, small = false }: { platform: string; small?: boolean }) {
  const colorMap: Record<string, string> = {
    'Instagram': 'bg-gradient-to-r from-purple-500 to-pink-500 text-white',
    'LinkedIn': 'bg-blue-600 text-white',
    'Twitter': 'bg-sky-500 text-white',
    'Facebook': 'bg-blue-700 text-white',
  }
  const cls = colorMap[platform] ?? 'bg-muted text-muted-foreground'
  return (
    <span className={`inline-flex items-center rounded-full font-medium ${small ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'} ${cls}`}>
      {platform}
    </span>
  )
}

// ─── History Sidebar Item ────────────────────────────────────────────────────

function HistoryItem({ item, isActive, onClick, onDelete }: {
  item: CampaignHistory
  isActive: boolean
  onClick: () => void
  onDelete: (e: React.MouseEvent) => void
}) {
  const [dateStr, setDateStr] = useState('')
  useEffect(() => {
    try {
      setDateStr(new Date(item.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    } catch {
      setDateStr('')
    }
  }, [item.timestamp])

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter') onClick() }}
      className={`w-full text-left group flex items-start gap-3 px-3 py-3 rounded-lg transition-all duration-200 cursor-pointer ${isActive ? 'bg-primary/10 border border-primary/20' : 'hover:bg-white/50'}`}
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate tracking-tight text-foreground">{item.topic}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <PlatformBadge platform={item.platform} small />
          {dateStr && (
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <FiClock className="w-2.5 h-2.5" />{dateStr}
            </span>
          )}
        </div>
      </div>
      <button
        onClick={onDelete}
        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 hover:text-destructive transition-all flex-shrink-0"
        aria-label="Delete campaign"
      >
        <FiTrash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

// ─── Agent Status ────────────────────────────────────────────────────────────

function AgentStatus({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: MANAGER_AGENT_ID, name: 'Content Campaign Manager', purpose: 'Coordinates research, writing & SEO' },
    { id: GRAPHIC_AGENT_ID, name: 'Graphic Designer Agent', purpose: 'Generates visual campaign content' },
  ]

  return (
    <GlassCard className="p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">Agent Status</p>
      <div className="space-y-2.5">
        {agents.map(agent => {
          const isActive = activeAgentId === agent.id
          return (
            <div key={agent.id} className="flex items-center gap-2.5">
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isActive ? 'bg-primary animate-pulse' : 'bg-muted-foreground/30'}`} />
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-medium truncate ${isActive ? 'text-primary' : 'text-foreground'}`}>{agent.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{agent.purpose}</p>
              </div>
            </div>
          )
        })}
      </div>
    </GlassCard>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  // ── Form state ──
  const [topic, setTopic] = useState('')
  const [platform, setPlatform] = useState<string>('LinkedIn')
  const [tone, setTone] = useState<string>('Professional')
  const [brandNotes, setBrandNotes] = useState('')
  const [showBrandNotes, setShowBrandNotes] = useState(false)

  // ── Results state ──
  const [campaign, setCampaign] = useState<CampaignData | null>(null)
  const [graphic, setGraphic] = useState<GraphicData | null>(null)
  const [editedCopy, setEditedCopy] = useState('')
  const [isEditing, setIsEditing] = useState(false)

  // ── Loading / error state ──
  const [contentLoading, setContentLoading] = useState(false)
  const [graphicLoading, setGraphicLoading] = useState(false)
  const [contentError, setContentError] = useState('')
  const [graphicError, setGraphicError] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // ── Clipboard state ──
  const [copyStatus, setCopyStatus] = useState('')

  // ── History ──
  const [history, setHistory] = useState<CampaignHistory[]>([])
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null)

  // ── UI state ──
  const [sampleMode, setSampleMode] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toneDropdownOpen, setToneDropdownOpen] = useState(false)

  const editRef = useRef<HTMLTextAreaElement>(null)
  const toneRef = useRef<HTMLDivElement>(null)

  // ── Load history from localStorage ──
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setHistory(parsed)
        }
      }
    } catch {
      // ignore
    }
  }, [])

  // ── Save history to localStorage ──
  const saveHistory = useCallback((updated: CampaignHistory[]) => {
    setHistory(updated)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
    } catch {
      // ignore
    }
  }, [])

  // ── Close tone dropdown on outside click ──
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (toneRef.current && !toneRef.current.contains(e.target as Node)) {
        setToneDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // ── Sample mode toggle ──
  useEffect(() => {
    if (sampleMode) {
      setCampaign(SAMPLE_CAMPAIGN)
      setEditedCopy(SAMPLE_CAMPAIGN.final_post_copy)
      setGraphic(SAMPLE_GRAPHIC)
      setHistory(SAMPLE_HISTORY)
      setTopic('Remote Work Productivity')
      setPlatform('LinkedIn')
      setTone('Professional')
    } else {
      setCampaign(null)
      setGraphic(null)
      setEditedCopy('')
      setTopic('')
      setPlatform('LinkedIn')
      setTone('Professional')
      setActiveHistoryId(null)
      try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (stored) {
          const parsed = JSON.parse(stored)
          if (Array.isArray(parsed)) {
            setHistory(parsed)
          } else {
            setHistory([])
          }
        } else {
          setHistory([])
        }
      } catch {
        setHistory([])
      }
    }
  }, [sampleMode])

  // ── Ref to track latest history for use in callbacks ──
  const historyRef = useRef(history)
  useEffect(() => {
    historyRef.current = history
  }, [history])

  // ── Generate Content ──
  const handleGenerateContent = useCallback(async () => {
    if (!topic.trim()) return
    setContentLoading(true)
    setContentError('')
    setCampaign(null)
    setGraphic(null)
    setEditedCopy('')
    setActiveAgentId(MANAGER_AGENT_ID)

    const message = `Create a marketing content campaign for the following:
Topic: ${topic.trim()}
Platform: ${platform}
Tone/Style: ${tone}${brandNotes.trim() ? `\nBrand Voice Notes: ${brandNotes.trim()}` : ''}

Please generate the complete post copy, relevant hashtags, keywords, SEO notes, readability assessment, and research highlights.`

    try {
      const result: AIAgentResponse = await callAIAgent(message, MANAGER_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result
        const parsed: CampaignData = {
          final_post_copy: data?.final_post_copy ?? data?.text ?? '',
          hashtags: Array.isArray(data?.hashtags) ? data.hashtags : [],
          keywords: Array.isArray(data?.keywords) ? data.keywords : [],
          seo_notes: data?.seo_notes ?? '',
          readability_score: data?.readability_score ?? '',
          research_highlights: Array.isArray(data?.research_highlights) ? data.research_highlights : [],
          platform: data?.platform ?? platform,
          tone: data?.tone ?? tone,
          meta_description: data?.meta_description ?? '',
        }
        setCampaign(parsed)
        setEditedCopy(parsed.final_post_copy)

        // Auto-save to history
        const entry: CampaignHistory = {
          id: `campaign-${Date.now()}`,
          topic: topic.trim(),
          platform,
          tone,
          timestamp: new Date().toISOString(),
          campaign: parsed,
        }
        const updated = [entry, ...historyRef.current].slice(0, 50)
        saveHistory(updated)
        setActiveHistoryId(entry.id)
      } else {
        setContentError(result?.error ?? 'Failed to generate content. Please try again.')
      }
    } catch (err) {
      setContentError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setContentLoading(false)
      setActiveAgentId(null)
    }
  }, [topic, platform, tone, brandNotes, saveHistory])

  // ── Generate Graphic ──
  const handleGenerateGraphic = useCallback(async () => {
    if (!campaign) return
    setGraphicLoading(true)
    setGraphicError('')
    setGraphic(null)
    setActiveAgentId(GRAPHIC_AGENT_ID)

    const postCopy = editedCopy || campaign.final_post_copy
    const message = `Create a marketing graphic for the following social media post:

Platform: ${campaign.platform}
Post Content: ${postCopy.substring(0, 500)}
Hashtags: ${Array.isArray(campaign.hashtags) ? campaign.hashtags.join(', ') : ''}
Tone: ${campaign.tone}

Generate a visually compelling graphic that complements this post and is optimized for ${campaign.platform}.`

    try {
      const result: AIAgentResponse = await callAIAgent(message, GRAPHIC_AGENT_ID)
      if (result.success) {
        const data = result?.response?.result
        const files = Array.isArray(result?.module_outputs?.artifact_files)
          ? result.module_outputs!.artifact_files
          : []
        const imageUrl = files?.[0]?.file_url ?? ''

        const parsedGraphic: GraphicData = {
          image_url: imageUrl,
          image_description: data?.image_description ?? '',
          design_notes: data?.design_notes ?? '',
        }
        setGraphic(parsedGraphic)

        // Update history entry
        if (activeHistoryId) {
          const updated = historyRef.current.map(h =>
            h.id === activeHistoryId ? { ...h, graphic: parsedGraphic } : h
          )
          saveHistory(updated)
        }
      } else {
        setGraphicError(result?.error ?? 'Failed to generate graphic. Please try again.')
      }
    } catch (err) {
      setGraphicError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setGraphicLoading(false)
      setActiveAgentId(null)
    }
  }, [campaign, editedCopy, activeHistoryId, saveHistory])

  // ── Copy text ──
  const handleCopyText = useCallback(async () => {
    const text = editedCopy || campaign?.final_post_copy || ''
    const hashtags = Array.isArray(campaign?.hashtags) ? campaign.hashtags.join(' ') : ''
    const fullText = hashtags ? `${text}\n\n${hashtags}` : text
    const success = await copyToClipboard(fullText)
    setCopyStatus(success ? 'Copied!' : 'Failed')
    setTimeout(() => setCopyStatus(''), 2000)
  }, [editedCopy, campaign])

  // ── Download graphic ──
  const handleDownloadGraphic = useCallback(() => {
    if (!graphic?.image_url) return
    const link = document.createElement('a')
    link.href = graphic.image_url
    link.download = `marketing-graphic-${Date.now()}.png`
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }, [graphic])

  // ── Load from history ──
  const handleLoadHistory = useCallback((item: CampaignHistory) => {
    setCampaign(item.campaign)
    setEditedCopy(item.campaign.final_post_copy)
    setGraphic(item.graphic ?? null)
    setTopic(item.topic)
    setPlatform(item.platform)
    setTone(item.tone)
    setActiveHistoryId(item.id)
    setContentError('')
    setGraphicError('')
    setSidebarOpen(false)
  }, [])

  // ── Delete from history ──
  const handleDeleteHistory = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    const updated = historyRef.current.filter(h => h.id !== id)
    saveHistory(updated)
    if (activeHistoryId === id) {
      setActiveHistoryId(null)
      setCampaign(null)
      setGraphic(null)
      setEditedCopy('')
    }
  }, [saveHistory, activeHistoryId])

  // ── Reset to input state ──
  const handleNewCampaign = useCallback(() => {
    setCampaign(null)
    setGraphic(null)
    setEditedCopy('')
    setTopic('')
    setBrandNotes('')
    setContentError('')
    setGraphicError('')
    setActiveHistoryId(null)
    setIsEditing(false)
  }, [])

  // ── Regenerate content ──
  const handleRegenerate = useCallback(() => {
    if (topic.trim()) {
      handleGenerateContent()
    }
  }, [topic, handleGenerateContent])

  const hasOutput = campaign !== null

  return (
    <InlineErrorBoundary>
      <div className="min-h-screen font-sans text-foreground" style={{ background: 'linear-gradient(135deg, hsl(30 50% 97%) 0%, hsl(20 45% 95%) 35%, hsl(40 40% 96%) 70%, hsl(15 35% 97%) 100%)' }}>

        {/* ── Mobile sidebar overlay ── */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}>
            <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
          </div>
        )}

        {/* ── Sidebar ── */}
        <aside className={`fixed top-0 left-0 z-50 h-full w-72 border-r border-border/50 flex flex-col transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`} style={{ background: 'hsl(30 38% 95%)' }}>
          <div className="p-5 border-b border-border/40">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-foreground">Content Engine</h1>
                <p className="text-[11px] text-muted-foreground mt-0.5">Marketing Campaign Generator</p>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1.5 rounded-lg hover:bg-white/50 transition-colors"
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-4">
            <button
              onClick={handleNewCampaign}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-[0.875rem] bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <FiPlus className="w-4 h-4" />
              New Campaign
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-2 mb-2">Campaign History</p>
            {history.length === 0 ? (
              <div className="text-center py-8">
                <FiClock className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">No campaigns yet</p>
              </div>
            ) : (
              <div className="space-y-1">
                {history.map(item => (
                  <HistoryItem
                    key={item.id}
                    item={item}
                    isActive={activeHistoryId === item.id}
                    onClick={() => handleLoadHistory(item)}
                    onDelete={(e) => handleDeleteHistory(e, item.id)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="p-3 border-t border-border/40">
            <AgentStatus activeAgentId={activeAgentId} />
          </div>
        </aside>

        {/* ── Main Area ── */}
        <main className="lg:ml-72 min-h-screen">

          {/* ── Header ── */}
          <header className="sticky top-0 z-30 backdrop-blur-[16px] bg-white/60 border-b border-border/30">
            <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-lg hover:bg-white/50 transition-colors"
                >
                  <FiMenu className="w-5 h-5" />
                </button>
                <div className="lg:hidden">
                  <h1 className="text-base font-semibold tracking-tight text-foreground">Content Engine</h1>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <span className="text-xs text-muted-foreground font-medium">Sample Data</span>
                  <div
                    role="switch"
                    aria-checked={sampleMode}
                    tabIndex={0}
                    onClick={() => setSampleMode(!sampleMode)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSampleMode(!sampleMode) }}
                    className={`relative w-10 h-5 rounded-full transition-colors duration-200 cursor-pointer ${sampleMode ? 'bg-primary' : 'bg-muted'}`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${sampleMode ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
                  </div>
                </label>
              </div>
            </div>
          </header>

          <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl mx-auto">

            {/* ── INPUT STATE ── */}
            {!hasOutput && !contentLoading && (
              <div className="max-w-2xl mx-auto">
                <div className="text-center mb-8">
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground mb-2">Create Your Campaign</h2>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Enter your topic, choose a platform and tone, and let AI generate polished marketing content with SEO insights and matching graphics.
                  </p>
                </div>

                <GlassCard className="p-6 sm:p-8 space-y-6">
                  {/* Topic */}
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2 tracking-tight">
                      Topic
                    </label>
                    <textarea
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="What's your content about?"
                      rows={3}
                      className="w-full px-4 py-3 rounded-[0.875rem] border border-border/60 bg-white/50 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none leading-relaxed"
                    />
                  </div>

                  {/* Platform */}
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2.5 tracking-tight">
                      Platform
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {PLATFORMS.map(p => (
                        <button
                          key={p}
                          onClick={() => setPlatform(p)}
                          className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${platform === p ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-white/60 text-foreground border border-border/40 hover:bg-white/80'}`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tone */}
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2 tracking-tight">
                      Tone / Style
                    </label>
                    <div ref={toneRef} className="relative">
                      <button
                        onClick={() => setToneDropdownOpen(!toneDropdownOpen)}
                        className="w-full flex items-center justify-between px-4 py-2.5 rounded-[0.875rem] border border-border/60 bg-white/50 text-sm text-foreground hover:bg-white/70 transition-colors"
                      >
                        {tone}
                        <FiChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${toneDropdownOpen ? 'rotate-180' : ''}`} />
                      </button>
                      {toneDropdownOpen && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-[0.875rem] border border-border/50 shadow-lg z-20 overflow-hidden">
                          {TONES.map(t => (
                            <button
                              key={t}
                              onClick={() => { setTone(t); setToneDropdownOpen(false) }}
                              className={`w-full text-left px-4 py-2.5 text-sm hover:bg-primary/5 transition-colors ${tone === t ? 'bg-primary/10 text-primary font-medium' : 'text-foreground'}`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Brand Notes */}
                  <div>
                    <button
                      onClick={() => setShowBrandNotes(!showBrandNotes)}
                      className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showBrandNotes ? <FiChevronUp className="w-3.5 h-3.5" /> : <FiChevronDown className="w-3.5 h-3.5" />}
                      Brand Notes (Optional)
                    </button>
                    {showBrandNotes && (
                      <textarea
                        value={brandNotes}
                        onChange={(e) => setBrandNotes(e.target.value)}
                        placeholder="Add any brand voice guidelines, key messages, or specific requirements..."
                        rows={3}
                        className="w-full mt-2 px-4 py-3 rounded-[0.875rem] border border-border/60 bg-white/50 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                      />
                    )}
                  </div>

                  {/* Generate CTA */}
                  <button
                    onClick={handleGenerateContent}
                    disabled={!topic.trim()}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-[0.875rem] bg-primary text-primary-foreground font-medium text-sm tracking-tight hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-primary/20"
                  >
                    <FiSend className="w-4 h-4" />
                    Generate Content
                  </button>
                </GlassCard>
              </div>
            )}

            {/* ── LOADING STATE ── */}
            {contentLoading && (
              <div className="max-w-2xl mx-auto">
                <GlassCard className="p-6 sm:p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <FiRefreshCw className="w-5 h-5 text-primary animate-spin" />
                    <p className="text-sm font-medium text-foreground">Generating your campaign...</p>
                  </div>
                  <SkeletonLoader />
                </GlassCard>
              </div>
            )}

            {/* ── ERROR STATE (content) ── */}
            {contentError && !contentLoading && !campaign && (
              <div className="max-w-2xl mx-auto">
                <GlassCard className="p-6 text-center">
                  <FiX className="w-10 h-10 text-destructive mx-auto mb-3" />
                  <p className="text-sm font-medium text-foreground mb-1">Generation Failed</p>
                  <p className="text-xs text-muted-foreground mb-4">{contentError}</p>
                  <button
                    onClick={handleRegenerate}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[0.875rem] bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
                  >
                    <FiRefreshCw className="w-3.5 h-3.5" />
                    Retry
                  </button>
                </GlassCard>
              </div>
            )}

            {/* ── OUTPUT STATE ── */}
            {hasOutput && !contentLoading && (
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

                {/* ── Left column: Post Copy + Hashtags + SEO ── */}
                <div className="lg:col-span-3 space-y-5">

                  {/* Post Copy */}
                  <GlassCard className="overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/30">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold tracking-tight text-foreground">Post Copy</h3>
                        <PlatformBadge platform={campaign?.platform ?? platform} small />
                      </div>
                      <button
                        onClick={() => {
                          setIsEditing(!isEditing)
                          if (!isEditing) {
                            setTimeout(() => editRef.current?.focus(), 100)
                          }
                        }}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${isEditing ? 'bg-primary/10 text-primary' : 'hover:bg-white/50 text-muted-foreground'}`}
                      >
                        <FiEdit3 className="w-3 h-3" />
                        {isEditing ? 'Preview' : 'Edit'}
                      </button>
                    </div>
                    <div className="p-5">
                      {isEditing ? (
                        <textarea
                          ref={editRef}
                          value={editedCopy}
                          onChange={(e) => setEditedCopy(e.target.value)}
                          className="w-full min-h-[200px] px-4 py-3 rounded-lg border border-border/40 bg-white/40 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y leading-relaxed"
                        />
                      ) : (
                        <div className="prose-sm">
                          {renderMarkdown(editedCopy || campaign?.final_post_copy || '')}
                        </div>
                      )}
                    </div>
                  </GlassCard>

                  {/* Hashtags */}
                  {(campaign?.hashtags?.length ?? 0) > 0 && (
                    <GlassCard className="px-5 py-4">
                      <div className="flex items-center gap-2 mb-3">
                        <FiHash className="w-4 h-4 text-primary" />
                        <h3 className="text-sm font-semibold tracking-tight text-foreground">Hashtags</h3>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {Array.isArray(campaign?.hashtags) && campaign.hashtags.map((tag, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </GlassCard>
                  )}

                  {/* Keywords */}
                  {(campaign?.keywords?.length ?? 0) > 0 && (
                    <GlassCard className="px-5 py-4">
                      <div className="flex items-center gap-2 mb-3">
                        <FiSearch className="w-4 h-4 text-accent" />
                        <h3 className="text-sm font-semibold tracking-tight text-foreground">Keywords</h3>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {Array.isArray(campaign?.keywords) && campaign.keywords.map((kw, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center px-3 py-1.5 rounded-full bg-accent/10 text-accent text-xs font-medium"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    </GlassCard>
                  )}

                  {/* Meta Description */}
                  {campaign?.meta_description && (
                    <GlassCard className="px-5 py-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Meta Description</p>
                      <p className="text-sm text-foreground leading-relaxed">{campaign.meta_description}</p>
                    </GlassCard>
                  )}

                  {/* SEO Insights */}
                  <CollapsibleSection
                    title="SEO Insights"
                    icon={<FiSearch className="w-4 h-4 text-primary" />}
                    defaultOpen
                  >
                    <div className="space-y-4">
                      {campaign?.readability_score && (
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Readability Score</p>
                          <p className="text-sm text-foreground leading-relaxed">{campaign.readability_score}</p>
                        </div>
                      )}
                      {campaign?.seo_notes && (
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Optimization Notes</p>
                          <div className="text-foreground">{renderMarkdown(campaign.seo_notes)}</div>
                        </div>
                      )}
                    </div>
                  </CollapsibleSection>

                  {/* Research Highlights */}
                  {(campaign?.research_highlights?.length ?? 0) > 0 && (
                    <CollapsibleSection
                      title="Research Highlights"
                      icon={<FiSearch className="w-4 h-4 text-accent" />}
                    >
                      <ul className="space-y-2.5">
                        {Array.isArray(campaign?.research_highlights) && campaign.research_highlights.map((highlight, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <span className="flex-shrink-0 w-5 h-5 rounded-full bg-accent/10 text-accent text-[10px] font-bold flex items-center justify-center mt-0.5">
                              {i + 1}
                            </span>
                            <p className="text-sm text-foreground leading-relaxed">{highlight}</p>
                          </li>
                        ))}
                      </ul>
                    </CollapsibleSection>
                  )}
                </div>

                {/* ── Right column: Graphic + Actions ── */}
                <div className="lg:col-span-2 space-y-5">

                  {/* Generate Graphic CTA */}
                  {!graphic && !graphicLoading && !graphicError && (
                    <GlassCard className="p-5">
                      <div className="text-center">
                        <FiImage className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                        <p className="text-sm font-medium text-foreground mb-1">Ready for a graphic?</p>
                        <p className="text-xs text-muted-foreground mb-4">Generate a matching visual for your campaign.</p>
                        <button
                          onClick={handleGenerateGraphic}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[0.875rem] bg-accent text-accent-foreground text-sm font-medium hover:opacity-90 transition-opacity shadow-md shadow-accent/20"
                        >
                          <FiImage className="w-4 h-4" />
                          Generate Graphic
                        </button>
                      </div>
                    </GlassCard>
                  )}

                  {/* Graphic Loading */}
                  {graphicLoading && (
                    <GlassCard className="p-5">
                      <ImageSkeleton />
                    </GlassCard>
                  )}

                  {/* Graphic Error */}
                  {graphicError && !graphicLoading && !graphic && (
                    <GlassCard className="p-5 text-center">
                      <FiX className="w-8 h-8 text-destructive mx-auto mb-2" />
                      <p className="text-sm font-medium text-foreground mb-1">Graphic Generation Failed</p>
                      <p className="text-xs text-muted-foreground mb-3">{graphicError}</p>
                      <button
                        onClick={handleGenerateGraphic}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-[0.875rem] bg-accent text-accent-foreground text-xs font-medium hover:opacity-90 transition-opacity"
                      >
                        <FiRefreshCw className="w-3 h-3" />
                        Retry
                      </button>
                    </GlassCard>
                  )}

                  {/* Graphic Preview */}
                  {graphic && !graphicLoading && (
                    <GlassCard className="overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/30">
                        <h3 className="text-sm font-semibold tracking-tight text-foreground">Campaign Graphic</h3>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={handleGenerateGraphic}
                            className="p-1.5 rounded-lg hover:bg-white/50 text-muted-foreground hover:text-foreground transition-colors"
                            title="Regenerate graphic"
                          >
                            <FiRefreshCw className="w-3.5 h-3.5" />
                          </button>
                          {graphic.image_url && (
                            <button
                              onClick={handleDownloadGraphic}
                              className="p-1.5 rounded-lg hover:bg-white/50 text-muted-foreground hover:text-foreground transition-colors"
                              title="Download graphic"
                            >
                              <FiDownload className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="p-4">
                        {graphic.image_url ? (
                          <img
                            src={graphic.image_url}
                            alt={graphic.image_description || 'Campaign graphic'}
                            className="w-full rounded-lg object-contain max-h-80"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center h-48 bg-muted/30 rounded-lg">
                            <FiImage className="w-8 h-8 text-muted-foreground/40 mb-2" />
                            <p className="text-xs text-muted-foreground">No image URL returned</p>
                          </div>
                        )}
                      </div>
                      {(graphic.image_description || graphic.design_notes) && (
                        <div className="px-5 pb-5 space-y-3">
                          {graphic.image_description && (
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Image Description</p>
                              <p className="text-xs text-foreground leading-relaxed">{graphic.image_description}</p>
                            </div>
                          )}
                          {graphic.design_notes && (
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Design Notes</p>
                              <p className="text-xs text-foreground leading-relaxed">{graphic.design_notes}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </GlassCard>
                  )}

                  {/* Action Bar */}
                  <GlassCard className="p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">Actions</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={handleCopyText}
                        className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-[0.875rem] bg-white/60 border border-border/40 text-sm font-medium text-foreground hover:bg-white/80 transition-colors"
                      >
                        {copyStatus === 'Copied!' ? (
                          <>
                            <FiCheck className="w-3.5 h-3.5 text-green-600" />
                            <span className="text-green-600 text-xs">Copied!</span>
                          </>
                        ) : copyStatus === 'Failed' ? (
                          <>
                            <FiX className="w-3.5 h-3.5 text-destructive" />
                            <span className="text-destructive text-xs">Failed</span>
                          </>
                        ) : (
                          <>
                            <FiCopy className="w-3.5 h-3.5" />
                            <span className="text-xs">Copy Text</span>
                          </>
                        )}
                      </button>
                      <button
                        onClick={handleDownloadGraphic}
                        disabled={!graphic?.image_url}
                        className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-[0.875rem] bg-white/60 border border-border/40 text-sm font-medium text-foreground hover:bg-white/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <FiDownload className="w-3.5 h-3.5" />
                        <span className="text-xs">Download</span>
                      </button>
                      <button
                        onClick={handleRegenerate}
                        className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-[0.875rem] bg-white/60 border border-border/40 text-sm font-medium text-foreground hover:bg-white/80 transition-colors"
                      >
                        <FiRefreshCw className="w-3.5 h-3.5" />
                        <span className="text-xs">Regenerate</span>
                      </button>
                      <button
                        onClick={handleNewCampaign}
                        className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-[0.875rem] bg-white/60 border border-border/40 text-sm font-medium text-foreground hover:bg-white/80 transition-colors"
                      >
                        <FiPlus className="w-3.5 h-3.5" />
                        <span className="text-xs">New</span>
                      </button>
                    </div>
                  </GlassCard>

                  {/* Tone & Platform Info */}
                  <GlassCard className="px-5 py-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">Campaign Info</p>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Platform</span>
                        <PlatformBadge platform={campaign?.platform ?? platform} small />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Tone</span>
                        <span className="text-xs font-medium text-foreground">{campaign?.tone ?? tone}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Topic</span>
                        <span className="text-xs font-medium text-foreground truncate max-w-[140px]">{topic}</span>
                      </div>
                    </div>
                  </GlassCard>

                  {/* Agent Status (in output mode) */}
                  <AgentStatus activeAgentId={activeAgentId} />
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </InlineErrorBoundary>
  )
}
