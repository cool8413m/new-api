'use client'

import { api, ApiError } from '@/lib/api'
import type { AuthUser } from '@/stores/auth'

type UnknownRecord = Record<string, unknown>

export type LoginChallengeMethod = {
  method: string
  available: boolean
  reason?: string
}

export type PasskeyStatus = {
  enabled: boolean
  last_used_at?: string | null
  backup_eligible?: boolean
  backup_state?: boolean
}

export type PasskeyOptionsPayload = {
  rp_ids?: string[]
  options?: unknown
  flow_token?: string
  expires_at?: number
}

export type PasskeyDomains = {
  rpID?: string
  rpIDs: string[]
}

export type PasskeyAuthRotation = {
  access_token?: string
  token_type?: string
  access_expires_at?: number
}

export type PasskeyProof = {
  proof_token: string
  expires_at: number
  method: string
  scope: string
}

export type PasskeyLoginResult = {
  access_token?: string
  user?: AuthUser
  require_verification?: boolean
  flow_token?: string
  expires_at?: number
  methods?: LoginChallengeMethod[]
}

export type VerificationOperationLike = {
  scope: string
  context?: Record<string, unknown>
}

const rememberedRPIDKey = 'passkey:last-successful-rp-id'

export class PasskeyCancelledError extends Error {
  constructor() {
    super('Passkey request was cancelled')
    this.name = 'PasskeyCancelledError'
  }
}

type NodeBufferCtor = {
  from(input: string, encoding: string): { toString(encoding: string): string }
}

function base64Decode(input: string): string {
  const globalRef = globalThis as typeof globalThis & {
    atob?: (value: string) => string
    Buffer?: NodeBufferCtor
  }
  if (typeof globalRef.atob === 'function') {
    return globalRef.atob(input)
  }
  if (typeof globalRef.Buffer !== 'undefined') {
    return globalRef.Buffer.from(input, 'base64').toString('binary')
  }
  throw new Error('Base64 decoding is not supported in this environment')
}

function base64Encode(input: string): string {
  const globalRef = globalThis as typeof globalThis & {
    btoa?: (value: string) => string
    Buffer?: NodeBufferCtor
  }
  if (typeof globalRef.btoa === 'function') {
    return globalRef.btoa(input)
  }
  if (typeof globalRef.Buffer !== 'undefined') {
    return globalRef.Buffer.from(input, 'binary').toString('base64')
  }
  throw new Error('Base64 encoding is not supported in this environment')
}

export function base64UrlToArrayBuffer(value?: string | null): ArrayBuffer {
  if (!value) return new ArrayBuffer(0)
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replaceAll('-', '+').replaceAll('_', '/')
  const binary = base64Decode(base64)
  const buffer = new ArrayBuffer(binary.length)
  const bytes = new Uint8Array(buffer)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return buffer
}

export function arrayBufferToBase64Url(
  buffer?: ArrayBuffer | ArrayBufferLike | null
): string {
  if (!buffer) return ''
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return base64Encode(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/g, '')
}

function extractPublicKeyOptions(payload: unknown): UnknownRecord | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as UnknownRecord
  const candidate =
    record.publicKey ?? record.PublicKey ?? record.response ?? record.Response
  if (!candidate || typeof candidate !== 'object') return null
  return candidate as UnknownRecord
}

export function prepareCredentialCreationOptions(
  payload: unknown
): PublicKeyCredentialCreationOptions {
  const options = extractPublicKeyOptions(payload)
  if (!options) {
    throw new Error('Unable to parse Passkey registration options from response')
  }
  const user =
    options.user && typeof options.user === 'object'
      ? (options.user as UnknownRecord)
      : {}
  const publicKey: UnknownRecord = {
    ...options,
    challenge: base64UrlToArrayBuffer(options.challenge as string | undefined),
    user: {
      ...user,
      id: base64UrlToArrayBuffer(user.id as string | undefined),
    },
  }
  if (Array.isArray(options.excludeCredentials)) {
    publicKey.excludeCredentials = options.excludeCredentials.map((item) => {
      const descriptor = (item && typeof item === 'object' ? item : {}) as UnknownRecord
      return {
        ...descriptor,
        id: base64UrlToArrayBuffer(descriptor.id as string | undefined),
      }
    })
  }
  if (
    Array.isArray(options.attestationFormats) &&
    options.attestationFormats.length === 0
  ) {
    delete publicKey.attestationFormats
  }
  return publicKey as unknown as PublicKeyCredentialCreationOptions
}

export function prepareCredentialRequestOptions(
  payload: unknown
): PublicKeyCredentialRequestOptions {
  const options = extractPublicKeyOptions(payload)
  if (!options) {
    throw new Error('Unable to parse Passkey login options from response')
  }
  const publicKey: UnknownRecord = {
    ...options,
    challenge: base64UrlToArrayBuffer(options.challenge as string | undefined),
  }
  if (Array.isArray(options.allowCredentials)) {
    publicKey.allowCredentials = options.allowCredentials.map((item) => {
      const descriptor = (item && typeof item === 'object' ? item : {}) as UnknownRecord
      return {
        ...descriptor,
        id: base64UrlToArrayBuffer(descriptor.id as string | undefined),
      }
    })
  }
  return publicKey as unknown as PublicKeyCredentialRequestOptions
}

export function buildRegistrationResult(
  credential: PublicKeyCredential | null
): Record<string, unknown> | null {
  if (!credential) return null
  const response = credential.response as AuthenticatorAttestationResponse & {
    getTransports?: () => string[]
  }
  const transports =
    typeof response.getTransports === 'function'
      ? response.getTransports()
      : undefined
  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment,
    response: {
      attestationObject: arrayBufferToBase64Url(response.attestationObject),
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      transports,
    },
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
  }
}

export function buildAssertionResult(
  credential: PublicKeyCredential | null
): Record<string, unknown> | null {
  if (!credential) return null
  const response = credential.response as AuthenticatorAssertionResponse
  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment,
    response: {
      authenticatorData: arrayBufferToBase64Url(response.authenticatorData),
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      signature: arrayBufferToBase64Url(response.signature),
      userHandle: response.userHandle
        ? arrayBufferToBase64Url(response.userHandle)
        : null,
    },
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
  }
}

export function isPasskeySupported(): boolean {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential !== 'undefined'
}

export async function createPasskeyCredential(
  options: PublicKeyCredentialCreationOptions,
  signal?: AbortSignal
): Promise<PublicKeyCredential | null> {
  const credential = await navigator.credentials.create({ publicKey: options, signal })
  return credential as PublicKeyCredential | null
}

export function isPasskeyCancellation(error: unknown): boolean {
  if (error instanceof PasskeyCancelledError) return true
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return error.name === 'NotAllowedError' || error.name === 'AbortError'
  }
  return false
}

export function getApiErrorCode(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined
  if (!error.payload || typeof error.payload !== 'object') return undefined
  const payload = error.payload as { code?: unknown }
  return typeof payload.code === 'string' ? payload.code : undefined
}

export function rememberPasskeyRPID(rpID?: string) {
  if (!rpID) return
  try {
    localStorage.setItem(rememberedRPIDKey, rpID)
  } catch {
    // Storage is optional; it never authorizes a credential or a domain.
  }
}

function readRememberedRPID(): string | undefined {
  try {
    const value = localStorage.getItem(rememberedRPIDKey)
    if (value && value.length <= 253) return value
  } catch {
    // Private browsing and blocked storage still support Passkey verification.
  }
  return undefined
}

function forgetRememberedRPID() {
  try {
    localStorage.removeItem(rememberedRPIDKey)
  } catch {
    // Storage is optional.
  }
}

export function getPasskeyStatus(signal?: AbortSignal): Promise<PasskeyStatus> {
  return api.get<PasskeyStatus>('/api/user/passkey', { signal })
}

export function beginPasskeyRegistration(
  proofToken: string,
  signal?: AbortSignal
): Promise<PasskeyOptionsPayload> {
  return api.post<PasskeyOptionsPayload>('/api/user/passkey/register/begin', undefined, {
    headers: { 'X-Security-Proof': proofToken },
    signal,
  })
}

export function finishPasskeyRegistration(
  flowToken: string,
  credential: Record<string, unknown>,
  signal?: AbortSignal
): Promise<PasskeyAuthRotation> {
  return api.post<PasskeyAuthRotation>(
    '/api/user/passkey/register/finish',
    { flow_token: flowToken, credential },
    { signal }
  )
}

export function deletePasskey(
  proofToken: string,
  signal?: AbortSignal
): Promise<PasskeyAuthRotation> {
  return api.delete<PasskeyAuthRotation>('/api/user/passkey', {
    headers: { 'X-Security-Proof': proofToken },
    signal,
  })
}

export function beginPasskeyLogin(
  rpID?: string,
  signal?: AbortSignal
): Promise<PasskeyOptionsPayload> {
  return api.post<PasskeyOptionsPayload>(
    '/api/user/passkey/login/begin',
    rpID ? { rp_id: rpID } : undefined,
    { skipAuth: true, signal }
  )
}

export function finishPasskeyLogin(
  flowToken: string,
  credential: Record<string, unknown>,
  signal?: AbortSignal
): Promise<PasskeyLoginResult> {
  return api.post<PasskeyLoginResult>(
    '/api/user/passkey/login/finish',
    { flow_token: flowToken, credential },
    { skipAuth: true, signal }
  )
}

export function beginLoginPasskey(
  flowToken: string,
  rpID?: string,
  signal?: AbortSignal
): Promise<PasskeyOptionsPayload> {
  return api.post<PasskeyOptionsPayload>(
    '/api/user/login/passkey/begin',
    { flow_token: flowToken, ...(rpID ? { rp_id: rpID } : {}) },
    { skipAuth: true, signal }
  )
}

export function finishLoginPasskey(
  flowToken: string,
  passkeyFlowToken: string,
  credential: Record<string, unknown>,
  signal?: AbortSignal
): Promise<PasskeyLoginResult> {
  return api.post<PasskeyLoginResult>(
    '/api/user/login/passkey/finish',
    {
      flow_token: flowToken,
      passkey_flow_token: passkeyFlowToken,
      credential,
    },
    { skipAuth: true, signal }
  )
}

export function beginPasskeyVerification(
  operation: VerificationOperationLike,
  rpID?: string,
  signal?: AbortSignal
): Promise<PasskeyOptionsPayload> {
  return api.post<PasskeyOptionsPayload>(
    '/api/user/passkey/verify/begin',
    {
      scope: operation.scope,
      ...(operation.context ? { context: operation.context } : {}),
      ...(rpID ? { rp_id: rpID } : {}),
    },
    { signal }
  )
}

export function finishPasskeyVerification(
  flowToken: string,
  credential: Record<string, unknown>,
  signal?: AbortSignal
): Promise<PasskeyProof> {
  return api.post<PasskeyProof>(
    '/api/user/passkey/verify/finish',
    { flow_token: flowToken, credential },
    { signal }
  )
}

export async function requestPasskeyAssertion(
  begin: (rpID?: string) => Promise<PasskeyOptionsPayload>,
  signal?: AbortSignal,
  selection: {
    rpID?: string
    onDomains?: (domains: PasskeyDomains) => void
  } = {}
): Promise<{
  flowToken: string
  assertion: Record<string, unknown>
  rpID?: string
}> {
  signal?.throwIfAborted()
  const remembered = readRememberedRPID()
  let payload: PasskeyOptionsPayload
  try {
    payload = await begin(selection.rpID ?? remembered)
  } catch (error) {
    if (
      selection.rpID ||
      !remembered ||
      getApiErrorCode(error) !== 'PASSKEY_RP_ID_UNAVAILABLE'
    ) {
      throw error
    }
    signal?.throwIfAborted()
    forgetRememberedRPID()
    // Retry a stale hint before opening a browser prompt. A dismissed prompt
    // or a failed finish request is never retried automatically.
    payload = await begin()
  }
  signal?.throwIfAborted()
  if (!payload.flow_token) {
    throw new Error('Verification flow expired')
  }
  const publicKey = prepareCredentialRequestOptions(payload.options ?? payload)
  let rpIDs = publicKey.rpId ? [publicKey.rpId] : []
  if (Array.isArray(payload.rp_ids)) {
    rpIDs = payload.rp_ids.filter((id): id is string => typeof id === 'string')
  }
  selection.onDomains?.({ rpID: publicKey.rpId, rpIDs })
  let credential: Credential | null
  try {
    credential = await navigator.credentials.get({ publicKey, signal })
  } catch (error) {
    if (isPasskeyCancellation(error)) {
      throw new PasskeyCancelledError()
    }
    throw error
  }
  signal?.throwIfAborted()
  if (!credential) {
    throw new PasskeyCancelledError()
  }
  const assertion = buildAssertionResult(credential as PublicKeyCredential)
  if (!assertion) {
    throw new Error('Unable to build Passkey assertion')
  }
  return { flowToken: payload.flow_token, assertion, rpID: publicKey.rpId }
}
