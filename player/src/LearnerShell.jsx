import React, { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BookOpen, Code2, FileText, Gamepad2, Home, LogOut, ShieldCheck, Sparkles, TrendingUp, BrainCircuit, ClipboardList, Palette } from 'lucide-react'
import { assetUrl, navigateLearner } from './navigation.js'
import NotificationCenter from './NotificationCenter.jsx'
import AvatarBadge from './avatar/AvatarBadge.jsx'
import { profileAvatarImage } from '../../src/avatar/avatar-utils.js'
import AvatarFigure from './avatar/AvatarFigure.jsx'
import FloatingAvatarCompanion from './avatar/FloatingAvatarCompanion.jsx'
import { mobileHaptic } from '../../src/MobileViewportSync.jsx'
import { supabase } from './supabase.js'
import { Gift, Snowflake } from 'lucide-react'
import { isChristmasSeason } from './christmas/christmas-date.js'
import '../../src/branding/developer-signature.css'
import { ChristmasSnowLayer } from './christmas/ChristmasAtmosphere.jsx'
import ChristmasLights from './christmas/ChristmasLights.jsx'
import './styles/sidebar-profile.css'
import './styles/floating-companion.css'
import './styles/header-premium.css'
import './christmas/christmas.css'

export default function LearnerShell({ children, activeRoute = 'catalog', profile = null, companionSuppressed = false, onChristmasOpen }) {
  const displayName = profile?.full_name || 'Colaborador EI'
  const role = roleLabel(profile?.role)
  const initials = useMemo(() => {
    const parts = String(displayName).trim().split(/\s+/).filter(Boolean)
 ¶»§q«^