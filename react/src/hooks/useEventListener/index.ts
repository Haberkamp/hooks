import { useEffect, useRef, type RefObject } from 'react'

type Arrayable<T> = T | T[]
type Fn = () => void

interface InferEventTarget<Events> {
  addEventListener: (event: Events, fn?: any, options?: any) => any
  removeEventListener: (event: Events, fn?: any, options?: any) => any
}

export type WindowEventName = keyof WindowEventMap
export type DocumentEventName = keyof DocumentEventMap
export type ShadowRootEventName = keyof ShadowRootEventMap

export interface GeneralEventListener<E = Event> {
  (evt: E): void
}

type MaybeRef<T> = T | RefObject<T | null | undefined>
type MaybeRefOrGetter<T> = T | (() => T)

function toArray<T>(value: Arrayable<T>): T[] {
  return Array.isArray(value) ? value : [value]
}

function toValue<T>(value: MaybeRefOrGetter<T>): T {
  return typeof value === 'function' ? (value as () => T)() : value
}

function unrefElement<T extends Element | null | undefined>(
  value: MaybeRef<T> | T
): T extends Element ? T : Element | null | undefined {
  if (value == null) return null as any
  if ('current' in value) return (value as RefObject<T>).current as any
  return value as any
}

function normalizeTargets(
  value: MaybeRefOrGetter<Arrayable<EventTarget | null | undefined>> | undefined
): EventTarget[] {
  if (value == null) return typeof window !== 'undefined' ? [window] : []
  const resolved = toValue(value)
  const array = toArray(resolved)
    .map((e) => {
      if (e == null) return null
      if (typeof e === 'object' && 'current' in e) return e.current
      return e
    })
    .filter((e): e is EventTarget => e != null)
  return array.length ? array : typeof window !== 'undefined' ? [window] : []
}

// Overload 1: Omitted Window target
export function useEventListener<E extends keyof WindowEventMap>(
  event: MaybeRefOrGetter<Arrayable<E>>,
  listener: MaybeRefOrGetter<Arrayable<(this: Window, ev: WindowEventMap[E]) => any>>,
  options?: MaybeRefOrGetter<boolean | AddEventListenerOptions>
): Fn

// Overload 2: Explicitly Window target
export function useEventListener<E extends keyof WindowEventMap>(
  target: Window,
  event: MaybeRefOrGetter<Arrayable<E>>,
  listener: MaybeRefOrGetter<Arrayable<(this: Window, ev: WindowEventMap[E]) => any>>,
  options?: MaybeRefOrGetter<boolean | AddEventListenerOptions>
): Fn

// Overload 3: Explicitly Document target
export function useEventListener<E extends keyof DocumentEventMap>(
  target: Document,
  event: MaybeRefOrGetter<Arrayable<E>>,
  listener: MaybeRefOrGetter<Arrayable<(this: Document, ev: DocumentEventMap[E]) => any>>,
  options?: MaybeRefOrGetter<boolean | AddEventListenerOptions>
): Fn

// Overload 4: Explicitly ShadowRoot target
export function useEventListener<E extends keyof ShadowRootEventMap>(
  target: MaybeRefOrGetter<Arrayable<ShadowRoot> | null | undefined>,
  event: MaybeRefOrGetter<Arrayable<E>>,
  listener: MaybeRefOrGetter<Arrayable<(this: ShadowRoot, ev: ShadowRootEventMap[E]) => any>>,
  options?: MaybeRefOrGetter<boolean | AddEventListenerOptions>
): Fn

// Overload 5: Explicitly HTMLElement target
export function useEventListener<E extends keyof HTMLElementEventMap>(
  target: MaybeRefOrGetter<Arrayable<HTMLElement> | null | undefined>,
  event: MaybeRefOrGetter<Arrayable<E>>,
  listener: MaybeRefOrGetter<Arrayable<(this: HTMLElement, ev: HTMLElementEventMap[E]) => any>>,
  options?: MaybeRefOrGetter<boolean | AddEventListenerOptions>
): Fn

// Overload 6: Custom event target with event type infer
export function useEventListener<Names extends string, EventType = Event>(
  target: MaybeRefOrGetter<Arrayable<InferEventTarget<Names> | null | undefined>>,
  event: MaybeRefOrGetter<Arrayable<Names>>,
  listener: MaybeRefOrGetter<Arrayable<GeneralEventListener<EventType>>>,
  options?: MaybeRefOrGetter<boolean | AddEventListenerOptions>
): Fn

// Overload 7: Custom event target fallback
export function useEventListener<EventType = Event>(
  target: MaybeRefOrGetter<Arrayable<EventTarget | null | undefined>>,
  event: MaybeRefOrGetter<Arrayable<string>>,
  listener: MaybeRefOrGetter<Arrayable<GeneralEventListener<EventType>>>,
  options?: MaybeRefOrGetter<boolean | AddEventListenerOptions>
): Fn

export function useEventListener(...args: any[]): Fn {
  const cleanupRef = useRef<Fn[]>([])

  useEffect(() => {
    const resolveArg = (arg: any) => {
      if (arg == null) return arg
      if (typeof arg === 'object' && 'current' in arg) return arg.current
      return typeof arg === 'function' ? arg() : arg
    }

    const resolvedArgs = args.map(resolveArg)
    const firstArg = resolvedArgs[0]
    const firstArgArray = firstArg != null ? toArray(firstArg).filter((e) => e != null) : []
    const isFirstArgTarget = firstArgArray.length > 0 && firstArgArray.every((e) => typeof e !== 'string')

    const targets = normalizeTargets(
      isFirstArgTarget ? firstArg : undefined
    )
    const events = toArray(toValue(isFirstArgTarget ? resolvedArgs[1] : resolvedArgs[0]) as string[])
    const listeners = toArray(toValue(isFirstArgTarget ? resolvedArgs[2] : resolvedArgs[1]) as Function[])
    const options = toValue(isFirstArgTarget ? resolvedArgs[3] : resolvedArgs[2]) as boolean | AddEventListenerOptions | undefined

    if (!targets.length || !events.length || !listeners.length) {
      return
    }

    const optionsClone = typeof options === 'object' && options != null ? { ...options } : options

    const cleanups: Fn[] = []
    targets.forEach((el) => {
      events.forEach((event) => {
        listeners.forEach((listener) => {
          el.addEventListener(event, listener as EventListener, optionsClone)
          cleanups.push(() => {
            el.removeEventListener(event, listener as EventListener, optionsClone)
          })
        })
      })
    })

    cleanupRef.current = cleanups

    return () => {
      cleanups.forEach((fn) => fn())
      cleanupRef.current = []
    }
  }, args)

  return () => {
    cleanupRef.current.forEach((fn) => fn())
    cleanupRef.current = []
  }
}

