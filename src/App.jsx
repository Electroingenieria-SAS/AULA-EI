import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import AdminMfaGate from './AdminMfaGate.jsx'
import ExperienceLayer from './ExperienceLayer.jsx'
import MobileViewportSync from './MobileViewportSync.jsx'
import LegalGate from './legal/LegalGate.jsx'
import { clearLegalRequirementsPrefetch, prefetchLegalRequirements } from './legal/legal-api.js'
import { appUrl } from './paths.js'
import { clearDataCache } from './data-cache.js'
import { withTimeout } from './async-utils.js'
import { clearAvatarWelcomeSession } from './avatar/avatar-welcome-policy.js'
import { AccessError, LoginPage, PasswordGate, Startup } from './auth/AuthScreens.jsx'
import { supabase } from './supabase.js'

const loadCertificateApp = () => import('../certificate/src/CertificateApp.jsx')
const loadLearnerApp = () => import('../player/src/LearnerApp.jsx')
const loadEntrySplash = () => import('./branding/EntrySplash.jsx')
const CertificateApp = lazy(loadCertificateApp)
const LearnerApp = lazy(loadLearnerApp)
const EntrySplash = lazy(loadEntrySplash)

function routeInfo() {
  const hash = window.location.hash || '#/'
  return {
    hash,
    isLogin: /^#\/login(?:\/|$)/.test(hash),
    isCertificate: /^#\/certificate\/[^/?#]+/.test(hash),
  }
}

function normalizeRpcRow(value) {
  return Array.isArray(value) ? value[0] || null : value || null
}

export default function App() {
  const [route, setRoute] = useState(() => routeInfo())
  const [session, setSession] = useState(null)
  co¶»§q«^