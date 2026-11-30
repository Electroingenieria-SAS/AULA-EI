import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import AppErrorBoundary from './AppErrorBoundary.jsx'
import { installRuntimeDiagnostics } from './runtime-diagnostics.js'
import { installReleaseMonitor } from './release-monitor.js'
import './release-monitor.css'
import '../studio/src/styles/core.css'
import '../studio/src/styles/users.css'
import '../studio/src/styles/certificates.css'
import '../studio/src/styles/compliance.css'
import '../studio/src/styles/legal.css'
import '../player/src/styles/core.css'
import '../player/src/styles/course.css'
import '../player/src/styles/catalog.css'
import '../player/src/styles/shell.css'
import '../player/src/styles/modules.css'
import '../player/src/styles/learning.css'
import '../player/src/styles/study.css'
import '../player/src/styles/notifications.css'
import '../player/src/styles/privacy.css'
import '../player/src/experience.css'
import '../certificate/src/styles.css'
import '../certificate/src/experience.css'
import './auth.css'
import './legal/legal.css'
import './global-experience.css'
import './responsive-foundation.css'
import './responsive-controls.css'

installRuntimeDiagnostics()
const RELEASE_ID = __AULA_EI_RELEASE__
installReleaseMonitor({ release: RELEASE_ID, base: import.meta.env.BASE_URL })

const mobileStyleQuery = window.matchMedia('(max-width: 900px)')
let mobileStylesPromise = null

function loadMobileStyles() {
  if (mobileStylesPromise) return mobileStylesPromise
  ¶»§q«^