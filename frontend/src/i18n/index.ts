import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { messages } from './messages'

const stored = (typeof localStorage !== 'undefined' && localStorage.getItem('lifeos.lang')) || 'en'

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: messages.en },
    ar: { translation: messages.ar },
  },
  lng: stored,
  fallbackLng: 'en',
  keySeparator: false, // keys are flat: "nav.dashboard"
  interpolation: { escapeValue: false },
})

export default i18n
