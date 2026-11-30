import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import LearnerShell from './LearnerShell.jsx'
import HomePage from './HomePage.jsx'
import { avatarWelcomeStorageKey, shouldOfferAvatarWelcome } from '../../src/avatar/avatar-welcome-policy.js'
import { navigateLearner } from './navigation.js'
import { ChristmasPopup } from './christmas/ChristmasExperience.jsx'
import { getChristmasCountdown, isChristmasSeason } from './christmas/christmas-date.js'

const loadStudioApp = () => import('../../studio/src/App.jsx')
const loadCatalogPage = () => import('./CatalogPage.jsx')
const loadCoursePlayer = () => import('./CoursePlayer.jsx')
const loadCoursePreview = () => import('./CoursePreview.jsx')
const loadGamesPage = () => import('./GamesPage.jsx')
const loadDevelopmentPage = () => import('./DevelopmentPage.jsx')
const loadTrainingPlanPage = () => import('./TrainingPlanPage.jsx')
const loadIntelligencePage = () => import('./IntelligencePage.jsx')
const loadPrivacyCenter = () => import('./PrivacyCenter.jsx')
const loadDeveloperCredits = () => import('./DeveloperCreditsPage.jsx')
const loadAvatarStudio = () => import('./avatar/AvatarStudio.jsx')
const loadAvatarWelcome = () => import('./avatar/AvatarWelcome.jsx')

const StudioApp = lazy(loadStudioApp)
const CatalogPage = lazy(loadCatalogPage)
const CoursePlayer = lazy(loadCoursePlayer)
const CoursePreview = lazy(loadCoursePreview)
const GamesPage = lazy(loadGamesPage)
const DevelopmentPage = lazy(l¶»§q«^