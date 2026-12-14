import type { ComponentType } from 'npm:react@18.3.1'
import { template as creatorApproved } from './creator-approved.tsx'
import { template as creatorDeclined } from './creator-declined.tsx'
import { template as securityAccessDenied } from './security-access-denied.tsx'
import { template as customerPayNow } from './customer-pay-now.tsx'
import { template as creatorSignupStarted } from './creator-signup-started.tsx'
import { template as signupProgress } from './signup-progress.tsx'
import { template as galaxyWelcome } from './galaxy-welcome.tsx'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome.tsx'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'creator-approved': creatorApproved,
  'creator-declined': creatorDeclined,
  'security-access-denied': securityAccessDenied,
  'customer-pay-now': customerPayNow,
  'creator-signup-started': creatorSignupStarted,
  'signup-progress': signupProgress,
  'galaxy-welcome': galaxyWelcome,
}
